import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {readSchoolAttendanceDay,readSchoolAttendanceMonth,readSchoolAttendanceHistory,correctSchoolAttendance,type SchoolYearSummary,type SchoolSectionSummary,type SchoolAttendanceStatus,type OwnedSchoolProfileScope} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const opts={staleTime:0,gcTime:0,retry:false as const,refetchOnMount:'always' as const,refetchOnWindowFocus:'always' as const};
function today(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>parts.find(p=>p.type===t)?.value??'').join('-');}
function Count({present,absent}:{present:number;absent:number}){return <div className="grid grid-cols-3 gap-2 text-center"><div className="rounded border p-2"><p className="font-semibold text-lg">{present}</p><p className="text-xs">Present</p></div><div className="rounded border p-2"><p className="font-semibold text-lg">{absent}</p><p className="text-xs">Absent</p></div><div className="rounded border p-2"><p className="font-semibold text-lg">{present+absent}</p><p className="text-xs">Recorded</p></div></div>;}
export function SchoolAttendanceReports({uid,year,sections}:{uid:string;year:SchoolYearSummary;sections:SchoolSectionSummary[]}){
 const [open,setOpen]=useState(false);
 const max=today()<year.endDate?today():year.endDate;
 const [day,setDay]=useState(max>=year.startDate?max:year.startDate),[sectionId,setSectionId]=useState('');
 if(max<year.startDate)return null;
 return <section className="space-y-3 rounded-md border p-3">
  <Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide attendance reports':'Attendance reports'}</Button>
  {open&&<><div className="grid gap-2 sm:grid-cols-2"><label className="block text-sm">Attendance date<input className={field} type="date" min={year.startDate} max={max} value={day} onChange={e=>setDay(e.target.value)}/></label><label className="block text-sm">Classroom<select className={field} value={sectionId} onChange={e=>setSectionId(e.target.value)}><option value="">All classrooms</option>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label></div>
  {day&&day>=year.startDate&&day<=max&&<DayReport key={day+':'+sectionId} uid={uid} year={year} day={day} sectionId={sectionId||null}/>}</>}
 </section>;
}
function DayReport({uid,year,day,sectionId}:{uid:string;year:SchoolYearSummary;day:string;sectionId:string|null}){
 const scope={organisationId:year.organisationId,yearId:year.yearId};
 const [cursors,setCursors]=useState<Array<string|null>>([null]),[selected,setSelected]=useState('');
 const afterId=cursors[cursors.length-1];
 const q=useQuery({...opts,queryKey:['school-attendance-report',uid,scope.organisationId,scope.yearId,day,sectionId,afterId],queryFn:()=>readSchoolAttendanceDay(scope,day,sectionId,afterId)});
 if(q.isFetching)return <p role="status" className="text-sm">Checking attendance records…</p>;
 if(q.isError||!q.data)return <div role="alert" className="text-sm">Report unavailable. Check the selected date and school records. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 const r=q.data;
 return <div className="space-y-3"><h4 className="font-semibold">Centre-wide recorded attendance</h4><Count present={r.present} absent={r.absent}/>
  <p className="text-xs text-slate-500">Totals cover recorded marks, not total enrolment or expected attendance. Missing marks are not absences. Historical records retain the classroom recorded at marking time.</p>
  <ul className="divide-y rounded border">{r.sections.map(s=><li className="flex flex-wrap justify-between gap-2 p-2 text-sm" key={s.sectionId}><span>{s.className} · {s.sectionName}</span><span>{s.present} present · {s.absent} absent</span></li>)}</ul>
  <div className="flex justify-between gap-2"><h4 className="font-semibold">Recorded student marks · page {cursors.length}</h4><Button type="button" variant="outline" onClick={()=>{setSelected('');void q.refetch();}}>Refresh</Button></div>
  {!r.marks.length?<p className="text-sm">No recorded marks on this page.</p>:<ul className="divide-y rounded border">{r.marks.map(m=><li key={m.learnerPersonId} className="space-y-2 p-3"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-medium">{m.displayName}</p><p className="text-xs text-slate-500">{m.admissionNumber??'No admission number'} · {m.className} {m.sectionName} · {m.status}</p></div><Button type="button" variant="outline" onClick={()=>setSelected(v=>v===m.learnerPersonId?'':m.learnerPersonId)}>{selected===m.learnerPersonId?'Close history':'History / correction'}</Button></div>{selected===m.learnerPersonId&&<History key={m.learnerPersonId} uid={uid} scope={{...scope,learnerPersonId:m.learnerPersonId}} day={day} onSaved={()=>void q.refetch()}/>}</li>)}</ul>}
  <div className="flex gap-2"><Button type="button" variant="outline" disabled={cursors.length===1} onClick={()=>{setSelected('');setCursors(v=>v.slice(0,-1));}}>Previous</Button><Button type="button" variant="outline" disabled={!r.nextCursor} onClick={()=>{if(r.nextCursor){setSelected('');setCursors(v=>[...v,r.nextCursor]);}}}>Next</Button></div>
 </div>;
}
function History({uid,scope,day,onSaved}:{uid:string;scope:OwnedSchoolProfileScope;day:string;onSaved:()=>void}){
 const q=useQuery({...opts,queryKey:['school-attendance-history',uid,scope.organisationId,scope.yearId,scope.learnerPersonId,day],queryFn:()=>readSchoolAttendanceHistory(scope,day)});
 const [reason,setReason]=useState(''),[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 if(q.isFetching)return <p role="status" className="text-sm">Checking revision history…</p>;
 if(q.isError||!q.data)return <p role="alert" className="text-sm">Revision history unavailable.</p>;
 const r=q.data;
 const target:SchoolAttendanceStatus=r.status==='present'?'absent':'present';
 async function save(){
  if(lock.current||!reason.trim()||!r.yearOpen)return;
  lock.current=true;setPending(true);setNotice('');
  try{await correctSchoolAttendance(scope,{day,status:target,expectedRevision:r.revision,reason:reason.trim()});setReason('');onSaved();}
  catch{setNotice('Correction could not be confirmed. Refresh before retrying.');}
  finally{lock.current=false;setPending(false);}
 }
 return <div className="space-y-2 rounded border p-3"><h5 className="font-medium">Recorded changes</h5>{r.events.map(e=><p key={e.revision} className="text-xs">Revision {e.revision} · {e.previousStatus??'Unmarked'} → {e.status} · {e.actorMode}{e.reason?' · '+e.reason:''}</p>)}
 {r.yearOpen&&<><label className="block text-sm">Correction reason<input className={field} maxLength={120} disabled={pending} value={reason} onChange={e=>setReason(e.target.value)}/></label><Button type="button" disabled={pending||!reason.trim()} onClick={()=>void save()}>Correct to {target}</Button></>}
 {!r.yearOpen&&<p className="text-xs">Closed academic year — read-only.</p>}{notice&&<p role="alert" className="text-sm">{notice}</p>}</div>;
}
export function StudentAttendanceMonth({uid,scope}:{uid:string;scope:OwnedSchoolProfileScope}){
 const [open,setOpen]=useState(false),[month,setMonth]=useState(today().slice(0,7));
 return <div className="space-y-2 border-t pt-3"><Button type="button" variant="outline" onClick={()=>setOpen(v=>!v)}>{open?'Hide monthly attendance':'Monthly attendance'}</Button>{open&&<><label className="block text-sm">Month<input className={field} type="month" max={today().slice(0,7)} value={month} onChange={e=>setMonth(e.target.value)}/></label>{month&&<MonthReport uid={uid} scope={scope} month={month}/>}</>}</div>;
}
function MonthReport({uid,scope,month}:{uid:string;scope:OwnedSchoolProfileScope;month:string}){
 const q=useQuery({...opts,queryKey:['school-attendance-month',uid,scope.organisationId,scope.yearId,scope.learnerPersonId,month],queryFn:()=>readSchoolAttendanceMonth(scope,month)});
 if(q.isFetching)return <p role="status" className="text-sm">Checking monthly records…</p>;
 if(q.isError||!q.data)return <p role="alert" className="text-sm">Monthly records unavailable.</p>;
 const r=q.data;
 return <div className="space-y-2"><Count present={r.present} absent={r.absent}/><p className="text-sm">Present on recorded days: {r.recordedDays?(100*r.present/r.recordedDays).toFixed(1)+'%':'Not available'}</p><p className="text-xs text-slate-500">Not recorded may include holidays and non-school days. No working-day attendance rate is inferred.</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{r.days.map(d=><div className="rounded border p-2 text-xs" key={d.day}><p>{d.day.slice(-2)}</p><p className="font-medium">{d.status??'Not recorded'}</p></div>)}</div></div>;
}
