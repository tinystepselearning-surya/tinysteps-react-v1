import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import {listFamilyIntakes,saveFamilyIntake,setFamilyIntakeAccess,type FamilyIntake,type FamilyProfile,type ParentRole} from '../../services/ownedSchoolFamilyIntakeService';
import OwnedSchoolFamilyReview from './OwnedSchoolFamilyReview';
const input='block w-full rounded border bg-transparent p-2';
const options={staleTime:0,gcTime:0,retry:false as const,refetchOnMount:'always' as const,refetchOnWindowFocus:'always' as const};

export default function OwnedSchoolFamilyIntakes({uid,organisationId=null,admin=false}:{uid:string;organisationId?:string|null;admin?:boolean}){
  const [cursors,setCursors]=useState<Array<string|null>>([null]),[selected,setSelected]=useState('');
  const afterId=cursors[cursors.length-1];
  const q=useQuery({...options,queryKey:['school-family-intakes',uid,organisationId,afterId],queryFn:()=>listFamilyIntakes(organisationId,afterId)});
  const parent=organisationId===null;
  return <section className="space-y-3 rounded border p-4" aria-label="Family records">
    <h3 className="text-lg font-semibold">{parent?'Complete your family details':'Student and parent onboarding'}</h3>
    <p className="text-sm">{parent?'Review the details provided by the school. Changes are saved for school review.':'Imported records can be incomplete. Review the family before creating accounts or registering students.'}</p>
    {q.isFetching?<p role="status">Verifying family access…</p>:q.isError||!q.data?<p role="alert">Family records unavailable. Refresh to verify access.</p>:<>
      {!q.data.records.length&&<p className="text-sm">{parent?'No family records have been shared with this account.':'No imported family records on this page.'}</p>}
      {q.data.records.map(r=><div className="space-y-2 rounded border p-3" key={r.organisationId+':'+r.intakeId}>
        <p className="font-medium">{r.profile.studentName} · {r.classLabel}</p>
        <p className="text-xs">{r.intakeId} · {r.profile.primaryContactRole?`Primary contact: ${r.profile.primaryContactRole}`:'Primary contact not selected'}</p>
        <Button type="button" variant="outline" onClick={()=>setSelected(selected===r.organisationId+':'+r.intakeId?'':r.organisationId+':'+r.intakeId)}>{selected===r.organisationId+':'+r.intakeId?'Close':'Edit details'}</Button>
        {selected===r.organisationId+':'+r.intakeId&&<FamilyEditor key={r.intakeId+':'+r.revision} record={r} parent={parent} admin={admin} onSaved={()=>void q.refetch()}/>}
      </div>)}
      <div className="flex gap-2"><Button type="button" variant="outline" disabled={cursors.length===1} onClick={()=>{setSelected('');setCursors(c=>c.slice(0,-1));}}>Previous families</Button><Button type="button" variant="outline" disabled={!q.data.nextCursor} onClick={()=>{setSelected('');setCursors(c=>[...c,q.data!.nextCursor]);}}>Next families</Button></div>
    </>}
    <Button type="button" variant="outline" disabled={q.isFetching} onClick={()=>{setSelected('');void q.refetch();}}>Refresh families</Button>
  </section>;
}

