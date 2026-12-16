import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Heart, MessageCircle, Sprout, HeartHandshake, MapPin, Compass, ChevronDown } from 'lucide-react';
import type { SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

export function SchoolHeroVisual({ campus }: { campus: SchoolPreview }) {
  const hero = campus.media.find(asset => asset.placement === 'hero');
  // Keep the genuine photograph visible at its natural aspect ratio on every viewport.
  // Decorative elements are CSS-only; do not delay the LCP image or require motion.
  return hero ? <figure className="group overflow-hidden rounded-[2rem] border border-[var(--ts-sunrise-border)] bg-white shadow-[var(--ts-sunrise-shadow)]">
    <div className="relative isolate overflow-hidden">
      <img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} loading="eager" fetchPriority="high" decoding="async" className="block h-auto w-full" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-32 bg-gradient-to-t from-slate-950/75 to-transparent sm:block" />
      <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[var(--ts-sunrise-ink)] shadow-sm sm:left-5 sm:top-5 sm:text-sm"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0" /> Inside our Dundigal campus</span>
      <div className="pointer-events-none absolute bottom-5 left-5 right-5 hidden flex-wrap gap-2 sm:flex">
        {[{ Icon: BookOpen, label: 'Purposeful play' }, { Icon: Sprout, label: 'Early learning' }, { Icon: Heart, label: 'Growing independence' }].map(({ Icon, label }) => <span key={label} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--ts-sunrise-ink)] shadow-sm motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-1 motion-reduce:transform-none"><Icon aria-hidden="true" className="h-4 w-4 text-[var(--ts-sunrise-text-purple)]" />{label}</span>)}
      </div>
    </div>
    <figcaption className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-7">
      <span className="text-sm font-semibold text-[var(--ts-sunrise-ink)]">A joyful start. A foundation for life.</span>
      <span className="text-sm text-[var(--ts-sunrise-body)]">Play. Explore. Express. Grow.</span>
    </figcaption>
  </figure> : <div className="relative isolate flex min-h-[280px] flex-col justify-end overflow-hidden rounded-[2rem] ts-sunrise-dark-band text-white shadow-[var(--ts-sunrise-shadow)] sm:min-h-[360px]">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-[var(--ts-sunrise-ocean)] opacity-15 sm:h-80 sm:w-80" />
      <div className="absolute right-10 top-10 h-40 w-40 rounded-full border border-white/25" />
      <div className="absolute -left-12 bottom-16 h-52 w-52 rounded-full bg-[var(--ts-sunrise-sunset)] opacity-10" />
      <Sprout className="absolute right-8 top-8 h-28 w-28 text-[var(--ts-sunrise-text-on-dark)] opacity-40 sm:h-36 sm:w-36" strokeWidth={1} />
    </div>
    <div className="relative p-7 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ts-sunrise-blue)]">Our educational vision</p>
      <p className="mt-4 max-w-md font-heading text-3xl font-bold leading-tight sm:text-5xl">A joyful start. A foundation for life.</p>
      <p className="mt-5 text-base text-[var(--ts-sunrise-blue)]">Play. Explore. Express. Grow.</p>
    </div>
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

  return <section ref={section} id="meet-priya" aria-labelledby="school-founder-heading" className="scroll-mt-8 bg-[var(--ts-sunrise-cream)]">
    <div className={'mx-auto grid w-full max-w-6xl items-center gap-8 px-5 py-12 motion-safe:transition-transform motion-safe:duration-500 motion-reduce:transform-none sm:px-8 sm:py-16 ' + (entered ? 'translate-y-0 ' : 'motion-safe:translate-y-2 ') + (portrait ? 'lg:grid-cols-2' : '')}>
      {portrait && <figure className="overflow-hidden rounded-[2rem] border border-[var(--ts-sunrise-border)] bg-white shadow-[var(--ts-sunrise-shadow)]">
        <img src={portrait.src} alt={portrait.alt} width={portrait.width} height={portrait.height} loading="lazy" decoding="async" className="block h-auto w-full" />
        <figcaption className="px-5 py-3 text-sm text-[var(--ts-sunrise-body)]">Priya at our Dundigal campus</figcaption>
      </figure>}
      <div className="max-w-xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-[var(--ts-sunrise-text-purple)]">The people behind the learning</p>
        <h2 id="school-founder-heading" className="mt-3 font-heading text-3xl font-bold leading-tight text-[var(--ts-sunrise-ink)] sm:text-5xl">Meet Priya</h2>
        <p className="mt-2 text-lg font-semibold text-[var(--ts-sunrise-ink)]">Vannala Ravali Priya</p>
        <p className="mt-1 text-sm font-medium text-[var(--ts-sunrise-text-purple)]">Founder, Tiny Steps Learning · Academic leadership</p>
        <p className="mt-5 text-lg leading-relaxed text-[var(--ts-sunrise-body)]">Priya leads curriculum development, lesson planning and teacher guidance at Tiny Steps. At Little Champs, the educational vision is to give children time to explore, express their ideas, learn through play and grow in independence.</p>
        <p className="mt-3 leading-relaxed text-[var(--ts-sunrise-body)]">Families are invited to learn about our approach, ask questions and get to know the school before choosing the right beginning for their child.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/team/vannala-ravali-priya" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--ts-sunrise-navy)] px-6 py-3 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">About Priya <ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
          <a href="#visit" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--ts-sunrise-text-ocean)] bg-white px-6 py-3 font-semibold text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Visit our campus</a>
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
  return <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {learningPrinciples.map(({ title, description, Icon }) => <article key={title} className="ts-sunrise-card rounded-3xl p-6">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ts-sunrise-blue)] text-[var(--ts-sunrise-navy)]"><Icon aria-hidden="true" className="h-6 w-6" strokeWidth={1.7} /></span>
      <h3 className="mt-5 text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed text-[var(--ts-sunrise-body)]">{description}</p>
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
  return <div className={'relative isolate flex flex-col justify-end overflow-hidden ' + (compact ? 'min-h-[220px]' : 'min-h-[260px] rounded-[1.75rem] sm:min-h-[300px]')} style={{ backgroundColor: style.bg, color: style.ink }}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><span className="absolute -right-12 -top-20 h-64 w-64 rounded-full opacity-30" style={{backgroundColor: style.accent}} /><span className="absolute right-9 top-9 h-32 w-32 rounded-full border border-current opacity-20" /><span className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-white/30" /><Icon className="absolute right-8 top-7 h-24 w-24 opacity-30" strokeWidth={1.25} /></div>
    <div className="relative p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.18em]">{style.label}</p><p className="mt-3 max-w-xs font-heading font-semibold text-3xl leading-tight sm:text-4xl">{style.thought}</p><p className="mt-5 text-xs font-semibold tracking-wide sm:text-sm">{style.words.join(' · ')}</p></div>
  </div>;
}

