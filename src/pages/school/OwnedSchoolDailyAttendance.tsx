import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {readOwnedSchoolAttendance,saveOwnedSchoolAttendance,type SchoolAttendanceScope,type SchoolAttendanceStatus,type SchoolDailyAttendance,type SchoolYearSummary,type SchoolSectionSummary} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
export function OwnedSchoolManagementAttendance({uid,year,sections}:{uid:string;year:SchoolYearSummary;sections:SchoolSectionSummary[]}){
 const [open,setOpen]=useState(false),[selection,setSelection]=useState('');
 const section=sections.find(s=>s.sectionId===selection)??sections[0];
 if(year.status!=='open'||!section)return null;
 return <section className="space-y-3 rounded-md border p-3">
  <Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide daily attendance':'Daily attendance'}</Button>
  {open&&<><label className="block space-y-1 text-sm">Classroom<select className={field} value={section.sectionId} onChange={e=>setSelection(e.target.value)}>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
  <OwnedSchoolDailyAttendance key={section.sectionId} uid={uid} scope={{organisationId:year.organisationId,yearId:year.yearId,sectionId:section.sectionId,mode:'management'}}/></>}
 </section>;
}
export default function OwnedSchoolDailyAttendance({uid,scope}:{uid:string;scope:SchoolAttendanceScope}){
 const [cursors,setCursors]=useState<Array<string|null>>([null]);
 const afterId=cursors[cursors.length-1];
 const query=useQuery({queryKey:['school-daily-attendance',uid,scope.organisationId,scope.yearId,scope.sectionId,scope.mode,afterId],queryFn:()=>readOwnedSchoolAttendance(scope,afterId),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 if(query.isFetching)return <p role="status" className="text-sm">Verifying daily attendance…</p>;
 if(query.isError||!query.data)return <div role="alert" className="space-y-2"><p className="text-sm">Today's attendance is unavailable. Check classroom access and academic year dates.</p><Button type="button" variant="outline" onClick={()=>void query.refetch()}>Retry</Button></div>;
 return <AttendanceEditor key={query.dataUpdatedAt+':'+query.data.day+':'+(afterId??'first')} scope={scope} data={query.data} page={cursors.length} refresh={()=>void query.refetch()} previous={()=>setCursors(v=>v.slice(0,-1))} next={()=>{const cursor=query.data?.nextCursor;if(cursor)setCursors(v=>[...v,cursor]);}}/>;
}
function AttendanceEditor({scope,data,page,refresh,previous,next}:{scope:SchoolAttendanceScope;data:SchoolDailyAttendance;page:number;refresh:()=>void;previous:()=>void;next:()=>void}){
 const [draft,setDraft]=useState<Record<string,SchoolAttendanceStatus>>({});
 const [reason,setReason]=useState(''),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 const {students,day,section,nextCursor}=data;
 const changes=students.flatMap(s=>!s.locked&&draft[s.learnerPersonId]&&draft[s.learnerPersonId]!==s.status?[{learnerPersonId:s.learnerPersonId,status:draft[s.learnerPersonId],expectedRevision:s.revision}]:[]);
 const correction=changes.some(c=>c.expectedRevision>0);
 const dirty=changes.length>0;
 const effective=(s:SchoolDailyAttendance['students'][number])=>draft[s.learnerPersonId]??s.status;
 async function save(){
  if(lock.current||!dirty||(correction&&!reason.trim()))return;
  lock.current=true;setPending(true);setNotice('');
  try{await saveOwnedSchoolAttendance(scope,{day,changes,correctionReason:correction?reason.trim():null});refresh();}
  catch{setNotice('Save could not be confirmed. Refresh the records before retrying. Unsaved choices have not been verified.');}
  finally{lock.current=false;setPending(false);}
 }
 return <section aria-label="Daily classroom attendance" className="space-y-3 rounded-md border p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{section.className} · {section.sectionName}</h3><p className="text-sm">Attendance for {day} (school local date)</p></div><Button type="button" variant="outline" disabled={pending||dirty} onClick={refresh}>Refresh</Button></div>
  <p className="text-sm text-slate-500">Unmarked is not absent. Select attendance explicitly and save each page. Only today's current registrations can be edited.</p>
  <p role="status" className="text-sm">Page {page} · {students.filter(s=>effective(s)==='present').length} present · {students.filter(s=>effective(s)==='absent').length} absent · {students.filter(s=>!s.locked&&effective(s)===null).length} unmarked · {students.filter(s=>s.locked).length} locked</p>
  <Button type="button" variant="outline" disabled={pending||!students.some(s=>!s.locked&&effective(s)===null)} onClick={()=>setDraft(old=>{const next={...old};for(const s of students)if(!s.locked&&!old[s.learnerPersonId]&&s.status===null)next[s.learnerPersonId]='present';return next;})}>Mark unmarked students present</Button>
  {students.length===0?<p className="text-sm text-slate-500">{nextCursor?'No eligible students in this batch. Continue to the next page.':'No eligible students on this page.'}</p>:<ul className="divide-y rounded-md border">{students.map(s=><li key={s.learnerPersonId} className="flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="font-medium">{s.displayName}</p><p className="text-xs text-slate-500">{s.admissionNumber??'Admission number not assigned'} · {s.locked?'Already marked in another classroom or academic year':s.status??'Unmarked'}</p></div>{!s.locked&&<div className="flex gap-2" role="group" aria-label={'Attendance for '+s.displayName}>{(['present','absent'] as const).map(status=><Button key={status} type="button" variant={effective(s)===status?'default':'outline'} aria-pressed={effective(s)===status} disabled={pending} onClick={()=>setDraft(old=>({...old,[s.learnerPersonId]:status}))}>{status==='present'?'Present':'Absent'}</Button>)}</div>}</li>)}</ul>}
  {correction&&<label className="block space-y-1 text-sm">Reason for correcting saved marks<input className={field} value={reason} maxLength={120} disabled={pending} onChange={e=>setReason(e.target.value)} required/></label>}
  {dirty&&<p className="text-sm">{changes.length} unsaved changes. Save or discard before changing pages.</p>}
  <div className="flex flex-wrap gap-2"><Button type="button" disabled={pending||!dirty||(correction&&!reason.trim())} onClick={()=>void save()}>{pending?'Saving…':'Save attendance'}</Button><Button type="button" variant="outline" disabled={pending||!dirty} onClick={()=>{setDraft({});setReason('');setNotice('');}}>Discard changes</Button><Button type="button" variant="outline" disabled={pending||dirty||page===1} onClick={previous}>Previous</Button><Button type="button" variant="outline" disabled={pending||dirty||!nextCursor} onClick={next}>Next</Button></div>
  {notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}
 </section>;
}
