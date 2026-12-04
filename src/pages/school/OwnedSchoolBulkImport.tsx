import {useRef,useState} from 'react';
import {Button} from '@components/ui/button';
import {importOwnedSchoolIntakes,type SchoolImportRow,type SchoolImportResult,type SchoolYearSummary,type SchoolSectionSummary} from '../../services/ownedSchoolService';
import {importTemplate,parseOwnedSchoolImportCsv} from './ownedSchoolImportCsv';
export default function OwnedSchoolBulkImport({year,sections,onImported}:{year:SchoolYearSummary;sections:SchoolSectionSummary[];onImported:()=>void}){
 const [rows,setRows]=useState<SchoolImportRow[]>([]);
 const [preview,setPreview]=useState<SchoolImportResult|null>(null);
 const [permission,setPermission]=useState(false);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState('');
 const [done,setDone]=useState<SchoolImportResult|null>(null);
 const lock=useRef(false);
 const fileInput=useRef<HTMLInputElement>(null);
 function template(){
  const url=URL.createObjectURL(new Blob([importTemplate],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='tiny-steps-school-import.csv';a.click();URL.revokeObjectURL(url);
 }
 async function load(file:File|undefined){
  if(lock.current)return;
  setRows([]);setPreview(null);setDone(null);setPermission(false);setNotice('');
  if(!file)return;
  lock.current=true;setPending(true);
  try{
   if(file.size>256000)throw new Error('CSV exceeds the 256 KB limit.');
   setRows(parseOwnedSchoolImportCsv(await file.text(),year,sections));
  }catch(error){setNotice(error instanceof Error?error.message:'Unable to read CSV.');}
  finally{lock.current=false;setPending(false);}
 }
 async function execute(previewOnly:boolean){
  if(lock.current||!rows.length||!permission||(!previewOnly&&!preview))return;
  lock.current=true;setPending(true);setNotice('');
  if(previewOnly)setPreview(null);
  try{
   const result=await importOwnedSchoolIntakes({organisationId:year.organisationId,yearId:year.yearId,rows,contactPermissionConfirmed:true,preview:previewOnly});
   if(previewOnly)setPreview(result);
   else{
    setDone(result);setRows([]);setPreview(null);setPermission(false);
    if(fileInput.current)fileInput.current.value='';
    onImported();
   }
  }catch{
   setPreview(null);
   setNotice('Import could not be confirmed. Check source references, duplicate records and current academic configuration. Run preview again before retrying. Existing source references are never overwritten.');
  }finally{lock.current=false;setPending(false);}
 }
 return <section className="space-y-3 rounded-md border p-3" aria-label="Existing school bulk onboarding">
  <h5 className="font-semibold">Import existing school students</h5>
  <p className="text-sm">Stage up to 100 existing student records for review. Use an original roll number or stable migration reference, not a proposed Tiny Steps admission number. Each family must still be verified before registration.</p>
  <p className="text-xs text-slate-500">Selected academic year: {year.label}. Section codes: {sections.map(s=>s.sectionId+' ('+s.className+' '+s.sectionName+')').join(', ')}. Dates must be YYYY-MM-DD. Records without guardian email require individual review.</p>
  <Button type="button" variant="outline" onClick={template} disabled={pending}>CSV template</Button>
  <label className="block space-y-1 text-sm">Existing school CSV<input ref={fileInput} type="file" accept=".csv,text/csv" disabled={pending} className="block w-full text-sm" onChange={event=>void load(event.target.files?.[0])}/></label>
  {rows.length>0&&<>
   <p className="text-sm font-medium">{rows.length} locally validated rows. No records have been imported by this preview.</p>
   <div className="max-h-72 overflow-auto rounded border">
    <table className="w-full text-left text-xs"><thead><tr>{['Source reference','Student','Guardian','Section','Admission date','Preview'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.sourceReference} className="border-t"><td className="p-2">{row.sourceReference}</td><td className="p-2">{row.learnerName}</td><td className="p-2">{row.guardianName} · {row.guardianEmail}</td><td className="p-2">{row.sectionId}</td><td className="p-2">{row.admissionDate}</td><td className="p-2">{preview?.rows.find(r=>r.sourceReference===row.sourceReference)?.outcome??'Not checked'}</td></tr>)}</tbody></table>
   </div>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={permission} disabled={pending} onChange={e=>{setPermission(e.target.checked);setPreview(null);}} className="mt-1"/><span>I have verified the source records and have permission to use these details for school onboarding.</span></label>
   <Button type="button" variant="outline" disabled={pending||!permission} onClick={()=>void execute(true)}>{pending?'Checking…':'Validate against school records'}</Button>
   {preview&&<div className="space-y-2"><p role="status" className="text-sm">{preview.newCount} new requests · {preview.existingCount} already staged or processed. Existing requests will be skipped, not overwritten.</p><Button type="button" disabled={pending||!permission||preview.newCount===0} onClick={()=>void execute(false)}>Import {preview.newCount} new requests</Button></div>}
  </>}
  {done&&<p role="status" className="text-sm">{done.newCount} requests staged · {done.existingCount} existing skipped. Continue with family review in the admissions inbox.</p>}
  {notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}
 </section>;
}
