import { useId, useRef, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Menu, X, MapPin, BookOpen, HeartHandshake, ArrowRight, Sprout } from 'lucide-react';
import ScrollToTop from '../../../components/common/ScrollToTop';
import { SchoolHeroVisual, SchoolLearningPrinciples, SchoolCampusGallery, SchoolLinkArrow, SchoolDetailVisual, SchoolDetailContent, SchoolFaq } from './SchoolVisuals';
import { getSchoolDetailPage, getSchoolDetailPages, type SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import { schoolVisitGuidance } from '../../../lib/publicSchoolLocalDiscovery.js';
import Meta from '../../../components/common/Meta';
import SchoolAdmissionsActions, { trackSchoolContact } from './SchoolAdmissionsActions';
import { getSchoolPreview, getSchoolPreviewDirectory, getPublishedSchoolDirectory, type SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

import { buildSchoolCampusSeo, buildSchoolDetailSeo, buildSchoolDirectorySeo, SCHOOL_PRODUCTION_RENDERED_PATHS, schoolCampusFaq, schoolCampusSummary } from '../../../lib/publicSchoolSeo.js';

const frame = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const display = 'font-serif font-normal leading-[1.12] tracking-tight text-[#203c35]';
const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#24594c] px-6 py-3 font-semibold text-white hover:bg-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-full border border-[#668b7d] px-6 py-3 font-semibold text-[#194437] hover:bg-[#e3efe8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';
const card = 'rounded-[1.5rem] border border-[#dce6df] bg-white p-5 sm:p-6';
const offeringCopy: Record<string, { title: string; description: string; questions: string[] }> = {
  'pre-primary': { title: 'Preschool & pre-primary', description: 'A thoughtful start to early education — building language, curiosity and the confidence to learn.', questions: ['Age eligibility and class placement', 'Learning approach and daily routine', 'School hours and admission requirements'] },
  daycare: { title: 'Daycare', description: 'A separate childcare offering for families exploring care that fits their child’s routines and needs.', questions: ['Age eligibility and available care hours', 'Daily routines and care arrangements', 'Pickup arrangements and fees'] },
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
        <Link to={campus?.path ?? '/schools'} onClick={() => setMenuOpen(false)} className="flex min-w-0 items-center gap-2.5 text-[#194437]">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eaf2e8]"><Sprout className="h-5 w-5" strokeWidth={1.6} /></span><span className="min-w-0"><span className="block text-lg font-bold tracking-tight sm:text-xl">{campus?.brandName ?? 'Tiny Steps Schools'}</span>
          {campus && <span className="block text-xs text-[#46635a]">Managed by {campus.managementName}</span>}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 xl:order-3">
          {admissions && <Link to={admissions.path} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#24594c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Admissions</Link>}
          <button ref={menuButton} type="button" aria-label={menuOpen ? 'Close school menu' : 'Open school menu'} aria-expanded={menuOpen} aria-controls={navId} onClick={() => setMenuOpen(open => !open)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#dce6df] text-[#194437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 lg:hidden">{menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}</button>
        </div>
        <nav id={navId} aria-label="School navigation" className={(menuOpen ? 'flex' : 'hidden') + ' w-full flex-col gap-1 border-t border-[#dce6df] pt-3 text-sm font-medium lg:order-3 lg:flex lg:flex-row lg:flex-wrap lg:items-center lg:gap-1 xl:order-2 xl:w-auto xl:border-t-0 xl:pt-0'}>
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
  return <div className="flex min-h-screen flex-col bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header preview={preview} />
    <main id="school-main" tabIndex={-1} className={frame + ' flex-1 py-10 sm:py-14'}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#426f60]">Tiny Steps Learning · Physical schools</p>
      <h1 className={display + ' mt-3 text-4xl sm:text-6xl'}>A little beginning. A world to discover.</h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#46635a] sm:text-lg">Find our school campuses and explore the education and childcare offerings available to your family.</p>
      <h2 className="mt-9 text-sm font-semibold uppercase tracking-wider text-[#426f60]">Our schools</h2>
      <div className="mt-4 grid gap-5">{campuses.map(campus => <article key={campus.slug} className="grid overflow-hidden rounded-[2rem] border border-[#dce6df] bg-white md:grid-cols-[1.1fr_0.9fr]">
        <div className="p-6 sm:p-9"><p className="flex items-center gap-2 text-sm font-semibold text-[#426f60]"><MapPin aria-hidden="true" className="h-4 w-4" />{campus.locality}, {campus.region}</p><h3 className={display + ' mt-3 text-4xl'}>{campus.brandName}</h3><p className="mt-2 text-sm text-[#46635a]">Managed by {campus.managementName}</p><div className="mt-5 flex flex-wrap gap-2">{campus.offerings.map(item => <span key={item.key} className="rounded-full bg-[#eaf2e8] px-3 py-1.5 text-sm font-medium">{item.label}</span>)}</div><Link to={campus.path} className={primary + ' mt-7 gap-2'}>Explore campus <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></div>
        <SchoolDetailVisual segment="pre-primary" compact />
      </article>)}</div>
    </main>
    <SchoolFooter />
  </div>;
}
function Campus({ campus, preview }: { campus: SchoolPreview; preview: boolean }) {
  const seo = buildSchoolCampusSeo(campus, { preview });
  const faq = schoolCampusFaq(campus);
  const [programme, setProgramme] = useState('not-sure');
  return <div className="flex min-h-screen flex-col bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header campus={campus} preview={preview} />
    <main id="school-main" tabIndex={-1} className="flex-1">
      <section className="bg-gradient-to-br from-[#eaf2e8] via-[#fafbf7] to-[#f3f0e8]">
        <div className={frame + ' grid items-center gap-7 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12'}>
          <div><p className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#426f60]">{campus.locality}, {campus.region} · Managed by {campus.managementName}</p>
            <h1 className={display + ' text-5xl sm:text-7xl'}>{campus.brandName}</h1>
            <p className="mt-4 text-xl font-medium sm:text-2xl">{campus.offerings.map(item => item.label).join(' · ')}</p>
            <p className="mt-3 font-serif text-2xl leading-snug text-[#426f60] sm:text-3xl">Little learners. Big possibilities.</p>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">{schoolCampusSummary(campus)}</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#46635a]">Our vision is to nurture curiosity, confidence and independence through meaningful early learning.</p>
            <div className="mt-8 flex flex-wrap gap-3"><a href="#admissions" className={primary}>Explore admissions</a><a href="#programmes" className={secondary}>Our programmes</a></div>
          </div>
          <SchoolHeroVisual campus={campus} />
        </div>
      </section>
      <section id="approach" className={frame + ' scroll-mt-8 py-10 sm:py-14'}>
        <p className="text-sm font-semibold uppercase tracking-widest text-[#426f60]">Our educational vision</p>
        <h2 className={display + ' mt-3 text-3xl sm:text-5xl'}>Childhood is a time to discover</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed">We believe a strong foundation begins with children who enjoy asking questions, trying new ideas and expressing themselves.</p>
        <SchoolLearningPrinciples />
        {getSchoolDetailPage(campus, 'curriculum') && <Link to={campus.path + '/curriculum'} className="mt-7 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Explore our learning approach <SchoolLinkArrow /></Link>}
      </section>
      <section id="programmes" className="scroll-mt-8 bg-[#f3f0e8]">
        <div className={frame + ' py-10 sm:py-14'}>
          <h2 className={display + ' text-3xl sm:text-5xl'}>Two offerings. One thoughtful beginning.</h2>
          <p className="mt-3 max-w-2xl text-lg">Explore early education and childcare as separate offerings, each with its own purpose.</p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{campus.offerings.map(offering => {
            const copy = offeringCopy[offering.key];
            return <article key={offering.key} className={card}><span className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eaf2e8] text-[#24594c]">{offering.key === 'daycare' ? <HeartHandshake aria-hidden="true" className="h-7 w-7" /> : <BookOpen aria-hidden="true" className="h-7 w-7" />}</span><h3 className="text-2xl font-bold">{copy?.title ?? offering.label}</h3><p className="mt-4 leading-relaxed">{copy?.description ?? 'Contact the school for programme details.'}</p>
              {copy && <><p className="mt-5 text-xs font-semibold uppercase tracking-wider text-[#426f60]">Explore the essentials</p><ul className="mt-3 list-disc space-y-2 pl-5">{copy.questions.map(question => <li key={question}>{question}</li>)}</ul></>}
              <div className="mt-6 flex flex-wrap gap-4">{getSchoolDetailPage(campus, offering.key) && <Link to={campus.path + '/' + offering.key} className="font-semibold underline">Explore {copy?.title ?? offering.label}</Link>}<a href="#admissions" onClick={() => setProgramme(offering.key)} className="font-semibold underline">Enquire about {copy?.title ?? offering.label}</a></div>
            </article>;
          })}</div>
        </div>
      </section>
      <SchoolCampusGallery campus={campus} />
      <section id="admissions" className={frame + ' scroll-mt-8 py-10 sm:py-14'}>
        <h2 className={display + ' text-3xl sm:text-5xl'}>Find the right start for your child</h2>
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
      <section aria-labelledby="school-journey-heading" className={frame + ' py-9 sm:py-12'}>
        <h2 id="school-journey-heading" className="text-3xl font-bold">Planning your journey to {campus.brandName}</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">{schoolVisitGuidance(campus).map(([title, copy], index) => <article key={title} className="border-t border-[#c8d7c7] pt-4"><span className="text-sm font-semibold text-[#426f60]">0{index + 1}</span><h3 className="mt-2 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[#46635a]">{copy}</p></article>)}</div>
        {getSchoolDetailPage(campus, 'contact') && <Link to={campus.path + '/contact'} className="mt-6 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Campus location and directions <SchoolLinkArrow /></Link>}
      </section>
      <section id="faq" className={frame + ' py-10 sm:py-14'}>
        <h2 className="text-3xl font-bold">Questions parents often ask</h2>
        <SchoolFaq entries={faq} />
      </section>
    </main>
    <SchoolFooter campus={campus} />
  </div>;
}
function Detail({ campus, detail, preview }: { campus: SchoolPreview; detail: SchoolDetailPage; preview: boolean }) {
  const seo = buildSchoolDetailSeo(campus, detail.segment, { preview });
  const [programme, setProgramme] = useState(detail.programme);
  const links = getSchoolDetailPages(campus).filter(item => item.segment !== detail.segment);
  return <div className="flex min-h-screen flex-col bg-[#fafbf7] text-[#203c35]">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header campus={campus} preview={preview} />
    <main id="school-main" tabIndex={-1} className="flex-1">
      <section className="bg-[#edf3e9]">
        <div className={frame + ' py-8 sm:py-11'}>
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap gap-2 text-xs text-[#46635a] sm:text-sm"><Link to="/schools" className="underline">Our schools</Link><span aria-hidden="true">/</span><Link to={campus.path} className="underline">{campus.brandName}</Link><span aria-hidden="true">/</span><span aria-current="page">{detail.label}</span></nav>
          <div className="grid items-center gap-7 lg:grid-cols-[1.15fr_0.85fr]">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#426f60]">{campus.brandName} · {campus.locality}</p><h1 className={display + ' mt-3 max-w-3xl text-4xl sm:text-5xl lg:text-6xl'}>{detail.heading}</h1><p className="mt-4 max-w-2xl text-base leading-relaxed text-[#46635a] sm:text-lg">{detail.introduction}</p><div className="mt-6 flex flex-wrap gap-3"><a href="#school-enquiry" className={primary + ' gap-2'}>{detail.segment === 'contact' ? 'Plan a visit' : detail.segment === 'admissions' ? 'Explore enquiry options' : 'Discuss your child’s needs'} <ArrowRight aria-hidden="true" className="h-4 w-4" /></a><Link to={campus.path} className={secondary}>Campus home</Link></div></div>
            <SchoolDetailVisual segment={detail.segment} />
          </div>
        </div>
      </section>
      <section className={frame + ' py-9 sm:py-12'}><SchoolDetailContent detail={detail} /></section>
      {detail.segment === 'contact' && <section className="bg-[#e9f1eb]"><div className={frame + ' grid gap-8 py-12 md:grid-cols-2'}><div><h2 className="text-3xl font-bold">Campus location</h2><p className="mt-4 font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p></div><PreviewMap key={campus.slug} campus={campus} /></div></section>}
      <section id="school-enquiry" className={frame + ' scroll-mt-8 py-9 sm:py-12'}>
        <h2 className="text-3xl font-bold">Talk to the school</h2>
        <SchoolAdmissionsActions campus={campus} programme={programme} onProgrammeChange={setProgramme} initialIntent={detail.segment === 'contact' ? 'campus-visit' : 'admissions'} />
      </section>
      <section className={frame + ' py-9 sm:py-12'}>
        <h2 className="text-3xl font-bold">Frequently asked questions</h2>
        <SchoolFaq entries={detail.faq} />
      </section>
      <section className="bg-[#f3f0e8]"><div className={frame + ' py-8 sm:py-10'}><h2 className={display + ' text-3xl'}>Continue exploring</h2><div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">{links.map(item => <Link key={item.segment} to={item.path} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{item.label} <SchoolLinkArrow /></Link>)}</div></div></section>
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
