import * as admin from 'firebase-admin';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {CentreError} from './centreFoundation';
import {SisError} from './sisFoundation';
import {ownedSchoolTeacherService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
import {parseTeacherRequest} from './teacherRequest';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolTeacherWorkspace=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseTeacherRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid teacher workspace request.');
 const uid=request.auth.uid;
 try{
  const caller=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Sign in again.');
  const service=ownedSchoolTeacherService(admin.firestore());
  switch(input.action){
   case 'centres':return {centres:await service.centres(uid)};
   case 'years':return {years:await service.years(uid,input.organisationId)};
   case 'classrooms':return {sections:await service.classrooms(uid,input)};
   case 'roster':return await service.roster(uid,input);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the classroom request.');
   if(error.code==='permission-denied'||error.code==='not-found')throw new HttpsError('permission-denied','Classroom access unavailable.');
   throw new HttpsError('failed-precondition','Classroom records require review.');
  }
  throw new HttpsError('unavailable','Unable to verify classroom access.');
 }
});
