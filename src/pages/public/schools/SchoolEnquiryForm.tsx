import { useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { schoolEnquiryChoices, normalizeSchoolEnquiryPhone, type SubmitSchoolEnquiry } from '../../../lib/publicSchoolEnquiryForm.js';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';
import type { SchoolEnquiryIntent } from '../../../lib/publicSchoolAdmissions.js';

const field = 'mt-1.5 min-h-12 w-full min-w-0 rounded-xl border border-[var(--ts-sunrise-border)] bg-white px-3 py-2.5 text-base text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ts-sunrise-text-ocean)]';
const choiceStyle = (active: boolean) => 'flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 motion-safe:transition-colors ' + (active ? 'border-[var(--ts-sunrise-navy)] bg-[var(--ts-sunrise-blue)]' : 'border-[var(--ts-sunrise-border)] bg-white hover:bg-[var(--ts-sunrise-lavender)]');

type Props = {
  campus: SchoolPreview;
  programme: string;
  onProgrammeChange: (value: string) => void;
  intent: SchoolEnquiryIntent;
  onIntentChange: (value: SchoolEnquiryIntent) => void;
  submitEnquiry?: SubmitSchoolEnquiry;
};

export default function SchoolEnquiryForm({ campus, programme, onProgrammeChange, intent, onIntentChange, submitEnquiry }: Props) {
  const id = useId();
  const [parentName, setParentName] = useState('');
  const [childName, setChildName] = useState('');
  const [phone, setPhone] = useState('');
  const [permission, setPermission] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const [receipt, setReceipt] = useState('');
  const inFlight = useRef(false);
  const retry = useRef<{ fingerprint: string; requestId: string } | null>(null);
  const choices = schoolEnquiryChoices(campus);
  const choice = choices.some(item => item.key === programme) ? programme : '';
  const previewOnly = !submitEnquiry;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!submitEnquiry || inFlight.current || receipt) return;
    const normalizedPhone = normalizeSchoolEnquiryPhone(phone);
    if (!normalizedPhone) {
      setPhoneInvalid(true);
      setError('Enter a valid mobile number, including the country code for numbers outside India.');
      phoneRef.current?.focus();
      return;
    }
    if (!parentName.trim() || !childName.trim() || !choice || !permission) {
      setError('Please enter both names, a valid mobile number, your programme choice and contact permission.');
      return;
    }
    const payload = {
      campusSlug: campus.slug, parentName: parentName.trim(), childName: childName.trim(),
      phone: normalizedPhone, programmeInterest: choice, intent, contactPermission: true as const,
      sourcePath: window.location.pathname,
    };
    const fingerprint = JSON.stringify(payload);
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      if (retry.current?.fingerprint !== fingerprint) retry.current = { fingerprint, requestId: crypto.randomUUID() };
      const result = await submitEnquiry({ ...payload, requestId: retry.current.requestId });
      if (!result || typeof result.enquiryId !== 'string' || !result.enquiryId.trim()) throw new Error('Missing enquiry receipt');
      setReceipt(result.enquiryId);
      setParentName(''); setChildName(''); setPhone(''); setPermission(false);
      retry.current = null;
    } catch {
      setError('We could not confirm receipt of your enquiry. Please try again. Your details are still in the form.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  if (receipt) return <div role="status" className="rounded-2xl bg-[var(--ts-sunrise-blue)] p-5">
    <h3 className="font-heading text-xl font-bold">Thank you for your enquiry.</h3>
    <p className="mt-2 text-sm text-[var(--ts-sunrise-body)]">Your details have been received. Our school team will contact you. This does not reserve a seat or confirm a visit.</p>
    <p className="mt-3 break-all text-xs">Reference: {receipt}</p>
    <button type="button" className="mt-4 min-h-11 font-semibold underline" onClick={() => { setReceipt(''); onProgrammeChange('not-sure'); }}>Send another enquiry</button>
  </div>;

  return <form onSubmit={handleSubmit} data-clarity-mask="true" aria-labelledby={id + '-heading'} className="space-y-4">
    <div>
      <h3 id={id + '-heading'} className="font-heading text-2xl font-bold tracking-tight text-[var(--ts-sunrise-ink)] sm:text-3xl">Begin your child's journey with us</h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--ts-sunrise-body)]">Share your details and tell us how we can help.</p>
      {previewOnly && <p role="status" className="mt-3 rounded-lg bg-[var(--ts-sunrise-cream)] px-3 py-2 text-sm font-semibold">Design preview only — use sample details. Enquiry submission is not connected.</p>}
    </div>
    <fieldset disabled={pending} className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold">Parent's name *<input className={field} value={parentName} onChange={e => setParentName(e.target.value)} required maxLength={120} autoComplete="name" placeholder="Enter name" /></label>
        <label className="min-w-0 text-sm font-semibold">Child's name *<input className={field} value={childName} onChange={e => setChildName(e.target.value)} required maxLength={120} autoComplete="off" placeholder="Enter name" /></label>
        <label className="min-w-0 text-sm font-semibold sm:col-span-2 lg:col-span-1">Mobile number *<input ref={phoneRef} className={field} value={phone} aria-invalid={phoneInvalid || undefined} aria-describedby={phoneInvalid ? id + '-error' : undefined} onChange={e => {setPhone(e.target.value); if(phoneInvalid) {setPhoneInvalid(false); setError('');}}} required maxLength={24} type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 mobile number" /></label>
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">Interested in *</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {choices.map(item => <label key={item.key} className={choiceStyle(choice === item.key)}>
            <input type="radio" required name={id + '-programme'} checked={choice === item.key} onChange={() => onProgrammeChange(item.key)} className="shrink-0 accent-[var(--ts-sunrise-navy)]" />
            <span className="min-w-0"><span className="block">{item.label}</span>{item.description && <span className="block text-xs font-normal text-[var(--ts-sunrise-body)]">{item.description}</span>}</span>
          </label>)}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">How can we help?</legend>
        <div className="grid grid-cols-2 gap-2">
          {([{value:'admissions',label:'Admission enquiry'},{value:'campus-visit',label:'Campus visit'}] as const).map(item => <label key={item.value} className={choiceStyle(intent === item.value)}>
            <input type="radio" name={id + '-intent'} checked={intent === item.value} onChange={() => onIntentChange(item.value)} className="accent-[var(--ts-sunrise-navy)]" />{item.label}
          </label>)}
        </div>
      </fieldset>
      <label className="flex min-h-11 cursor-pointer items-start gap-2 py-2 text-xs leading-relaxed text-[var(--ts-sunrise-body)] sm:text-sm"><input className="mt-1 h-4 w-4 shrink-0 accent-[var(--ts-sunrise-navy)]" type="checkbox" required checked={permission} onChange={e=>setPermission(e.target.checked)} /><span>I am a parent or guardian and agree to be contacted about this enquiry. <Link className="underline" to="/privacy-policy">Privacy policy</Link></span></label>
    </fieldset>
    {error && <p id={id + '-error'} role="alert" className="rounded-lg bg-[var(--ts-sunrise-rose)] p-3 text-sm text-[var(--ts-sunrise-ink)]">{error}</p>}
    <button type="submit" aria-busy={pending} disabled={previewOnly || pending} className="min-h-12 w-full rounded-full bg-[var(--ts-sunrise-navy)] px-6 py-3 font-semibold text-white motion-safe:transition-colors hover:bg-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">{previewOnly ? 'Submit enquiry (preview)' : pending ? 'Submitting…' : 'Submit enquiry'}</button>
  </form>;
}
