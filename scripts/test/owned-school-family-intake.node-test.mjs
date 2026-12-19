import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFamilyProfile,saveFamilyProfile,missingFamilyFields,familyPath} from '../../functions/src/schoolOS/ownedSchool/familyIntake.ts';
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
