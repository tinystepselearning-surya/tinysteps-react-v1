import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@components/ui/button';
import { createOwnedSchoolYear, createOwnedSchoolSection } from '../../services/ownedSchoolService';

type Props = {organisationId: string; onSaved: () => void} & ({kind: 'year'} | {kind: 'section'; yearId: string});
const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export default function OwnedSchoolAcademicSetup(props: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    lock.current = true;
    setPending(true);
    setMessage('');
    try {
      if (props.kind === 'year') {
        await createOwnedSchoolYear({organisationId: props.organisationId, yearId: value('code').toUpperCase(), label: value('label'), startDate: value('startDate'), endDate: value('endDate')});
      } else {
        await createOwnedSchoolSection({organisationId: props.organisationId, yearId: props.yearId, sectionId: value('code').toUpperCase(), className: value('className'), sectionName: value('sectionName')});
      }
      setOpen(false);
      props.onSaved();
    } catch (error) {
      const code = (error as {code?: string} | null)?.code;
      setMessage(code === 'functions/already-exists' ? 'This code is already in use. Refresh to review the existing record.' : code === 'functions/permission-denied' ? 'Access unavailable. Refresh or sign in again.' : 'Unable to confirm the save. Refresh to verify existing records before retrying.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  const kindLabel = props.kind === 'year' ? 'academic year' : 'class and section';
  return <div className="space-y-2">
    {!open ? <Button type="button" variant="outline" onClick={() => {setMessage('');setOpen(true);}}>Add {kindLabel}</Button>
      : <form onSubmit={event => void submit(event)} className="space-y-3 rounded-md border p-3">
        <h4 className="font-medium">New {kindLabel}</h4>
        <fieldset disabled={pending} className="space-y-3">
          <label className="block space-y-1 text-sm">Unique code
            <input name="code" required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9-]{0,31}" placeholder={props.kind === 'year' ? '2026-27' : 'NUR-A'} className={inputClass}/>
          </label>
          {props.kind === 'year' ? <>
            <label className="block space-y-1 text-sm">Year label<input name="label" required maxLength={120} className={inputClass} placeholder="2026–27"/></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-sm">Start date<input type="date" name="startDate" required className={inputClass}/></label>
              <label className="block space-y-1 text-sm">End date<input type="date" name="endDate" required className={inputClass}/></label>
            </div>
          </> : <>
            <label className="block space-y-1 text-sm">Class name<input name="className" required maxLength={120} className={inputClass} placeholder="Nursery"/></label>
            <label className="block space-y-1 text-sm">Section name<input name="sectionName" required maxLength={120} className={inputClass} placeholder="A"/></label>
          </>}
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button><Button type="button" variant="outline" onClick={() => {setOpen(false);setMessage('');}}>Cancel</Button></div>
        </fieldset>
        {message && <p role="alert" className="text-sm text-red-600">{message}</p>}
      </form>}
  </div>;
}
