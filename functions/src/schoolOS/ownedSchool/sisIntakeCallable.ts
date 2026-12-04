import * as admin from 'firebase-admin';
import { HttpsError,onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisIntakeRequest } from './sisIntakeRequest';

if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolManageIntake=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseSisIntakeRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid admission intake request.');
 const uid=request.auth.uid;
 try{
  const account=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,account))throw new HttpsError('permission-denied','Access unavailable. Please sign in again.');
  const service=ownedSchoolSisService(admin.firestore());
  switch(input.action){
   case 'submit':return await service.submitIntake(uid,input);
   case 'import':return await service.importIntakes(uid,input);
   case 'list':return await service.listIntakes(uid,input);
   case 'cancel':return await service.cancelIntake(uid,input);
   case 'approve':return await service.approveIntake(uid,input);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='permission-denied')throw new HttpsError('permission-denied','Access unavailable.');
   if(error.code==='already-exists')throw new HttpsError('already-exists','An intake or approval already exists. Refresh to review it.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the intake details.');
   throw new HttpsError('failed-precondition','The request requires review. Refresh before retrying.');
  }
  throw new HttpsError('unavailable','Unable to confirm the request. Refresh to verify the records before retrying.');
 }
});
