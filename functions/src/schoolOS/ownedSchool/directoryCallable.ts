import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { ownedCentreService } from './centreFirestore';
import { isCurrentDirectorySession, parseDirectoryRequest } from './directoryRequest';

if (!admin.apps.length) admin.initializeApp();

/** Read-only workspace discovery. No provisioning or role mutation is exposed. */
export const ownedSchoolListCentres = onCall({region: 'asia-south1', memory: '256MiB', timeoutSeconds: 30, invoker: 'public'}, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  const mode = parseDirectoryRequest(request.data);
  if (!mode) throw new HttpsError('invalid-argument', 'Invalid workspace request.');
  const uid = request.auth.uid;
  try {
    const account = await admin.auth().getUser(uid);
    if (!isCurrentDirectorySession(request.auth.token.auth_time, account)) {
      throw new HttpsError('permission-denied', 'Access unavailable. Please sign in again.');
    }
    const centres = await ownedCentreService(admin.firestore()).list(uid, mode);
    return {centres};
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof CentreError) {
      if (error.code === 'permission-denied') throw new HttpsError('permission-denied', 'Access unavailable.');
      throw new HttpsError('failed-precondition', 'School directory requires administrative review.');
    }
    // No raw IDs, auth information or Firestore errors are returned to the client.
    throw new HttpsError('unavailable', 'School directory is unavailable.');
  }
});
