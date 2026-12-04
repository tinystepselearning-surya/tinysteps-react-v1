import Papa from 'papaparse';
import type {SchoolImportRow,SchoolYearSummary,SchoolSectionSummary} from '../../services/ownedSchoolService';
export const importHeaders=['source_reference','student_name','guardian_name','guardian_email','section_code','admission_date'];
export const importTemplate=importHeaders.join(',')+'\r\n';
export function parseOwnedSchoolImportCsv(source:string,year:SchoolYearSummary,sections:SchoolSectionSummary[]):SchoolImportRow[]{
 if(source.length>256000)throw new Error('CSV exceeds the 256 KB limit.');
 const parsed=Papa.parse(source.replace(/^\uFEFF/,''),{skipEmptyLines:'greedy',delimiter:',',dynamicTyping:false}) as {data:unknown[][];errors:unknown[]};
 if(parsed.errors.length)throw new Error('CSV formatting is invalid. Check commas and quoted values.');
 const [header,...records]=parsed.data;
 if(!header||header.length!==importHeaders.length||header.some((value,i)=>String(value).trim()!==importHeaders[i]))throw new Error('Use the exact six column headings from the template.');
 if(records.length<1||records.length>100)throw new Error('Include between 1 and 100 students per CSV.');
 const references=new Set<string>(),families=new Set<string>();
 const validName=(value:string)=>value.length>0&&value.length<=120&&!/[\u0000-\u001f\u007f]/.test(value);
 return records.map((record,i)=>{
  const fail=(message:string):never=>{throw new Error('Data row '+(i+1)+': '+message);};
  if(record.length!==6||record.some(value=>typeof value!=='string'))fail('expected six columns.');
  const [reference,learnerName,guardianName,rawEmail,rawSection,admissionDate]=record.map(v=>String(v).trim());
  const sourceReference=reference.toUpperCase(),guardianEmail=rawEmail.toLowerCase(),sectionId=rawSection.toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(sourceReference))fail('use a stable reference containing only letters, digits, hyphens or underscores.');
  if(!validName(learnerName)||!validName(guardianName))fail('student and guardian names are required (maximum 120 characters).');
  if(guardianEmail.length>254||/[\u0000-\u001f\u007f]/.test(guardianEmail)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail))fail('enter a valid guardian email.');
  if(!sections.some(s=>s.sectionId===sectionId))fail('section code is not configured for this year.');
  const d=new Date(admissionDate+'T00:00:00.000Z');
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(admissionDate)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==admissionDate||admissionDate<year.startDate||admissionDate>year.endDate)fail('use a valid YYYY-MM-DD date within the selected academic year.');
  const familyKey=JSON.stringify([learnerName.toLowerCase().replace(/\s+/g,' '),guardianEmail]);
  if(references.has(sourceReference))fail('duplicate source reference.');
  if(families.has(familyKey))fail('possible duplicate learner under the same guardian email; review separately.');
  references.add(sourceReference);families.add(familyKey);
  return {sourceReference,learnerName,guardianName,guardianEmail,sectionId,admissionDate};
 });
}
