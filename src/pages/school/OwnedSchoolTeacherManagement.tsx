import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {setOwnedSchoolTeacher,listOwnedSchoolTeachers,assignOwnedSchoolClassroomTeacher,type OwnedSchoolCentreSummary,type SchoolYearSummary,type SchoolSectionSummary,type SchoolClassroomScope,type SchoolTeacherSummary} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
export function OwnedSchoolTeacherAccess({centre}:{centre:OwnedSchoolCentreSummary}){
 const client=useQueryClient();
 const [open,setOpen]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(lock.current)return;
  const data=new FormData(event.currentTarget),active=data.get('action')==='grant',targetUid=String(data.get('uid')??'').trim();
  if(!data.has('confirm')||!targetUid||(active&&centre.status!=='active'))return;
  lock.current=true;setPending(true);setNotice('');
  try{
   const result=await setOwnedSchoolTeacher({organisationId:centre.organisationId,targetUid,active});
   setNotice(result.projectionSynced?(result.changed?'School teacher access updated.':'School teacher access already matches the request.'):'Canonical access was processed, but identity projection synchronization could not be confirmed. Review and retry the same operation.');
   await client.invalidateQueries({queryKey:['owned-school-teachers']});
  }catch{
   setNotice('Unable to confirm the operation. Review the account and current school assignments before retrying.');
  }finally{lock.current=false;setPending(false);}
 }
 return <section className="space-y-2 border-t pt-4">
  <Button type="button" variant="outline" disabled={pending} onClick={()=>{setNotice('');setOpen(v=>!v);}}>{open?'Hide teacher access':'Manage school teacher access'}</Button>
  {open&&<form onSubmit={event=>void submit(event)} className="space-y-3 rounded-md border p-3"><h3 className="font-medium">Approve or revoke teacher access</h3>
   <fieldset disabled={pending} className="space-y-3">
    <p className="text-xs text-slate-500">Use the verified Firebase UID of an existing central user. Create an account through central User Management only if necessary. This grants school-specific access, not online teaching assignments.</p>
    <a href="/surya?tab=users" target="_blank" rel="noopener noreferrer" className="text-sm underline">Open central User Management</a>
    <label className="block space-y-1 text-sm">Verified account UID<input name="uid" required maxLength={128} autoComplete="off" className={field}/></label>
    <label className="block space-y-1 text-sm">Action<select name="action" className={field}>{centre.status==='active'&&<option value="grant">Approve school teacher</option>}<option value="revoke">Revoke school teacher access</option></select></label>
    <p className="text-xs text-slate-500">Revoking access invalidates every current classroom assignment. Restoring access requires fresh classroom allocation.</p>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/><span>I verified the account and authorize the requested access change for {centre.name}.</span></label>
    <Button type="submit" disabled={pending}>{pending?'Saving…':'Save teacher access'}</Button>
   </fieldset>{notice&&<p role="status" className="text-sm">{notice}</p>}
  </form>}
 </section>;
}
export default function OwnedSchoolClassroomTeachers({uid,year,sections}:{uid:string;year:SchoolYearSummary;sections:SchoolSectionSummary[]}){
 const [selected,setSelected]=useState('');
 const section=sections.find(s=>s.sectionId===selected)??sections[0];
 if(!section)return null;
 return <section aria-label="Classroom teacher allocation" className="space-y-3 rounded-md border p-3">
  <h4 className="font-semibold">Teachers and classroom allocation</h4>
  <label className="block space-y-1 text-sm">Class and section<select className={field} value={section.sectionId} onChange={event=>setSelected(event.target.value)}>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
  <ClassroomDirectory key={section.sectionId} uid={uid} scope={{organisationId:year.organisationId,yearId:year.yearId,sectionId:section.sectionId}}/>
 </section>;
}
function ClassroomDirectory({uid,scope}:{uid:string;scope:SchoolClassroomScope}){
 const [pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const [selection,setSelection]=useState<SchoolTeacherSummary|null>(null);
 const lock=useRef(false);
 const query=useQuery({queryKey:['owned-school-teachers',uid,scope.organisationId,scope.yearId,scope.sectionId],queryFn:()=>listOwnedSchoolTeachers(scope),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 async function save(){
  if(lock.current||!selection||query.isFetching||query.isError||!query.data?.yearOpen)return;
  const current=query.data.teachers.find(t=>t.personId===selection.personId);
  if(!current||!current.active||current.assigned!==selection.assigned){setSelection(null);setNotice('Assignment changed. Refresh and review before continuing.');return;}
  lock.current=true;setPending(true);setNotice('');
  try{await assignOwnedSchoolClassroomTeacher(scope,{teacherPersonId:current.personId,active:!current.assigned});setSelection(null);await query.refetch();}
  catch{setNotice('Unable to confirm the classroom assignment. Refresh and review before retrying.');setSelection(null);void query.refetch();}
  finally{lock.current=false;setPending(false);}
 }
 if(query.isFetching)return <p role="status" className="text-sm">Verifying school staff…</p>;
 if(query.isError||!query.data)return <div role="alert" className="space-y-2 text-sm">Teacher assignments could not be verified. <Button type="button" variant="outline" onClick={()=>void query.refetch()}>Retry</Button></div>;
 const {teachers,yearOpen}=query.data;
 return <div className="space-y-3">
  <div className="flex justify-between gap-2"><p className="text-sm">{teachers.filter(t=>t.assigned).length} assigned · {teachers.filter(t=>t.active).length} approved school teachers</p><Button type="button" variant="outline" disabled={pending} onClick={()=>{setSelection(null);void query.refetch();}}>Refresh teachers</Button></div>
  {!teachers.length?<p className="text-sm text-slate-500">No approved school staff records. Central admin must approve teacher access first.</p>:<ul className="divide-y rounded-md border">{teachers.map(t=><li key={t.personId} className="flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="font-medium">{t.displayName}</p><p className="text-xs text-slate-500">{!t.active?'Inactive staff':t.assigned?'Assigned to this classroom':'Available for allocation'}</p></div>{yearOpen&&t.active&&<Button type="button" variant="outline" disabled={pending} onClick={()=>setSelection(t)}>{t.assigned?'Remove':'Assign'}</Button>}</li>)}</ul>}
  {selection&&yearOpen&&<div className="space-y-2 rounded border p-3"><p className="text-sm">{selection.assigned?'Remove':'Assign'} {selection.displayName} {selection.assigned?'from':'to'} this classroom?</p><div className="flex gap-2"><Button type="button" disabled={pending} onClick={()=>void save()}>{pending?'Saving…':'Confirm'}</Button><Button type="button" variant="outline" disabled={pending} onClick={()=>setSelection(null)}>Cancel</Button></div></div>}
  {notice&&<p role="alert" className="text-sm">{notice}</p>}
 </div>;
}
