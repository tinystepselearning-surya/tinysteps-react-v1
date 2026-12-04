import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTeacherRequest} from '../../functions/src/schoolOS/ownedSchool/teacherRequest.ts';
const scope={organisationId:'owned-school-c1',yearId:'2026-27',sectionId:'PRE-K-A'};
const roster={action:'roster',...scope,afterId:null};
test('teacher workspace accepts only exact discovery and roster requests',()=>{
 for(const req of [{action:'centres'},{action:'years',organisationId:scope.organisationId},{action:'classrooms',organisationId:scope.organisationId,yearId:scope.yearId},roster,{...roster,afterId:'learner-001'}])assert.deepEqual(parseTeacherRequest(req),req);
});
test('teacher workspace rejects forged roles, staff IDs, arbitrary student lookup, and malformed cursors',()=>{
 for(const req of [null,[],{...roster,teacherPersonId:'other'},{...roster,role:'admin'},{...roster,learnerPersonId:'child'},{...roster,afterId:'../bad'},{...roster,organisationId:'schools/partner'},{...roster,sectionId:'../bad'},{action:'centres',uid:'other'},{...roster,action:'attendance'}])assert.equal(parseTeacherRequest(req),null);
});
