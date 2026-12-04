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

const payment={...scope,action:'post',learnerPersonId:'child',operationId:'PAY-001',itemId:'F-01',amountPaise:10000,kind:'payment',method:'upi',reference:'UPI-12345',receivedDate:'2026-12-04',reviewConfirmed:true};
const concession={...scope,action:'post',learnerPersonId:'child',operationId:'CON-001',itemId:'F-01',amountPaise:1000,kind:'concession',reason:'Approved',reviewConfirmed:true};
test('accepts exact payment, concession and ledger requests',()=>{
 for(const input of [payment,concession,{...payment,method:'cash',reference:null},{...scope,action:'ledger',learnerPersonId:'child'}])assert.deepEqual(parseFeeRequest(input),input);
});
test('rejects caller-provided receipt or actor, fractional amounts, missing references and invalid dates',()=>{
 for(const input of [{...payment,receiptNumber:'TS-C1-R-000001'},{...payment,actorId:'admin'},{...payment,amountPaise:1.5},{...payment,reference:null},{...payment,method:'cash'},{...payment,receivedDate:'2026-02-30'},{...payment,operationId:'../bad'},{...concession,reason:''},{...concession,reviewConfirmed:false}])assert.equal(parseFeeRequest(input),null);
});

const reversal={...scope,action:'reverse',learnerPersonId:'child',operationId:'REV-001',originalOperationId:'PAY-001',reason:'Duplicate entry',reviewConfirmed:true};
const receipt={...scope,action:'receipt',learnerPersonId:'child',operationId:'PAY-001'};
test('accepts exact receipt and reversal requests',()=>{
 assert.deepEqual(parseFeeRequest(reversal),reversal);assert.deepEqual(parseFeeRequest(receipt),receipt);
});
test('receipt and reversal request rejects amount override, caller authority, missing confirmation, and self-reversal',()=>{
 for(const input of [{...reversal,amountPaise:1},{...reversal,role:'admin'},{...reversal,reviewConfirmed:false},{...reversal,reason:''},{...reversal,originalOperationId:'REV-001'},{...receipt,receiptNumber:'TS-C1-R-000001'},{...receipt,operationId:'../bad'}])assert.equal(parseFeeRequest(input),null);
});

test('fee report accepts only canonical centre/year and nullable safe cursor',()=>{
 for(const afterId of [null,'child-01']){const input={...scope,action:'report',afterId};assert.deepEqual(parseFeeRequest(input),input);}
 for(const input of [{...scope,action:'report'},{...scope,action:'report',afterId:'../bad'},{...scope,action:'report',afterId:null,role:'admin'},{...scope,action:'report',afterId:null,limit:500}])assert.equal(parseFeeRequest(input),null);
});

test('centre fee summary accepts only centre and academic year, not client amounts or filters',()=>{
 const input={...scope,action:'summary'};assert.deepEqual(parseFeeRequest(input),input);
 for(const extra of [{afterId:null},{role:'admin'},{paidPaise:0},{sectionId:'PRE-K-A'},{asOf:'2026-12-04'}])assert.equal(parseFeeRequest({...input,...extra}),null);
});

const allocate={...scope,action:'allocate-payment',learnerPersonId:'child',operationId:'ALLOC-01',kind:'payment',allocations:[{itemId:'F-01',amountPaise:100},{itemId:'F-02',amountPaise:200}],receivedDate:'2026-12-04',method:'upi',reference:'UPI-ABC123',reviewConfirmed:true};
test('allocated payments and allocation-aware versioned requests accept only exact contracts',()=>{
 for(const input of [allocate,{...payment,action:'post-v2'},{...receipt,action:'receipt-v2'},{...reversal,action:'reverse-v2'},{...scope,action:'ledger-v2',learnerPersonId:'child'}])assert.deepEqual(parseFeeRequest(input),input);
});
test('allocated request rejects duplicate items, client totals, invalid amount, extra fields and unconfirmed entry',()=>{
 for(const input of [{...allocate,totalPaise:300},{...allocate,reviewConfirmed:false},{...allocate,role:'admin'},{...allocate,reference:null},{...allocate,action:'post'},{...allocate,allocations:[allocate.allocations[0]]},{...allocate,allocations:[allocate.allocations[0],allocate.allocations[0]]},{...allocate,allocations:[{itemId:'F-01',amountPaise:100000000},allocate.allocations[1]]},{...allocate,allocations:[{itemId:'F-01',amountPaise:0.5},allocate.allocations[1]]}])assert.equal(parseFeeRequest(input),null);
});

test('historical opening API requires exact manual amounts and preview fingerprint for commit',()=>{
 const input={...scope,action:'opening-preview',learnerPersonId:'child',cutoffDate:'2026-12-03',sourceReference:'HANDOVER-001',items:[{itemId:'F-01',historicalPaidPaise:100,historicalConcessionPaise:0}],reviewConfirmed:true};
 assert.deepEqual(parseFeeRequest(input),input);
 const committed={...input,action:'opening-commit',fingerprint:'a'.repeat(64)};assert.deepEqual(parseFeeRequest(committed),committed);
 for(const invalid of [{...input,action:'opening-commit'},{...input,totalPaise:100},{...input,items:[{...input.items[0],historicalPaidPaise:-1}]},{...input,items:[input.items[0],input.items[0]]},{...input,reviewConfirmed:false}])assert.equal(parseFeeRequest(invalid),null);
});

test('refund-v4 parser accepts exact verified refund and rejects supplied totals or actor identity',()=>{
 const input={...scope,action:'refund-v4',learnerPersonId:'child',operationId:'REF-01',originalOperationId:'PAY-01',allocations:[{itemId:'F-01',amountPaise:100}],refundedDate:'2026-12-04',method:'upi',reference:'REF-ABC123',reason:'Verified refund',reviewConfirmed:true};
 assert.deepEqual(parseFeeRequest(input),input);
 for(const invalid of [{...input,amountPaise:100},{...input,role:'admin'},{...input,reference:null},{...input,reviewConfirmed:false},{...input,allocations:[]},{...input,allocations:[input.allocations[0],input.allocations[0]]},{...input,originalOperationId:'REF-01'}])assert.equal(parseFeeRequest(invalid),null);
});
