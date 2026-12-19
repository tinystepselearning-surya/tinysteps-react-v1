import { useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { captureAnalyticsInteraction, trackEvent } from '../../../lib/analytics';
import { useMeasuredFormStart } from '../../../lib/useMeasuredFormStart';

export default function PreschoolApplicationForm({ sourcePath }: { sourcePath: string }) {
  const id = useId();
  const busy = useRef(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const measureStart = useMeasuredFormStart(() => trackEvent('preschool_application_started'));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || success) return;
    const trimmed = name.trim();
    const mobile = phone.replace(/[\s()-]/g, '').replace(/^(?:\+91|0)(?=[6-9]\d{9}$)/, '');
    if (trimmed.length < 2 || trimmed.length > 100 || !/^[6-9]\d{9}$/.test(mobile)) {
      setError('Please enter your name and a valid Indian mobile number.');
      return;
    }
    // Capture the permission and route at the actual submission, never replay later.
    const mayMeasure = captureAnalyticsInteraction();
    busy.current = true;
    setPending(true);
    setError('');
    try {
      const [{ httpsCallable }, { getRegionalFunctions }] = await Promise.all([import('firebase/functions'), import('../../../lib/firebaseConfig')]);
      const invoke = httpsCallable<{name: string; phone: string; sourcePath: string}, {ok: boolean}>(getRegionalFunctions('asia-south1'), 'submitPreschoolTeacherInquiry');
      const result = await invoke({name: trimmed, phone: '+91' + mobile, sourcePath});
      if (result.data?.ok !== true) throw new Error('Unconfirmed submission');
      setSuccess(true);
      // A confirmed receipt can be a deduplicated submission, not a unique candidate.
      if (mayMeasure()) trackEvent('preschool_application_confirmed');
      setName('');
      setPhone('');
    } catch {
      setError('We could not confirm your application. Please try again or contact recruitment below.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  if (success) return <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-900">Thank you! Your application has been received.</p>;
  return <form onSubmit={submit} className="mt-4 max-w-xl space-y-3">
    <label htmlFor={id + '-name'} className="block text-sm font-semibold">Full name</label>
    <input id={id + '-name'} autoComplete="name" value={name} onChange={e => { setName(e.target.value); measureStart(); }} required maxLength={100} disabled={pending} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3" />
    <label htmlFor={id + '-phone'} className="block text-sm font-semibold">Mobile number</label>
    <input id={id + '-phone'} type="tel" inputMode="tel" autoComplete="tel" placeholder="+91" value={phone} onChange={e => { setPhone(e.target.value); measureStart(); }} required maxLength={20} disabled={pending} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3" />
    <p className="text-xs text-slate-600">By applying, you agree to be contacted about this vacancy. <Link to="/privacy-policy" className="underline">Privacy policy</Link>.</p>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="submit" disabled={pending} className="min-h-12 w-full rounded-full bg-slate-900 px-6 py-3 font-semibold text-white disabled:opacity-60">{pending ? 'Submitting…' : 'Submit application'}</button>
  </form>;
}
