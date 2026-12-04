import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisFamilyRequest } from './sisFamilyRequest';

if (!admin.apps.length) admin.initializeApp();

export const ownedSchoolReviewFamily = onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,invoker:'public'}, async request=>{
  if (!request.auth) throw new HttpsError('unauthenticated','Sign in to continue.');
  const input = parseSisFamilyRequest(request.data);
  if (!input) throw new HttpsError('invalid-argument','Enter a valid parent email.');
  const uid = request.auth.uid;
  try {
    const caller = await admin.auth().getUser(uid);
    if (!isCurrentDirectorySession(request.auth.token.auth_time,caller)) throw new HttpsError('permission-denied','Access unavailable. Please sign in again.');
    const family = await ownedSchoolSisService(admin.firestore()).reviewFamily(uid,input);
    // A compatibility lookup is not proof of a live account.
    if (family) {
      const target = await admin.auth().getUser(family.parent.accountUid);
      if (target.disabled || target.email?.trim().toLowerCase() !== input.email) throw new HttpsError('failed-precondition','The parent account requires review.');
    } else {
      // A missing compatibility record must not be mistaken for a new identity.
      try {
        await admin.auth().getUserByEmail(input.email);
        throw new HttpsError('failed-precondition','An existing account requires central reconciliation.');
      } catch(error) {
        if ((error as {code?:string}|null)?.code !== 'auth/user-not-found') throw error;
      }
    }
    return {family};
  } catch(error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof CentreError || error instanceof SisError) {
      if (error.code === 'permission-denied') throw new HttpsError('permission-denied','Access unavailable.');
      if (error.code === 'invalid-argument') throw new HttpsError('invalid-argument','Enter a valid parent email.');
      throw new HttpsError('failed-precondition','The family identity requires central review.');
    }
    throw new HttpsError('unavailable','Family lookup unavailable. Do not create another account until the existing records are checked.');
  }
});
