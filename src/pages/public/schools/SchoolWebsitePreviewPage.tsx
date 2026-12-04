import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Meta from '../../../components/common/Meta';
import { getSchoolPreview, getSchoolPreviewDirectory, type SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

const frame = 'mx-auto max-w-6xl px-5 sm:px-8';
const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#24594c] px-6 py-3 font-semibold text-white hover:bg-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-full border border-[#668b7d] px-6 py-3 font-semibold text-[#194437] hover:bg-[#e3efe8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const card = 'rounded-3xl border border-[#dce6df] bg-white p-6 sm:p-8';
const principles = [
  ['Curiosity', 'Inviting children to observe, ask questions and explore ideas.'],
  ['Independence', 'Encouraging children to try, choose and take responsibility for small tasks.'],
  ['Communication', 'Making room for conversation, listening and expressing ideas.'],
  ['Learning through play', 'Connecting early learning with purposeful, hands-on experiences.'],
];
const offeringCopy: Record<string, { title: string; description: string; questions: string[] }> = {
  'pre-primary': { title: 'Preschool & pre-primary', description: 'Early education for young learners, with an emphasis on building foundations through exploration and meaningful experiences.', questions: ['Age eligibility and class placement', 'Learning approach and daily routine', 'School hours and admission requirements'] },
  daycare: { title: 'Daycare', description: 'Childcare as a distinct service for families. Discuss your child’s routine, care requirements and available arrangements with the school.', questions: ['Age eligibility and available care hours', 'Daily routines and care arrangements', 'Pickup arrangements and fees'] },
};
function Header({ campus }: { campus?: SchoolPreview }) {
  return <>
    <div role="status" className="bg-[#fff3d8] px-4 py-2 text-center text-sm text-[#624413]">Development preview — content and admissions details pending approval</div>
    <header className="border-b border-[#dce6df] bg-white">
      <div className={frame + ' flex flex-wrap items-center justify-between gap-4 py-5'}>
        <Link to={campus?.path ?? '/schools'} className="text-[#194437]">
          <span className="block text-xl font-bold">{campus?.brandName ?? 'Tiny Steps Schools'}</span>
          {campus && <span className="block text-sm">Managed by {campus.managementName}</span>}
        </Link>
        <nav aria-label="School navigation" className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-medium">
          <Link to="/schools">Our schools</Link>
          {campus && <><a href="#approach">Our approach</a><a href="#programmes">Programmes</a><a href="#admissions">Admissions</a><a href="#visit">Visit us</a></>}
          <Link to="/">Tiny Steps Learning</Link>
        </nav>
      </div>
    </header>
  </>;
}
function PreviewMap({ campus }: { campus: SchoolPreview }) {
  const [showMap, setShowMap] = useState(false);
  return <div className="overflow-hidden rounded-3xl border border-[#dce6df] bg-white">
    {showMap && campus.mapsEmbedUrl ? <iframe src={campus.mapsEmbedUrl} title={'Google Maps location of ' + campus.brandName + ', ' + campus.locality} className="block h-72 w-full border-0 sm:h-96" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> :
      <div className="flex min-h-56 flex-col items-center justify-center gap-4 bg-[#e9f1eb] p-6 text-center"><p className="font-semibold">Find our {campus.locality} campus</p>{campus.mapsEmbedUrl && <button type="button" className={secondary} onClick={() => setShowMap(true)}>Show Google Map</button>}</div>}
    {campus.mapsShareUrl && <div className="p-5"><a href={campus.mapsShareUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Open Google Maps for directions</a></div>}
  </div>;
}
function Directory() {
  return <div className="min-h-screen bg-[#fafbf7] text-[#203c35]">
    <Meta title="Our Schools | Tiny Steps — Development Preview" description="Preview of Tiny Steps physical school campuses." canonical="https://tinystepslearning.com/schools" robots="noindex, nofollow" />
    <Header />
    <main className={frame + ' py-12 sm:py-20'}>
      <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#426f60]">Tiny Steps Learning</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Our schools</h1>
      <p className="mt-4 max-w-2xl text-lg">Explore our physical school campuses and their educational offerings.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2">{getSchoolPreviewDirectory().map(campus => <article key={campus.slug} className={card}><p className="text-sm font-medium">{campus.locality}, {campus.region}</p><h2 className="mt-2 text-2xl font-bold">{campus.brandName}</h2><p className="mt-2">Managed by {campus.managementName}</p><p className="mt-4">{campus.offerings.map(item => item.label).join(' · ')}</p><Link to={campus.path} className={primary + ' mt-6'}>Explore campus</Link></article>)}</div>
    </main>
  </div>;
}
function Campus({ campus }: { campus: SchoolPreview }) {
  const hasOffering = (key: string) => campus.offerings.some(item => item.key === key);
  const faq = [
    ['Where is the school located?', campus.brandName + ' is in ' + campus.locality + ', ' + campus.region + ', India. Use the linked Google Maps listing for directions.'],
    ['Who manages the school?', campus.brandName + ' is managed by ' + campus.managementName + '.'],
    ['What does the school offer?', campus.offerings.map(item => item.label).join(' and ') + '.'],
    ['How can I find out about eligibility and fees?', 'Age criteria, fees and admission availability will be confirmed by the school.'],
    ...(hasOffering('daycare') ? [['Is daycare available?', 'Daycare is a current service. Confirm care hours, eligibility and available places with the school.']] : []),
    ['Can I visit the campus?', 'Use the location section to find the campus. Visit scheduling and contact details are pending confirmation.'],
  ];
  return <div className="min-h-screen bg-[#fafbf7] text-[#203c35]">
    <Meta title={campus.brandName + ' | Preschool, Pre-primary & Daycare in ' + campus.locality + ' — Preview'} description={campus.brandName + ', managed by ' + campus.managementName + ', in ' + campus.locality + '. Explore early education and childcare.'} canonical={'https://tinystepslearning.com' + campus.path} robots="noindex, nofollow" />
    <Header campus={campus} />
    <main>
      <section className="bg-[#eaf2e8]">
        <div className={frame + ' grid items-center gap-10 py-14 sm:py-24 lg:grid-cols-[1.25fr_0.75fr]'}>
          <div><p className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#426f60]">{campus.locality}, {campus.region} · Managed by {campus.managementName}</p>
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{campus.brandName}</h1>
            <p className="mt-4 text-xl font-medium sm:text-2xl">{campus.offerings.map(item => item.label).join(' · ')}</p>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">Growing curiosity, confidence and independence — one meaningful learning experience at a time.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#admissions" className={primary}>Explore admissions</a><a href="#programmes" className={secondary}>Our programmes</a></div>
          </div>
          <div className="rounded-[2rem] bg-[#244c40] p-8 text-white sm:p-10">
            <p className="text-sm uppercase tracking-widest text-[#dbe8d9]">Our vision</p>
            <p className="mt-5 text-3xl font-semibold leading-snug sm:text-4xl">A joyful start. A foundation for life.</p>
            <p className="mt-6 leading-relaxed text-[#e3efe8]">Play. Explore. Express. Grow.</p>
          </div>
        </div>
      </section>
      <section id="approach" className={frame + ' scroll-mt-8 py-14 sm:py-20'}>
        <p className="text-sm font-semibold uppercase tracking-widest text-[#426f60]">Our educational vision</p>
        <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Childhood is a time to discover</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed">Our aim is to help children develop the confidence to explore, communicate and learn independently. The following principles guide the educational approach we are developing.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{principles.map(([title, description]) => <article key={title} className={card}><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed">{description}</p></article>)}</div>
      </section>
      <section id="programmes" className="scroll-mt-8 bg-[#f3f0e8]">
        <div className={frame + ' py-14 sm:py-20'}>
          <h2 className="text-3xl font-bold sm:text-4xl">Education and care</h2>
          <p className="mt-3 max-w-2xl text-lg">Explore our current offerings and what to discuss when choosing a programme.</p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{campus.offerings.map(offering => {
            const copy = offeringCopy[offering.key];
            return <article key={offering.key} className={card}><h3 className="text-2xl font-bold">{copy?.title ?? offering.label}</h3><p className="mt-4 leading-relaxed">{copy?.description ?? 'Contact the school for programme details.'}</p>
              {copy && <><p className="mt-6 font-semibold">What parents can ask about</p><ul className="mt-3 list-disc space-y-2 pl-5">{copy.questions.map(question => <li key={question}>{question}</li>)}</ul></>}
              <a href="#admissions" className="mt-6 inline-block font-semibold underline">Admission information</a>
            </article>;
          })}</div>
        </div>
      </section>
      <section id="admissions" className={frame + ' scroll-mt-8 py-14 sm:py-20'}>
        <h2 className="text-3xl font-bold sm:text-4xl">Find the right start for your child</h2>
        <p className="mt-4 max-w-3xl text-lg">We encourage families to understand the learning approach, ask questions and experience the campus before making a decision.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">{[['01', 'Explore the offerings', 'Understand the difference between early education and daycare.'], ['02', 'Plan a campus visit', 'Find the campus and prepare questions about learning, routines and care.'], ['03', 'Discuss admission', 'Confirm eligibility, availability, fees and next steps with the school.']].map(([num, title, description]) => <article key={num} className={card}><p className="font-semibold text-[#426f60]">{num}</p><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-3">{description}</p></article>)}</div>
        <div className="mt-6 flex flex-wrap gap-3"><a href="#visit" className={primary}>Find our campus</a>{campus.admissionsPhone && <a href={'tel:' + campus.admissionsPhone.replace(/[^+\d]/g, '')} className={secondary}>Call admissions</a>}</div>
      </section>
      <section id="visit" className="scroll-mt-8 bg-[#e9f1eb]">
        <div className={frame + ' grid gap-8 py-14 md:grid-cols-2 sm:py-20'}>
          <div><h2 className="text-3xl font-bold">Visit our campus</h2><p className="mt-4 text-lg font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p><p className="mt-5">Ask about the learning spaces, classroom routines, teacher guidance and care arrangements when visiting.</p>{!campus.admissionsPhone && <p className="mt-4 text-sm">Admissions phone and visit booking are pending confirmation.</p>}</div>
          <PreviewMap key={campus.slug} campus={campus} />
        </div>
      </section>
      <section id="faq" className={frame + ' py-14 sm:py-20'}>
        <h2 className="text-3xl font-bold">Questions parents often ask</h2>
        <div className="mt-6 grid gap-3">{faq.map(([question, answer]) => <details key={question} className="rounded-2xl border border-[#dce6df] bg-white p-5"><summary className="cursor-pointer font-semibold">{question}</summary><p className="mt-3 leading-relaxed">{answer}</p></details>)}</div>
      </section>
    </main>
    <footer className="border-t border-[#dce6df] bg-white"><div className={frame + ' flex flex-wrap justify-between gap-3 py-7 text-sm'}><Link to="/schools" className="underline">All Tiny Steps schools</Link><Link to="/" className="underline">Tiny Steps Learning</Link></div></footer>
  </div>;
}
export default function SchoolWebsitePreviewPage() {
  const { campusSlug } = useParams<{ campusSlug: string }>();
  if (!campusSlug) return <Directory />;
  const campus = getSchoolPreview(campusSlug);
  if (campus) return <Campus key={campus.slug} campus={campus} />;
  return <main className={frame + ' py-16'}><Meta title="School not found | Tiny Steps" robots="noindex, nofollow" /><h1 className="text-3xl font-bold">School not found</h1><Link className="mt-4 inline-block underline" to="/schools">View our schools</Link></main>;
}
