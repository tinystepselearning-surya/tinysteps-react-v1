import * as admin from 'firebase-admin';
import { HttpsError,onCall } from 'firebase-functions/v2/https';
import {CentreError} from './centreFoundation';
import {ownedSchoolStaffService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
import {parseStaffRequest} from './staffRequest';
import {refreshAuthAccessReadModelStrict} from '../identity/authAccessReadModelMaintenance';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolManageStaff=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseStaffRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid school staff request.');
 const uid=request.auth.uid,db=admin.firestore(),service=ownedSchoolStaffService(db);
 try{
  const caller=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Please sign in again.');
  if(input.action==='list')return await service.list(uid,input);
  if(input.action==='assign')return await service.assign(uid,input);
  await service.verifyAdmin(uid);
  if(input.active&&(await admin.auth().getUser(input.targetUid)).disabled)throw new HttpsError('failed-precondition','Target account is disabled.');
  const result=await service.setStaff(uid,input);
  try{await refreshAuthAccessReadModelStrict({db,firebaseUid:input.targetUid,context:'ownedSchoolTeacherAssignment'});}
  catch{return {...result,projectionSynced:false};}
  return {...result,projectionSynced:true};
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError){
   if(error.code==='permission-denied')throw new HttpsError('permission-denied','Access unavailable.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the staff details.');
   throw new HttpsError('failed-precondition','School staff or classroom records require review.');
  }
  throw new HttpsError('unavailable','Unable to confirm the operation. Review current school staff before retrying.');
 }
});
