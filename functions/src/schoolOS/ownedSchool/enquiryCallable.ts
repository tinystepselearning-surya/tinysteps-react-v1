import * as admin from 'firebase-admin';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {defineSecret} from 'firebase-functions/params';
import {CentreError} from './centreFoundation';
import {EnquiryError,parsePublicSchoolEnquiry,parseManageEnquiry} from './enquiryFoundation';
import {ownedSchoolEnquiryService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
if(!admin.apps.length)admin.initializeApp();
const enquiryKey=defineSecret('OWNED_SCHOOL_ENQUIRY_HMAC_KEY');
function safeError(error:unknown){
 if(error instanceof HttpsError)return error;
 if(error instanceof EnquiryError||error instanceof CentreError){
  if(error.code==='invalid-argument')return new HttpsError('invalid-argument','Check the enquiry details.');
  if(error.code==='resource-exhausted')return new HttpsError('resource-exhausted','Please try again later.');
  if(error.code==='already-exists')return new HttpsError('already-exists','The request conflicts with an earlier request.');
  if(error.code==='permission-denied')return new HttpsError('permission-denied','School enquiry access unavailable.');
  return new HttpsError('failed-precondition','Enquiry service or records are unavailable.');
 }
 return new HttpsError('unavailable','Unable to confirm the enquiry operation.');
}
export const ownedSchoolSubmitPublicEnquiry=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:30,maxInstances:5,invoker:'public',secrets:[enquiryKey]},async request=>{
 const input=parsePublicSchoolEnquiry(request.data);
 if(!input)throw new HttpsError('invalid-argument','Check the enquiry details.');
 // Never log the request, phone, names, IP or raw error.
 try{
  const ip=request.rawRequest.ip;
  if(!ip)throw new HttpsError('unavailable','Enquiry submission unavailable.');
  return await ownedSchoolEnquiryService(admin.firestore()).submit(input,enquiryKey.value(),ip);
 }catch(error){throw safeError(error);}
});
export const ownedSchoolManageEnquiries=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseManageEnquiry(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid school enquiry request.');
 const uid=request.auth.uid;
 try{
  const caller=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Sign in again.');
  const service=ownedSchoolEnquiryService(admin.firestore());
  switch(input.action){
   case 'list':return await service.list(uid,input);
   case 'update':return await service.update(uid,input);
   case 'erase':return await service.erase(uid,input);
  }
 }catch(error){throw safeError(error);}
});
