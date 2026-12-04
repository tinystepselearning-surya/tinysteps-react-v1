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

const report={action:'day',organisationId:scope.organisationId,yearId:scope.yearId,day:'2026-12-04',sectionId:null,afterId:null};
const student={organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:'child'};
const correct={...student,action:'correct',day:'2026-12-04',status:'present',expectedRevision:1,reason:'Verified'};
test('historical report parser accepts exact read and correction payloads',()=>{
 for(const input of [report,{...student,action:'month',month:'2026-12'},{...student,action:'history',day:'2026-12-04'},correct])assert.deepEqual(parseAttendanceRequest(input),input);
});
test('historical request cannot inject teacher mode, unknown student fields, invalid month or revision zero',()=>{
 for(const input of [{...report,mode:'teacher'},{...report,afterId:'../bad'},{...student,action:'month',month:'2026-13'},{...correct,expectedRevision:0},{...correct,reason:''},{...correct,actorId:'admin'},{...correct,sectionId:'K2-A'}])assert.equal(parseAttendanceRequest(input),null);
});
