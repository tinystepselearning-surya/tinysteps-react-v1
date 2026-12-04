import { useId, useRef, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Menu, X, MapPin, BookOpen, HeartHandshake } from 'lucide-react';
import ScrollToTop from '../../../components/common/ScrollToTop';
import { SchoolHeroVisual, SchoolLearningPrinciples, SchoolCampusGallery, SchoolLinkArrow } from './SchoolVisuals';
import { getSchoolDetailPage, getSchoolDetailPages, type SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import { schoolVisitGuidance } from '../../../lib/publicSchoolLocalDiscovery.js';
import Meta from '../../../components/common/Meta';
import SchoolAdmissionsActions, { trackSchoolContact } from './SchoolAdmissionsActions';
import { getSchoolPreview, getSchoolPreviewDirectory, getPublishedSchoolDirectory, type SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

import { buildSchoolCampusSeo, buildSchoolDetailSeo, buildSchoolDirectorySeo, SCHOOL_PRODUCTION_RENDERED_PATHS, schoolCampusFaq, schoolCampusSummary } from '../../../lib/publicSchoolSeo.js';

const frame = 'mx-auto max-w-6xl px-5 sm:px-8';
const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#24594c] px-6 py-3 font-semibold text-white hover:bg-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-full border border-[#668b7d] px-6 py-3 font-semibold text-[#194437] hover:bg-[#e3efe8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const card = 'rounded-3xl border border-[#dce6df] bg-white p-6 shadow-sm sm:p-8';
const offeringCopy: Record<string, { title: string; description: string; questions: string[] }> = {
  'pre-primary': { title: 'Preschool & pre-primary', description: 'Early education for young learners, with an emphasis on building foundations through exploration and meaningful experiences.', questions: ['Age eligibility and class placement', 'Learning approach and daily routine', 'School hours and admission requirements'] },
  daycare: { title: 'Daycare', description: 'Childcare as a distinct service for families. Discuss your child’s routine, care requirements and available arrangements with the school.', questions: ['Age eligibility and available care hours', 'Daily routines and care arrangements', 'Pickup arrangements and fees'] },
};
function Header({ campus, preview }: { campus?: SchoolPreview; preview: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const detailPages = campus ? getSchoolDetailPages(campus) : [];
  const links = campus
    ? [{ path: campus.path, label: 'Home' }, ...detailPages.filter(detail => detail.segment !== 'admissions').map(detail => ({ path: detail.path, label: detail.label }))]
    : [{ path: '/schools', label: 'Our schools' }];
  const admissions = campus && detailPages.find(detail => detail.segment === 'admissions');
  return <>
    <ScrollToTop />
    <a href="#school-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:font-semibold focus:text-[#194437]">Skip to school content</a>
    {preview && <div role="status" className="bg-[#fff3d8] px-4 py-2 text-center text-xs text-[#624413] sm:text-sm">Development preview — content and admissions details pending approval</div>}
    <header className="border-b border-[#dce6df] bg-white" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className={frame + ' flex flex-wrap items-center justify-between gap-3 py-4 xl:gap-5'}>
        <Link to={campus?.path ?? '/schools'} onClick={() => setMenuOpen(false)} className="min-w-0 text-[#194437]">
          <span className="block text-xl font-bold tracking-tight sm:text-2xl">{campus?.brandName ?? 'Tiny Steps Schools'}</span>
          {campus && <span className="block text-xs text-[#46635a] sm:text-sm">Managed by {campus.managementName}</span>}
        </Link>
        <div className="flex shrink-0 items-center gap-2 xl:order-3">
          {admissions && <Link to={admissions.path} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#24594c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Admissions</Link>}
          <button ref={menuButton} type="button" aria-label={menuOpen ? 'Close school menu' : 'Open school menu'} aria-expanded={menuOpen} aria-controls={navId} onClick={() => setMenuOpen(open => !open)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#dce6df] text-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 xl:hidden">{menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}</button>
        </div>
        <nav id={navId} aria-label="School navigation" className={(menuOpen ? 'flex' : 'hidden') + ' w-full flex-col gap-1 border-t border-[#dce6df] pt-3 text-sm font-medium xl:order-2 xl:flex xl:w-auto xl:flex-row xl:flex-wrap xl:items-center xl:gap-1 xl:border-t-0 xl:pt-0'}>
          {links.map(link => <NavLink end key={link.path} to={link.path} onClick={() => setMenuOpen(false)} className={({ isActive }) => 'flex min-h-11 items-center rounded-xl px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' + (isActive ? 'bg-[#eaf2e8] font-bold text-[#194437]' : 'text-[#46635a] hover:bg-[#f3f0e8]')}>{link.label}</NavLink>)}
          {campus && <Link to="/schools" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 py-2 text-[#46635a] hover:bg-[#f3f0e8]">Our schools</Link>}
          {!campus && <Link to="/" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 py-2 text-[#46635a] hover:bg-[#f3f0e8]">Tiny Steps Learning</Link>}
        </nav>
      </div>
    </header>
  </>;
}

function SchoolFooter({ campus }: { campus?: SchoolPreview }) {
  const detailPages = campus ? getSchoolDetailPages(campus) : [];
  return <footer className="bg-[#244c40] text-white"><div className={frame + ' grid gap-8 py-10 sm:grid-cols-[1.1fr_1fr] sm:py-14'}>
    <div><p className="text-2xl font-bold">{campus?.brandName ?? 'Tiny Steps Schools'}</p>{campus && <p className="mt-2 text-sm text-[#e3efe8]">Managed by {campus.managementName} · {campus.locality}, {campus.region}</p>}<p className="mt-4 max-w-sm leading-relaxed text-[#e3efe8]">A joyful start. A foundation for life.</p></div>
    <nav aria-label="School footer" className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm">{detailPages.map(detail => <Link key={detail.segment} to={detail.path} className="underline underline-offset-4">{detail.label}</Link>)}<Link to="/schools" className="underline underline-offset-4">Our schools</Link><Link to="/" className="underline underline-offset-4">Tiny Steps Learning</Link><Link to="/careers" className="underline underline-offset-4">Careers</Link></nav>
  </div></footer>;
}
function PreviewMap({ campus }: { campus: SchoolPreview }) {
  const [showMap, setShowMap] = useState(false);
  return <div className="overflow-hidden rounded-3xl border border-[#dce6df] bg-white">
    {showMap && campus.mapsEmbedUrl ? <iframe src={campus.mapsEmbedUrl} title={'Google Maps location of ' + campus.brandName + ', ' + campus.locality} className="block h-72 w-full border-0 sm:h-96" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> :
      <div className="flex min-h-56 flex-col items-center justify-center gap-4 bg-[#e9f1eb] p-6 text-center"><p className="font-semibold">Find our {campus.locality} campus</p>{campus.mapsEmbedUrl && <button type="button" className={secondary} onClick={() => setShowMap(true)}>Show Google Map</button>}</div>}
    {campus.mapsShareUrl && <div className="p-5"><a href={campus.mapsShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackSchoolContact(campus, 'not-sure', 'campus-visit', 'directions', 'visit')} className="font-semibold underline">Open Google Maps for directions</a></div>}
  </div>;
}
function Directory({ preview, campuses }: { preview: boolean; campuses: SchoolPreview[] }) {
  const seo = buildSchoolDirectorySeo({ preview, campuses });
  return <div className="min-h-screen bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header preview={preview} />
    <main id="school-main" tabIndex={-1} className={frame + ' py-12 sm:py-20'}>
      <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#426f60]">Tiny Steps Learning</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Our schools</h1>
      <p className="mt-4 max-w-2xl text-lg">Explore our physical school campuses and their educational offerings.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2">{campuses.map(campus => <article key={campus.slug} className={card}><p className="text-sm font-medium">{campus.locality}, {campus.region}</p><h2 className="mt-2 text-2xl font-bold">{campus.brandName}</h2><p className="mt-2">Managed by {campus.managementName}</p><p className="mt-4">{campus.offerings.map(item => item.label).join(' · ')}</p><Link to={campus.path} className={primary + ' mt-6'}>Explore campus</Link></article>)}</div>
    </main>
    <SchoolFooter />
  </div>;
}
function Campus({ campus, preview }: { campus: SchoolPreview; preview: boolean }) {
  const seo = buildSchoolCampusSeo(campus, { preview });
  const faq = schoolCampusFaq(campus);
  const [programme, setProgramme] = useState('not-sure');
  return <div className="min-h-screen bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header campus={campus} preview={preview} />
    <main id="school-main" tabIndex={-1}>
      <section className="bg-gradient-to-br from-[#eaf2e8] via-[#fafbf7] to-[#f3f0e8]">
        <div className={frame + ' grid items-center gap-8 py-12 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12'}>
          <div><p className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#426f60]">{campus.locality}, {campus.region} · Managed by {campus.managementName}</p>
            <h1 className="text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">{campus.brandName}</h1>
            <p className="mt-4 text-xl font-medium sm:text-2xl">{campus.offerings.map(item => item.label).join(' · ')}</p>
            <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#426f60]"><MapPin aria-hidden="true" className="h-4 w-4" />{campus.locality}, {campus.region}</p>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">{schoolCampusSummary(campus)}</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed">Growing curiosity, confidence and independence — one meaningful learning experience at a time.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#admissions" className={primary}>Explore admissions</a><a href="#programmes" className={secondary}>Our programmes</a></div>
          </div>
          <SchoolHeroVisual campus={campus} />
        </div>
      </section>
      <section id="approach" className={frame + ' scroll-mt-8 py-14 sm:py-20'}>
        <p className="text-sm font-semibold uppercase tracking-widest text-[#426f60]">Our educational vision</p>
        <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Childhood is a time to discover</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed">Our aim is to help children develop the confidence to explore, communicate and learn independently. The following principles guide the educational approach we are developing.</p>
        <SchoolLearningPrinciples />
        {getSchoolDetailPage(campus, 'curriculum') && <Link to={campus.path + '/curriculum'} className="mt-7 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Explore our learning approach <SchoolLinkArrow /></Link>}
      </section>
      <section id="programmes" className="scroll-mt-8 bg-[#f3f0e8]">
        <div className={frame + ' py-14 sm:py-20'}>
          <h2 className="text-3xl font-bold sm:text-4xl">Education and care</h2>
          <p className="mt-3 max-w-2xl text-lg">Explore our current offerings and what to discuss when choosing a programme.</p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{campus.offerings.map(offering => {
            const copy = offeringCopy[offering.key];
            return <article key={offering.key} className={card}><span className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eaf2e8] text-[#24594c]">{offering.key === 'daycare' ? <HeartHandshake aria-hidden="true" className="h-7 w-7" /> : <BookOpen aria-hidden="true" className="h-7 w-7" />}</span><h3 className="text-2xl font-bold">{copy?.title ?? offering.label}</h3><p className="mt-4 leading-relaxed">{copy?.description ?? 'Contact the school for programme details.'}</p>
              {copy && <><p className="mt-6 font-semibold">What parents can ask about</p><ul className="mt-3 list-disc space-y-2 pl-5">{copy.questions.map(question => <li key={question}>{question}</li>)}</ul></>}
              <div className="mt-6 flex flex-wrap gap-4">{getSchoolDetailPage(campus, offering.key) && <Link to={campus.path + '/' + offering.key} className="font-semibold underline">Explore {copy?.title ?? offering.label}</Link>}<a href="#admissions" onClick={() => setProgramme(offering.key)} className="font-semibold underline">Enquire about {copy?.title ?? offering.label}</a></div>
            </article>;
          })}</div>
        </div>
      </section>
      <SchoolCampusGallery campus={campus} />
      <section id="admissions" className={frame + ' scroll-mt-8 py-14 sm:py-20'}>
        <h2 className="text-3xl font-bold sm:text-4xl">Find the right start for your child</h2>
        <p className="mt-4 max-w-3xl text-lg">We encourage families to understand the learning approach, ask questions and experience the campus before making a decision.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">{[['01', 'Explore the offerings', 'Understand the difference between early education and daycare.'], ['02', 'Plan a campus visit', 'Find the campus and prepare questions about learning, routines and care.'], ['03', 'Discuss admission', 'Confirm eligibility, availability, fees and next steps with the school.']].map(([num, title, description]) => <article key={num} className={card}><p className="font-semibold text-[#426f60]">{num}</p><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-3">{description}</p></article>)}</div>
        <SchoolAdmissionsActions campus={campus} programme={programme} onProgrammeChange={setProgramme} />
      </section>
      <section id="visit" className="scroll-mt-8 bg-[#e9f1eb]">
        <div className={frame + ' grid gap-8 py-14 md:grid-cols-2 sm:py-20'}>
          <div><h2 className="text-3xl font-bold">Visit our campus</h2><p className="mt-4 text-lg font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p><p className="mt-5">Ask about the learning spaces, classroom routines, teacher guidance and care arrangements when visiting.</p>{!campus.admissionsPhone && <p className="mt-4 text-sm">Admissions phone and visit booking are pending confirmation.</p>}</div>
          <PreviewMap key={campus.slug} campus={campus} />
        </div>
      </section>
      <section className="bg-[#f3f0e8]"><div className={frame + ' py-12 sm:py-16'}><h2 className="text-3xl font-bold">Make an informed choice</h2><p className="mt-3 max-w-3xl leading-relaxed">A campus visit is an opportunity to understand the school, not just its facilities. Here are a few useful things to discuss.</p><div className="mt-6 grid gap-4 sm:grid-cols-3">{[['Learning', 'How children explore, communicate and develop independence.'], ['Care and routines', 'Daily routines, supervision and communication with families.'], ['Admissions', 'Class placement, available places, school timings and fees.']].map(([title, copy]) => <article key={title} className={card}><h3 className="text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed">{copy}</p></article>)}</div>{getSchoolDetailPage(campus, 'contact') && <Link to={campus.path + '/contact'} className={primary + ' mt-6'}>Plan your campus visit</Link>}</div></section>
      <section aria-labelledby="school-journey-heading" className={frame + ' py-12 sm:py-16'}>
        <h2 id="school-journey-heading" className="text-3xl font-bold">Planning your journey to {campus.brandName}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">{schoolVisitGuidance(campus).map(([title, copy]) => <article key={title} className={card}><h3 className="text-lg font-bold">{title}</h3><p className="mt-3 leading-relaxed">{copy}</p></article>)}</div>
        {getSchoolDetailPage(campus, 'contact') && <Link to={campus.path + '/contact'} className="mt-6 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Campus location and directions <SchoolLinkArrow /></Link>}
      </section>
      <section id="faq" className={frame + ' py-14 sm:py-20'}>
        <h2 className="text-3xl font-bold">Questions parents often ask</h2>
        <div className="mt-6 grid gap-3">{faq.map(([question, answer]) => <details key={question} className="rounded-2xl border border-[#dce6df] bg-white p-5"><summary className="cursor-pointer font-semibold">{question}</summary><p className="mt-3 leading-relaxed">{answer}</p></details>)}</div>
      </section>
    </main>
    <SchoolFooter campus={campus} />
  </div>;
}
function Detail({ campus, detail, preview }: { campus: SchoolPreview; detail: SchoolDetailPage; preview: boolean }) {
  const seo = buildSchoolDetailSeo(campus, detail.segment, { preview });
  const [programme, setProgramme] = useState(detail.programme);
  const links = getSchoolDetailPages(campus).filter(item => item.segment !== detail.segment);
  return <div className="min-h-screen bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header campus={campus} preview={preview} />
    <main id="school-main" tabIndex={-1}>
      <section className="bg-gradient-to-br from-[#eaf2e8] via-[#fafbf7] to-[#f3f0e8]">
        <div className={frame + ' py-12 sm:py-20'}>
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap gap-2 text-sm"><Link to="/schools" className="underline">Our schools</Link><span aria-hidden="true">/</span><Link to={campus.path} className="underline">{campus.brandName}</Link><span aria-hidden="true">/</span><span aria-current="page">{detail.label}</span></nav>
          <p className="text-sm font-semibold uppercase tracking-wider text-[#426f60]">{campus.brandName} · {campus.locality} · Managed by {campus.managementName}</p>
          <h1 className="mt-4 max-w-4xl text-4xl font-bold tracking-tight sm:text-5xl">{detail.heading}</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed">{detail.introduction}</p>
          <div className="mt-7 flex flex-wrap gap-3"><a href="#school-enquiry" className={primary}>Discuss with the school</a><Link to={campus.path} className={secondary}>Explore the campus</Link></div>
        </div>
      </section>
      <section className={frame + ' py-12 sm:py-16'}>
        <h2 className="text-3xl font-bold">{detail.segment === 'curriculum' ? 'Our learning principles' : 'What families should know'}</h2>
        <div className="mt-7 grid gap-4 md:grid-cols-2">{detail.sections.map(([title, copy]) => <article key={title} className={card}><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed">{copy}</p></article>)}</div>
      </section>
      {detail.segment === 'contact' && <section className="bg-[#e9f1eb]"><div className={frame + ' grid gap-8 py-12 md:grid-cols-2'}><div><h2 className="text-3xl font-bold">Campus location</h2><p className="mt-4 font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p></div><PreviewMap key={campus.slug} campus={campus} /></div></section>}
      <section id="school-enquiry" className={frame + ' scroll-mt-8 py-12 sm:py-16'}>
        <h2 className="text-3xl font-bold">Talk to the school</h2>
        <SchoolAdmissionsActions campus={campus} programme={programme} onProgrammeChange={setProgramme} />
      </section>
      <section className={frame + ' py-12 sm:py-16'}>
        <h2 className="text-3xl font-bold">Frequently asked questions</h2>
        <div className="mt-6 grid gap-3">{detail.faq.map(([question, answer]) => <details key={question} className="rounded-2xl border border-[#dce6df] bg-white p-5"><summary className="cursor-pointer font-semibold">{question}</summary><p className="mt-3 leading-relaxed">{answer}</p></details>)}</div>
      </section>
      <section className="bg-[#f3f0e8]"><div className={frame + ' py-12'}><h2 className="text-2xl font-bold">Explore more about our school</h2><div className="mt-5 flex flex-wrap gap-3">{links.map(item => <Link key={item.segment} to={item.path} className={secondary}>{item.label}</Link>)}</div></div></section>
    </main>
    <SchoolFooter campus={campus} />
  </div>;
}
export default function SchoolWebsitePreviewPage({ publishedPath }: { publishedPath?: string } = {}) {
  const params = useParams<{ campusSlug: string; section: string }>();
  const preview = publishedPath === undefined;
  const segments = publishedPath?.split('/').filter(Boolean) ?? [];
  const campusSlug = preview ? params.campusSlug : segments[1];
  const section = preview ? params.section : segments[2];
  const campuses = preview ? getSchoolPreviewDirectory() : getPublishedSchoolDirectory(SCHOOL_PRODUCTION_RENDERED_PATHS);
  const validRoute = preview ? import.meta.env.DEV : SCHOOL_PRODUCTION_RENDERED_PATHS.includes(publishedPath!);
  if (validRoute && !campusSlug) return <Directory preview={preview} campuses={campuses} />;
  const campus = validRoute && campusSlug ? (preview ? getSchoolPreview(campusSlug) : campuses.find(item => item.slug === campusSlug)) : null;
  if (campus && !section) return <Campus key={campus.slug} campus={campus} preview={preview} />;
  if (campus && section) {
    const detail = getSchoolDetailPage(campus, section);
    if (detail) return <Detail key={detail.path} campus={campus} detail={detail} preview={preview} />;
  }
  return <main className={frame + ' py-16'}><Meta title="School not found | Tiny Steps" robots="noindex, nofollow" /><h1 className="text-3xl font-bold">School not found</h1><Link className="mt-4 inline-block underline" to="/schools">View our schools</Link></main>;
}
