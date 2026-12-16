import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Heart, MessageCircle, Sprout, HeartHandshake, MapPin, Compass, ChevronDown } from 'lucide-react';
import type { SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

export function SchoolHeroVisual({ campus }: { campus: SchoolPreview }) {
  const hero = campus.media.find(asset => asset.placement === 'hero');
  return hero ? <div className="lc-hero-media">
    <img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} loading="eager" fetchPriority="high" decoding="async" className="lc-hero-image" />
  </div> : <div aria-hidden="true" className="lc-hero-decoration pointer-events-none">
    <Sprout className="h-40 w-40 opacity-20" strokeWidth={1} />
  </div>;
}

// A real founder profile, not a testimonial or invented quotation.
export function SchoolFounderSection({ campus }: { campus: SchoolPreview }) {
  const section = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);
  const isDundigal = campus.slug === 'dundigal';
  const portrait = campus.media.find(asset => asset.placement === 'leadership');
  useEffect(() => {
    const target = section.current;
    if (!target || typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.1 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [isDundigal]);
  if (!isDundigal) return null;

  return <section ref={section} id="meet-priya" aria-labelledby="school-founder-heading" className="lc-founder scroll-mt-8">
    <div className={'lc-founder-inner mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16 motion-safe:transition-transform motion-safe:duration-500 motion-reduce:transform-none ' + (entered ? 'translate-y-0' : 'motion-safe:translate-y-4')}>
      <div className="lc-founder-top">
        <div><p className="lc-eyebrow">The people behind the learning</p><h2 id="school-founder-heading" className="font-heading font-bold">Meet Priya</h2></div>
        <p>Thoughtful beginnings.<br /> Meaningful learning.</p>
      </div>
      <div className={'lc-founder-grid ' + (portrait ? 'lc-founder-with-photo' : '')}>
        {portrait && <figure className="lc-founder-photo">
          <img src={portrait.src} alt={portrait.alt} width={portrait.width} height={portrait.height} loading="lazy" decoding="async" className="block h-auto w-full" />
          <figcaption className="lc-founder-caption"><span><strong>Vannala Ravali Priya</strong><small>Founder · Tiny Steps Learning</small></span><span className="lc-founder-caption-tag"><span className="lc-status-dot" aria-hidden="true" /> Academic leadership</span></figcaption>
        </figure>}
        <div className="lc-founder-copy">
          {!portrait && <p className="font-semibold">Vannala Ravali Priya · Founder, Tiny Steps Learning</p>}
          <span className="lc-founder-kicker">THE EDUCATIONAL VISION</span>
          <h3 className="lc-founder-statement font-heading">Learning begins with curiosity.</h3>
          <p className="leading-relaxed text-[var(--ts-sunrise-body)]">Priya leads curriculum development, lesson planning and teacher guidance at Tiny Steps. At Little Champs, the focus is meaningful early learning through play, exploration and independence.</p>
          <div className="lc-founder-topics" aria-label="Priya's educational approach">
            {[
              { title: 'Curriculum & pedagogy', Icon: BookOpen, copy: 'Purposeful learning experiences that invite children to explore ideas, ask questions and express their thinking.' },
              { title: 'Teacher guidance', Icon: MessageCircle, copy: 'Planning and guiding learning experiences around the needs of young children.' },
              { title: 'Child independence', Icon: Sprout, copy: 'Giving children opportunities to make choices, try new tasks and develop confidence.' }
            ].map(({title,Icon,copy})=><details key={title} className="lc-founder-topic"><summary><Icon aria-hidden="true" className="h-5 w-5 shrink-0" /><span>{title}</span><ChevronDown aria-hidden="true" className="lc-topic-chevron h-4 w-4" /></summary><p>{copy}</p></details>)}
          </div>
          <div className="lc-founder-actions">
            <Link to="/team/vannala-ravali-priya" className="lc-founder-link">About Priya <ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
            <a href="#visit" className="lc-founder-visit">Visit our campus</a>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

const learningPrinciples = [
  { title: 'Curiosity', description: 'Inviting children to observe, ask questions and explore ideas.', Icon: Sprout },
  { title: 'Independence', description: 'Encouraging children to try, choose and take responsibility for small tasks.', Icon: Heart },
  { title: 'Communication', description: 'Making room for conversation, listening and expressing ideas.', Icon: MessageCircle },
  { title: 'Learning through play', description: 'Connecting early learning with purposeful, hands-on experiences.', Icon: BookOpen },
];

export function SchoolLearningPrinciples() {
  return <div className="lc-principles mt-8 grid gap-4 sm:grid-cols-2">
    {learningPrinciples.map(({ title, description, Icon },index) => <article key={title} className={'ts-sunrise-card lc-principle rounded-3xl p-6 lc-tone-'+index}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ts-sunrise-blue)] text-[var(--ts-sunrise-navy)]"><Icon aria-hidden="true" className="h-6 w-6" strokeWidth={1.7} /></span>
      <span className="lc-principle-number" aria-hidden="true">0{index+1}</span><h3 className="mt-5 text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed text-[var(--ts-sunrise-body)]">{description}</p>
    </article>)}
  </div>;
}

