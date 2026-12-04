import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import OwnedSchoolDailyAttendance from './OwnedSchoolDailyAttendance';
import {listMyTeacherCentres,listMyTeacherYears,listMyTeacherClassrooms,readMyTeacherRoster,type SchoolClassroomScope} from '../../services/ownedSchoolService';
const opts={staleTime:0,gcTime:0,retry:false as const,refetchOnMount:'always' as const,refetchOnWindowFocus:'always' as const};
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
function Loading(){return <p role="status" className="text-sm">Verifying classroom access…</p>;}
function Unavailable({retry}:{retry:()=>void}){return <div role="alert" className="space-y-2 text-sm"><p>Access could not be verified. Contact the school administrator if the issue persists.</p><Button type="button" variant="outline" onClick={retry}>Retry</Button></div>;}
export default function OwnedSchoolTeacherWorkspace({uid}:{uid:string}){
 const [selected,setSelected]=useState('');
 const query=useQuery({...opts,queryKey:['school-teacher-centres',uid],queryFn:listMyTeacherCentres});
 if(query.isFetching)return <Loading/>;
 if(query.isError||!query.data)return <Unavailable retry={()=>void query.refetch()}/>;
 const centre=query.data.find(c=>c.organisationId===selected)??query.data[0];
 return <section aria-label="School teacher workspace" className="space-y-4 rounded-lg border p-4 sm:p-6">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">My classrooms</h2><Button type="button" variant="outline" onClick={()=>void query.refetch()}>Refresh access</Button></div>
  {!centre?<p className="text-sm text-slate-500">No approved school teacher access. Contact the administrator.</p>:<>
   <label className="block space-y-1 text-sm">School centre<select className={field} value={centre.organisationId} onChange={e=>setSelected(e.target.value)}>{query.data.map(c=><option key={c.organisationId} value={c.organisationId}>{c.name} · {c.centreCode}</option>)}</select></label>
   <TeacherYears key={centre.organisationId} uid={uid} organisationId={centre.organisationId}/>
  </>}
 </section>;
}
function TeacherYears({uid,organisationId}:{uid:string;organisationId:string}){
 const [selected,setSelected]=useState('');
 const query=useQuery({...opts,queryKey:['school-teacher-years',uid,organisationId],queryFn:()=>listMyTeacherYears(organisationId)});
 if(query.isFetching)return <Loading/>;
 if(query.isError||!query.data)return <Unavailable retry={()=>void query.refetch()}/>;
 const year=query.data.find(y=>y.yearId===selected)??query.data[0];
 if(!year)return <p className="text-sm text-slate-500">No open academic years.</p>;
 return <>
  <label className="block space-y-1 text-sm">Academic year<select className={field} value={year.yearId} onChange={e=>setSelected(e.target.value)}>{query.data.map(y=><option key={y.yearId} value={y.yearId}>{y.label}</option>)}</select></label>
  <TeacherSections key={year.yearId} uid={uid} organisationId={organisationId} yearId={year.yearId}/>
 </>;
}
function TeacherSections({uid,organisationId,yearId}:{uid:string;organisationId:string;yearId:string}){
 const [selected,setSelected]=useState('');
 const query=useQuery({...opts,queryKey:['school-teacher-sections',uid,organisationId,yearId],queryFn:()=>listMyTeacherClassrooms(organisationId,yearId)});
 if(query.isFetching)return <Loading/>;
 if(query.isError||!query.data)return <Unavailable retry={()=>void query.refetch()}/>;
 const section=query.data.find(s=>s.sectionId===selected)??query.data[0];
 if(!section)return <p className="text-sm text-slate-500">No classrooms assigned for this academic year.</p>;
 return <>
  <label className="block space-y-1 text-sm">Assigned classroom<select className={field} value={section.sectionId} onChange={e=>setSelected(e.target.value)}>{query.data.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
  <ClassroomView key={section.sectionId} uid={uid} scope={{organisationId,yearId,sectionId:section.sectionId}}/>
 </>;
}
function TeacherRoster({uid,scope}:{uid:string;scope:SchoolClassroomScope}){
 const [cursors,setCursors]=useState<Array<string|null>>([null]);
 const afterId=cursors[cursors.length-1];
 const query=useQuery({...opts,queryKey:['school-teacher-roster',uid,scope.organisationId,scope.yearId,scope.sectionId,afterId],queryFn:()=>readMyTeacherRoster(scope,afterId)});
 if(query.isFetching)return <Loading/>;
 if(query.isError||!query.data)return <Unavailable retry={()=>void query.refetch()}/>;
 const {students,section,nextCursor}=query.data;
 return <div className="space-y-3 border-t pt-4">
  <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{section.className} · {section.sectionName}</h3><Button type="button" variant="outline" onClick={()=>{if(afterId===null)void query.refetch();else setCursors([null]);}}>Refresh students</Button></div>
  <p className="text-xs text-slate-500" role="status">Page {cursors.length} · {students.length} active students on this page</p>
  {students.length?<ul className="divide-y rounded-md border">{students.map(s=><li key={s.learnerPersonId} className="p-3"><p className="font-medium">{s.displayName}</p><p className="text-xs text-slate-500">{s.admissionNumber??'Admission number not yet assigned'}</p></li>)}</ul>:<p className="text-sm text-slate-500">{nextCursor?'No active students in this batch. Continue to the next page.':'No further active students.'}</p>}
  <div className="flex gap-2"><Button type="button" variant="outline" disabled={cursors.length===1} onClick={()=>setCursors(v=>v.slice(0,-1))}>Previous</Button><Button type="button" variant="outline" disabled={!nextCursor} onClick={()=>{if(nextCursor)setCursors(v=>[...v,nextCursor]);}}>Next</Button></div>
 </div>;
}

function ClassroomView({uid,scope}:{uid:string;scope:SchoolClassroomScope}){
 const [attendance,setAttendance]=useState(false);
 return <div className="space-y-3"><div className="flex flex-wrap gap-2"><Button type="button" variant={!attendance?'default':'outline'} aria-pressed={!attendance} onClick={()=>setAttendance(false)}>Students</Button><Button type="button" variant={attendance?'default':'outline'} aria-pressed={attendance} onClick={()=>setAttendance(true)}>Daily attendance</Button></div>
 {attendance?<OwnedSchoolDailyAttendance uid={uid} scope={{...scope,mode:'teacher'}}/>:<TeacherRoster uid={uid} scope={scope}/>}</div>;
}
