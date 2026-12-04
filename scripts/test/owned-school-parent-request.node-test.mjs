import test from 'node:test';import assert from 'node:assert/strict';import {parseParentRequest} from '../../functions/src/schoolOS/ownedSchool/parentRequest.ts';
const scope={organisationId:'owned-school-c1',yearId:'2026-27',learnerPersonId:'child'};
test('parent discovery derives identity from session only',()=>{assert.deepEqual(parseParentRequest({action:'list'}),{action:'list'});for(const r of [{action:'list',uid:'parent'},{action:'list',...scope},{action:'child',...scope,role:'admin'}])assert.equal(parseParentRequest(r),null);});
test('parent grants require exact scope and review',()=>{const r={action:'set',...scope,guardianPersonId:'guardian',relationshipType:'parent',active:true,reviewConfirmed:true};assert.deepEqual(parseParentRequest(r),r);for(const v of [{...r,reviewConfirmed:false},{...r,guardianPersonId:'../bad'},{...r,actorUid:'admin'}])assert.equal(parseParentRequest(v),null);});

test('parent attendance accepts only the child scope and valid month, never staff or guardian overrides',()=>{
 const input={action:'attendance',...scope,month:'2026-12'};assert.deepEqual(parseParentRequest(input),input);
 for(const raw of [{...input,month:'2026-13'},{...input,month:'2026-2'},{...input,guardianPersonId:'guardian'},{...input,role:'admin'},{...input,day:'2026-12-04'}])assert.equal(parseParentRequest(raw),null);
});

test('parent finance reads accept only scoped statement or receipt requests',()=>{
 const fee={action:'fees',...scope},receipt={action:'receipt',...scope,operationId:'PAY-01'};
 assert.deepEqual(parseParentRequest(fee),fee);assert.deepEqual(parseParentRequest(receipt),receipt);
 for(const r of [{...fee,guardianPersonId:'guardian'},{...receipt,operationId:'../bad'},{...receipt,role:'admin'},{...receipt,amountPaise:1},{...fee,operationId:'PAY-01'}])assert.equal(parseParentRequest(r),null);
});
