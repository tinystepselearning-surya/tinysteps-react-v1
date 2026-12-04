import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFeeRequest} from '../../functions/src/schoolOS/ownedSchool/feeRequest.ts';
const scope={organisationId:'owned-school-c1',yearId:'2026-27'};
const item={itemId:'F-01',label:'Admission',kind:'admission',dueDate:'2026-12-04',amountPaise:100000};
const create={...scope,action:'create',planId:'PRE-K-V1',sectionId:'PRE-K-A',label:'Approved structure',items:[item]};
const assign={...scope,action:'assign',learnerPersonId:'child',planId:'PRE-K-V1',reviewConfirmed:true};
test('school fee parser accepts precise approved structure and assessment contracts',()=>{
 for(const input of [{...scope,action:'list'},create,assign,{...scope,action:'read',learnerPersonId:'child'}])assert.deepEqual(parseFeeRequest(input),input);
});
test('school fee parser rejects forged roles, client totals, negative amounts and malformed fee items',()=>{
 for(const input of [{...create,totalPaise:100000},{...create,role:'admin'},{...create,items:[{...item,amountPaise:-1}]},{...create,items:[{...item,amountPaise:1.5}]},{...create,items:[item,item]},{...create,items:[{...item,dueDate:'2026-02-30'}]},{...create,items:[{...item,discountPaise:100}]},{...assign,reviewConfirmed:false},{...assign,learnerPersonId:'../bad'},{...assign,admissionNumber:'TS-C1-0001'}])assert.equal(parseFeeRequest(input),null);
});
