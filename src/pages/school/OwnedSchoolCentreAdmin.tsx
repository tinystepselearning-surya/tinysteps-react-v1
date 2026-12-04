import { useState,useRef } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@components/ui/button';
import { createOwnedSchoolCentre,setOwnedSchoolHead,type OwnedSchoolCentreSummary } from '../../services/ownedSchoolService';

const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
function errorMessage(error:unknown){
  const code=(error as {code?:string}|null)?.code;
  if(code==='functions/already-exists')return 'This centre code already exists. Refresh and check the existing record.';
  if(code==='functions/permission-denied')return 'Central administrator access is required.';
  return 'Unable to confirm the operation. Review the current records before retrying.';
}
export function OwnedSchoolCreateCentre({onSaved}:{onSaved:(centre:OwnedSchoolCentreSummary)=>void}){
  const [open,setOpen]=useState(false);
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState('');
  const lock=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(lock.current)return;
    const data=new FormData(event.currentTarget);
    if(!data.has('review'))return;
    lock.current=true;setPending(true);setMessage('');
    try{
      const centre=await createOwnedSchoolCentre({centreCode:String(data.get('code')??'').trim().toUpperCase(),name:String(data.get('name')??'').trim(),inventoryReviewed:true});
      setOpen(false);onSaved(centre);
    }catch(error){setMessage(errorMessage(error));}
    finally{lock.current=false;setPending(false);}
  }
  return <div className="space-y-2">
    {!open?<Button type="button" variant="outline" onClick={()=>{setMessage('');setOpen(true);}}>Add owned school</Button>:<form onSubmit={event=>void submit(event)} className="space-y-3 rounded-md border p-4">
      <h2 className="font-medium">Create owned school</h2>
      <fieldset disabled={pending} className="space-y-3">
        <label className="block space-y-1 text-sm">School name<input name="name" required maxLength={160} className={field}/></label>
        <label className="block space-y-1 text-sm">Permanent centre code<input name="code" required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9\\-]{1,31}" placeholder="C1" className={field}/></label>
        <p className="text-xs text-slate-500">Use C1 for Centre 1, C2 for Centre 2, and so on. Student numbers use this permanent centre code. This creates a new canonical school organisation. It does not convert or merge an existing school. Check the central school inventory for duplicate names, codes and alternate IDs first.</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="review" required className="mt-1"/><span>I have reviewed existing school records and confirmed that this centre is a new organisation.</span></label>
        <div className="flex gap-2"><Button type="submit" disabled={pending}>{pending?'Creating…':'Create school'}</Button><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancel</Button></div>
      </fieldset>
      {message&&<p role="alert" className="text-sm text-red-600">{message}</p>}
    </form>}
  </div>;
}
export function OwnedSchoolManageHead({centre}:{centre:OwnedSchoolCentreSummary}){
  const [open,setOpen]=useState(false);
  const [action,setAction]=useState<'grant'|'revoke'>(centre.status==='active'?'grant':'revoke');
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState<{text:string;warning:boolean}|null>(null);
  const lock=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(lock.current)return;
    const data=new FormData(event.currentTarget);
    if(!data.has('confirm') || (action==='grant'&&centre.status!=='active'))return;
    lock.current=true;setPending(true);setNotice(null);
    try{
      const result=await setOwnedSchoolHead({organisationId:centre.organisationId,targetUid:String(data.get('uid')??'').trim(),active:action==='grant'});
      setNotice({text:result.projectionSynced?(result.changed?'School assignment updated.':'School assignment already matches the request.'):'School assignment was processed, but authorization synchronization could not be confirmed. Retry the same operation after reviewing the account.',warning:!result.projectionSynced});
    }catch(error){setNotice({text:errorMessage(error),warning:true});}
    finally{lock.current=false;setPending(false);}
  }
  return <section className="space-y-2 border-t pt-4">
    {!open?<Button type="button" variant="outline" onClick={()=>{setNotice(null);setOpen(true);}}>Manage centre head</Button>:<form onSubmit={event=>void submit(event)} className="space-y-3 rounded-md border p-3">
      <h3 className="font-medium">Centre-head assignment</h3>
      <fieldset disabled={pending} className="space-y-3">
        <p className="text-xs text-slate-500">Use the verified Firebase account UID from central User Management. This does not change the account's global role or create new credentials.</p>
        <label className="block space-y-1 text-sm">Account UID<input name="uid" required maxLength={128} autoComplete="off" className={field}/></label>
        <label className="block space-y-1 text-sm">Action<select value={action} className={field} onChange={event=>{setAction(event.target.value==='revoke'?'revoke':'grant');setNotice(null);}}>{centre.status==='active'&&<option value="grant">Assign centre head</option>}<option value="revoke">Revoke centre-head access</option></select></label>
        <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/><span>I confirm the account and the requested access change for {centre.name}.</span></label>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={pending}>{pending?'Saving…':'Save assignment'}</Button><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Close</Button></div>
      </fieldset>
      {notice&&<p role={notice.warning?'alert':'status'} className={notice.warning?'text-sm text-red-600':'text-sm text-slate-600'}>{notice.text}</p>}
    </form>}
  </section>;
}
