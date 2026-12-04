import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCentreAdminRequest} from '../../functions/src/schoolOS/ownedSchool/centreAdminRequest.ts';
const create={action:'create',centreCode:'TS01',name:'Tiny Steps School',inventoryReviewed:true};
const assign={action:'setHead',organisationId:'owned-school-ts01',targetUid:'firebase-uid',active:true};
test('centre creation requires a reviewed inventory and normalizes only the name',()=>{
  assert.deepEqual(parseCentreAdminRequest({...create,name:' Tiny Steps School '}),create);
  for(const value of [{...create,inventoryReviewed:false},{...create,inventoryReviewed:'true'},{...create,centreCode:'T'},{...create,centreCode:'../BAD'},{...create,name:' '},{...create,name:'x'.repeat(161)}])assert.equal(parseCentreAdminRequest(value),null);
});
test('assignment and revocation accept exact scoped requests for an existing Firebase UID',()=>{
  assert.deepEqual(parseCentreAdminRequest(assign),assign);
  assert.deepEqual(parseCentreAdminRequest({...assign,active:false}),{...assign,active:false});
  for(const value of [{...assign,active:'false'},{...assign,targetUid:''},{...assign,targetUid:'../bad'},{...assign,targetUid:' x '},{...assign,organisationId:'schools/legacy'},{...assign,organisationId:'owned-school-a'}])assert.equal(parseCentreAdminRequest(value),null);
});
test('centre admin requests reject injected actor, role, projection and unknown actions',()=>{
  for(const value of [null,[],{...create,callerUid:'admin'},{...assign,role:'admin'},{...assign,personId:'other'},{...assign,projectionSynced:true},{...create,action:'convert'}])assert.equal(parseCentreAdminRequest(value),null);
});
