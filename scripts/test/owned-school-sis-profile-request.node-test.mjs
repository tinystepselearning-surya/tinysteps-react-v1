import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSisProfileRequest} from '../../functions/src/schoolOS/ownedSchool/sisProfileRequest.ts';
const scope={organisationId:'owned-school-ts01',yearId:'2026-27',learnerPersonId:'child'};
const update={...scope,action:'update',expectedRevision:0,preferredLanguage:'Telugu',emergencyContact:{name:'Contact',phone:'+919876543210',relationship:'Aunt'},contactPermissionConfirmed:true};
const nominate={...scope,action:'nominate',expectedRevision:0,contactGuardian:{guardianPersonId:'guardian',relationshipType:'parent'},reviewConfirmed:true};
test('profile parser accepts exact scope, contact update and nomination including removal',()=>{
 for(const value of [{...scope,action:'read'},update,nominate,{...update,preferredLanguage:null,emergencyContact:null},{...nominate,contactGuardian:null}])assert.deepEqual(parseSisProfileRequest(value),value);
});
test('profile parser rejects role injection, custody grants, arbitrary identity fields and malformed revisions',()=>{
 for(const value of [null,[],{...update,role:'admin'},{...update,displayName:'Other child'},{...update,expectedRevision:-1},{...update,expectedRevision:'0'},{...nominate,contactGuardian:{...nominate.contactGuardian,pickupAllowed:true}},{...nominate,contactGuardian:{...nominate.contactGuardian,guardianPersonId:'child'}},{...scope,action:'read',learnerPersonId:'../bad'}])assert.equal(parseSisProfileRequest(value),null);
});
test('profile parser requires permitted contact data and explicit review',()=>{
 for(const value of [{...update,contactPermissionConfirmed:false},{...update,preferredLanguage:' '},{...update,emergencyContact:{...update.emergencyContact,phone:'98765'}},{...update,emergencyContact:{...update.emergencyContact,name:' '}},{...nominate,reviewConfirmed:false},{...nominate,contactGuardian:{...nominate.contactGuardian,relationshipType:'other'}}])assert.equal(parseSisProfileRequest(value),null);
});
