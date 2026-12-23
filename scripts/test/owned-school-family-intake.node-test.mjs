import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFamilyProfile,saveFamilyProfile,missingFamilyFields,familyPath,linkFamilyAdmission} from '../../functions/src/schoolOS/ownedSchool/familyIntake.ts';
const profile=()=>({studentName:'Synthetic child',ageYears:null,dateOfBirth:null,father:{name:'Synthetic father',email:null,phones:['+919000000001']},mother:{name:'Synthetic mother',email:null,phones:['+919000000002','+919000000003']},unassignedPhones:['+919000000004'],primaryContactRole:null,primaryPhone:null});
test('incomplete contacts and every source number are preserved without primary inference',()=>{
  assert.deepEqual(parseFamilyProfile(profile()),profile());
  assert.deepEqual(missingFamilyFields(profile()),['Age or date of birth','Primary contact person','Primary phone']);
  const p=profile();p.father.name=null;p.mother.name=null;
  assert.equal(parseFamilyProfile(p).ageYears,null);
});
test('primary phone must belong to the selected named parent',()=>{
  const p=profile();p.primaryContactRole='mother';p.primaryPhone=p.mother.phones[1];
  assert.equal(parseFamilyProfile(p).primaryPhone,'+919000000003');
  p.primaryPhone=p.father.phones[0];assert.throws(()=>parseFamilyProfile(p));
  p.primaryPhone=null;p.mother.name=null;assert.throws(()=>parseFamilyProfile(p));
});
test('profile rejects injected identities, malformed contacts, dates, age and duplicates',()=>{
  for(const change of [p=>p.uid='admin',p=>p.father.uid='admin',p=>p.ageYears=2.5,p=>p.ageYears=-1,p=>p.dateOfBirth='2026-02-30',p=>p.dateOfBirth='yesterday',p=>p.father.email='broken',p=>p.mother.phones.push(p.mother.phones[0]),p=>p.father.phones=['9000000001']]){
    const p=profile();change(p);assert.throws(()=>parseFamilyProfile(p));
  }
});
test('scoped record paths reject traversal and school partnership identifiers',()=>{
  assert.equal(familyPath('owned-school-c01','SOURCE-001'),'ownedSchoolCentres/owned-school-c01/familyIntakes/SOURCE-001');
  for(const args of [['other','SOURCE-001'],['owned-school-c01','../parent'],['owned-school-c01/../../users','SOURCE-001']])assert.throws(()=>familyPath(...args));
});
test('stale concurrent edit fails without any writes; save never changes linked parent authority',async()=>{
  const writes=[],old={schemaVersion:1,organisationId:'owned-school-c01',intakeId:'SOURCE-001',classLabel:'Nursery',sourceNotes:'',sourceFingerprint:'synthetic',revision:3,profile:profile(),linkedParents:{father:{uid:'parent',personId:'adult'},mother:null}};
  const tx={get:async()=>old,update:(...args)=>writes.push(args),create:()=>{throw Error('Unexpected identity write');},timestamp:()=>123};
  await assert.rejects(saveFamilyProfile(tx,'actor','owned-school-c01','SOURCE-001',2,profile()),{code:'failed-precondition'});assert.equal(writes.length,0);
  const edited=profile();edited.ageYears=3;
  await saveFamilyProfile(tx,'actor','owned-school-c01','SOURCE-001',3,edited);
  assert.equal(writes.length,1);assert.equal(writes[0][1].revision,4);
  assert.deepEqual(Object.keys(writes[0][1]).sort(),['profile','revision','updatedAt','updatedBy']);
});

