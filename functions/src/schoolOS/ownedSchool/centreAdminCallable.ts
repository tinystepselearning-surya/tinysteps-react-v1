import * as admin from 'firebase-admin';
import { HttpsError,onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { ownedCentreService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseCentreAdminRequest } from './centreAdminRequest';
import { refreshAuthAccessReadModelStrict } from '../identity/authAccessReadModelMaintenance';

if(!admin.apps.length)admin.initializeApp();

export const ownedSchoolManageCentre=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
  if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
  const input=parseCentreAdminRequest(request.data);
  if(!input)throw new HttpsError('invalid-argument','Invalid centre management request.');
  const uid=request.auth.uid;
  const db=admin.firestore();
  const service=ownedCentreService(db);
  try {
    const caller=await admin.auth().getUser(uid);
    if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Please sign in again.');
    // Do not permit non-admin callers to probe other Firebase Auth accounts.
    await service.verifyAdmin(uid);
    if(input.action==='create')return {centre:await service.create(uid,input)};
    if(input.active){
      const target=await admin.auth().getUser(input.targetUid);
      if(target.disabled)throw new HttpsError('failed-precondition','Target account is disabled.');
    }
    // The transaction independently rechecks live canonical admin and centre scope.
    const result=await service.setHead(uid,input);
    // Refresh even for an idempotent retry; scope writes may already have committed.
    // The owned-school authorization path always checks current canonical records.
    try{
      await refreshAuthAccessReadModelStrict({db,firebaseUid:input.targetUid,context:'ownedSchoolHeadAssignment'});
    }catch{
      return {changed:result.changed,projectionSynced:false};
    }
    return {changed:result.changed,projectionSynced:true};
  }catch(error){
    if(error instanceof HttpsError)throw error;
    if(error instanceof CentreError){
      if(error.code==='permission-denied')throw new HttpsError('permission-denied','Access unavailable.');
      if(error.code==='already-exists')throw new HttpsError('already-exists','Centre code already exists. Review the existing records.');
      if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the centre details.');
      throw new HttpsError('failed-precondition','Centre or account requires central review.');
    }
    throw new HttpsError('unavailable','Unable to confirm the operation. Refresh and review the records before retrying.');
  }
});
