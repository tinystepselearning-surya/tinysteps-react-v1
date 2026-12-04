import * as admin from 'firebase-admin';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {CentreError} from './centreFoundation';
import {SisError} from './sisFoundation';
import {ownedSchoolParentService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
import {parseParentRequest} from './parentRequest';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolParentWorkspace=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseParentRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid school access request.');
 const uid=request.auth.uid;
 try{
  const account=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,account))throw new HttpsError('permission-denied','Access unavailable. Sign in again.');
  const service=ownedSchoolParentService(admin.firestore());
  switch(input.action){
   case 'list':return await service.list(uid);
   case 'child':return await service.child(uid,input);
   case 'attendance':return await service.attendance(uid,input);
   case 'fees':return await service.fees(uid,input);
   case 'receipt':return await service.receipt(uid,input);
   case 'approvals':return await service.approvals(uid,input);
   case 'set':return await service.set(uid,input);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='permission-denied'||error.code==='not-found')throw new HttpsError('permission-denied','School access unavailable.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the school access details.');
   throw new HttpsError('failed-precondition','School access requires administrative review.');
  }
  throw new HttpsError('unavailable','Unable to verify school access.');
 }
});
