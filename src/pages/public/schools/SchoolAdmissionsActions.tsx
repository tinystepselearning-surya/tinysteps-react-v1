import { useState } from 'react';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';
import { buildSchoolContactActions, buildSchoolContactEvent, getSchoolEnquiryOptions, type SchoolEnquiryIntent, type SchoolContactChannel } from '../../../lib/publicSchoolAdmissions.js';
import { trackEvent } from '../../../lib/analytics';

const action = 'inline-flex min-h-12 items-center justify-center rounded-full px-5 py-3 font-semibold motion-safe:transition-colors motion-safe:duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ts-sunrise-purple)]';
const filled = action + ' bg-[var(--ts-sunrise-navy)] text-white hover:bg-[var(--ts-sunrise-ink)]';
const outlined = action + ' border border-[var(--ts-sunrise-text-ocean)] bg-white text-[var(--ts-sunrise-ink)] hover:bg-[var(--ts-sunrise-blue)]';

export function trackSchoolContact(campus: SchoolPreview, programme: string, intent: SchoolEnquiryIntent, channel: SchoolContactChannel, placement: 'admissions' | 'visit') {
  const event = buildSchoolContactEvent(campus, programme, intent, channel, placement);
  if (event) trackEvent(event.name, event.params);
}

export default function SchoolAdmissionsActions({ campus, programme, onProgrammeChange, initialIntent = 'admissions' }: { campus: SchoolPreview; programme: string; onProgrammeChange: (value: string) => void; initialIntent?: SchoolEnquiryIntent }) {
  const [intent, setIntent] = useState<SchoolEnquiryIntent>(initialIntent);
  const actions = buildSchoolContactActions(campus, programme, intent);
  const options = getSchoolEnquiryOptions(campus);
  const track = (channel: SchoolContactChannel) => trackSchoolContact(campus, programme, intent, channel, 'admissions');
  return <div className="mt-5 ts-sunrise-card rounded-[1.75rem] p-5 sm:p-7">
    <h3 className="text-2xl font-bold">How can we help your family?</h3>
    <p className="mt-3 text-[var(--ts-sunrise-body)]">Choose a programme and what you would like to discuss with the school.</p>
    <div className="mt-6 grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="school-enquiry-programme" className="mb-2 block font-semibold">Programme of interest</label>
        <select id="school-enquiry-programme" value={programme} onChange={event => onProgrammeChange(event.target.value)} className="min-h-12 w-full rounded-xl border border-[var(--ts-sunrise-text-ocean)] bg-white px-3 py-2 text-base text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          {options.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">I would like to</legend>
        <div className="flex flex-wrap gap-3">
          {([{ value: 'admissions', label: 'Ask about admissions' }, { value: 'campus-visit', label: 'Plan a campus visit' }] as const).map(option =>
            <label key={option.value} className={'flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ' + (intent === option.value ? 'border-[var(--ts-sunrise-navy)] bg-[var(--ts-sunrise-blue)]' : 'border-[var(--ts-sunrise-text-ocean)] bg-white')}>
              <input type="radio" className="accent-[var(--ts-sunrise-navy)]" name="school-enquiry-intent" value={option.value} checked={intent === option.value} onChange={() => setIntent(option.value)} />{option.label}
            </label>)}
        </div>
      </fieldset>
    </div>
    <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
      {actions.whatsappHref && <a className={filled} href={actions.whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp')}>Enquire on WhatsApp</a>}
      {actions.phoneHref && <a className={outlined} href={actions.phoneHref} onClick={() => track('phone')}>Call the school</a>}
      {actions.directionsHref && <a className={outlined} href={actions.directionsHref} target="_blank" rel="noopener noreferrer" onClick={() => track('directions')}>Get directions</a>}
    </div>
    {!actions.phoneHref && !actions.whatsappHref ? <p role="status" className="mt-4 text-sm">School admissions contact details are being confirmed. {actions.directionsHref ? 'You can use the directions link. ' : ''}No enquiry has been submitted.</p> : <p className="mt-4 text-sm">Contact the school to confirm availability and arrange a visit. Selecting a programme does not reserve a seat or confirm a booking.</p>}
  </div>;
}
