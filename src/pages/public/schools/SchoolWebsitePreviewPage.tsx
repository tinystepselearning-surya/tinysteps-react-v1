import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Menu, X, MapPin, BookOpen, HeartHandshake, ArrowRight } from 'lucide-react';
import ScrollToTop from '../../../components/common/ScrollToTop';
import { SchoolHeroVisual, SchoolDirectoryPhoto, SchoolFounderSection, SchoolLearningPrinciples, SchoolCampusGallery, SchoolLinkArrow, SchoolDetailVisual, SchoolDetailContent, SchoolFaq } from './SchoolVisuals';
import { getSchoolDetailPage, getSchoolDetailPages, getSchoolDecisionLinks, type SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import { SchoolFrameworkContent, SchoolFrameworkLinks } from './SchoolFrameworkContent';
import EarlyYearsPathway from './EarlyYearsPathway';
import './school-landing.css';
import { schoolVisitGuidance } from '../../../lib/publicSchoolLocalDiscovery.js';
import { schoolCatchmentGuidance } from '../../../lib/publicSchoolCampuses.js';
import Meta from '../../../components/common/Meta';
import { PRESCHOOL_RECRUITMENT, PRESCHOOL_JOB_PATH } from '../../../lib/preschoolRecruitment.js';
import SchoolAdmissionsActions, { trackSchoolContact } from './SchoolAdmissionsActions';
import type { SubmitSchoolEnquiry } from '../../../lib/publicSchoolEnquiryForm.js';
import { getSchoolEnquirySubmitter } from '../../../lib/ownedSchoolPublicEnquiry';
import type { SchoolEnquiryIntent } from '../../../lib/publicSchoolAdmissions.js';
import { getSchoolPreview, getSchoolPreviewDirectory, getPublishedSchoolDirectory, type SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

import { buildSchoolCampusSeo, buildSchoolDetailSeo, buildSchoolDirectorySeo, buildSchoolFrameworkSeo, SCHOOL_PRODUCTION_RENDERED_PATHS, schoolCampusFaq, schoolCampusSummary } from '../../../lib/publicSchoolSeo.js';

const frame = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const display = 'font-heading font-bold leading-[1.08] tracking-[-0.04em] text-[var(--ts-sunrise-ink)]';
const primary = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--ts-sunrise-navy)] px-6 py-3 font-semibold text-white motion-safe:transition-colors motion-safe:duration-200 hover:bg-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ts-sunrise-purple)]';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--ts-sunrise-text-ocean)] px-6 py-3 font-semibold text-[var(--ts-sunrise-ink)] motion-safe:transition-colors motion-safe:duration-200 hover:bg-[var(--ts-sunrise-blue)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ts-sunrise-purple)]';
const card = 'ts-sunrise-card rounded-[1.5rem] p-5 sm:p-6';
const offeringCopy: Record<string, { title: string; description: string; questions: string[] }> = {
  'pre-primary': { title: 'Preschool & pre-primary', description: 'A thoughtful start to early education — building language, curiosity and the confidence to learn.', questions: ['Age eligibility and class placement', 'Learning approach and daily routine', 'School hours and admission requirements'] },
  daycare: { title: 'Daycare', description: 'A separate childcare offering for families exploring care that fits their child’s routines and needs.', questions: ['Age eligibility and available care hours', 'Daily routines and care arrangements', 'Pickup arrangements and fees'] },
};
export function Header({ campus, preview, enquiryHref, enquiryAvailable }: { campus?: SchoolPreview; preview: boolean; enquiryHref?: string; enquiryAvailable?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  const detailPages = campus ? getSchoolDetailPages(campus) : [];
  const links = campus
    ? [{ path: campus.path, label: 'Home' }, ...detailPages.filter(detail => detail.segment !== 'admissions').map(detail => ({ path: detail.path, label: detail.label }))]
    : [{ path: '/schools', label: 'Our schools' }, { path: '/schools/our-approach', label: 'Our approach' }, { path: '/schools/curriculum', label: 'Curriculum' }];
  if (campus?.path === '/schools/dundigal') links.push({ path: '/schools/dundigal/careers', label: 'Careers' });
  const admissions = campus && detailPages.find(detail => detail.segment === 'admissions');
  return <>
    <ScrollToTop />
    <a href="#school-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:font-semibold focus:text-[var(--ts-sunrise-ink)]">Skip to school content</a>
    {preview && <div role="status" className="bg-[#fff3d8] px-4 py-2 text-center text-xs text-[#624413] sm:text-sm">Development preview — content and admissions details pending approval</div>}
    <header className="border-b border-[var(--ts-sunrise-border)] bg-white" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className={frame + ' flex flex-wrap items-center justify-between gap-3 py-4 xl:gap-5'}>
        <Link to={campus?.path ?? '/schools'} onClick={() => setMenuOpen(false)} className="flex min-w-0 items-center gap-2.5 text-[var(--ts-sunrise-ink)]">
          <img src="/logo-header-compact.webp" alt="Tiny Steps logo" width={44} height={44} decoding="async" className="h-9 w-9 shrink-0 object-contain sm:h-11 sm:w-11" /><span className="min-w-0"><span className="block font-heading text-lg font-bold tracking-tight sm:text-xl">{campus?.brandName ?? 'Tiny Steps Schools'}</span>
          {campus && <span className="block text-xs text-[var(--ts-sunrise-body)]">Managed by {campus.managementName}</span>}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 xl:order-3">
          {admissions && <Link to={enquiryHref ?? admissions.path} onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--ts-sunrise-navy)] px-4 py-2 text-sm font-semibold text-white motion-safe:transition-colors motion-safe:duration-200 hover:bg-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ts-sunrise-purple)]">{enquiryAvailable ? 'Enquire' : 'Admissions'}</Link>}
          <button ref={menuButton} type="button" aria-label={menuOpen ? 'Close school menu' : 'Open school menu'} aria-expanded={menuOpen} aria-controls={navId} onClick={() => setMenuOpen(open => !open)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ts-sunrise-border)] text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ts-sunrise-purple)] lg:hidden">{menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}</button>
        </div>
        <nav id={navId} aria-label="School navigation" className={(menuOpen ? 'flex' : 'hidden') + ' w-full flex-col gap-1 border-t border-[var(--ts-sunrise-border)] pt-3 text-sm font-medium lg:order-3 lg:flex lg:flex-row lg:flex-wrap lg:items-center lg:gap-1 xl:order-2 xl:w-auto xl:border-t-0 xl:pt-0'}>
          {links.map(link => <NavLink end key={link.path} to={link.path} onClick={() => setMenuOpen(false)} className={({ isActive }) => 'flex min-h-11 items-center rounded-xl px-3 py-2 motion-safe:transition-colors motion-safe:duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ' + (isActive ? 'bg-[var(--ts-sunrise-blue)] font-bold text-[var(--ts-sunrise-ink)]' : 'text-[var(--ts-sunrise-body)] hover:bg-[var(--ts-sunrise-lavender)]')}>{link.label}</NavLink>)}
          {campus && <Link to="/schools" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 py-2 text-[var(--ts-sunrise-body)] hover:bg-[var(--ts-sunrise-lavender)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Our schools</Link>}
          {!campus && <Link to="/" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 py-2 text-[var(--ts-sunrise-body)] hover:bg-[var(--ts-sunrise-lavender)]">Tiny Steps Learning</Link>}
        </nav>
      </div>
    </header>
  </>;
}

export function SchoolFooter({ campus }: { campus?: SchoolPreview }) {
  const detailPages = campus ? getSchoolDetailPages(campus) : [];
  return <footer className="ts-sunrise-dark-band text-white"><div className={frame + ' grid gap-8 py-10 sm:grid-cols-[1.1fr_1fr] sm:py-14'}>
    <div><p className="text-2xl font-bold">{campus?.brandName ?? 'Tiny Steps Schools'}</p>{campus && <p className="mt-2 text-sm text-[var(--ts-sunrise-blue)]">Managed by {campus.managementName} · {campus.locality}, {campus.region}</p>}<p className="mt-4 max-w-sm leading-relaxed text-[var(--ts-sunrise-blue)]">A joyful start. A foundation for life.</p></div>
    <nav aria-label="School footer" className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm">{detailPages.map(detail => <Link key={detail.segment} to={detail.path} className="underline underline-offset-4">{detail.label}</Link>)}<Link to="/schools" className="underline underline-offset-4">Our schools</Link><Link to="/schools/our-approach" className="underline underline-offset-4">Educational approach</Link><Link to="/schools/curriculum" className="underline underline-offset-4">Curriculum</Link><Link to="/" className="underline underline-offset-4">Tiny Steps Learning</Link><Link to={campus?.path === '/schools/dundigal' ? '/schools/dundigal/careers' : '/careers'} className="underline underline-offset-4">Careers</Link></nav>
  </div></footer>;
}
const schoolPosts = ['C5SVoj6yBDA', 'C9upmijSvil', 'C_cc7gXSQl2', 'Dc2203bI_30'];

function DundigalInstagram() {
  const gallery = useRef<HTMLDivElement>(null);
  const [loadedPosts, setLoadedPosts] = useState<string[]>([]);

  useEffect(() => {
    const cards = gallery.current?.querySelectorAll<HTMLElement>('[data-instagram-post]');
    if (!cards?.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      // Native iframe lazy loading is the fallback in older browsers.
      setLoadedPosts(schoolPosts.slice());
      return;
    }
    const observer = new IntersectionObserver(entries => {
      const visible: string[] = [];
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio <= 0) continue;
        const id = (entry.target as HTMLElement).dataset.instagramPost;
        if (id && schoolPosts.includes(id)) visible.push(id);
        observer.unobserve(entry.target);
      }
      if (visible.length) setLoadedPosts(previous => [...new Set([...previous, ...visible])]);
    }, { threshold: 0.01 });
    cards.forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return <section aria-labelledby="school-instagram" className="lc-social-section bg-[var(--ts-sunrise-blue)]">
    <div className="lc-social-inner">
      <div className="lc-social-header">
        <div>
          <p className="lc-eyebrow">A little glimpse into our days</p>
          <h2 id="school-instagram" className={display + ' text-3xl sm:text-4xl'}>Life at Little Champs</h2>
        </div>
        <a className="lc-social-profile" href="https://www.instagram.com/tinysteps.littlechamps/" target="_blank" rel="noopener noreferrer">@tinysteps.littlechamps <ArrowRight aria-hidden="true" className="h-4 w-4" /></a>
      </div>
      <p className="lc-social-swipe">Swipe to explore more school moments.</p>
      <div ref={gallery} className="lc-social-grid" role="region" aria-label="School Instagram gallery" tabIndex={0}>
        {schoolPosts.map((post,index)=>{
          const url='https://www.instagram.com/p/'+post+'/';
          return <article key={post} data-instagram-post={post} className={'lc-social-card lc-social-card-'+(index+1)}>
            <div className="lc-social-media">
              {loadedPosts.includes(post) ?
                <iframe title={'Little Champs Instagram post '+(index+1)} src={url+'embed/'} loading="lazy" referrerPolicy="no-referrer" allowFullScreen className="lc-social-embed" /> :
                <div className="lc-social-placeholder" aria-hidden="true"><span className="lc-social-placeholder-icon">▷</span><span>School moments</span></div>}
            </div>
            <a className="lc-social-post-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={'Open post '+(index+1)+' on Instagram'}>Open in Instagram <ArrowRight aria-hidden="true" className="h-4 w-4" /></a>
          </article>;
        })}
      </div>
    </div>
  </section>;
}

function PreviewMap({ campus }: { campus: SchoolPreview }) {
  const [showMap, setShowMap] = useState(false);
  return <div className="overflow-hidden rounded-3xl border border-[var(--ts-sunrise-border)] bg-white">
    {showMap && campus.mapsEmbedUrl ? <iframe src={campus.mapsEmbedUrl} title={'Google Maps location of ' + campus.brandName + ', ' + campus.locality} className="block h-72 w-full border-0 sm:h-96" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> :
      <div className="flex min-h-56 flex-col items-center justify-center gap-4 bg-[var(--ts-sunrise-blue)] p-6 text-center"><p className="font-semibold">Find our {campus.locality} campus</p>{campus.mapsEmbedUrl && <button type="button" className={secondary} onClick={() => setShowMap(true)}>Show Google Map</button>}</div>}
    {campus.mapsShareUrl && <div className="p-5"><a href={campus.mapsShareUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackSchoolContact(campus, 'not-sure', 'campus-visit', 'directions', 'visit')} className="font-semibold underline">Open Google Maps for directions</a></div>}
  </div>;
}
function Directory({ preview, campuses }: { preview: boolean; campuses: SchoolPreview[] }) {
  const seo = buildSchoolDirectorySeo({ preview, campuses });
  return <div data-ts-surface="public" className="lc-directory flex min-h-screen flex-col font-body print:block print:min-h-0">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header preview={preview} />
    <main id="school-main" tabIndex={-1} className={frame + ' flex-1 py-10 sm:py-14 print:block'}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ts-sunrise-text-purple)]">Tiny Steps Learning · Physical schools</p>
      <h1 className={display + ' mt-3 text-4xl sm:text-6xl'}>A little beginning. A world to discover.</h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ts-sunrise-body)] sm:text-lg">Find our school campuses and explore the education and childcare offerings available to your family.</p>
      <h2 className="mt-9 text-sm font-semibold uppercase tracking-wider text-[var(--ts-sunrise-text-purple)]">Our schools</h2>
      <div className="mt-4 grid gap-5">{campuses.map(campus => <article key={campus.slug} className="grid overflow-hidden rounded-[2rem] border border-[var(--ts-sunrise-border)] bg-white md:grid-cols-[1.1fr_0.9fr]">
        <div className="p-6 sm:p-9"><p className="flex items-center gap-2 text-sm font-semibold text-[var(--ts-sunrise-text-purple)]"><MapPin aria-hidden="true" className="h-4 w-4" />{campus.locality}, {campus.region}</p><h3 className={display + ' mt-3 text-4xl'}>{campus.brandName}</h3><p className="mt-2 text-sm text-[var(--ts-sunrise-body)]">Managed by {campus.managementName}</p><div className="mt-5 flex flex-wrap gap-2">{campus.offerings.map(item => <span key={item.key} className="rounded-full bg-[var(--ts-sunrise-blue)] px-3 py-1.5 text-sm font-medium">{item.label}</span>)}</div><Link to={campus.path} className={primary + ' mt-7 gap-2'}>Explore campus <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></div>
        <SchoolDirectoryPhoto campus={campus} />
      </article>)}</div>
      <SchoolFrameworkLinks />
    </main>
    <SchoolFooter />
  </div>;
}
function Campus({ campus, preview, submitEnquiry }: { campus: SchoolPreview; preview: boolean; submitEnquiry?: SubmitSchoolEnquiry }) {
  const seo = buildSchoolCampusSeo(campus, { preview });
  const faq = schoolCampusFaq(campus);
  const hasHeroPhoto = campus.media.some(asset => asset.placement === 'hero');
  const fees = getSchoolDetailPage(campus, 'fees');
  const [programme, setProgramme] = useState('not-sure');
  const [intent, setIntent] = useState<SchoolEnquiryIntent>('admissions');
  const enquiryAvailable = import.meta.env.DEV || Boolean(submitEnquiry || campus.admissionsPhone || campus.admissionsWhatsApp);
  const chooseClass = (key: string) => { setProgramme(key === 'pre-primary' ? 'not-sure' : key); setIntent('admissions'); };
  return <div data-ts-surface="public" className="lc-landing flex min-h-screen flex-col font-body print:block print:min-h-0">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} ogImage={seo.ogImage} />
    <Header campus={campus} preview={preview} enquiryHref={enquiryAvailable ? "#admissions" : undefined} enquiryAvailable={enquiryAvailable} />
    <main id="school-main" tabIndex={-1} className="flex-1 print:block">
      <section className={'ts-sunrise-hero lc-hero ' + (hasHeroPhoto ? 'lc-hero-photo' : 'lc-hero-fallback')} aria-labelledby="school-landing-title">
        <SchoolHeroVisual campus={campus} />
        <div className="lc-hero-content">
          {hasHeroPhoto && <div className="lc-hero-caption"><MapPin aria-hidden="true" className="h-4 w-4" /> Inside our {campus.locality} campus</div>}
          <div className="lc-hero-copy">
            <p className="lc-hero-location"><span className="lc-status-dot" aria-hidden="true" /> {campus.locality} · Managed by {campus.managementName}</p>
            <h1 id="school-landing-title" className="lc-hero-title font-heading font-bold">{campus.brandName}<span>{campus.offerings.map(item => item.key === 'pre-primary' ? 'Preschool' : item.label.toLowerCase()).join(' & ')} in {campus.locality}</span></h1>
            <p className="lc-hero-tagline font-heading">A joyful start to learning.</p>
            <div className="lc-hero-actions">
              <a href="#admissions" onClick={() => setIntent('admissions')} className="lc-hero-primary">{enquiryAvailable ? 'Enquire now' : 'Explore admissions'} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" /></a>
              <a href="#visit" className="lc-hero-secondary">Visit campus</a>
            </div>
          </div>
        </div>
      </section>
      <nav className="lc-quick-dock" aria-label="Explore Little Champs">
        {[
          { href: campus.earlyYears?.classes.length ? '#early-years' : '#programmes', Icon: BookOpen, title: 'Early years', detail: campus.earlyYears?.classes.length ? 'Ages '+Math.min(...campus.earlyYears.classes.map(level=>level.minAge))+'–'+Math.max(...campus.earlyYears.classes.map(level=>level.maxAge)) : 'Explore programmes' },
          { href: '#school-offering-daycare', Icon: HeartHandshake, title: 'Daycare', detail: 'Care & discovery' },
          { href: '#approach', Icon: ArrowRight, title: 'Our approach', detail: 'Learn through play' },
          { href: '#meet-priya', Icon: MapPin, title: 'Meet Priya', detail: 'Academic leadership' }
        ].filter(item=>item.title!=='Daycare'||campus.offerings.some(offering=>offering.key==='daycare')).filter(item=>item.title!=='Meet Priya'||campus.slug==='dundigal').map(({href,Icon,title,detail},index)=><a key={title} href={href} className={'lc-dock-item lc-tone-'+index}><span className="lc-dock-icon"><Icon aria-hidden="true" className="h-5 w-5" /></span><span><strong>{title}</strong><small>{detail}</small></span><ArrowRight aria-hidden="true" className="lc-dock-arrow h-4 w-4" /></a>)}
      </nav>
      <section id="approach" className={frame + ' lc-section lc-approach scroll-mt-8 py-10 sm:py-14'}>
        <p className="text-sm font-semibold uppercase tracking-widest text-[var(--ts-sunrise-text-purple)]">Our educational vision</p>
        <h2 className={display + ' mt-3 text-3xl sm:text-5xl'}>Childhood is a time to discover</h2>
        <p className="lc-intro">{schoolCampusSummary(campus)} We believe in childhood filled with questions, creativity and meaningful discovery.</p>
        <SchoolLearningPrinciples />
        <SchoolFrameworkLinks />
        {getSchoolDetailPage(campus, 'curriculum') && <Link to={campus.path + '/curriculum'} className="mt-7 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Explore our learning approach <SchoolLinkArrow /></Link>}
      </section>
      <SchoolFounderSection campus={campus} />
      <section id="programmes" className="lc-programmes scroll-mt-8 bg-[var(--ts-sunrise-lavender)]">
        <div className={frame + ' lc-section py-10 sm:py-14'}>
          <p className="lc-eyebrow">Find your child's path</p><h2 className={display + ' text-3xl sm:text-5xl'}>Small steps. Different journeys.</h2>
          <p className="mt-3 max-w-2xl text-lg">Explore early education and childcare as separate offerings, each with its own purpose.</p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">{campus.offerings.map(offering => {
            const copy = offeringCopy[offering.key];
            return <article id={'school-offering-'+offering.key} key={offering.key} className={card + ' lc-offering lc-offering-'+offering.key}><span className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--ts-sunrise-blue)] text-[var(--ts-sunrise-navy)]">{offering.key === 'daycare' ? <HeartHandshake aria-hidden="true" className="h-7 w-7" /> : <BookOpen aria-hidden="true" className="h-7 w-7" />}</span><h3 className="text-2xl font-bold">{copy?.title ?? offering.label}</h3>{offering.key === 'pre-primary' && campus.earlyYears && <p className="mt-2 text-sm font-semibold text-[var(--ts-sunrise-text-purple)]">{campus.earlyYears.title} · {campus.earlyYears.classes.map(level => level.name).join(' · ')}</p>}<p className="mt-4 leading-relaxed">{copy?.description ?? 'Contact the school for programme details.'}</p>
              {copy && <><p className="mt-5 text-xs font-semibold uppercase tracking-wider text-[var(--ts-sunrise-text-purple)]">Explore the essentials</p><ul className="mt-3 list-disc space-y-2 pl-5">{copy.questions.map(question => <li key={question}>{question}</li>)}</ul></>}
              <div className="mt-6 flex flex-wrap gap-4">{getSchoolDetailPage(campus, offering.key) && <Link to={campus.path + '/' + offering.key} className="font-semibold underline">Explore {copy?.title ?? offering.label}</Link>}{enquiryAvailable && <a href="#admissions" onClick={() => chooseClass(offering.key)} className="inline-flex min-h-11 items-center font-semibold underline">Enquire about {copy?.title ?? offering.label}</a>}</div>
            </article>;
          })}</div>
        </div>
      </section>
      {campus.earlyYears && <section id="early-years" className={frame + ' lc-section lc-pathway scroll-mt-8 py-9 sm:py-12'}><EarlyYearsPathway programme={campus.earlyYears} enquiryHref={enquiryAvailable ? "#admissions" : undefined} onChooseClass={chooseClass} /></section>}
      {fees && <section id="fees" aria-labelledby="school-fees-heading" className={frame + ' lc-section lc-fees scroll-mt-8 py-9 sm:py-12'}>
        <p className="lc-eyebrow">Plan ahead with clarity</p><h2 id="school-fees-heading" className={display + ' text-3xl sm:text-4xl'}>{fees.heading}</h2>
        <p className="mt-3 max-w-3xl leading-relaxed">{fees.introduction}</p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">{fees.sections.slice(0, 3).map(([label, amount]) => <div key={label} className={card}><dt className="font-semibold">{label}</dt><dd className="mt-2 leading-relaxed">{amount}</dd></div>)}</dl>
        <Link to={fees.path} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">View full fees and planned transport pricing <SchoolLinkArrow /></Link>
      </section>}
      <SchoolCampusGallery campus={campus} />
      {campus.slug === 'dundigal' && <DundigalInstagram />}
      <section id="admissions" tabIndex={-1} className={frame + ' lc-section lc-admissions scroll-mt-8 py-10 sm:py-14'}>
        <p className="lc-eyebrow">Your next step</p><h2 className={display + ' text-3xl sm:text-5xl'}>Find the right start for your child</h2>
        <p className="mt-4 max-w-3xl text-lg">We encourage families to understand the learning approach, ask questions and experience the campus before making a decision.</p>
        <SchoolAdmissionsActions campus={campus} programme={programme} onProgrammeChange={setProgramme} intent={intent} onIntentChange={setIntent} submitEnquiry={submitEnquiry} />
        <div className="mt-6 grid gap-3 md:grid-cols-3">{[['01', 'Explore the offerings', 'Understand the difference between early education and daycare.'], ['02', 'Plan a campus visit', 'Find the campus and prepare questions about learning, routines and care.'], ['03', 'Discuss admission', 'Confirm eligibility, availability, fees and next steps with the school.']].map(([num, title, description]) => <article key={num} className={card}><p className="font-semibold text-[var(--ts-sunrise-text-purple)]">{num}</p><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-3">{description}</p></article>)}</div>
      </section>
      <section id="visit" className="lc-visit scroll-mt-8 bg-[var(--ts-sunrise-blue)]">
        <div className={frame + ' grid gap-8 py-14 md:grid-cols-2 sm:py-20'}>
          <div><h2 className="text-3xl font-bold">Visit our campus</h2><p className="mt-4 text-lg font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p><p className="mt-5">Ask about the learning spaces, classroom routines, teacher guidance and care arrangements when visiting.</p>{enquiryAvailable && <a href="#admissions" onClick={() => setIntent('campus-visit')} className={primary + ' mt-5'}>Request a campus visit</a>}</div>
          <PreviewMap key={campus.slug} campus={campus} />
        </div>
      </section>
      <section aria-labelledby="school-journey-heading" className={frame + ' lc-section lc-journey py-9 sm:py-12'}>
        <h2 id="school-journey-heading" className="text-3xl font-bold">Planning your journey to {campus.brandName}</h2>
        {schoolCatchmentGuidance(campus) && <p className="mt-3 max-w-3xl leading-relaxed">{schoolCatchmentGuidance(campus)}</p>}
        <div className="mt-6 grid gap-5 md:grid-cols-3">{schoolVisitGuidance(campus).map(([title, copy], index) => <article key={title} className="border-t border-[var(--ts-sunrise-border)] pt-4"><span className="text-sm font-semibold text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="mt-2 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></article>)}</div>
        {getSchoolDetailPage(campus, 'contact') && <Link to={campus.path + '/contact'} className="mt-6 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Campus location and directions <SchoolLinkArrow /></Link>}
      </section>
      {!preview && campus.slug === PRESCHOOL_RECRUITMENT.campusSlug && PRESCHOOL_RECRUITMENT.status === 'open' && <section aria-labelledby="campus-careers-title" className={frame + ' lc-section py-6'}>
        <h2 id="campus-careers-title" className="text-xl font-bold">Teach at Little Champs</h2>
        <p className="mt-2 text-sm">Interested in an on-site preschool teaching role in Dundigal, Hyderabad?</p>
        <Link to={PRESCHOOL_JOB_PATH} className="mt-3 inline-flex items-center gap-2 font-semibold underline underline-offset-4">View preschool teacher vacancy <SchoolLinkArrow /></Link>
      </section>}
      <section id="faq" className={frame + ' lc-section lc-faq py-10 sm:py-14'}>
        <h2 className="text-3xl font-bold">Questions parents often ask</h2>
        <SchoolFaq entries={faq} />
      </section>
    </main>
    <SchoolFooter campus={campus} />
  </div>;
}
function Detail({ campus, detail, preview, submitEnquiry }: { campus: SchoolPreview; detail: SchoolDetailPage; preview: boolean; submitEnquiry?: SubmitSchoolEnquiry }) {
  const seo = buildSchoolDetailSeo(campus, detail.segment, { preview });
  const [programme, setProgramme] = useState(detail.programme === 'pre-primary' ? 'not-sure' : detail.programme);
  const [intent, setIntent] = useState<SchoolEnquiryIntent>(detail.segment === 'contact' ? 'campus-visit' : 'admissions');
  const enquiryAvailable = import.meta.env.DEV || Boolean(submitEnquiry || campus.admissionsPhone || campus.admissionsWhatsApp);
  const chooseClass = (key: string) => { setProgramme(key); setIntent('admissions'); };
  const links = getSchoolDetailPages(campus).filter(item => item.segment !== detail.segment);
  const decisionLinks = getSchoolDecisionLinks(campus, detail.segment);
  return <div data-ts-surface="public" className="lc-detail flex min-h-screen flex-col font-body print:block print:min-h-0">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header campus={campus} preview={preview} enquiryHref={enquiryAvailable ? "#school-enquiry" : undefined} enquiryAvailable={enquiryAvailable} />
    <main id="school-main" tabIndex={-1} className="flex-1 print:block">
      <section className={'ts-sunrise-hero lc-detail-hero lc-detail-'+detail.segment}>
        <div className={frame + ' py-8 sm:py-11'}>
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap gap-2 text-xs text-[var(--ts-sunrise-body)] sm:text-sm"><Link to="/schools" className="underline">Our schools</Link><span aria-hidden="true">/</span><Link to={campus.path} className="underline">{campus.brandName}</Link><span aria-hidden="true">/</span><span aria-current="page">{detail.label}</span></nav>
          <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ts-sunrise-text-purple)]">{campus.brandName} · {campus.locality}</p><h1 className={display + ' mt-3 max-w-3xl text-[clamp(2rem,4.3vw,3.5rem)]'}>{detail.heading}</h1><p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ts-sunrise-body)] sm:text-lg">{detail.introduction}</p><div className="mt-6 flex flex-wrap gap-3"><a href="#school-enquiry" onClick={() => setIntent(detail.segment === 'contact' ? 'campus-visit' : 'admissions')} className={primary + ' gap-2'}>{enquiryAvailable ? (detail.segment === 'contact' ? 'Request a campus visit' : 'Enquire now') : 'Admissions & contact information'} <ArrowRight aria-hidden="true" className="h-4 w-4" /></a><Link to={campus.path} className={secondary}>Campus home</Link></div></div>
            <SchoolDetailVisual segment={detail.segment} />
          </div>
        </div>
      </section>
      {campus.earlyYears && ['pre-primary', 'curriculum', 'admissions'].includes(detail.segment) && <section className={frame + ' py-9 sm:py-12'}><EarlyYearsPathway programme={campus.earlyYears} enquiryHref={enquiryAvailable ? "#school-enquiry" : undefined} onChooseClass={chooseClass} /></section>}
      <section className={frame + ' py-9 sm:py-12'}><SchoolDetailContent detail={detail} />{detail.segment === 'curriculum' && <SchoolFrameworkLinks />}</section>
      {decisionLinks.length > 0 && <section aria-labelledby="school-decision-heading" className={frame + ' pb-9 sm:pb-12'}>
        <h2 id="school-decision-heading" className={display + ' text-2xl sm:text-3xl'}>Plan your next step</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{decisionLinks.map(item => <Link key={item.path} to={item.path} className={card + ' flex min-h-12 items-center justify-between gap-3 font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2'}>{item.label}<SchoolLinkArrow /></Link>)}</div>
      </section>}
      {detail.segment === 'contact' && <section className="bg-[var(--ts-sunrise-blue)]"><div className={frame + ' grid gap-8 py-12 md:grid-cols-2'}><div><h2 className="text-3xl font-bold">Campus location</h2><p className="mt-4 font-semibold">{campus.brandName}</p><p className="mt-2">{campus.address ?? campus.locality + ', ' + campus.region + ' ' + campus.postalCode + ', ' + campus.country}</p></div><PreviewMap key={campus.slug} campus={campus} /></div></section>}
      <section id="school-enquiry" tabIndex={-1} className={frame + ' scroll-mt-8 py-9 sm:py-12'}>
        <h2 className="text-3xl font-bold">Talk to the school</h2>
        {detail.segment === 'fees' && <Link to={campus.path + '/admissions#school-enquiry'} className={primary + ' mt-4'}>Enquire about fees and admission</Link>}
        <SchoolAdmissionsActions campus={campus} programme={programme} onProgrammeChange={setProgramme} intent={intent} onIntentChange={setIntent} submitEnquiry={submitEnquiry} contactOnly={detail.segment === 'fees'} />
      </section>
      <section className={frame + ' py-9 sm:py-12'}>
        <h2 className="text-3xl font-bold">Frequently asked questions</h2>
        <SchoolFaq entries={detail.faq} />
      </section>
      <section className="bg-[var(--ts-sunrise-lavender)]"><div className={frame + ' py-8 sm:py-10'}><h2 className={display + ' text-3xl'}>Continue exploring</h2><div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">{links.map(item => <Link key={item.segment} to={item.path} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{item.label} <SchoolLinkArrow /></Link>)}</div></div></section>
    </main>
    <SchoolFooter campus={campus} />
  </div>;
}
function Framework({ path, preview }: { path: string; preview: boolean }) {
  const seo = buildSchoolFrameworkSeo(path, { preview });
  return <div data-ts-surface="public" className="lc-directory flex min-h-screen flex-col font-body">
    <Meta title={seo.title} description={seo.description} canonical={seo.canonical} robots={seo.robots} jsonLd={seo.jsonLd} />
    <Header preview={preview} />
    <main id="school-main" tabIndex={-1} className={frame + ' flex-1 py-10 sm:py-14'}><SchoolFrameworkContent curriculum={path === '/schools/curriculum'} /></main>
    <SchoolFooter />
  </div>;
}

