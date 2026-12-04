import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSisAdmissionRequest } from '../../functions/src/schoolOS/ownedSchool/sisAdmissionRequest.ts';

const organisationId='owned-school-ts01';
const approve={action:'approve',organisationId,yearId:'2026-27',sectionId:'NUR-A',learnerPersonId:'learner1',guardianPersonId:'guardian1',relationshipType:'parent',admissionDate:'2026-12-04',approvalId:'APP-01',admissionNumber:'TS-001'};
const complete={action:'complete',organisationId,approvalId:'APP-01'};
const withdraw={action:'withdraw',organisationId,yearId:'2026-27',learnerPersonId:'learner1',expectedRevision:0,effectiveDate:'2026-12-04',reason:'Reviewed withdrawal'};
const transfer={...withdraw,action:'transfer',targetSectionId:'NUR-B'};
test('accepts exactly reviewed approval, completion, revocation and school lifecycle shapes',()=>{
  for(const input of [approve,complete,{...complete,action:'revoke'},withdraw,transfer]) assert.deepEqual(parseSisAdmissionRequest(input),input);
  assert.deepEqual(parseSisAdmissionRequest({...transfer,reason:' Reviewed withdrawal '}),transfer);
});
test('rejects caller or relationship evidence injection and unapproved identity operations',()=>{
  for(const input of [null,[],{...approve,uid:'admin'},{...complete,learnerPersonId:'other'},{...complete,role:'admin'},{...withdraw,guardianPersonId:'other'},{...withdraw,targetSectionId:'NUR-B'},{...approve,action:'createPerson'},{...complete,organisationId:'schools/partner'}]) assert.equal(parseSisAdmissionRequest(input),null);
});
test('rejects missing or invalid approval and guardian details',()=>{
  for(const input of [{...approve,guardianPersonId:'learner1'},{...approve,learnerPersonId:'../bad'},{...approve,guardianPersonId:''},{...approve,relationshipType:'other'},{...approve,sectionId:'../bad'},{...approve,admissionNumber:'lowercase'},{...approve,admissionDate:'2026-02-30'},{...complete,approvalId:''}]) assert.equal(parseSisAdmissionRequest(input),null);
});
test('rejects invalid lifecycle revisions, dates, target sections and empty reasons',()=>{
  for(const input of [{...withdraw,expectedRevision:-1},{...withdraw,expectedRevision:1.5},{...withdraw,expectedRevision:'0'},{...withdraw,expectedRevision:Number.MAX_SAFE_INTEGER},{...withdraw,effectiveDate:'2026-13-01'},{...withdraw,reason:' '},{...transfer,targetSectionId:''},{...transfer,targetSectionId:'../bad'},{...withdraw,reason:'x'.repeat(121)}]) assert.equal(parseSisAdmissionRequest(input),null);
});
