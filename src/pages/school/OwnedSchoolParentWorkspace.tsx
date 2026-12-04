import {useState} from 'react';
import {Link,Navigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {useAuthStore} from '../../store/useAuthStore';
import TinyStepsBrand from '../../components/common/TinyStepsBrand';
import {listOwnedSchoolParentChildren,readOwnedSchoolParentChild,readOwnedSchoolParentAttendance,type OwnedSchoolParentChild,type OwnedSchoolProfileScope} from '../../services/ownedSchoolService';
const key=(v:OwnedSchoolParentChild)=>JSON.stringify([v.child.organisationId,v.child.yearId,v.child.learnerPersonId]);
const opts={staleTime:0,gcTime:0,retry:false as const,refetchOnMount:'always' as const,refetchOnWindowFocus:'always' as const};
export default function OwnedSchoolParentWorkspace(){
 const {user,authStatus}=useAuthStore();
 if(authStatus==='initializing')return <p role="status" className="p-6">Verifying school access…</p>;
 if(authStatus!=='authenticated'||!user||user.role!=='parent')return <Navigate to="/parent/login" replace/>;
 return <main className="ts-app-page min-h-screen p-4 sm:p-6"><div className="mx-auto max-w-4xl space-y-5">
 <header className="flex flex-wrap justify-between gap-3"><TinyStepsBrand subtitle="School parent portal"/><Link to="/parent" className="text-sm underline">Online parent portal</Link></header>
 <ParentChildren key={user.uid} uid={user.uid}/>
 </div></main>;
}
function ParentChildren({uid}:{uid:string}){
 const [selected,setSelected]=useState('');
 const q=useQuery({...opts,queryKey:['owned-school-parent-children',uid],queryFn:listOwnedSchoolParentChildren});
 if(q.isFetching)return <p role="status">Verifying school access…</p>;
 if(q.isError||!q.data)return <div role="alert" className="space-y-2"><p>School access could not be verified. Contact the school office if this continues.</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>;
 if(!q.data.length)return <div className="rounded border p-4"><h2 className="font-semibold">No current school access</h2><p className="text-sm">If your child attends a Tiny Steps school, contact the school office to confirm your access.</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Refresh access</Button></div>;
 const chosen=q.data.find(c=>key(c)===selected)??q.data[0],scope={organisationId:chosen.child.organisationId,yearId:chosen.child.yearId,learnerPersonId:chosen.child.learnerPersonId};
 return <div className="space-y-3"><div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-semibold">My school children</h2><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Refresh access</Button></div>
 {q.data.length>1&&<label className="block text-sm">Select child<select className="block w-full rounded border bg-transparent p-2" value={key(chosen)} onChange={e=>setSelected(e.target.value)}>{q.data.map(c=><option key={key(c)} value={key(c)}>{c.child.displayName} · {c.schoolName}</option>)}</select></label>}
 <ChildProfile key={key(chosen)} uid={uid} scope={scope}/></div>;
}
function ChildProfile({uid,scope}:{uid:string;scope:OwnedSchoolProfileScope}){
 const q=useQuery({...opts,queryKey:['owned-school-parent-child',uid,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>readOwnedSchoolParentChild(scope)});
 if(q.isFetching)return <p role="status">Verifying child profile…</p>;
 if(q.isError||!q.data)return <p role="alert">Child profile unavailable. Refresh school access.</p>;
 const {child,schoolName,academicYearLabel}=q.data;
 return <section className="space-y-3 rounded-lg border p-5" aria-label="My child"><p className="text-sm">{schoolName}</p><h3 className="text-2xl font-semibold">{child.displayName}</h3><dl className="grid grid-cols-2 gap-3 text-sm">{[['Class',child.className],['Section',child.sectionName],['Academic year',academicYearLabel],['Admission number',child.admissionNumber]].map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl><ParentAttendance uid={uid} scope={scope} admissionDate={child.admissionDate} asOf={q.data.asOf}/></section>;
}

function ParentAttendance({uid,scope,admissionDate,asOf}:{uid:string;scope:OwnedSchoolProfileScope;admissionDate:string;asOf:string}){
 const [open,setOpen]=useState(false),[month,setMonth]=useState(asOf.slice(0,7));
 const min=admissionDate.slice(0,7),max=asOf.slice(0,7);
 const valid=/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)&&month>=min&&month<=max;
 return <section className="space-y-3 border-t pt-4" aria-label="School attendance">
 <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Attendance</h4><Button type="button" variant="outline" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Hide attendance':'View attendance'}</Button></div>
 {open&&<><label className="block text-sm">Attendance month<input type="month" className="block w-full rounded border bg-transparent p-2 sm:w-auto" min={min} max={max} value={month} onChange={e=>setMonth(e.target.value)}/></label>
 {valid?<ParentAttendanceMonth key={month} uid={uid} scope={scope} month={month}/>:<p className="text-sm">Choose a month between admission and the current school date.</p>}</>}
 </section>;
}
function ParentAttendanceMonth({uid,scope,month}:{uid:string;scope:OwnedSchoolProfileScope;month:string}){
 const q=useQuery({...opts,queryKey:['owned-school-parent-attendance',uid,scope.organisationId,scope.yearId,scope.learnerPersonId,month],queryFn:()=>readOwnedSchoolParentAttendance(scope,month)});
 if(q.isFetching)return <p role="status" className="text-sm">Verifying attendance…</p>;
 if(q.isError||!q.data)return <div role="alert" className="space-y-2 text-sm"><p>Attendance unavailable. Refresh access or contact the school office.</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry attendance</Button></div>;
 const r=q.data,unrecorded=r.days.length-r.recordedDays;
 const labels=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 const start=(new Date(month+'-01T00:00:00Z').getUTCDay()+6)%7,last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
 const marks=new Map(r.days.map(d=>[d.day,d.status]));
 return <div className="space-y-3"><div className="flex flex-wrap justify-between items-center gap-2"><p className="text-xs text-slate-500">Recorded through {r.asOf} (IST)</p><Button type="button" variant="outline" onClick={()=>void q.refetch()}>Refresh attendance</Button></div>
 <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Present',r.present],['Absent',r.absent],['Not recorded',unrecorded],['Recorded-day rate',r.recordedDays?(100*r.present/r.recordedDays).toFixed(1)+'%':'Not available']].map(([label,value])=><div className="rounded border p-2" key={label}><dt className="text-xs">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
 <p className="text-xs text-slate-500">Attendance rate is present ÷ recorded days. Unrecorded days can include holidays and days not yet marked; they are not absences.</p>
 <div className="grid grid-cols-7 gap-1 text-center" aria-label="Monthly attendance calendar">{labels.map(label=><div key={label} className="text-xs font-medium">{label}</div>)}{Array.from({length:start},(_,i)=><div key={'blank'+i} aria-hidden="true"/>)}{Array.from({length:last},(_,i)=>{
 const day=month+'-'+String(i+1).padStart(2,'0'),status=marks.get(day),label=status==='present'?'Present':status==='absent'?'Absent':marks.has(day)?'Not recorded':'Outside reporting period';
 return <div key={day} aria-label={day+': '+label} className={'rounded border p-1 text-xs '+(status==='present'?'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200':status==='absent'?'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200':marks.has(day)?'bg-slate-50 dark:bg-slate-900':'opacity-40')}><div>{i+1}</div><div aria-hidden="true">{status==='present'?'P':status==='absent'?'A':marks.has(day)?'—':'·'}</div></div>;
 })}</div><p className="text-xs">P = Present · A = Absent · — = Not recorded · · = Outside reporting period</p>
 </div>;
}
