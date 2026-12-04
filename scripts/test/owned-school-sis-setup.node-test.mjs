import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSisSetupRequest } from '../../functions/src/schoolOS/ownedSchool/sisSetupRequest.ts';

const organisationId='owned-school-ts01';
const year={action:'createYear',organisationId,yearId:'2026-27',label:'2026–27',startDate:'2026-06-01',endDate:'2027-03-31'};
const section={action:'createSection',organisationId,yearId:'2026-27',sectionId:'NUR-A',className:'Nursery',sectionName:'A'};
test('accepts only exact academic setup shapes and trims labels',()=>{
  assert.deepEqual(parseSisSetupRequest(year),year);
  assert.deepEqual(parseSisSetupRequest({...section,className:' Nursery '}),section);
});
test('rejects forged caller authority, extra fields and unsupported mutation actions',()=>{
  for(const value of [null,[],{...year,uid:'admin'},{...section,role:'admin'},{...year,action:'closeYear'},{...section,action:'registerLearner'},{...section,learnerPersonId:'child'}]) assert.equal(parseSisSetupRequest(value),null);
});
test('rejects invalid dates, reversed ranges, codes and labels',()=>{
  for(const value of [{...year,startDate:'2026-02-30'},{...year,startDate:'2028-01-01'},{...year,yearId:'../bad'},{...year,organisationId:'schools/other'},{...year,label:' '},{...section,sectionId:'lowercase'},{...section,className:'x'.repeat(121)},{...section,sectionName:'\n'}]) assert.equal(parseSisSetupRequest(value),null);
});

const editYear={...year,action:'editYear',label:'Corrected year',expectedLabel:year.label,expectedStartDate:year.startDate,expectedEndDate:year.endDate};
const editSection={...section,action:'editSection',sectionName:'Lotus',expectedClassName:section.className,expectedSectionName:section.sectionName};
test('accepts reviewed metadata corrections with exact prior configuration',()=>{
 assert.deepEqual(parseSisSetupRequest(editYear),editYear);
 assert.deepEqual(parseSisSetupRequest(editSection),editSection);
});
test('rejects attempts to alter stable IDs, inject authority or omit prior state',()=>{
 const {expectedLabel,...missing}=editYear;
 for(const value of [missing,{...editYear,newYearId:'2027-28'},{...editSection,newSectionId:'NUR-B'},{...editSection,role:'admin'},{...editYear,expectedStartDate:'2026-02-30'},{...editSection,expectedClassName:' '}])assert.equal(parseSisSetupRequest(value),null);
});
