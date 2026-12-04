import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisAdmissionRequest } from './sisAdmissionRequest';

if (!admin.apps.length) admin.initializeApp();

/** Existing-identity admission and school-local lifecycle only. Canonical roles
 * and membership are checked by each transaction, never by client mode. */
export const ownedSchoolManageAdmission = onCall({region: 'asia-south1', memory: '256MiB', timeoutSeconds: 30, invoker: 'public'}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  const input = parseSisAdmissionRequest(request.data);
  if (!input) throw new HttpsError('invalid-argument', 'Invalid admission request.');
  const uid = request.auth.uid;
  try {
    const account = await admin.auth().getUser(uid);
    if (!isCurrentDirectorySession(request.auth.token.auth_time, account)) throw new HttpsError('permission-denied', 'Access unavailable. Please sign in again.');
    const service = ownedSchoolSisService(admin.firestore());
    switch(input.action) {
      case 'approve': return await service.approveAdmission(uid, input);
      case 'complete': {
        const record = await service.completeAdmission(uid, input);
        return {yearId: record.yearId, admissionNumber: record.admissionNumber};
      }
      case 'revoke': return await service.revokeAdmission(uid, input);
      case 'transfer':
      case 'withdraw': return await service.changeRegistration(uid, input);
    }
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof CentreError || error instanceof SisError) {
      if (error.code === 'permission-denied') throw new HttpsError('permission-denied', 'Access unavailable.');
      if (error.code === 'already-exists') throw new HttpsError('already-exists', 'The admission or registration already exists.');
      if (error.code === 'invalid-argument') throw new HttpsError('invalid-argument', 'Check the admission details and dates.');
      throw new HttpsError('failed-precondition', 'The selected records require review. Refresh before retrying.');
    }
    throw new HttpsError('unavailable', 'Unable to confirm the operation. Refresh to verify the current records.');
  }
});
