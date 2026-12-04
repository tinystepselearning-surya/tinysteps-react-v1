import {describe,expect,it} from 'vitest';
import {importHeaders,parseOwnedSchoolImportCsv} from '../../pages/school/ownedSchoolImportCsv';
import type {SchoolYearSummary,SchoolSectionSummary} from '../../services/ownedSchoolService';
const organisationId='owned-school-c1',yearId='2026-27';
const year:SchoolYearSummary={organisationId,yearId,label:'2026–27',startDate:'2026-06-01',endDate:'2027-03-31',status:'open'};
const sections:SchoolSectionSummary[]=[{organisationId,yearId,sectionId:'NUR-A',className:'Nursery',sectionName:'A',status:'active'}];
const header=importHeaders.join(',');
const row='old-001,"Learner, A",Guardian, GUARDIAN@EXAMPLE.TEST ,nur-a,2026-12-04';
const parse=(body:string)=>parseOwnedSchoolImportCsv(header+'\n'+body,year,sections);
describe('school import CSV validation',()=>{
 it('preserves quoted names and normalizes school source codes and emails',()=>{
  expect(parse(row)).toEqual([{sourceReference:'OLD-001',learnerName:'Learner, A',guardianName:'Guardian',guardianEmail:'guardian@example.test',sectionId:'NUR-A',admissionDate:'2026-12-04'}]);
 });
 it('rejects duplicate references and likely duplicate family rows, not distinct siblings',()=>{
  expect(()=>parse(row+'\n'+row)).toThrow(/duplicate source reference/);
  expect(()=>parse(row+'\n'+row.replace('old-001','old-002'))).toThrow(/possible duplicate learner/);
  expect(parse(row+'\n'+row.replace('old-001','old-002').replace('Learner, A','Sibling'))).toHaveLength(2);
 });
 it('rejects bad header, missing contact, invalid date, unknown section and extra columns',()=>{
  expect(()=>parseOwnedSchoolImportCsv('wrong\n'+row,year,sections)).toThrow(/headings/);
  for(const invalid of [row.replace('GUARDIAN@EXAMPLE.TEST',''),row.replace('2026-12-04','2026-02-30'),row.replace('nur-a','unknown'),row+',extra'])expect(()=>parse(invalid)).toThrow();
 });
});
