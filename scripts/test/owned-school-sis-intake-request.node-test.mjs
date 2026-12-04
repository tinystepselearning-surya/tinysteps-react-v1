import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSisIntakeRequest} from '../../functions/src/schoolOS/ownedSchool/sisIntakeRequest.ts';
const scope={organisationId:'owned-school-ts01',yearId:'2026-27'};
const intake={...scope,action:'submit',intakeId:'INT-001',sectionId:'NUR-A',admissionDate:'2026-12-04',learnerName:'Learner',guardianName:'Guardian',guardianEmail:'guardian@example.test',contactPermissionConfirmed:true};
const approve={...scope,action:'approve',intakeId:'INT-001',learnerPersonId:'learner',guardianPersonId:'guardian',relationshipType:'parent',reviewConfirmed:true};
test('intake parser accepts exact requests and normalizes contact fields',()=>{
 assert.deepEqual(parseSisIntakeRequest({...intake,guardianEmail:' Guardian@Example.Test ',learnerName:' Learner '}),intake);
 for(const value of [approve,{...scope,action:'list',afterId:null},{...scope,action:'list',afterId:'INT-001'},{...scope,action:'cancel',intakeId:'INT-001'}])assert.deepEqual(parseSisIntakeRequest(value),value);
});
test('intake parser rejects injected authority, arbitrary canonical identity fields and placement overrides',()=>{
 for(const value of [null,[],{...intake,callerUid:'admin'},{...intake,learnerPersonId:'child'},{...approve,sectionId:'OTHER'},{...approve,approvalId:'OTHER'},{...approve,admissionNumber:'TS-C1-0001'},{...approve,role:'admin'},{...scope,action:'list',afterId:'../bad'},{...intake,organisationId:'schools/legacy'}])assert.equal(parseSisIntakeRequest(value),null);
});
test('intake parser requires confirmation and valid identity, date and contact fields',()=>{
 for(const value of [{...intake,contactPermissionConfirmed:false},{...intake,guardianEmail:'invalid'},{...intake,learnerName:' '},{...intake,guardianName:'x'.repeat(121)},{...intake,admissionDate:'2026-02-30'},{...approve,reviewConfirmed:false},{...approve,learnerPersonId:'guardian'},{...approve,relationshipType:'other'}])assert.equal(parseSisIntakeRequest(value),null);
});
