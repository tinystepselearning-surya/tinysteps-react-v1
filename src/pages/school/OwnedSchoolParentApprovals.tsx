import {useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {listOwnedSchoolParentApprovals,setOwnedSchoolParentAccess,type OwnedSchoolProfileScope,type SchoolParentApproval} from '../../services/ownedSchoolService';
export default function OwnedSchoolParentApprovals({uid,scope}:{uid:string;scope:OwnedSchoolProfileScope}){
 const q=useQuery({queryKey:['owned-school-parent-approvals',uid,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>listOwnedSchoolParentApprovals(scope),staleTime:0,gcTime:0,retry:false,refetchOnWindowFocus:'always'});
 const [confirmed,setConfirmed]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 async function update(a:SchoolParentApproval,active:boolean){
  if(lock.current||!confirmed)return;
  lock.current=true;setPending(true);setError('');
  try{await setOwnedSchoolParentAccess(scope,a,active);setConfirmed(false);await q.refetch();}
  catch{setConfirmed(false);setError('Change could not be confirmed. Refresh and review access before retrying.');await q.refetch();}
  finally{lock.current=false;setPending(false);}
 }
 return <section className="space-y-3 rounded border p-3" aria-label="Parent portal access">
 <h5 className="font-semibold">Parent portal access</h5><p className="text-sm">Approve access only after checking the verified family relationship and applicable access restrictions. Contact nomination alone does not grant portal access.</p>
 {q.isFetching?<p role="status">Verifying guardian approvals…</p>:q.isError||!q.data?<div role="alert">Approvals unavailable. <Button type="button" variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>:<>
 <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={pending}/>I have reviewed the permitted school access for this guardian.</label>
 {!q.data.length?<p className="text-sm">No eligible verified guardians.</p>:<ul className="divide-y">{q.data.map(a=><li key={a.guardianPersonId+':'+a.relationshipType} className="flex flex-wrap items-center justify-between gap-2 py-2"><div><p className="font-medium">{a.displayName}</p><p className="text-xs">{a.relationshipType} · {a.approved?(a.requiresReview?'Approval requires review':'Approved'):'Not approved'}</p></div><div className="flex gap-2">{a.eligible&&(!a.approved||a.requiresReview)&&<Button type="button" variant="outline" disabled={pending||!confirmed} onClick={()=>void update(a,true)}>{a.approved?'Review and approve again':'Approve access'}</Button>}{a.approved&&<Button type="button" variant="outline" disabled={pending||!confirmed} onClick={()=>void update(a,false)}>Revoke access</Button>}</div></li>)}</ul>}</>}
 {error&&<p role="alert" className="text-sm">{error}</p>}
 </section>;
}
