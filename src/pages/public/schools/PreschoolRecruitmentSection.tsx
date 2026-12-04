import { PUBLIC_CONTACT_EMAIL } from '../../../constants/publicContact';
import { buildPreschoolRecruitmentMailto, PRESCHOOL_RECRUITMENT } from '../../../lib/preschoolRecruitment.js';

const responsibilities = [
  'Plan and facilitate age-appropriate, play-based learning experiences.',
  'Encourage language development, curiosity, independence and positive social interaction.',
  'Observe children’s progress and communicate constructively with parents and colleagues.',
  'Maintain a caring, respectful classroom and follow school child-safety procedures.',
];
const qualities = [
  'Interest in early childhood education and working with young children.',
  'Clear communication, patience and a warm, professional teaching approach.',
  'Relevant preschool teaching experience or early childhood training is welcome.',
  'Availability to work on-site at the Dundigal campus.',
];

export default function PreschoolRecruitmentSection() {
  const job = PRESCHOOL_RECRUITMENT;
  const applyHref = buildPreschoolRecruitmentMailto(PUBLIC_CONTACT_EMAIL);
  return <section id="preschool-openings" aria-labelledby="preschool-recruitment-title" className="scroll-mt-24 border-b border-slate-200 bg-gradient-to-br from-[#F1EDFC] via-white to-[#FFF5DF] px-5 py-12 sm:px-8 md:py-16">
    <div className="mx-auto max-w-6xl">
      <p className="text-sm font-bold uppercase tracking-wider text-[#54345D]">Little Champs · Managed by Tiny Steps</p>
      <h1 id="preschool-recruitment-title" className="mt-3 max-w-4xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Careers at Tiny Steps</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-700">Join our preschool teaching team in Dundigal and help young children build a joyful foundation for learning.</p>
      <article className="mt-8 rounded-3xl border border-[#E5DDF8] bg-white p-6 shadow-sm md:p-9">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">{job.status === 'open' ? 'Applications open' : 'Applications closed'}</span>
          <span className="text-sm font-medium text-slate-600">{job.locality} · {job.workMode}</span>
        </div>
        <h2 className="mt-4 text-3xl font-bold text-slate-950">{job.role}</h2>
        <p className="mt-2 text-slate-700">Teaching position at {job.schoolName}, not a remote online teaching or daycare position.</p>
        <div className="mt-7 grid gap-7 md:grid-cols-2">
          <div><h3 className="text-xl font-bold">What you will do</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{responsibilities.map(item => <li key={item}>{item}</li>)}</ul></div>
          <div><h3 className="text-xl font-bold">What we look for</h3><ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">{qualities.map(item => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <div className="mt-7 border-t border-slate-200 pt-6">
          <h3 className="text-xl font-bold">How to express interest</h3>
          {applyHref ? <><p className="mt-2 max-w-3xl text-slate-700">Email our team to express interest in preschool teaching. Role requirements, working hours, compensation and the selection process will be discussed by the recruitment team.</p>
            <a href={applyHref} data-no-booking-intercept="1" className="mt-4 inline-flex min-h-12 items-center justify-center rounded-full bg-slate-950 px-6 py-3 font-semibold text-white hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Email preschool recruitment</a>
            <p className="mt-3 break-all text-sm text-slate-600">{PUBLIC_CONTACT_EMAIL}</p>
            <p className="mt-2 text-sm text-slate-600">Please do not send identity documents or sensitive personal information in your initial enquiry.</p></> : <p className="mt-2 text-slate-700">Recruitment enquiries are not being accepted through this page at present.</p>}
        </div>
      </article>
      <p className="mt-6 text-sm text-slate-700">Online English teaching recruitment remains closed. Details of that previous recruitment cycle are below.</p>
    </div>
  </section>;
}
