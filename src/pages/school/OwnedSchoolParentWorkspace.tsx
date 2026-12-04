import {useState} from 'react';
import {Link,Navigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {useAuthStore} from '../../store/useAuthStore';
import TinyStepsBrand from '../../components/common/TinyStepsBrand';
import {listOwnedSchoolParentChildren,readOwnedSchoolParentChild,type OwnedSchoolParentChild,type OwnedSchoolProfileScope} from '../../services/ownedSchoolService';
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
 return <section className="space-y-3 rounded-lg border p-5" aria-label="My child"><p className="text-sm">{schoolName}</p><h3 className="text-2xl font-semibold">{child.displayName}</h3><dl className="grid grid-cols-2 gap-3 text-sm">{[['Class',child.className],['Section',child.sectionName],['Academic year',academicYearLabel],['Admission number',child.admissionNumber]].map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl></section>;
}