export function SchoolDetailContent({ detail }: { detail: SchoolDetailPage }) {
  const isCurriculum = detail.segment === 'curriculum';
  const isJourney = detail.segment === 'admissions' || detail.segment === 'contact';
  const heading = detail.segment === 'fees' ? 'Academic fees and planned transport' : isCurriculum ? 'Ideas that guide our learning' : detail.segment === 'daycare' ? 'Care that fits your family' : detail.segment === 'pre-primary' ? 'Foundations that matter' : detail.segment === 'admissions' ? 'Three steps towards admission' : 'Make the most of your visit';
  return <div>
    <h2 className="font-heading font-semibold text-3xl leading-tight tracking-tight sm:text-4xl">{heading}</h2>
    {isCurriculum ? <div className="mt-5 divide-y divide-[var(--ts-sunrise-border)] rounded-[1.5rem] border border-[var(--ts-sunrise-border)] bg-white px-5 sm:px-8">{detail.sections.map(([title, copy], index) => <article key={title} className="grid gap-2 py-5 sm:grid-cols-[3rem_1fr_1.6fr] sm:items-baseline sm:gap-5"><span className="font-heading font-semibold text-2xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="text-lg font-bold">{title}</h3><p className="leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></article>)}</div>
      : isJourney ? <ol className={'mt-5 grid gap-4 ' + (detail.segment === 'admissions' ? 'md:grid-cols-3' : 'md:grid-cols-2')}>{detail.sections.map(([title, copy], index) => <li key={title} className="border-t-2 border-[var(--ts-sunrise-border)] pt-4"><span className="font-heading font-semibold text-3xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="mt-2 text-lg font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></li>)}</ol>
      : <div className="mt-5 grid gap-3 sm:grid-cols-2">{detail.sections.map(([title, copy], index) => <article key={title} className={'rounded-[1.5rem] p-5 sm:p-6 ' + (detail.segment === 'daycare' ? (index % 2 === 0 ? 'bg-[var(--ts-sunrise-rose)]' : 'bg-[var(--ts-sunrise-lavender)]') : (index === 0 ? 'bg-[var(--ts-sunrise-blue)]' : 'border border-[var(--ts-sunrise-border)] bg-white'))}><span className="font-heading font-semibold text-2xl text-[var(--ts-sunrise-text-purple)]">0{index + 1}</span><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[var(--ts-sunrise-body)]">{copy}</p></article>)}</div>}
  </div>;
}

export function SchoolFaq({ entries }: { entries: [string, string][] }) {
  return <div className="mt-5 divide-y divide-[var(--ts-sunrise-border)] border-y border-[var(--ts-sunrise-border)]">{entries.map(([question, answer]) => <details key={question} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">{question}<ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--ts-sunrise-text-purple)] motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180" /></summary><p className="mt-3 max-w-3xl pr-6 leading-relaxed text-[var(--ts-sunrise-body)]">{answer}</p></details>)}</div>;
}
