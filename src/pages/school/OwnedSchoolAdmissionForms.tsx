import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import OwnedSchoolFamilyReview, { type ReviewedFamilySelection } from './OwnedSchoolFamilyReview';
import { Button } from '@components/ui/button';
import { approveOwnedSchoolAdmission, completeOwnedSchoolAdmission, revokeOwnedSchoolAdmission, changeOwnedSchoolRegistration } from '../../services/ownedSchoolService';
import type { OwnedSchoolMode, SchoolYearSummary, SchoolSectionSummary, SchoolStudentSummary } from '../../services/ownedSchoolService';

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const codePattern = '[A-Za-z0-9][A-Za-z0-9\\-]{0,31}';
function messageFor(error: unknown): string {
  const code = (error as {code?: string} | null)?.code;
  if (code === 'functions/permission-denied') return 'Access unavailable. Refresh or sign in again.';
  if (code === 'functions/already-exists') return 'The admission or registration already exists.';
  if (code === 'functions/invalid-argument') return 'Check the codes, details and dates.';
  return 'Unable to confirm the operation. Refresh and review the records before retrying.';
}
function useSubmission() {
  const lock = useRef(false);
  const [pending,setPending] = useState(false);
  const [notice,setNotice] = useState<{text: string; error: boolean} | null>(null);
  async function run(operation: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true; setPending(true); setNotice(null);
    try { setNotice({text: await operation(), error: false}); }
    catch(error) { setNotice({text: messageFor(error), error: true}); }
    finally { lock.current = false; setPending(false); }
  }
  return {pending,notice,run};
}
function Notice({notice}: {notice: {text: string; error: boolean} | null}) {
  return notice ? <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'text-sm text-red-600' : 'text-sm text-slate-600 dark:text-slate-300'}>{notice.text}</p> : null;
}
export function OwnedSchoolAdmissionForms({mode,year,sections,onSaved}: {mode: OwnedSchoolMode; year: SchoolYearSummary; sections: SchoolSectionSummary[]; onSaved: () => void}) {
  const [action,setAction] = useState<'approve'|'complete'|'revoke'|null>(null);
  const [selection,setSelection]=useState<ReviewedFamilySelection|null>(null);
  return <div className="space-y-3">
    <h4 className="text-sm font-semibold">Admissions</h4>
    <div className="flex flex-wrap gap-2">
      {mode === 'admin' && year.status === 'open' && sections.length > 0 && <Button type="button" variant="outline" onClick={() => {setSelection(null);setAction('approve');}}>Approve admission</Button>}
      <Button type="button" variant="outline" onClick={() => {setSelection(null);setAction('complete');}}>Complete approved admission</Button>
      {mode === 'admin' && <Button type="button" variant="outline" onClick={() => {setSelection(null);setAction('revoke');}}>Revoke approval</Button>}
      {action && <Button type="button" variant="outline" onClick={() => {setSelection(null);setAction(null);}}>Close form</Button>}
    </div>
    {action==='approve' && mode==='admin' && <OwnedSchoolFamilyReview organisationId={year.organisationId} onSelect={setSelection}/>}
    {action && <AdmissionForm key={action+':'+(selection?.learnerPersonId??'')+':'+(selection?.guardianPersonId??'')+':'+(selection?.relationshipType??'')} action={action} year={year} sections={sections} onSaved={onSaved} selection={selection}/>}
  </div>;
}
function AdmissionForm({action,year,sections,onSaved,selection}: {action:'approve'|'complete'|'revoke'; year:SchoolYearSummary; sections:SchoolSectionSummary[]; onSaved:()=>void;selection:ReviewedFamilySelection|null}) {
  const {pending,notice,run}=useSubmission();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key:string) => String(data.get(key) ?? '').trim();
    const approvalId = value('approvalId').toUpperCase();
    if (!data.has('confirm')) return;
    void run(async()=>{
      if(action==='approve') {
        const relationshipType = selection?.relationshipType ?? (value('relationshipType') === 'guardian' ? 'guardian' : 'parent');
        const id = await approveOwnedSchoolAdmission({organisationId:year.organisationId,yearId:year.yearId,sectionId:value('sectionId'),learnerPersonId:selection?.learnerPersonId??value('learnerPersonId'),guardianPersonId:selection?.guardianPersonId??value('guardianPersonId'),relationshipType,admissionDate:value('admissionDate'),approvalId,admissionNumber:value('admissionNumber').toUpperCase()});
        return 'Approval '+id+' saved. Complete it using this approval code.';
      }
      if(action==='revoke') { await revokeOwnedSchoolAdmission(year.organisationId,approvalId); return 'Approval revoked.'; }
      const result = await completeOwnedSchoolAdmission(year.organisationId,approvalId);
      if(result.yearId===year.yearId) onSaved();
      return 'Admission '+result.admissionNumber+' completed for '+result.yearId+'. Select that academic year to view the student.';
    });
  }
  return <form onSubmit={submit} className="space-y-3 rounded-md border p-3">
    <fieldset disabled={pending} className="space-y-3">
      <label className="block space-y-1 text-sm font-medium">Approval code<input name="approvalId" required maxLength={32} pattern={codePattern} className={inputClass} autoComplete="off"/></label>
      {action==='approve' ? <>
        <p className="text-xs text-slate-500">Use verified existing canonical person IDs from central identity management. This does not create a new student, guardian or account.</p>
        {selection ? <div className="rounded border p-2 text-sm"><p>Selected learner: {selection.learnerName}</p><p>Guardian: {selection.guardianName} ({selection.relationshipType})</p></div> : <>
        <label className="block space-y-1 text-sm">Learner person ID<input name="learnerPersonId" required maxLength={128} className={inputClass} autoComplete="off"/></label>
        <label className="block space-y-1 text-sm">Guardian person ID<input name="guardianPersonId" required maxLength={128} className={inputClass} autoComplete="off"/></label>
        <label className="block space-y-1 text-sm">Relationship<select name="relationshipType" className={inputClass}><option value="parent">Parent</option><option value="guardian">Guardian</option></select></label></>}
        <label className="block space-y-1 text-sm">Class and section<select name="sectionId" required className={inputClass}><option value="">Select section</option>{sections.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>
        <label className="block space-y-1 text-sm">Admission number<input name="admissionNumber" required maxLength={32} pattern={codePattern} className={inputClass} autoComplete="off"/></label>
        <label className="block space-y-1 text-sm">Admission date<input type="date" name="admissionDate" required min={year.startDate} max={year.endDate} className={inputClass}/></label>
      </> : <p className="text-xs text-slate-500">The approval code identifies a reviewed admission within this centre, regardless of the currently selected year.</p>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/><span>{action==='approve' ? 'I have verified the identities, guardian relationship, consent and school admission details.' : action==='complete' ? 'I confirm that this reviewed admission should be completed.' : 'I confirm that this unconsumed approval should be revoked.'}</span></label>
      <Button type="submit" disabled={pending}>{pending?'Saving…':action==='approve'?'Save approval':action==='complete'?'Complete admission':'Revoke approval'}</Button>
    </fieldset>
    <Notice notice={notice}/>
  </form>;
}

export function OwnedSchoolRegistrationForm({student,year,sections,onSaved,onClose}: {student:SchoolStudentSummary;year:SchoolYearSummary;sections:SchoolSectionSummary[];onSaved:()=>void;onClose:()=>void}) {
  const [action,setAction]=useState<'transfer'|'withdraw'>('transfer');
  const {pending,notice,run}=useSubmission();
  const targets=sections.filter(s=>s.sectionId!==student.sectionId);
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    if(!data.has('confirm')) return;
    const common={organisationId:student.organisationId,yearId:student.yearId,learnerPersonId:student.learnerPersonId,expectedRevision:student.revision??0,effectiveDate:String(data.get('effectiveDate')??''),reason:String(data.get('reason')??'').trim()};
    void run(async()=>{
      await changeOwnedSchoolRegistration(action==='transfer'?{...common,action,targetSectionId:String(data.get('targetSectionId')??'')}:{...common,action});
      onSaved();return 'School registration updated.';
    });
  }
  return <form onSubmit={submit} className="space-y-3 rounded-md border p-3">
    <h4 className="font-medium">Manage registration — {student.displayName}</h4>
    <fieldset disabled={pending} className="space-y-3">
      <label className="block space-y-1 text-sm">Action<select className={inputClass} value={action} onChange={e=>setAction(e.target.value==='withdraw'?'withdraw':'transfer')}><option value="transfer">Transfer section</option><option value="withdraw">Withdraw from school year</option></select></label>
      {action==='transfer' && <label className="block space-y-1 text-sm">New section<select name="targetSectionId" required className={inputClass}><option value="">Select section</option>{targets.map(s=><option key={s.sectionId} value={s.sectionId}>{s.className} · {s.sectionName}</option>)}</select></label>}
      <label className="block space-y-1 text-sm">Effective date<input name="effectiveDate" type="date" required min={student.admissionDate} max={year.endDate} className={inputClass}/></label>
      <label className="block space-y-1 text-sm">Reason<input name="reason" maxLength={120} required className={inputClass} autoComplete="off"/></label>
      <p className="text-xs text-slate-500">This changes only this school-year registration. The student's canonical identity and online programmes are unaffected.</p>
      <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/><span>I confirm this {action === 'withdraw' ? 'withdrawal' : 'section transfer'}.</span></label>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={pending}>{pending?'Saving…':'Save registration change'}</Button><Button type="button" variant="outline" onClick={onClose}>Cancel</Button></div>
    </fieldset>
    <Notice notice={notice}/>
  </form>;
}
