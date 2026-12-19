import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_TELEPHONE, buildPublicWhatsAppUrl } from '../../../constants/publicContact';
import { buildPreschoolRecruitmentMailto, PRESCHOOL_RECRUITMENT, PRESCHOOL_RECRUITMENT_MESSAGE, PRESCHOOL_RESPONSIBILITIES, PRESCHOOL_QUALITIES, PRESCHOOL_JOB_PATH, PRESCHOOL_COMMUTE_GUIDANCE } from '../../../lib/preschoolRecruitment.js';
import { Link } from 'react-router-dom';
import PreschoolApplicationForm from './PreschoolApplicationForm';

export default function PreschoolRecruitmentSection({ detail = false }: { detail?: boolean }) {
  const job = PRESCHOOL_RECRUITMENT;
  const applyHref = buildPreschoolRecruitmentMailto(PUBLIC_CONTACT_EMAIL);
  const whatsappHref = job.status === 'open' ? buildPublicWhatsAppUrl(PRESCHOOL_RECRUITMENT_MESSAGE) : null;
  return <section id="preschool-openings" aria-labelledby="preschool-recruitment-title" className="scroll-mt-24 border-b border-slate-200 bg-gradient-to-br from-[#F1EDFC] via-white to-[#FFF5DF] px-5 py-12 sm:px-8 md:py-16">
    <div className="mx-auto max-w-6xl">
      <p className="text-sm font-bold uppercase tracking-wider text-[#54345D]">Little Champs · Managed by Tiny Steps</p>
      <h1 id="preschool-recruitment-title" className="mt-3 max-w-4xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">{detail ? 'Preschool Teacher Jobs in Hyderabad – Dundigal' : 'Careers at Tiny Steps'}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-700">Join our preschool teaching team in Dundigal, Hyderabad, and help young children build a joyful foundation for learning.</p>
      {detail && job.status === 'open' && <a href="#preschool-apply" className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-slate-900 px-6 py-3 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Apply for this position</a>}
      <article className="mt-8 rounded-3xl border border-[#E5DDF8] bg-white p-6 shadow-sm md:p-9">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">{job.status === 'open' ? 'Applications open' : 'Applications closed'}</span>
          <span className="text-sm font-medium text-slate-600">{job.locality} · {job.workMode}</span>
        </div>
        <h2 className="mt-4 text-3xl font-bold text-slate-950">{job.role}</h2>
        <p className="mt-2 text-slate-700">On-site teaching position at {job.schoolName}, for preschool and pre-primary education only. {job.employmentLabel}.</p>
        {detail && <p className="mt-2 text-slate-700">Our early years programme includes Pre-K (Nursery), K1 and K2 (Kindergarten). Class assignment will be confirmed by the school.</p>}
        <p className="mt-2 text-sm text-slate-700">Work location: {job.streetAddress}, {job.locality} 500043, India.</p>
        <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Monthly salary', '₹' + job.monthlySalaryINR.toLocaleString('en-IN')],
            ['Working hours', job.workingHours],
            ['Working days', job.workingDays],
            ['Vacancies', job.status === 'open' ? job.vacancyCount + ' teachers' : 'Closed'],
          ].map(([label, value]) => <div key={label} className="rounded-2xl border border-[#E5DDF8] bg-[#F1EDFC]/50 p-4"><dt className="text-sm font-medium text-slate-600">{label}</dt><dd className="mt-1 text-xl font-bold text-slate-950">{value}</dd></div>)}
        </dl>
        <p className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{job.joining}</p>
        <div className="mt-7 grid gap-7 md:grid-cols-2">
          <div><h3 className="text-xl font-bold">What you will do</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{PRESCHOOL_RESPONSIBILITIES.map(item => <li key={item}>{item}</li>)}</ul></div>
          <div><h3 className="text-xl font-bold">What we look for</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{PRESCHOOL_QUALITIES.map(item => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <div id="preschool-apply" className="mt-7 scroll-mt-24 border-t border-slate-200 pt-6">
          {detail && <div className="mb-5"><h3 className="text-xl font-bold">Can you commute to Dundigal?</h3><p className="mt-2 text-slate-700">{PRESCHOOL_COMMUTE_GUIDANCE}</p><a href="#job-location-title" className="mt-2 inline-block font-semibold underline">Check the campus location and directions</a></div>}
          <h3 className="text-xl font-bold">Apply for this position</h3>
          {job.status === 'open' && <PreschoolApplicationForm sourcePath={detail ? PRESCHOOL_JOB_PATH : '/careers'} />}
          {!detail && <Link className="mt-4 inline-block font-semibold underline" to={PRESCHOOL_JOB_PATH}>View full preschool job details</Link>}
          {applyHref || whatsappHref ? <>
            <p className="mt-2 max-w-3xl text-slate-700">For questions about the position, contact our recruitment team on WhatsApp or by email.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {whatsappHref && <a href={whatsappHref} target="_blank" rel="noopener noreferrer" data-no-booking-intercept="1" className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Recruitment questions via WhatsApp</a>}
              {applyHref && <a href={applyHref} data-no-booking-intercept="1" className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-950 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Email preschool recruitment</a>}
            </div>
            {whatsappHref && <p className="mt-3 text-sm text-slate-600">Official Tiny Steps WhatsApp: {PUBLIC_CONTACT_TELEPHONE}</p>}
            {applyHref && <p className="mt-2 break-all text-sm text-slate-600">{PUBLIC_CONTACT_EMAIL}</p>}
            <p className="mt-2 text-sm text-slate-600">Please do not send identity documents or sensitive personal information in your initial enquiry.</p>
          </> : <p className="mt-2 text-slate-700">Recruitment enquiries are not being accepted through this page at present.</p>}
        </div>
      </article>
      <p className="mt-6 text-sm text-slate-700">Online English teaching recruitment remains closed. {detail ? 'See Careers for the previous recruitment cycle.' : 'Details of that previous recruitment cycle are below.'}</p>
    </div>
  </section>;
}
