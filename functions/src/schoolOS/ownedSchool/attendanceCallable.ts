import * as admin from 'firebase-admin';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {CentreError} from './centreFoundation';
import {SisError} from './sisFoundation';
import {ownedSchoolAttendanceService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
import {parseAttendanceRequest} from './attendanceRequest';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolDailyAttendance=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseAttendanceRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid attendance request.');
 const uid=request.auth.uid;
 try{
  const caller=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Sign in again.');
  const service=ownedSchoolAttendanceService(admin.firestore());
  switch(input.action){
   case 'read':return await service.read(uid,input);
   case 'save':return await service.save(uid,input);
   case 'day':return await service.day(uid,input);
   case 'month':return await service.month(uid,input);
   case 'history':return await service.history(uid,input);
   case 'correct':return await service.correct(uid,input);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='permission-denied'||error.code==='not-found')throw new HttpsError('permission-denied','Attendance access unavailable.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the attendance changes and correction reason.');
   throw new HttpsError('failed-precondition','Attendance or registration changed. Refresh and review before retrying.');
  }
  throw new HttpsError('unavailable','Unable to verify attendance. Refresh before retrying.');
 }
});
