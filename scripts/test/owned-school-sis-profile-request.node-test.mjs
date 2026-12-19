import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSisProfileRequest} from '../../functions/src/schoolOS/ownedSchool/sisProfileRequest.ts';
const scope={organisationId:'owned-school-ts01',yearId:'2026-27',learnerPersonId:'child'};
const update={...scope,action:'update',expectedRevision:0,preferredLanguage:'Telugu',emergencyContact:{name:'Contact',phone:'+919876543210',relationship:'Aunt'},contactPermissionConfirmed:true};
const nominate={...scope,action:'nominate',expectedRevision:0,contactGuardian:{guardianPersonId:'guardian',relationshipType:'parent'},reviewConfirmed:true};
const health={...scope,action:'update-health',expectedRevision:0,health:{bloodGroup:'O+',allergyStatus:'reported',allergyDetails:'Peanuts'},healthPermissionConfirmed:true};
test('health parser accepts blood groups and explicit allergy states and normalizes details',()=>{
 for(const bloodGroup of [null,'A+','A-','B+','B-','AB+','AB-','O+','O-']){
  assert.deepEqual(parseSisProfileRequest({...health,health:{...health.health,bloodGroup}}),{...health,health:{...health.health,bloodGroup}});
 }
 for(const allergyStatus of ['unknown','none-reported'])assert.deepEqual(parseSisProfileRequest({...health,health:{bloodGroup:null,allergyStatus,allergyDetails:null}}),{...health,health:{bloodGroup:null,allergyStatus,allergyDetails:null}});
 assert.equal(parseSisProfileRequest({...health,health:{...health.health,allergyDetails:'  Peanuts  '}}).health.allergyDetails,'Peanuts');
});
test('health parser rejects injected fields, unreviewed writes and inconsistent or oversized health data',()=>{
 for(const fields of [{bloodGroup:'X+'},{bloodGroup:''},{allergyStatus:'none'},{allergyDetails:''},{allergyDetails:'x'.repeat(501)},{allergyDetails:'Peanuts\nOther'},{allergyStatus:'unknown'},{extra:'private'}])assert.equal(parseSisProfileRequest({...health,health:{...health.health,...fields}}),null);
 for(const input of [{...health,health:null},{...health,healthPermissionConfirmed:false},{...health,expectedRevision:-1},{...health,expectedRevision:Number.MAX_SAFE_INTEGER},{...health,role:'admin'},{...health,health:{bloodGroup:null,allergyStatus:'unknown'}},{...update,health:health.health},{...health,preferredLanguage:'English'}])assert.equal(parseSisProfileRequest(input),null);
});
test('profile parser accepts exact scope, contact update and nomination including removal',()=>{
 for(const value of [{...scope,action:'read'},update,nominate,{...update,preferredLanguage:null,emergencyContact:null},{...nominate,contactGuardian:null}])assert.deepEqual(parseSisProfileRequest(value),value);
});
test('profile parser rejects role injection, custody grants, arbitrary identity fields and malformed revisions',()=>{
 for(const value of [null,[],{...update,role:'admin'},{...update,displayName:'Other child'},{...update,expectedRevision:-1},{...update,expectedRevision:'0'},{...nominate,contactGuardian:{...nominate.contactGuardian,pickupAllowed:true}},{...nominate,contactGuardian:{...nominate.contactGuardian,guardianPersonId:'child'}},{...scope,action:'read',learnerPersonId:'../bad'}])assert.equal(parseSisProfileRequest(value),null);
});
test('profile parser requires permitted contact data and explicit review',()=>{
 for(const value of [{...update,contactPermissionConfirmed:false},{...update,preferredLanguage:' '},{...update,emergencyContact:{...update.emergencyContact,phone:'98765'}},{...update,emergencyContact:{...update.emergencyContact,name:' '}},{...nominate,reviewConfirmed:false},{...nominate,contactGuardian:{...nominate.contactGuardian,relationshipType:'other'}}])assert.equal(parseSisProfileRequest(value),null);
});

