// Explicit emulator-only integration test. Requires functions build output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const projectId = 'demo-tinysteps-owned-school';
const host = process.env.FIRESTORE_EMULATOR_HOST ?? '';
if (!/^(127\.0\.0\.1|localhost):[0-9]+$/.test(host)) {
  throw new Error('An explicit local Firestore emulator is required; production access is forbidden.');
}
const require = createRequire(new URL('../../functions/package.json', import.meta.url));
const admin = require('firebase-admin');
const { ownedCentreService, ownedSchoolSisService, ownedSchoolEnquiryService, ownedSchoolFeeService, ownedSchoolParentService, ownedSchoolAttendanceService } = require('./lib/schoolOS/ownedSchool/centreFirestore.js');
const { refreshAuthAccessReadModelStrict } = require('./lib/schoolOS/identity/authAccessReadModelMaintenance.js');
const { buildAuthIdentityId, buildRoleAssignmentId, buildOrganisationMembershipId, buildGuardianRelationshipId } = require('./lib/schoolOS/identity/idStrategy.js');

test('real Firestore transaction: create, grant, revoke, and deny cross-centre reads', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const app = admin.initializeApp({projectId}, `sms-${suffix}`);
  const db = app.firestore();
  const service = ownedCentreService(db);
  const adminUid = `admin-${suffix}`, headUid = `head-${suffix}`;
  const adminId = `person-admin-${suffix}`, headId = `person-head-${suffix}`;
  try {
    const batch = db.batch();
    const audit = {schemaVersion: 1, createdAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp(), createdBy: 'emulator', updatedBy: 'emulator'};
    for (const [uid, personId] of [[adminUid, adminId], [headUid, headId]]) {
      const authIdentityId = buildAuthIdentityId('firebase', uid);
      batch.create(db.doc(`authIdentities/${authIdentityId}`), {...audit, authIdentityId, personId, provider:'firebase', providerSubject:uid, status:'active'});
      batch.create(db.doc(`people/${personId}`), {...audit, personId, kind:'adult', status:'active', displayName:'Synthetic test account'});
    }
    const roleAssignmentId = buildRoleAssignmentId({personId:adminId, role:'admin', scopeType:'global', scopeId:null});
    batch.create(db.doc(`roleAssignments/${roleAssignmentId}`), {...audit, roleAssignmentId, personId:adminId, role:'admin', scopeType:'global', scopeId:null, status:'active'});
    await batch.commit();
    const input = {centreCode:`TS-${suffix.toUpperCase()}`, name:'Synthetic owned school'};
    const attempts = await Promise.allSettled([service.create(adminUid,input), service.create(adminUid,input)]);
    assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
    assert.equal(attempts.find(a=>a.status==='rejected').reason.code,'already-exists');
    const {organisationId} = attempts.find(a=>a.status==='fulfilled').value;
    const other = await service.create(adminUid,{centreCode:`OTHER-${suffix.toUpperCase()}`,name:'Other synthetic centre'});
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    assert.deepEqual(await service.list(headUid,'head'),[]);
    await assert.rejects(service.list(headUid,'admin'),{code:'permission-denied'});
    assert.deepEqual(await service.setHead(adminUid,{organisationId,targetUid:headUid,active:true}),{changed:true});
    assert.equal((await service.get(headUid,organisationId)).organisationId,organisationId);
    await refreshAuthAccessReadModelStrict({db,firebaseUid:headUid,context:'ownedSchoolHeadAssignment'});
    const projected=await db.doc('authAccessReadModels/'+headUid).get();
    assert.deepEqual(projected.data().schoolAdminOrganisationIds,[organisationId]);
    assert.deepEqual(projected.data().globalRoles,[]);
    assert.deepEqual((await service.list(headUid,'head')).map(row=>row.organisationId),[organisationId]);
    assert((await service.list(adminUid,'admin')).some(row=>row.organisationId===other.organisationId));
    await assert.rejects(service.get(headUid,other.organisationId),{code:'permission-denied'});
    const membershipId = buildOrganisationMembershipId({personId:headId, organisationId, role:'schoolAdmin'});
    await db.doc(`organisationMemberships/${membershipId}`).update({status:'inactive'});
    assert.deepEqual(await service.list(headUid,'head'),[]);
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    await service.setHead(adminUid,{organisationId,targetUid:headUid,active:true});
    await service.setHead(adminUid,{organisationId,targetUid:headUid,active:false});
    await refreshAuthAccessReadModelStrict({db,firebaseUid:headUid,context:'ownedSchoolHeadAssignment'});
    const revoked=await db.doc('authAccessReadModels/'+headUid).get();
    assert.deepEqual(revoked.data().schoolAdminOrganisationIds,[]);
    assert.deepEqual(revoked.data().globalRoles,[]);
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    assert.equal((await db.doc(`schools/${organisationId}`).get()).exists,false);
  } finally {
    await app.delete();
  }
});