function FamilyEditor({record,parent,admin,onSaved}:{record:FamilyIntake;parent:boolean;admin:boolean;onSaved:()=>void}){
  const [p,setProfile]=useState<FamilyProfile>(()=>structuredClone(record.profile)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[review,setReview]=useState(false),[selectedLearner,setSelectedLearner]=useState('');
  const dirty=JSON.stringify(p)!==JSON.stringify(record.profile);
  function change<K extends keyof FamilyProfile>(key:K,value:FamilyProfile[K]){setProfile(old=>({...old,[key]:value}));setReview(false);}
  function contact(role:ParentRole,key:'name'|'email'|'phones',value:string|string[]|null){
    setProfile(old=>{const next={...old,[role]:{...old[role],[key]:value}};if(next.primaryContactRole===role&&(key==='phones'&&!next[role].phones.includes(next.primaryPhone??'')||key==='name'&&!value)){next.primaryPhone=null;if(key==='name')next.primaryContactRole=null;}return next;});setReview(false);
  }
  async function save(){setBusy(true);setError('');try{await saveFamilyIntake(record,{...p,studentName:p.studentName.trim(),father:{...p.father,name:p.father.name?.trim()||null},mother:{...p.mother,name:p.mother.name?.trim()||null}},parent);onSaved();}catch{setError('Save could not be confirmed. Refresh before retrying; another person may have updated this record.');}finally{setBusy(false);}}
  async function grant(role:ParentRole,uid:string|null){setBusy(true);setError('');try{await setFamilyIntakeAccess(record,role,uid);onSaved();}catch{setError('Access could not be updated. Check the exact parent account email and refresh the record.');}finally{setBusy(false);}}
  return <div className="space-y-3 border-t pt-3">
    {record.sourceNotes&&!parent&&<p className="text-sm">Review: {record.sourceNotes}</p>}
    <form onSubmit={e=>{e.preventDefault();void save();}} className="space-y-3">
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm">Student name<input className={input} required maxLength={100} value={p.studentName} onChange={e=>change('studentName',e.target.value)}/></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Age (years, if known)<input className={input} type="number" min={0} max={25} step={1} value={p.ageYears??''} onChange={e=>change('ageYears',e.target.value===''?null:Number(e.target.value))}/></label><label className="text-sm">Date of birth (if known)<input className={input} type="date" max={new Date().toISOString().slice(0,10)} value={p.dateOfBirth??''} onChange={e=>change('dateOfBirth',e.target.value||null)}/></label></div>
        {(['father','mother'] as const).map(role=><fieldset className="space-y-2 rounded border p-3" key={role}><legend className="capitalize">{role}</legend>
          <label className="block text-sm">{role==='father'?'Father':'Mother'} name<input className={input} maxLength={100} value={p[role].name??''} onChange={e=>contact(role,'name',e.target.value||null)}/></label>
          <label className="block text-sm">{role==='father'?'Father':'Mother'} email<input className={input} type="email" maxLength={254} value={p[role].email??''} onChange={e=>contact(role,'email',e.target.value.trim().toLowerCase()||null)}/></label>
          {[0,1,2].map(i=><label className="block text-sm" key={i}>{role==='father'?'Father':'Mother'} phone {i+1}<input className={input} type="tel" placeholder="+919876543210" value={p[role].phones[i]??''} onChange={e=>{const n=[...p[role].phones];n[i]=e.target.value.replace(/[\s()-]/g,'');contact(role,'phones',n.filter(Boolean));}}/></label>)}
        </fieldset>)}
        {p.unassignedPhones.length>0&&<p className="text-sm">Phone ownership to confirm: {p.unassignedPhones.join(', ')}. Add each number to the correct parent above.</p>}
        {p.unassignedPhones.length>0&&<Button type="button" variant="outline" disabled={!p.unassignedPhones.every(n=>[...p.father.phones,...p.mother.phones].includes(n))} onClick={()=>change('unassignedPhones',[])}>Confirm all unassigned phones have been allocated</Button>}
        <label className="block text-sm">Primary contact person<select className={input} value={p.primaryContactRole??''} onChange={e=>{change('primaryContactRole',(e.target.value||null) as ParentRole|null);change('primaryPhone',null);}}><option value="">Select contact</option>{(['father','mother'] as const).map(role=><option key={role} value={role} disabled={!p[role].name}>{role==='father'?'Father':'Mother'}{p[role].name?': '+p[role].name:''}</option>)}</select></label>
        <label className="block text-sm">Primary phone<select className={input} value={p.primaryPhone??''} onChange={e=>change('primaryPhone',e.target.value||null)}><option value="">Select phone</option>{(p.primaryContactRole?p[p.primaryContactRole].phones:[]).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        <Button type="submit" disabled={!dirty}>{busy?'Saving…':'Save family details'}</Button>
      </fieldset>
    </form>
    {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
    {!parent&&admin&&<div className="space-y-3 border-t pt-3">
      <p className="text-sm">A login is separate from this imported record. Review an exact email in the existing parent account workflow, then explicitly share this record with that account.</p>
      {(['father','mother'] as const).map(role=><AccessEditor key={role} role={role} record={record} busy={busy||dirty} grant={uid=>void grant(role,uid)}/>)}
      <Button type="button" variant="outline" disabled={dirty||busy||!p.primaryContactRole||!p[p.primaryContactRole].email} onClick={()=>setReview(v=>!v)}>Review primary parent account and students</Button>
      {review&&p.primaryContactRole&&<OwnedSchoolFamilyReview organisationId={record.organisationId} initialEmail={p[p.primaryContactRole].email??''} initialGuardianName={p[p.primaryContactRole].name??''} initialStudentName={p.studentName} initialAgeYears={p.ageYears} onSelect={s=>setSelectedLearner(s?.learnerName??'')}/>}
      {selectedLearner&&<p role="status" className="text-sm">Reviewed learner: {selectedLearner}. Complete school admission and registration in the Students section.</p>}
    </div>}
  </div>;
}
function AccessEditor({role,record,busy,grant}:{role:ParentRole;record:FamilyIntake;busy:boolean;grant:(uid:string|null)=>void}){
  const [uid,setUid]=useState(''),link=record.linkedParents?.[role];
  return <div className="space-y-2 rounded border p-3"><p className="text-sm capitalize">{role} account: {link?'shared':'not shared'}</p>{link?<Button type="button" variant="outline" disabled={busy} onClick={()=>grant(null)}>Revoke {role} editing access</Button>:<><label className="block text-sm">Reviewed {role} account UID<input className={input} value={uid} onChange={e=>setUid(e.target.value.trim())} disabled={busy}/></label><Button type="button" variant="outline" disabled={busy||!uid||!record.profile[role].email} onClick={()=>grant(uid)}>Share with reviewed {role} account</Button></>}</div>;
}
