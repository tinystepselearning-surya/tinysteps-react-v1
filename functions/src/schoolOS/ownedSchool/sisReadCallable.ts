import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisReadRequest } from './sisReadRequest';

if (!admin.apps.length) admin.initializeApp();

/** Administrative directory only; no student, guardian or attendance mutation. */
export const ownedSchoolReadSis = onCall({region: 'asia-south1', memory: '256MiB', timeoutSeconds: 60, invoker: 'public'}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  const input = parseSisReadRequest(request.data);
  if (!input) throw new HttpsError('invalid-argument', 'Invalid student directory request.');
  const uid = request.auth.uid;
  try {
    const account = await admin.auth().getUser(uid);
    if (!isCurrentDirectorySession(request.auth.token.auth_time, account)) throw new HttpsError('permission-denied', 'Access unavailable. Please sign in again.');
    const service = ownedSchoolSisService(admin.firestore());
    return input.action === 'years'
      ? {years: await service.listYears(uid, input.organisationId)}
      : await service.listRoster(uid, {organisationId: input.organisationId, yearId: input.yearId});
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof CentreError || error instanceof SisError) {
      if (error.code === 'permission-denied') throw new HttpsError('permission-denied', 'Access unavailable.');
      throw new HttpsError('failed-precondition', 'The school records require administrative review.');
    }
    throw new HttpsError('unavailable', 'Student directory is unavailable.');
  }
});
