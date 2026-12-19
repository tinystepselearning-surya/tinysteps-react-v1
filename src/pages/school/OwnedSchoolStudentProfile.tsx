import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@components/ui/button';
import OwnedSchoolParentApprovals from './OwnedSchoolParentApprovals';
import {StudentAttendanceMonth} from './OwnedSchoolAttendanceReports';
import {StudentSchoolFees} from './OwnedSchoolFeeManagement';
import {readOwnedSchoolProfile,updateOwnedSchoolProfile,updateOwnedSchoolHealth,type OwnedSchoolHealthDetails,nominateOwnedSchoolGuardian,type OwnedSchoolProfileScope,type OwnedSchoolStudentProfile,type OwnedSchoolMode,type OwnedSchoolGuardianChoice} from '../../services/ownedSchoolService';
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
export default function OwnedSchoolStudentProfile({uid,mode,scope,onClose}:{uid:string;mode:OwnedSchoolMode;scope:OwnedSchoolProfileScope;onClose:()=>void}){
 const query=useQuery({queryKey:['owned-school-profile',uid,mode,scope.organisationId,scope.yearId,scope.learnerPersonId],queryFn:()=>readOwnedSchoolProfile(scope),staleTime:0,gcTime:0,retry:false,refetchOnMount:'always',refetchOnWindowFocus:'always'});
 return <section aria-label="School student profile" className="space-y-3 rounded-md border p-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">School student profile</h4><div className="flex gap-2"><Button type="button" variant="outline" disabled={query.isFetching} onClick={()=>void query.refetch()}>Refresh</Button><Button type="button" variant="outline" onClick={onClose}>Close</Button></div></div>
  {query.isFetching?<p role="status" className="text-sm">Verifying profile access…</p>:query.isError||!query.data?<p role="alert" className="text-sm">School profile could not be verified.</p>:<ProfileEditor key={query.data.student.learnerPersonId+':'+(query.data.details?.revision??'inactive')} scope={scope} mode={mode} profile={query.data} refresh={()=>void query.refetch()}/>}
  {!query.isFetching&&!query.isError&&query.data&&<>{mode==='admin'&&<OwnedSchoolParentApprovals key={JSON.stringify(scope)} uid={uid} scope={scope}/>}<StudentAttendanceMonth key={scope.learnerPersonId} uid={uid} scope={scope}/><StudentSchoolFees uid={uid} mode={mode} scope={scope}/></>}
 </section>;
}
function guardianKey(g:OwnedSchoolGuardianChoice){return JSON.stringify([g.guardianPersonId,g.relationshipType]);}
function ProfileEditor({scope,mode,profile,refresh}:{scope:OwnedSchoolProfileScope;mode:OwnedSchoolMode;profile:OwnedSchoolStudentProfile;refresh:()=>void}){
 const [pending,setPending]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false);
 const {student,details,contactGuardian,guardianNeedsReview,eligibleGuardians}=profile;
 const [allergyStatus,setAllergyStatus]=useState<OwnedSchoolHealthDetails['allergyStatus']>(details?.health?.allergyStatus??'unknown');
 if(!details)return <div className="space-y-2"><p className="font-medium">{student.displayName}</p><p className="text-sm">{student.className} · {student.sectionName} · {student.status}</p><p className="text-sm text-slate-500">Operational contact details are unavailable for historical or inactive registrations.</p></div>;
 const revision=details.revision;
 const health=details.health??{bloodGroup:null,allergyStatus:'unknown',allergyDetails:null};
 async function save(fn:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setPending(true);setNotice('');
  try{await fn();refresh();}
  catch{setNotice('Unable to confirm this change. Refresh the profile before retrying.');}
  finally{lock.current=false;setPending(false);}
 }
 function update(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const d=new FormData(event.currentTarget),value=(key:string)=>String(d.get(key)??'').trim();
  if(!d.has('confirm'))return;
  const name=value('contactName'),phone=value('contactPhone'),relationship=value('contactRelationship');
  if((name||phone||relationship)&&(!name||!relationship||!/^\+[1-9]\d{7,14}$/.test(phone))){setNotice('Enter all three emergency contact fields with an international phone number, or clear all three.');return;}
  void save(()=>updateOwnedSchoolProfile(scope,{expectedRevision:revision,preferredLanguage:value('language')||null,emergencyContact:name?{name,phone,relationship}:null,contactPermissionConfirmed:true}));
 }
 function updateHealth(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const d=new FormData(event.currentTarget);
  if(!d.has('healthConfirm'))return;
  const allergyDetails=allergyStatus==='reported'?String(d.get('allergyDetails')??'').trim():null;
  if(allergyStatus==='reported'&&!allergyDetails){setNotice('Enter the allergies reported by the parent or guardian.');return;}
  const bloodGroup=(String(d.get('bloodGroup')??'')||null) as OwnedSchoolHealthDetails['bloodGroup'];
  void save(()=>updateOwnedSchoolHealth(scope,{expectedRevision:revision,health:{bloodGroup,allergyStatus,allergyDetails},healthPermissionConfirmed:true}));
 }
 function nominate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const d=new FormData(event.currentTarget);
  if(!d.has('confirm'))return;
  const value=String(d.get('guardian')??''),choice=eligibleGuardians.find(g=>guardianKey(g)===value);
  if(value&&!choice)return;
  void save(()=>nominateOwnedSchoolGuardian(scope,{expectedRevision:revision,contactGuardian:choice?{guardianPersonId:choice.guardianPersonId,relationshipType:choice.relationshipType}:null,reviewConfirmed:true}));
 }
 return <div className="space-y-4">
  <div><p className="font-medium">{student.displayName}</p><p className="text-sm">{student.admissionNumber??'No admission number'} · {student.className} · {student.sectionName}</p><p className="text-xs text-slate-500">School-year details only. Central identity information is maintained separately.</p></div>
  <form onSubmit={update} className="space-y-3">
   <fieldset disabled={pending} className="space-y-3">
    <label className="block space-y-1 text-sm">Preferred communication language<input name="language" maxLength={60} defaultValue={details.preferredLanguage??''} className={field}/></label>
    <h5 className="font-medium">Emergency contact</h5>
    <label className="block space-y-1 text-sm">Contact name<input name="contactName" maxLength={120} defaultValue={details.emergencyContact?.name??''} className={field} autoComplete="off"/></label>
    <label className="block space-y-1 text-sm">Phone with country code<input type="tel" name="contactPhone" maxLength={16} defaultValue={details.emergencyContact?.phone??''} placeholder="+91…" className={field} autoComplete="off"/></label>
    <label className="block space-y-1 text-sm">Relationship<input name="contactRelationship" maxLength={120} defaultValue={details.emergencyContact?.relationship??''} className={field}/></label>
    <p className="text-xs text-slate-500">An emergency contact is not an authorized pickup person or a portal-access grant. Clear all three fields to remove the contact.</p>
    <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/><span>I confirm these contact details are current and permitted for school use.</span></label>
    <Button type="submit" disabled={pending}>{pending?'Saving…':'Save school details'}</Button>
   </fieldset>
  </form>
  <form onSubmit={updateHealth} className="space-y-3 border-t pt-3" aria-label="School health details">
   <fieldset disabled={pending} className="space-y-3">
    <legend className="font-medium">Health details</legend>
    <p className="text-xs text-slate-500">Record information supplied by the parent or guardian for this school year. Not recorded means unknown. Share only necessary allergy information.</p>
    <label className="block space-y-1 text-sm">Blood group<select name="bloodGroup" defaultValue={health.bloodGroup??''} className={field}><option value="">Not recorded</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(group=><option key={group} value={group}>{group}</option>)}</select></label>
    <label className="block space-y-1 text-sm">Allergies<select name="allergyStatus" value={allergyStatus} onChange={event=>setAllergyStatus(event.target.value as OwnedSchoolHealthDetails['allergyStatus'])} className={field}><option value="unknown">Not recorded</option><option value="none-reported">None reported by parent or guardian</option><option value="reported">Allergies reported</option></select></label>
    {allergyStatus==='reported'&&<label className="block space-y-1 text-sm">Reported allergy details<input type="text" name="allergyDetails" required maxLength={500} placeholder="For example: peanuts, eggs" defaultValue={health.allergyDetails??''} className={field} autoComplete="off"/></label>}
    <label className="flex items-start gap-2 text-sm"><input name="healthConfirm" type="checkbox" required className="mt-1"/><span>I confirm this information was checked with the parent or guardian and is permitted for school use.</span></label>
    <Button type="submit" disabled={pending}>{pending?'Saving…':'Save health details'}</Button>
   </fieldset>
  </form>
  <div className="space-y-2 border-t pt-3"><h5 className="font-medium">Nominated school guardian</h5>
   {guardianNeedsReview?<p role="alert" className="text-sm">The previous nomination is no longer supported by an active canonical relationship. Central review required.</p>:<p className="text-sm">{contactGuardian?contactGuardian.displayName+' ('+contactGuardian.relationshipType+')':'No guardian nominated for school contact.'}</p>}
   {mode==='admin'&&profile.canNominate&&<form onSubmit={nominate} className="space-y-2"><fieldset disabled={pending} className="space-y-2">
    <label className="block space-y-1 text-sm">Verified guardian<select name="guardian" defaultValue={contactGuardian?guardianKey(contactGuardian):''} className={field}><option value="">No nomination</option>{eligibleGuardians.map(g=><option key={guardianKey(g)} value={guardianKey(g)}>{g.displayName} · {g.relationshipType}</option>)}</select></label>
    <p className="text-xs text-slate-500">Only active canonical relationships are eligible. Nomination is for school communication, not custody or account access.</p>
    <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/><span>I have verified this school contact nomination with the family.</span></label>
    <Button type="submit" disabled={pending}>{pending?'Saving…':'Save guardian nomination'}</Button>
   </fieldset></form>}
  </div>
  {notice&&<p role="alert" className="text-sm text-red-600">{notice}</p>}
 </div>;
}

