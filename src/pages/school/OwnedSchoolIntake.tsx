import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import OwnedSchoolFamilyReview,{type ReviewedFamilySelection} from './OwnedSchoolFamilyReview';
import OwnedSchoolBulkImport from './OwnedSchoolBulkImport';
import {listOwnedSchoolIntakes,submitOwnedSchoolIntake,cancelOwnedSchoolIntake,approveOwnedSchoolIntake,completeOwnedSchoolAdmission,revokeOwnedSchoolAdmission,type OwnedSchoolIntakeRow,type OwnedSchoolMode,type SchoolYearSummary,type SchoolSectionSummary} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const labels={submitted:'Awaiting central review',cancelled:'Cancelled',approved:'Approved — ready to complete',consumed:'Admission completed',revoked:'Approval revoked'};
type Props={uid:string;mode:OwnedSchoolMode;year:SchoolYearSummary;sections:SchoolSectionSummary[];onRegistrationSaved:()=>void};
function useOperation(){
 const lock=useRef(false);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState('');
 async function run(fn:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setPending(true);setNotice('');
  try{await fn();}
  catch(error){
   const code=(error as {code?:string}|null)?.code;
   setNotice(code==='functions/permission-denied'?'Access unavailable. Sign in again or contact the administrator.':'Unable to confirm the operation. Refresh and review the current records before retrying.');
  }finally{lock.current=false;setPending(false);}
 }
 return {pending,notice,run};
}
export default function OwnedSchoolIntake({uid,mode,year,sections,onRegistrationSaved}:Props){
 const [open,setOpen]=useState(false);
 const [importOpen,setImportOpen]=useState(false);
 const [cursors,setCursors]=useState<Array<string|null>>([null]);
 const [reviewId,setReviewId]=useState<string|null>(null);
 const [action,setAction]=useState<{id:string;kind:'cancel'|'complete'|'revoke'}|null>(null);
 const {pending,notice,run}=useOperation();
 const cursor=cursors[cursors.length-1];
 const query=useQuery({queryKey:['owned-school-intake',uid,mode,year.organisationId,year.yearId,cursor],queryFn:()=>listOwnedSchoolIntakes(year.organisationId,year.yearId,cursor),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 const refresh=()=>{setReviewId(null);setAction(null);if(cursors.length>1)setCursors([null]);else void query.refetch();};
 const rows=!query.isFetching&&!query.isError?(query.data?.rows??[]):[];
 const review=rows.find(row=>row.intakeId===reviewId&&row.status==='submitted');
 function confirmAction(){
  if(!action)return;
  const row=rows.find(item=>item.intakeId===action.id);
  if(!row)return;
  void run(async()=>{
   if(action.kind==='cancel')await cancelOwnedSchoolIntake({organisationId:year.organisationId,yearId:year.yearId,intakeId:row.intakeId});
   else if(action.kind==='complete'){await completeOwnedSchoolAdmission(year.organisationId,row.intakeId);onRegistrationSaved();}
   else await revokeOwnedSchoolAdmission(year.organisationId,row.intakeId);
   refresh();
  });
 }
 return <section className="space-y-3 rounded-md border p-3" aria-label="School admission intake">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Admission requests</h4><Button type="button" variant="outline" disabled={query.isFetching||pending} onClick={refresh}>Refresh requests</Button></div>
  <p className="text-xs text-slate-500">Submit a family request for central identity review. An intake does not create a login, learner profile or enrolment.</p>
  {year.status==='open'&&sections.length>0&&<Button type="button" variant="outline" onClick={()=>setOpen(!open)} disabled={pending}>{open?'Close intake form':'New admission request'}</Button>}
  {open&&year.status==='open'&&<IntakeForm year={year} sections={sections} onSaved={()=>{setOpen(false);refresh();}}/>}
  {mode==='admin'&&year.status==='open'&&sections.length>0&&!query.isFetching&&!query.isError&&<div className="space-y-2"><Button type="button" variant="outline" disabled={pending} onClick={()=>setImportOpen(v=>!v)}>{importOpen?'Hide existing student import':'Bulk import existing students'}</Button>{importOpen&&<OwnedSchoolBulkImport year={year} sections={sections} onImported={refresh}/>}</div>}
  {query.isFetching?<p role="status" className="text-sm">Verifying admission requests…</p>:query.isError?<p role="alert" className="text-sm">Admission requests could not be verified. Refresh to try again.</p>:rows.length===0?<p className="text-sm text-slate-500">No requests on this page.</p>:<ul className="space-y-2">{rows.map(row=><li key={row.intakeId} className="space-y-2 rounded border p-3">
   <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-medium">{row.learnerName??'Admission request'}</p><p className="text-xs text-slate-500 break-all">Reference: {row.sourceReference??row.intakeId}</p><p className="text-sm">{sections.find(s=>s.sectionId===row.sectionId)?.className??row.sectionId} · {sections.find(s=>s.sectionId===row.sectionId)?.sectionName??''} · {row.admissionDate}</p>{row.status==='submitted'&&<p className="break-words text-sm">{row.guardianName} · {row.guardianEmail}</p>}</div><span className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">{labels[row.status]}</span></div>
   <div className="flex flex-wrap gap-2">
    {row.status==='submitted'&&mode==='admin'&&year.status==='open'&&<Button type="button" variant="outline" disabled={pending} onClick={()=>{setReviewId(row.intakeId);setAction(null);}}>Review family</Button>}
    {row.status==='submitted'&&<Button type="button" variant="outline" disabled={pending} onClick={()=>{setReviewId(null);setAction({id:row.intakeId,kind:'cancel'});}}>Cancel request</Button>}
    {row.status==='approved'&&year.status==='open'&&<Button type="button" variant="outline" disabled={pending} onClick={()=>{setReviewId(null);setAction({id:row.intakeId,kind:'complete'});}}>Complete admission</Button>}
    {row.status==='approved'&&mode==='admin'&&<Button type="button" variant="outline" disabled={pending} onClick={()=>{setReviewId(null);setAction({id:row.intakeId,kind:'revoke'});}}>Revoke approval</Button>}
   </div>
   {action?.id===row.intakeId&&<div className="space-y-2 rounded border p-2"><p className="text-sm">Confirm {action.kind==='complete'?'registration of the centrally reviewed learner':action.kind==='cancel'?'cancellation of this request':'revocation of this approval'}?</p><div className="flex gap-2"><Button type="button" disabled={pending} onClick={confirmAction}>{pending?'Saving…':'Confirm'}</Button><Button type="button" variant="outline" disabled={pending} onClick={()=>setAction(null)}>Back</Button></div></div>}
  </li>)}</ul>}
  {notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}
  {review&&mode==='admin'&&year.status==='open'&&<ReviewForm key={review.intakeId} row={review} sections={sections} onSaved={refresh} onClose={()=>setReviewId(null)}/>}
  {!query.isFetching&&!query.isError&&<div className="flex gap-2"><Button type="button" variant="outline" disabled={cursors.length===1||pending} onClick={()=>{setReviewId(null);setAction(null);setCursors(v=>v.slice(0,-1));}}>Previous</Button><Button type="button" variant="outline" disabled={!query.data?.nextCursor||pending} onClick={()=>{const next=query.data?.nextCursor;if(next){setReviewId(null);setAction(null);setCursors(v=>[...v,next]);}}}>Next</Button></div>}
 </section>;
}
function IntakeForm({year,sections,onSaved}:{year:SchoolYearSummary;sections:SchoolSectionSummary[];onSaved:()=>void}){
 const [intakeId]=useState(()=>crypto.randomUUID().replace(/-/g,'').toUpperCase());
 const {pending,notice,run}=useOperation();
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const data=new FormData(event.currentTarget);const value=(key:string)=>String(data.get(key)??'').trim();if(!data.has('consent'))return;
  void run(async()=>{await submitOwnedSchoolIntake({organisationId:year.organisationId,yearId:year.yearId,intakeId,sectionId:value('sectionId'),admissionDate:value('admissionDate'),learnerName:value('learnerName'),guardianName:value('guardianName'),guardianEmail:value('guardianEmail'),contactPermissionConfirmed:true});onSaved();});
 }
 return <form onSubmit={submit} className="space-y-3 rounded-md border p-3"><fieldset disabled={pending} className="space-y-3">
  <label className="block space-y-1 text-sm">Student name<input name="learnerName" required maxLength={120} className={field}/></label>
  <label className="block space-y-1 text-sm">Parent or guardian name<input name="guardianName" required maxLength={120} className={field}/></label>
  <label className="block space-y-1 text-sm">Parent or guardian email<input type="email" name="guardianEmail" required maxLength={254} className={field} autoComplete="off"/></label>
  <label className="block space-y-1 text-sm">Class and section<select name="sectionId" required className={field}><option value="">Select section</option>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
  <label className="block space-y-1 text-sm">Proposed admission date<input name="admissionDate" type="date" required min={year.startDate} max={year.endDate} className={field}/></label>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="consent" className="mt-1"/><span>I confirm the family has permitted these details to be shared for admission review.</span></label>
  <Button type="submit" disabled={pending}>{pending?'Submitting…':'Submit for review'}</Button>
 </fieldset>{notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}</form>;
}
function ReviewForm({row,sections,onSaved,onClose}:{row:OwnedSchoolIntakeRow;sections:SchoolSectionSummary[];onSaved:()=>void;onClose:()=>void}){
 const [selection,setSelection]=useState<ReviewedFamilySelection|null>(null);
 const {pending,notice,run}=useOperation();
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const data=new FormData(event.currentTarget);if(!selection||!data.has('confirm'))return;
  void run(async()=>{await approveOwnedSchoolIntake({organisationId:row.organisationId,yearId:row.yearId,intakeId:row.intakeId,learnerPersonId:selection.learnerPersonId,guardianPersonId:selection.guardianPersonId,relationshipType:selection.relationshipType,reviewConfirmed:true});onSaved();});
 }
 return <div className="space-y-3 rounded-md border p-3"><div className="flex justify-between gap-2"><h5 className="font-medium">Review request for {row.learnerName}</h5><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Close</Button></div>
  <p className="text-sm">Submitted guardian: {row.guardianName} · {row.guardianEmail}. Placement: {row.sectionId} · {row.admissionDate}.</p>
  <p className="text-xs text-slate-500">Compare the submitted details with the actual identities. Create a central account or learner only if none exists. Approval retains the requested section and date.</p>
  {!pending&&<OwnedSchoolFamilyReview organisationId={row.organisationId} initialEmail={row.guardianEmail??''} initialGuardianName={row.guardianName??''} schoolClassOptions={[...new Set(sections.map(item=>item.className))]} initialSchoolClass={sections.find(item=>item.sectionId===row.sectionId)?.className} onSelect={setSelection}/>}
  {selection&&<form onSubmit={submit} className="space-y-3"><fieldset disabled={pending} className="space-y-3">
   <p className="text-sm">Selected: {selection.learnerName} · {selection.guardianName} ({selection.relationshipType})</p>
   <p className="text-sm text-slate-500">Admission number assigned automatically when the student is registered.</p>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/><span>I have verified the selected identities, guardian relationship, consent and requested school placement.</span></label>
   <Button type="submit" disabled={pending}>{pending?'Approving…':'Approve reviewed request'}</Button>
  </fieldset></form>}
  {notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}
 </div>;
}