const org='owned-school-c01',root='ownedSchoolCentres/'+org,source='SOURCE-001',approvalId='APPROVAL-001',learner='learner-1',guardian='adult-1',number='TS-C01-0001',year='YEAR-2026';
function linkFixture(){
 const p=profile();p.primaryContactRole='father';p.primaryPhone=p.father.phones[0];p.father.email='synthetic@example.test';
 const path=familyPath(org,source),claimPath=root+'/familyIntakeLearnerClaims/'+learner;
 const record={schemaVersion:1,organisationId:org,intakeId:source,classLabel:'Nursery',sourceNotes:'',sourceFingerprint:'synthetic',revision:3,profile:p,linkedParents:{father:{uid:'parent-1',personId:guardian},mother:null}};
 const link={learnerPersonId:learner,guardianPersonId:guardian,yearId:year,approvalId,admissionNumber:number};
 const numberRecord={schemaVersion:1,organisationId:org,learnerPersonId:learner,admissionNumber:number};
 const docs=new Map([
  [path,record],
  [root+'/admissionApprovals/'+approvalId,{schemaVersion:1,organisationId:org,...link,status:'consumed',relationshipType:'parent'}],
  ['people/'+guardian,{schemaVersion:1,personId:guardian,kind:'adult',status:'active'}],
  ['people/'+guardian+'/schoolFamilyIntakeAccess/'+org+'--'+source,{schemaVersion:1,personId:guardian,uid:'parent-1',organisationId:org,intakeId:source,status:'active'}],
  ['people/'+learner,{schemaVersion:1,personId:learner,kind:'learner',status:'active',displayName:p.studentName}],
  ['learnerProfiles/'+learner,{schemaVersion:1,personId:learner,learnerProfileId:learner,status:'active'}],
  ['guardianRelationships/relationship-1',{schemaVersion:1,guardianRelationshipId:'relationship-1',guardianPersonId:guardian,learnerPersonId:learner,status:'active',relationshipType:'parent'}],
  [root+'/academicYears/'+year+'/yearRegistrations/'+learner,{...numberRecord,yearId:year,admissionApprovalId:approvalId,status:'registered'}],
  [root+'/learnerAdmissionNumbers/'+learner,numberRecord],
  [root+'/admissionNumbers/'+number,numberRecord]
 ]);
 const writes=[];
 const tx={get:async p=>docs.get(p)??null,create:(p,d)=>{assert.equal(docs.has(p),false);writes.push(p);docs.set(p,d);},update:(p,d)=>{writes.push(p);docs.set(p,{...docs.get(p),...d});},timestamp:()=>123};
 return {docs,writes,path,claimPath,link,run:(revision=3)=>linkFamilyAdmission(tx,'admin',org,source,revision,approvalId,()=> 'relationship-1',async()=>guardian)};
}
test('verified canonical admission links only the draft and its unique learner claim; retry is idempotent',async()=>{
 const f=linkFixture();
 assert.deepEqual(await f.run(),f.link);
 assert.deepEqual(f.writes,[f.claimPath,f.path]);
 assert.equal(f.docs.get(f.path).revision,4);
 assert.deepEqual(f.docs.get(f.path).canonicalAdmission,f.link);
 assert.deepEqual(await f.run(4),f.link);assert.equal(f.writes.length,2);
 await assert.rejects(f.run(3),{code:'failed-precondition'});
});
test('link rejects unconsumed approvals, wrong sibling, revoked grants, missing canonical relationship and duplicate claims with zero writes',async()=>{
 for(const mutate of [
  f=>f.docs.get(root+'/admissionApprovals/'+approvalId).status='approved',
  f=>f.docs.get('people/'+learner).displayName='Different sibling',
  f=>f.docs.get('people/'+guardian+'/schoolFamilyIntakeAccess/'+org+'--'+source).status='revoked',
  f=>f.docs.delete('guardianRelationships/relationship-1'),
  f=>f.docs.delete(root+'/learnerAdmissionNumbers/'+learner),
  f=>f.docs.get(root+'/academicYears/'+year+'/yearRegistrations/'+learner).status='withdrawn',
  f=>f.docs.get(f.path).linkedParents.father.personId='wrong-parent',
  f=>f.docs.set(f.claimPath,{intakeId:'OTHER-SOURCE'})
 ]){
  const f=linkFixture();mutate(f);
  await assert.rejects(f.run(),{code:'failed-precondition'});assert.equal(f.writes.length,0);
 }
});
