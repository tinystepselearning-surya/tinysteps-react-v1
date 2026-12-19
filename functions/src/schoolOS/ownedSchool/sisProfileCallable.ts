import * as admin from 'firebase-admin';
import { HttpsError,onCall } from 'firebase-functions/v2/https';
import { CentreError } from './centreFoundation';
import { SisError } from './sisFoundation';
import { ownedSchoolSisService } from './centreFirestore';
import { isCurrentDirectorySession } from './directoryRequest';
import { parseSisProfileRequest } from './sisProfileRequest';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolManageProfile=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseSisProfileRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid school profile request.');
 const uid=request.auth.uid;
 try{
  const account=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,account))throw new HttpsError('permission-denied','Access unavailable. Please sign in again.');
  const service=ownedSchoolSisService(admin.firestore());
  switch(input.action){
   case 'read':return await service.readProfile(uid,input);
   case 'update':return await service.updateProfile(uid,input);
   case 'update-health':return await service.updateHealth(uid,input);
   case 'nominate':return await service.nominateGuardian(uid,input);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='permission-denied'||error.code==='not-found')throw new HttpsError('permission-denied','Access unavailable.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the profile details.');
   throw new HttpsError('failed-precondition','School profile requires review. Refresh before retrying.');
  }
  throw new HttpsError('unavailable','Unable to confirm the request. Refresh before retrying.');
 }
});

