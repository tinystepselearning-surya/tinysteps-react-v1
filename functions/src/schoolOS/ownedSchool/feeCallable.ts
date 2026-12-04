import * as admin from 'firebase-admin';
import {HttpsError,onCall} from 'firebase-functions/v2/https';
import {CentreError} from './centreFoundation';
import {SisError} from './sisFoundation';
import {ownedSchoolFeeService} from './centreFirestore';
import {isCurrentDirectorySession} from './directoryRequest';
import {parseFeeRequest} from './feeRequest';
if(!admin.apps.length)admin.initializeApp();
export const ownedSchoolManageFees=onCall({region:'asia-south1',memory:'256MiB',timeoutSeconds:60,invoker:'public'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in to continue.');
 const input=parseFeeRequest(request.data);
 if(!input)throw new HttpsError('invalid-argument','Invalid school fee request.');
 const uid=request.auth.uid;
 try{
  const caller=await admin.auth().getUser(uid);
  if(!isCurrentDirectorySession(request.auth.token.auth_time,caller))throw new HttpsError('permission-denied','Access unavailable. Sign in again.');
  const service=ownedSchoolFeeService(admin.firestore());
  switch(input.action){
   case 'create':return {plan:await service.create(uid,input)};
   case 'list':return await service.list(uid,input);
   case 'read':return await service.read(uid,input);
   case 'assign':return await service.assign(uid,input);
   case 'ledger':return await service.ledger(uid,input,false);
   case 'ledger-v2':return await service.ledger(uid,input,true,false);
   case 'ledger-v3':return await service.ledger(uid,input,true,true,false);
   case 'ledger-v4':return await service.ledger(uid,input,true,true,true);
   case 'report':return await service.report(uid,input,false);
   case 'report-v3':return await service.report(uid,input,true,false);
   case 'report-v4':return await service.report(uid,input,true,true);
   case 'summary':return await service.summary(uid,input,false);
   case 'summary-v3':return await service.summary(uid,input,true,false);
   case 'summary-v4':return await service.summary(uid,input,true,true);
   case 'post':return await service.post(uid,input,false);
   case 'post-v2':return await service.post(uid,input,true,false);
   case 'post-v3':return await service.post(uid,input,true,true,false);
   case 'post-v4':return await service.post(uid,input,true,true,true);
   case 'allocate-payment':return await service.post(uid,input,true,false);
   case 'allocate-payment-v3':return await service.post(uid,input,true,true,false);
   case 'allocate-payment-v4':return await service.post(uid,input,true,true,true);
   case 'refund-v4':return await service.refund(uid,input);
   case 'opening-preview':return await service.opening(uid,input,false);
   case 'opening-commit':return await service.opening(uid,input,true,input.fingerprint);
   case 'reverse':return await service.reverse(uid,input,false);
   case 'reverse-v2':return await service.reverse(uid,input,true,false);
   case 'reverse-v3':return await service.reverse(uid,input,true,true,false);
   case 'reverse-v4':return await service.reverse(uid,input,true,true,true);
   case 'receipt':return await service.receipt(uid,input,false);
   case 'receipt-v2':return await service.receipt(uid,input,true,false);
   case 'receipt-v3':return await service.receipt(uid,input,true,true,false);
   case 'receipt-v4':return await service.receipt(uid,input,true,true,true);
  }
 }catch(error){
  if(error instanceof HttpsError)throw error;
  if(error instanceof CentreError||error instanceof SisError){
   if(error.code==='permission-denied'||error.code==='not-found')throw new HttpsError('permission-denied','School finance access unavailable.');
   if(error.code==='invalid-argument')throw new HttpsError('invalid-argument','Check the fee details.');
   if(error.code==='already-exists')throw new HttpsError('already-exists','Fee structure, assessment or payment reference already exists.');
   throw new HttpsError('failed-precondition','Fee or registration records require review.');
  }
  throw new HttpsError('unavailable','Unable to verify the fee operation. Refresh before retrying.');
 }
});