export default function SchoolWebsitePreviewPage({ publishedPath, submitEnquiry }: { publishedPath?: string; submitEnquiry?: SubmitSchoolEnquiry } = {}) {
  const params = useParams<{ campusSlug: string; section: string }>();
  const preview = publishedPath === undefined;
  const segments = publishedPath?.split('/').filter(Boolean) ?? [];
  const campusSlug = preview ? params.campusSlug : segments[1];
  const section = preview ? params.section : segments[2];
  const campuses = preview ? getSchoolPreviewDirectory() : getPublishedSchoolDirectory(SCHOOL_PRODUCTION_RENDERED_PATHS);
  const validRoute = preview ? import.meta.env.DEV : SCHOOL_PRODUCTION_RENDERED_PATHS.includes(publishedPath!);
  if (validRoute && !section && (campusSlug === 'our-approach' || campusSlug === 'curriculum')) return <Framework path={'/schools/' + campusSlug} preview={preview} />;
  if (validRoute && !campusSlug) return <Directory preview={preview} campuses={campuses} />;
  const campus = validRoute && campusSlug ? (preview ? getSchoolPreview(campusSlug) : campuses.find(item => item.slug === campusSlug)) : null;
  const verifiedSubmitter = preview || !campus ? undefined : submitEnquiry ?? getSchoolEnquirySubmitter(campus.slug);
  if (campus && !section) return <Campus key={campus.slug} campus={campus} preview={preview} submitEnquiry={verifiedSubmitter} />;
  if (campus && section) {
    const detail = getSchoolDetailPage(campus, section);
    if (detail) return <Detail key={detail.path} campus={campus} detail={detail} preview={preview} submitEnquiry={verifiedSubmitter} />;
  }
  return <main className={frame + ' py-16'}><Meta title="School not found | Tiny Steps" robots="noindex, nofollow" /><h1 className="text-3xl font-bold">School not found</h1><Link className="mt-4 inline-block underline" to="/schools">View our schools</Link></main>;
}
