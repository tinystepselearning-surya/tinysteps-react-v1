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

test('profile parser rejects unsafe revision boundaries and cross-action fields',()=>{
 for(const expectedRevision of [NaN,Infinity,0.5,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER+1])assert.equal(parseSisProfileRequest({...update,expectedRevision}),null);
 assert.equal(parseSisProfileRequest({...update,expectedRevision:Number.MAX_SAFE_INTEGER-1})?.expectedRevision,Number.MAX_SAFE_INTEGER-1);
 for(const value of [{...scope,action:'read',expectedRevision:0},{...update,contactGuardian:null},{...nominate,emergencyContact:null},{...update,guardianPersonId:'other'},{...update,emergencyContact:{...update.emergencyContact,primaryContact:true}}])assert.equal(parseSisProfileRequest(value),null);
});
test('profile parser normalizes permitted contact text and rejects malformed scope',()=>{
 assert.deepEqual(parseSisProfileRequest({...update,preferredLanguage:' Telugu ',emergencyContact:{...update.emergencyContact,name:' Contact ',relationship:' Aunt '}}),update);
 for(const patch of [{organisationId:'online-school-ts01'},{yearId:'2026/27'},{learnerPersonId:' child'},{learnerPersonId:'.'},{learnerPersonId:'child\u0000'},{learnerPersonId:'x'.repeat(129)}])assert.equal(parseSisProfileRequest({...update,...patch}),null);
 for(const phone of ['+0123456789','+1234567','+1234567890123456','+91 9876543210'])assert.equal(parseSisProfileRequest({...update,emergencyContact:{...update.emergencyContact,phone}}),null);
});
