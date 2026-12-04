import {useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Button} from '@components/ui/button';
import {createReviewedSchoolParent} from '../../services/ownedSchoolService';

const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
export default function OwnedSchoolParentOnboarding({email,initialName='',onCreated,onClose}:{email:string;initialName?:string;onCreated:()=>void;onClose:()=>void}){
 const [pending,setPending]=useState(false);
 const [result,setResult]=useState<{email:string;resetLink:string|null}|null>(null);
 const [notice,setNotice]=useState('');
 const [blocked,setBlocked]=useState(false);
 const lock=useRef(false);
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(lock.current||blocked||result)return;
  const data=new FormData(event.currentTarget),value=(key:string)=>String(data.get(key)??'').trim();
  if(!data.has('confirm'))return;
  const country=value('country'),phone=value('phone');
  if((country&&!phone)||(!country&&phone)|| (country&&!/^\d{1,4}$/.test(country)) || (phone&&!/^\d{6,15}$/.test(phone))){
   setNotice('Enter both a valid country code and phone number, or leave both blank.');return;
  }
  lock.current=true;setPending(true);setNotice('');
  void (async()=>{
   try{
    const created=await createReviewedSchoolParent({email,displayName:value('name'),...(phone?{phoneCountryCode:'+'+country,phoneLocal:phone}:{})});
    setResult(created);onCreated();
   }catch(error){
    setBlocked(true);
    const code=(error as {code?:string}|null)?.code;
    setNotice(code==='already-exists'?'An account or phone number already exists. Reconcile the existing user; do not create another.':'Account creation could not be confirmed. Review central User Management and repeat the family lookup before retrying.');
   }finally{lock.current=false;setPending(false);}
  })();
 }
 async function copyLink(){
  if(!result?.resetLink)return;
  try{await navigator.clipboard.writeText(result.resetLink);setNotice('Password setup link copied. Share it privately with the verified parent.');}
  catch{setNotice('Could not copy the link. Select and copy it manually.');}
 }
 return <section className="space-y-3 rounded-md border p-3" aria-label="Parent account onboarding">
  <div className="flex justify-between gap-2"><h6 className="font-medium">Create central parent account</h6><Button type="button" variant="outline" disabled={pending} onClick={onClose}>Close</Button></div>
  {result?<div className="space-y-2">
   <p role="status" className="text-sm">Parent account created. Family lookup will recheck the canonical identity before admission.</p>
   {result.resetLink?<><p className="text-sm">Share this one-time password setup link only with the verified parent. No email has been sent by this form.</p><label className="block space-y-1 text-sm">Private password setup link<input readOnly value={result.resetLink} className={field}/></label><Button type="button" variant="outline" onClick={()=>void copyLink()}>Copy password setup link</Button></>:<p role="alert" className="text-sm">The account was created, but a password setup link was not returned. Arrange password reset through central account support; do not create a second account.</p>}
  </div>:<form onSubmit={submit} className="space-y-3"><fieldset disabled={pending||blocked} className="space-y-3">
   <label className="block space-y-1 text-sm">Reviewed email<input type="email" value={email} readOnly className={field}/></label>
   <label className="block space-y-1 text-sm">Parent full name<input name="name" required minLength={2} maxLength={100} defaultValue={initialName} className={field}/></label>
   <div className="grid gap-2 sm:grid-cols-2"><label className="block space-y-1 text-sm">Country calling code<input name="country" inputMode="numeric" pattern="[0-9]{1,4}" maxLength={4} placeholder="91" className={field}/></label><label className="block space-y-1 text-sm">Phone number<input name="phone" inputMode="numeric" pattern="[0-9]{6,15}" maxLength={15} className={field}/></label></div>
   <p className="text-xs text-slate-500">Uses the existing central account service. No shared password, child login, school registration or guardian access is created by this form.</p>
   <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/><span>I have checked existing accounts, alternate emails and phone numbers, verified the parent identity, and confirmed permission to create the account.</span></label>
   <Button type="submit" disabled={pending||blocked}>{pending?'Creating…':'Create parent account'}</Button>
  </fieldset></form>}
  {notice&&<p role="status" className="text-sm">{notice}</p>}
 </section>;
}