export function SchoolCampusGallery({ campus }: { campus: SchoolPreview }) {
  const assets = campus.media.filter(asset => asset.placement === 'gallery');
  if (!assets.length) return null;
  return <section aria-labelledby="school-gallery-heading" className="bg-[var(--ts-sunrise-lavender)]">
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--ts-sunrise-text-purple)]">Our campus</p>
      <h2 id="school-gallery-heading" className="mt-3 text-3xl font-bold sm:text-4xl">A look inside {campus.brandName}</h2>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map(asset => <figure key={asset.src} className="overflow-hidden rounded-3xl border border-[var(--ts-sunrise-border)] bg-white"><img src={asset.src} alt={asset.alt} width={asset.width} height={asset.height} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" /><figcaption className="p-4 text-sm leading-relaxed text-[var(--ts-sunrise-body)]">{asset.alt}</figcaption></figure>)}
      </div>
    </div>
  </section>;
}

export function SchoolLinkArrow() {
  return <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--ts-sunrise-text-ocean)]" />;
}

const detailStyles = {
  'pre-primary': { label: 'Early education', thought: 'Curiosity today. Confidence tomorrow.', words: ['Explore', 'Express', 'Discover'], Icon: BookOpen, bg: 'var(--ts-sunrise-blue)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-ocean)' },
  daycare: { label: 'Childcare', thought: 'Little routines. Meaningful connections.', words: ['Comfort', 'Care', 'Connection'], Icon: HeartHandshake, bg: 'var(--ts-sunrise-rose)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-blush)' },
  curriculum: { label: 'Our learning vision', thought: 'The joy of finding things out.', words: ['Wonder', 'Try', 'Understand'], Icon: Sprout, bg: 'var(--ts-sunrise-lavender)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-text-on-dark)' },
  admissions: { label: 'Your next step', thought: 'A thoughtful beginning for your family.', words: ['Explore', 'Visit', 'Decide'], Icon: Compass, bg: 'var(--ts-sunrise-cream)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-sunset)' },
  fees: { label: 'Plan your school year', thought: 'Clear fees. Informed choices.', words: ['Academic fees', 'Optional transport'], Icon: BookOpen, bg: 'var(--ts-sunrise-cream)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-sunset)' },
  contact: { label: 'Visit us', thought: 'Come and get to know our school.', words: ['Find', 'Visit', 'Connect'], Icon: MapPin, bg: 'var(--ts-sunrise-blue)', ink: 'var(--ts-sunrise-ink)', accent: 'var(--ts-sunrise-ocean)' },
} as const;