test('real Firestore concurrent admissions allocate distinct sequential numbers and preserve returning learner identity',async()=>{
 const suffix=randomUUID().replaceAll('-','').slice(0,12);
 const app=admin.initializeApp({projectId},'sms-numbers-'+suffix);
 const db=app.firestore(),centre=ownedCentreService(db),sis=ownedSchoolSisService(db);
 const adminUid='admin-num-'+suffix,adminId='person-admin-num-'+suffix,guardianId='guardian-num-'+suffix;
 const learners=['learner-a-'+suffix,'learner-b-'+suffix];
 try{
  const batch=db.batch();
  const audit={schemaVersion:1,createdAt:admin.firestore.FieldValue.serverTimestamp(),updatedAt:admin.firestore.FieldValue.serverTimestamp(),createdBy:'emulator',updatedBy:'emulator'};
  const authIdentityId=buildAuthIdentityId('firebase',adminUid);
  batch.create(db.doc('authIdentities/'+authIdentityId),{...audit,authIdentityId,personId:adminId,provider:'firebase',providerSubject:adminUid,status:'active'});
  const roleAssignmentId=buildRoleAssignmentId({personId:adminId,role:'admin',scopeType:'global',scopeId:null});
  batch.create(db.doc('roleAssignments/'+roleAssignmentId),{...audit,roleAssignmentId,personId:adminId,role:'admin',scopeType:'global',scopeId:null,status:'active'});
  for(const id of [adminId,guardianId])batch.create(db.doc('people/'+id),{...audit,personId:id,kind:'adult',status:'active',displayName:'Synthetic adult'});
  for(const personId of learners){
   batch.create(db.doc('people/'+personId),{...audit,personId,kind:'learner',status:'active',displayName:'Synthetic learner'});
   batch.create(db.doc('learnerProfiles/'+personId),{...audit,personId,learnerProfileId:personId,status:'active'});
   const guardianRelationshipId=buildGuardianRelationshipId({guardianPersonId:guardianId,learnerPersonId:personId,relationshipType:'parent'});
   batch.create(db.doc('guardianRelationships/'+guardianRelationshipId),{...audit,guardianRelationshipId,guardianPersonId:guardianId,learnerPersonId:personId,relationshipType:'parent',status:'active',isPrimary:true});
  }
  await batch.commit();
  const centreCode='C-'+suffix.toUpperCase();
  const {organisationId}=await centre.create(adminUid,{centreCode,name:'Synthetic number test'});
  const prefix='TS-'+centreCode+'-',yearId='2026-27',sectionId='NUR-A';
  const year={organisationId,yearId,label:'2026-27',startDate:'2026-06-01',endDate:'2027-03-31'};
  const section={organisationId,yearId,sectionId,className:'Nursery',sectionName:'A'};
  await sis.createYear(adminUid,year);await sis.createSection(adminUid,section);
  const approvals=learners.map((learnerPersonId,i)=>({organisationId,yearId,sectionId,learnerPersonId,guardianPersonId:guardianId,relationshipType:'parent',admissionDate:'2026-12-04',approvalId:'A-'+i}));
  for(const a of approvals)await sis.approveAdmission(adminUid,a);
  const results=await Promise.all(approvals.map(a=>sis.completeAdmission(adminUid,{organisationId,approvalId:a.approvalId})));
  assert.deepEqual(results.map(r=>r.admissionNumber).sort(),[prefix+'0001',prefix+'0002']);
  const root='ownedSchoolCentres/'+organisationId;
  assert.equal((await db.doc(root+'/admissionCounters/student').get()).data().lastSequence,2);
  for(const r of results){
   assert.equal((await db.doc(root+'/learnerAdmissionNumbers/'+r.learnerPersonId).get()).data().admissionNumber,r.admissionNumber);
   assert.equal((await db.doc(root+'/admissionNumbers/'+r.admissionNumber).get()).data().learnerPersonId,r.learnerPersonId);
  }
  // Real Firestore fee report reads a saved assessment and an unassessed sibling.
  const fees=ownedSchoolFeeService(db),feeScope={organisationId,yearId},studentScope={...feeScope,learnerPersonId:learners[0]};
  // Health edits use the same transactional revision as contact and guardian edits.
  const health={bloodGroup:'O+',allergyStatus:'reported',allergyDetails:'Synthetic allergy'};
  const updates=await Promise.allSettled([1,2].map(()=>sis.updateHealth(adminUid,{...studentScope,expectedRevision:0,health,healthPermissionConfirmed:true})));
  assert.equal(updates.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(updates.find(r=>r.status==='rejected').reason.code,'failed-precondition');
  assert.deepEqual((await sis.readProfile(adminUid,studentScope)).details.health,health);
  await sis.updateProfile(adminUid,{...studentScope,expectedRevision:1,preferredLanguage:'English',emergencyContact:null,contactPermissionConfirmed:true});
  assert.deepEqual((await sis.readProfile(adminUid,studentScope)).details.health,health);
  assert.equal((await sis.readProfile(adminUid,{...studentScope,learnerPersonId:learners[1]})).details.health.allergyStatus,'unknown');
  await fees.create(adminUid,{...feeScope,sectionId,planId:'FEE-V1',label:'Synthetic fees',items:[{itemId:'F-01',kind:'tuition',label:'Tuition',dueDate:'2026-12-04',amountPaise:60000},{itemId:'F-02',kind:'admission',label:'Admission',dueDate:'2026-12-04',amountPaise:40000}]});
  await fees.assign(adminUid,{...studentScope,planId:'FEE-V1',reviewConfirmed:true});
  const report=await fees.report(adminUid,{...feeScope,afterId:null});
  assert.equal(report.students.length,2);assert.equal(report.nextCursor,null);
  assert.equal(report.students.find(s=>s.learnerPersonId===learners[0]).fees.balancePaise,100000);
  assert.equal(report.students.find(s=>s.learnerPersonId===learners[1]).fees,null);
  const summary=await fees.summary(adminUid,feeScope);
  assert.equal(summary.registrationCount,2);assert.equal(summary.assessedCount,1);assert.equal(summary.unassessedCount,1);
  assert.equal(summary.totals.totalPaise,100000);assert.equal(summary.totals.balancePaise,100000);
  const allocated={...studentScope,operationId:'ALLOC-01',kind:'payment',allocations:[{itemId:'F-01',amountPaise:20000},{itemId:'F-02',amountPaise:10000}],receivedDate:'2026-12-04',method:'upi',reference:'UPI-'+suffix.toUpperCase(),reviewConfirmed:true};
  const [first,retry]=await Promise.all([fees.post(adminUid,allocated),fees.post(adminUid,allocated)]);
  assert.equal(first.entry.receiptNumber,retry.entry.receiptNumber);assert.equal(Number(first.changed)+Number(retry.changed),1);
  const allocatedLedger=await fees.ledger(adminUid,studentScope,true);assert.equal(allocatedLedger.revision,1);assert.equal(allocatedLedger.paidPaise,30000);assert.equal(allocatedLedger.balancePaise,70000);
  await assert.rejects(fees.ledger(adminUid,studentScope,false),{code:'failed-precondition'});
  await assert.rejects(fees.receipt(adminUid,{...studentScope,operationId:allocated.operationId},false),{code:'failed-precondition'});
  const consolidated=await fees.receipt(adminUid,{...studentScope,operationId:allocated.operationId},true);assert.equal(consolidated.allocationItems.length,2);
  await fees.reverse(adminUid,{...studentScope,operationId:'REV-01',originalOperationId:allocated.operationId,reason:'Synthetic correction',reviewConfirmed:true},true);
  assert.equal((await fees.summary(adminUid,feeScope)).totals.balancePaise,100000);
  const newPayment={...allocated,operationId:'ALLOC-02',reference:'UPI2-'+suffix.toUpperCase()};
  await fees.post(adminUid,newPayment,true,true,true);
  const refund={...studentScope,operationId:'REF-01',originalOperationId:newPayment.operationId,allocations:[{itemId:'F-01',amountPaise:10000}],refundedDate:'2026-12-04',method:'upi',reference:'REF-'+suffix.toUpperCase(),reason:'Synthetic completed refund',reviewConfirmed:true};
  const refunds=await Promise.all([fees.refund(adminUid,refund),fees.refund(adminUid,refund)]);
  assert.equal(refunds.filter(r=>r.changed).length,1);
  const refundSummary=await fees.summary(adminUid,feeScope,true,true);
  assert.equal(refundSummary.totals.grossValidCollectionsPaise,30000);assert.equal(refundSummary.totals.refundedPaise,10000);assert.equal(refundSummary.totals.paidPaise,20000);assert.equal(refundSummary.totals.balancePaise,80000);
  await assert.rejects(fees.summary(adminUid,feeScope,true,false),{code:'failed-precondition'});
  const refundedReceipt=await fees.receipt(adminUid,{...studentScope,operationId:newPayment.operationId},true,true,true);assert.equal(refundedReceipt.refundedPaise,10000);assert.equal(refundedReceipt.netRetainedPaise,20000);
  const parentUid='parent-num-'+suffix,parentAuthId=buildAuthIdentityId('firebase',parentUid),parentRoleId=buildRoleAssignmentId({personId:guardianId,role:'parent',scopeType:'global',scopeId:null});
  await db.doc('authIdentities/'+parentAuthId).create({schemaVersion:1,authIdentityId:parentAuthId,provider:'firebase',providerSubject:parentUid,personId:guardianId,status:'active'});
  await db.doc('users/'+parentUid).create({uid:parentUid,canonicalPersonId:guardianId,role:'parent',status:'active'});
  await db.doc('roleAssignments/'+parentRoleId).create({schemaVersion:1,roleAssignmentId:parentRoleId,personId:guardianId,role:'parent',scopeType:'global',scopeId:null,status:'active'});
  const parents=ownedSchoolParentService(db),grant={...studentScope,guardianPersonId:guardianId,relationshipType:'parent',active:true,reviewConfirmed:true};
  assert.deepEqual(await parents.list(parentUid),{children:[]});
  await parents.set(adminUid,grant);
  assert.equal((await parents.list(parentUid)).children.length,1);
  assert.equal((await parents.child(parentUid,studentScope)).child.learnerPersonId,learners[0]);
  await assert.rejects(parents.child(parentUid,{...studentScope,learnerPersonId:learners[1]}),{code:'permission-denied'});
  const parentFees=await parents.fees(parentUid,studentScope);assert.equal(parentFees.statement.refundedPaise,10000);assert.equal(parentFees.statement.balancePaise,80000);
  const parentReceipt=await parents.receipt(parentUid,{...studentScope,operationId:newPayment.operationId});assert.equal(parentReceipt.payment.netRetainedPaise,20000);assert.equal(parentReceipt.allocations.length,2);
  await assert.rejects(parents.fees(parentUid,{...studentScope,learnerPersonId:learners[1]}),{code:'permission-denied'});
  const schoolDay=(await parents.child(parentUid,studentScope)).asOf,month=schoolDay.slice(0,7);
  const attendance=ownedSchoolAttendanceService(db);
  await attendance.save(adminUid,{...feeScope,sectionId,mode:'management',day:schoolDay,changes:[{learnerPersonId:learners[0],status:'present',expectedRevision:0},{learnerPersonId:learners[1],status:'absent',expectedRevision:0}],correctionReason:null});
  const parentAttendance=await parents.attendance(parentUid,{...studentScope,month});
  assert.equal(parentAttendance.present,1);assert.equal(parentAttendance.absent,0);
  assert.deepEqual(parentAttendance.days.find(d=>d.day===schoolDay),{day:schoolDay,status:'present'});
  await assert.rejects(parents.attendance(parentUid,{...studentScope,learnerPersonId:learners[1],month}),{code:'permission-denied'});
  await parents.set(adminUid,{...grant,active:false});
  await assert.rejects(parents.attendance(parentUid,{...studentScope,month}),{code:'permission-denied'});
  await assert.rejects(parents.receipt(parentUid,{...studentScope,operationId:newPayment.operationId}),{code:'permission-denied'});
  assert.deepEqual(await parents.list(parentUid),{children:[]});
  const next='2027-28';
  await sis.createYear(adminUid,{...year,yearId:next,label:next,startDate:'2027-06-01',endDate:'2028-03-31'});
  await sis.createSection(adminUid,{...section,yearId:next});
  await sis.approveAdmission(adminUid,{...approvals[0],yearId:next,approvalId:'RETURN-A',admissionDate:'2027-06-01'});
  const returning=await sis.completeAdmission(adminUid,{organisationId,approvalId:'RETURN-A'});
  assert.equal(returning.admissionNumber,results[0].admissionNumber);
  assert.equal((await db.doc(root+'/admissionCounters/student').get()).data().lastSequence,2);
 }finally{await app.delete();}
});

test('real isolated Firestore enquiry persistence, concurrent replay, sibling separation and school isolation',async()=>{
 const suffix=randomUUID().replace(/-/g,'').slice(0,12),app=admin.initializeApp({projectId},'sms-enquiry-'+suffix);
 const db=app.firestore(),centre=ownedCentreService(db),enquiry=ownedSchoolEnquiryService(db);
 const adminUid='enquiry-admin-'+suffix,headUid='enquiry-head-'+suffix,adminId='enquiry-admin-person-'+suffix,headId='enquiry-head-person-'+suffix;
 const mapping=db.doc('ownedSchoolPublicCampusMappings/dundigal');
 try{
  const batch=db.batch(),audit={schemaVersion:1,createdAt:admin.firestore.FieldValue.serverTimestamp(),updatedAt:admin.firestore.FieldValue.serverTimestamp(),createdBy:'emulator',updatedBy:'emulator'};
  for(const [uid,p] of [[adminUid,adminId],[headUid,headId]]){
   const authIdentityId=buildAuthIdentityId('firebase',uid);
   batch.create(db.doc('authIdentities/'+authIdentityId),{...audit,authIdentityId,provider:'firebase',providerSubject:uid,personId:p,status:'active'});
   batch.create(db.doc('people/'+p),{...audit,personId:p,kind:'adult',status:'active',displayName:'Synthetic '+uid});
  }
  const roleAssignmentId=buildRoleAssignmentId({personId:adminId,role:'admin',scopeType:'global',scopeId:null});
  batch.create(db.doc('roleAssignments/'+roleAssignmentId),{...audit,roleAssignmentId,personId:adminId,role:'admin',scopeType:'global',scopeId:null,status:'active'});await batch.commit();
  const a=await centre.create(adminUid,{centreCode:'EQ-'+suffix.toUpperCase(),name:'Synthetic enquiry campus'});
  const b=await centre.create(adminUid,{centreCode:'QB-'+suffix.toUpperCase(),name:'Synthetic other school'});
  await centre.setHead(adminUid,{organisationId:a.organisationId,targetUid:headUid,active:true});
  const input={requestId:randomUUID(),campusSlug:'dundigal',parentName:'Synthetic Parent',childName:'Synthetic Child',phone:'+919876543210',programmeInterest:'pre-k',intent:'admissions',contactPermission:true,sourcePath:'/schools/dundigal/admissions'};
  const secret='isolated-emulator-secret-not-production-123456';
  assert.equal((await mapping.get()).exists,false);
  await assert.rejects(enquiry.submit(input,secret,'192.0.2.1'),{code:'failed-precondition'});
  await mapping.create({schemaVersion:1,campusSlug:'dundigal',organisationId:a.organisationId,identityReconciled:true,enabled:true,programmeInterests:['pre-k','k1','k2','daycare','not-sure']});
  const [one,two]=await Promise.all([enquiry.submit(input,secret,'192.0.2.1'),enquiry.submit(input,secret,'192.0.2.1')]);assert.deepEqual(one,two);
  const sibling=await enquiry.submit({...input,requestId:randomUUID(),childName:'Synthetic Sibling'},secret,'192.0.2.1');assert.notEqual(sibling.enquiryId,one.enquiryId);
  const path='ownedSchoolCentres/'+a.organisationId+'/enquiries';
  assert.equal((await db.collection(path).get()).size,2);
  const record=(await db.doc(path+'/'+one.enquiryId).get()).data();assert.equal(record.status,'new');assert(record.createdAt);assert.equal('schoolEnquiryExpiresAt' in record,false);assert.equal('expiresMs' in record,false);
  // Unauthenticated client REST requests exercise the emulator's security rules, not the Admin SDK.
  const rest='http://'+host+'/v1/projects/'+projectId+'/databases/(default)/documents/';
  for(const target of [path+'/'+one.enquiryId,'ownedSchoolPublicCampusMappings/dundigal']){
   const read=await fetch(rest+target);assert.equal(read.status,403);
   const write=await fetch(rest+target,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{status:{stringValue:'forged'}}})});assert.equal(write.status,403);
  }
  const filters={organisationId:a.organisationId,afterId:null,status:'all',programme:'all',search:''};
  assert.equal((await enquiry.list(headUid,filters)).newCount,2);
  await assert.rejects(enquiry.list(headUid,{...filters,organisationId:b.organisationId}),{code:'permission-denied'});
  await enquiry.update(adminUid,{organisationId:a.organisationId,enquiryId:one.enquiryId,expectedRevision:0,status:'contacted',assignedPersonId:headId,followUpDate:null,eventKind:'call',note:'Synthetic call'});
  assert.equal((await enquiry.list(adminUid,filters)).newCount,1);
  await enquiry.erase(adminUid,{organisationId:a.organisationId,enquiryId:one.enquiryId,expectedRevision:1,confirmErasure:true});
  assert.equal((await db.doc(path+'/'+one.enquiryId).get()).exists,false);
  // Exercise real indexed pagination, including timestamps that tie and deletion of the cursor record.
  for(let i=0;i<26;i++)await enquiry.submit({...input,requestId:randomUUID(),phone:'+91987654'+String(5000+i),childName:'Synthetic Page '+i},secret,'192.0.2.'+(i+10));
  const first=await enquiry.list(headUid,filters);assert.equal(first.newCount,27);assert.equal(first.enquiries.length,25);assert(first.nextCursor);
  const expected=(await db.collection(path).get()).docs.map(d=>({id:d.id,key:d.data().inboxOrderKey})).sort((a,b)=>a.key.localeCompare(b.key)).map(r=>r.id);
  assert.deepEqual(first.enquiries.map(e=>e.enquiryId),expected.slice(0,25));
  await enquiry.erase(adminUid,{organisationId:a.organisationId,enquiryId:first.nextCursor,expectedRevision:0,confirmErasure:true});
  const next=await enquiry.list(headUid,{...filters,afterId:first.nextCursor});assert.equal(next.newCount,26);assert.deepEqual(next.enquiries.map(e=>e.enquiryId),expected.slice(25));assert.equal(next.nextCursor,null);
 }finally{await mapping.delete();await app.delete();}
});

