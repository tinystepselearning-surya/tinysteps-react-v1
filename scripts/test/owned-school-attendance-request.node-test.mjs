import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAttendanceRequest} from '../../functions/src/schoolOS/ownedSchool/attendanceRequest.ts';
const scope={organisationId:'owned-school-c1',yearId:'2026-27',sectionId:'PRE-K-A',mode:'teacher'};
const save={...scope,action:'save',day:'2026-12-04',changes:[{learnerPersonId:'child',status:'present',expectedRevision:0}],correctionReason:null};
test('attendance parser accepts precise current-scope read and save contracts',()=>{
 for(const value of [{...scope,action:'read',afterId:null},save,{...save,mode:'management',correctionReason:'Reviewed'}])assert.deepEqual(parseAttendanceRequest(value),value);
});
test('attendance parser rejects forged actor, unknown statuses, duplicate marks and malformed dates or revisions',()=>{
 for(const value of [null,[],{...save,uid:'teacher'},{...save,day:'2026-02-30'},{...save,changes:[]},{...save,changes:Array(26).fill(save.changes[0])},{...save,changes:[save.changes[0],save.changes[0]]},{...save,changes:[{...save.changes[0],status:'unmarked'}]},{...save,changes:[{...save.changes[0],expectedRevision:-1}]},{...save,correctionReason:' '},{...scope,action:'read',afterId:'../bad'}])assert.equal(parseAttendanceRequest(value),null);
});
