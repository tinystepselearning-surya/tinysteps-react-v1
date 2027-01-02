import { useRef,useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@components/ui/button';
import CreateStudentForm from '../admin/StudentManagement/CreateStudentForm';
import OwnedSchoolParentOnboarding from './OwnedSchoolParentOnboarding';
import { reviewOwnedSchoolFamily } from '../../services/ownedSchoolService';
import type { OwnedSchoolFamily } from '../../services/ownedSchoolService';

export type ReviewedFamilySelection = {learnerPersonId:string;guardianPersonId:string;relationshipType:'parent'|'guardian';learnerName:string;guardianName:string};
const inputClass='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export default function OwnedSchoolFamilyReview({organisationId,onSelect,initialEmail='',initialGuardianName='',schoolClassOptions,initialSchoolClass,initialStudentName,initialAgeYears}: {organisationId:string;onSelect:(selection:ReviewedFamilySelection|null)=>void;initialEmail?:string;initialGuardianName?:string;schoolClassOptions?:string[];initialSchoolClass?:string;initialStudentName?:string;initialAgeYears?:number|null}) {
  const [email,setEmail]=useState(initialEmail);
  const [family,setFamily]=useState<OwnedSchoolFamily|null>(null);
  const [reviewed,setReviewed]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [onboarding,setOnboarding]=useState(false);
  const lock=useRef(false);
  async function review() {
    if(lock.current)return;
    lock.current=true;setPending(true);setError('');setReviewed(false);setFamily(null);onSelect(null);
    try {setFamily(await reviewOwnedSchoolFamily(organisationId,email.trim()));setReviewed(true);}
    catch {setError('Family review unavailable. Check central identity records before creating or linking another account.');}
    finally {lock.current=false;setPending(false);}
  }
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();void review();}
  return <section className="space-y-3 rounded-md border p-3">
    <h5 className="font-medium">Find existing family</h5>
    <p className="text-xs text-slate-500">Central admin only. Search the exact parent account email before creating a duplicate identity.</p>
    <form className="space-y-2" onSubmit={submit}>
      <label className="block space-y-1 text-sm">Parent email<input type="email" required maxLength={254} className={inputClass} value={email} autoComplete="off" disabled={pending||onboarding} onChange={e=>{setEmail(e.target.value);setFamily(null);setReviewed(false);setError('');onSelect(null);}}/></label>
      <Button type="submit" variant="outline" disabled={pending||onboarding}>{pending?'Reviewing…':'Review family'}</Button>
    </form>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {reviewed && !family && <p role="status" className="text-sm">No exact matching parent record. Check alternate email addresses, phone and existing central user records before creating an account.</p>}
    {reviewed&&!family&&!onboarding&&<Button type="button" variant="outline" onClick={()=>setOnboarding(true)}>Create new parent account</Button>}
    {onboarding&&<OwnedSchoolParentOnboarding key={email.trim().toLowerCase()} email={email.trim().toLowerCase()} initialName={initialGuardianName} onCreated={()=>void review()} onClose={()=>{setOnboarding(false);void review();}}/>}
    {reviewed && <a className="text-sm underline" href="/surya?tab=users" target="_blank" rel="noopener noreferrer">Open central User Management (parent account creation or editing)</a>}
    {family && <>
      <p className="text-sm font-medium">{family.parent.displayName}</p>
      {family.learners.length===0 && <p className="text-sm text-slate-500">No active guardian relationships with eligible learners found.</p>}
      <ul className="space-y-2">{family.learners.map(child=><li key={child.personId+':'+child.relationshipType} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2"><div><p className="text-sm font-medium">{child.displayName}</p><p className="text-xs capitalize text-slate-500">{child.relationshipType}{child.eligible?'':' · Inactive learner'}</p></div><Button type="button" variant="outline" disabled={!child.eligible} onClick={()=>onSelect({learnerPersonId:child.personId,guardianPersonId:family.parent.personId,relationshipType:child.relationshipType,learnerName:child.displayName,guardianName:family.parent.displayName})}>Select learner</Button></li>)}</ul>
      <p className="text-xs text-slate-500">If the child is genuinely new, create a central learner profile only after checking existing identities. School registration is a separate step.</p>
      <CreateStudentForm key={family.parent.accountUid} lockedParent={{id:family.parent.accountUid,displayName:family.parent.displayName}} schoolClassOptions={schoolClassOptions} initialSchoolClass={initialSchoolClass} initialStudentName={initialStudentName} initialAgeYears={initialAgeYears} onStudentCreated={()=>void review()}/>
      <a className="block text-sm underline" href="/surya?tab=students" target="_blank" rel="noopener noreferrer">Open central Students &amp; Enrollments for profile editing</a>
    </>}
  </section>;
}
