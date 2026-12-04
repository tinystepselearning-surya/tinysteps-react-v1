import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisSetupRequest } from './sisSetupRequest';

if (!admin.apps.length) admin.initializeApp();

/** Academic setup and reviewed corrections; current canonical authority checked inside each transaction. */
export const ownedSchoolSetupSis = onCall({region: 'asia-south1', memory: '256MiB', timeoutSeconds: 30, invoker: 'public'}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  const input = parseSisSetupRequest(request.data);
  if (!input) throw new HttpsError('invalid-argument', 'Invalid academic setup request.');
  const uid = request.auth.uid;
  try {
    const account = await admin.auth().getUser(uid);
    if (!isCurrentDirectorySession(request.auth.token.auth_time, account)) throw new HttpsError('permission-denied', 'Access unavailable. Please sign in again.');
    const service = ownedSchoolSisService(admin.firestore());
    if (input.action === 'createYear') return {year: await service.createYear(uid, input)};
    if(input.action==='editYear')return {year:await service.editYear(uid,input)};
    if(input.action==='editSection')return {section:await service.editSection(uid,input)};
    return {section: await service.createSection(uid, input)};
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof CentreError || error instanceof SisError) {
      if (error.code === 'permission-denied') throw new HttpsError('permission-denied', 'Access unavailable.');
      if (error.code === 'already-exists') throw new HttpsError('already-exists', 'This code is already in use.');
      if (error.code === 'invalid-argument') throw new HttpsError('invalid-argument', 'Invalid academic setup details.');
      throw new HttpsError('failed-precondition', 'The school records require administrative review.');
    }
    throw new HttpsError('unavailable', 'Academic setup is unavailable. Refresh to verify the current records before retrying.');
  }
});