export function SchoolDetailVisual({ segment, compact = false }: { segment: string; compact?: boolean }) {
  const style = detailStyles[segment as keyof typeof detailStyles] ?? detailStyles.curriculum;
  const { Icon } = style;
  return <div className={'lc-detail-visual relative isolate flex flex-col justify-end overflow-hidden ' + (compact ? 'min-h-[220px]' : 'min-h-[260px] rounded-[1.75rem] sm:min-h-[300px]')} style={{ backgroundColor: style.bg, color: style.ink }}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><span className="absolute -right-12 -top-20 h-64 w-64 rounded-full opacity-30" style={{backgroundColor: style.accent}} /><span className="absolute right-9 top-9 h-32 w-32 rounded-full border border-current opacity-20" /><span className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-white/30" /><Icon className="absolute right-8 top-7 h-24 w-24 opacity-30" strokeWidth={1.25} /></div>
    <div className="relative p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.18em]">{style.label}</p><p className="mt-3 max-w-xs font-heading font-semibold text-3xl leading-tight sm:text-4xl">{style.thought}</p><p className="mt-5 text-xs font-semibold tracking-wide sm:text-sm">{style.words.join(' · ')}</p></div>
  </div>;
}

export function SchoolDirectoryPhoto({campus}: {campus: SchoolPreview}) {
  const hero = campus.media.find(asset => asset.placement === 'hero');
  return hero ? <figure className="lc-directory-photo"><img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} loading="lazy" decoding="async" /><figcaption>Inside our {campus.locality} campus</figcaption></figure> : <SchoolDetailVisual segment="pre-primary" compact />;
}

export function SchoolDetailContent({ detail }: { detail: SchoolDetailPage }) {
  const isCurriculum = detail.segment === 'curriculum';
  const isJourney = detail.segment === 'admissions' || detail.segment === 'contact';
  const heading = detail.segment === 'fees' ? 'Academic fees and planned transport' : isCurriculum ? 'Ideas that guide our learning' : detail.segment === 'daycare' ? 'Care that fits your family' : detail.segment === 'pre-primary' ? 'Foundations that matter' : detail.segment === 'admissions' ? 'Three steps towards admission' : 'Make the most of your visit';
  return <div className={'lc-detail-content lc-content-'+detail.segment}>
    <h2 className="font-heading font-semibold text-3xl leading-tight tracking-tight sm:text-4xl">{heading}</h2>
    {isCurriculum ? <div className="mt-5 divide-y divide-[var(--ts-sunrise-border)] rounded-[1.5rem] border border-[var(--ts-sunrise-border)] bg-white px-5 sm:px-8">{detail.sections.map(([title, copy], index) => <article key={title} className="grid gap-2 py-5 sm:grid-cols-[3rem_1fr_1.6fr] sm:items-baseline sm:gap-5"><span className="font-heading font-semibold text-2xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="text-lg font-bold">{title}</h3><p className="leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></article>)}</div>
      : isJourney ? <ol className={'mt-5 grid gap-4 ' + (detail.segment === 'admissions' ? 'md:grid-cols-3' : 'md:grid-cols-2')}>{detail.sections.map(([title, copy], index) => <li key={title} className="border-t-2 border-[var(--ts-sunrise-border)] pt-4"><span className="font-heading font-semibold text-3xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="mt-2 text-lg font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></li>)}</ol>
      : <div className="mt-5 grid gap-3 sm:grid-cols-2">{detail.sections.map(([title, copy], index) => <article key={title} className={'rounded-[1.5rem] p-5 sm:p-6 ' + (detail.segment === 'daycare' ? (index % 2 === 0 ? 'bg-[var(--ts-sunrise-rose)]' : 'bg-[var(--ts-sunrise-lavender)]') : (index === 0 ? 'bg-[var(--ts-sunrise-blue)]' : 'border border-[var(--ts-sunrise-border)] bg-white'))}><span className="font-heading font-semibold text-2xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></article>)}</div>}
  </div>;
}

export function SchoolFaq({ entries }: { entries: [string, string][] }) {
  return <div className="mt-5 divide-y divide-[var(--ts-sunrise-border)] border-y border-[var(--ts-sunrise-border)]">{entries.map(([question, answer]) => <details key={question} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">{question}<ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--ts-sunrise-text-purple)] motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180" /></summary><p className="mt-3 max-w-3xl pr-6 leading-relaxed text-[var(--ts-sunrise-body)]">{answer}</p></details>)}</div>;
}
