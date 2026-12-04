import { ArrowUpRight, BookOpen, Heart, MessageCircle, Sprout, HeartHandshake, MapPin, Compass, ChevronDown } from 'lucide-react';
import type { SchoolDetailPage } from '../../../lib/publicSchoolDetailPages.js';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

export function SchoolHeroVisual({ campus }: { campus: SchoolPreview }) {
  const hero = campus.media.find(asset => asset.placement === 'hero');
  return <div className="relative isolate flex min-h-[280px] flex-col justify-end overflow-hidden rounded-[2rem] bg-[#244c40] text-white shadow-xl shadow-[#244c40]/10 sm:min-h-[360px]">
    {hero ? <>
      <img src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#16352d] via-[#16352d]/50 to-transparent" />
    </> : <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-[#cce1b8]/15 sm:h-80 sm:w-80" />
      <div className="absolute right-10 top-10 h-40 w-40 rounded-full border border-[#dbe8d9]/25" />
      <div className="absolute -left-12 bottom-16 h-52 w-52 rounded-full bg-[#f4d79b]/10" />
      <Sprout className="absolute right-8 top-8 h-28 w-28 text-[#dbe8d9]/50 sm:h-36 sm:w-36" strokeWidth={1} />
    </div>}
    <div className="relative p-7 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e3efe8]">Our educational vision</p>
      <p className="mt-4 max-w-md font-serif text-3xl font-normal leading-tight sm:text-5xl">A joyful start. A foundation for life.</p>
      <p className="mt-5 text-base text-[#e3efe8]">Play. Explore. Express. Grow.</p>
    </div>
  </div>;
}

const learningPrinciples = [
  { title: 'Curiosity', description: 'Inviting children to observe, ask questions and explore ideas.', Icon: Sprout },
  { title: 'Independence', description: 'Encouraging children to try, choose and take responsibility for small tasks.', Icon: Heart },
  { title: 'Communication', description: 'Making room for conversation, listening and expressing ideas.', Icon: MessageCircle },
  { title: 'Learning through play', description: 'Connecting early learning with purposeful, hands-on experiences.', Icon: BookOpen },
];

export function SchoolLearningPrinciples() {
  return <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {learningPrinciples.map(({ title, description, Icon }) => <article key={title} className="rounded-3xl border border-[#dce6df] bg-white p-6 shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf2e8] text-[#24594c]"><Icon aria-hidden="true" className="h-6 w-6" strokeWidth={1.7} /></span>
      <h3 className="mt-5 text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed text-[#46635a]">{description}</p>
    </article>)}
  </div>;
}

export function SchoolCampusGallery({ campus }: { campus: SchoolPreview }) {
  const assets = campus.media.filter(asset => asset.placement === 'gallery');
  if (!assets.length) return null;
  return <section aria-labelledby="school-gallery-heading" className="bg-[#f3f0e8]">
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      <p className="text-sm font-semibold uppercase tracking-wider text-[#426f60]">Our campus</p>
      <h2 id="school-gallery-heading" className="mt-3 text-3xl font-bold sm:text-4xl">A look inside {campus.brandName}</h2>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map(asset => <figure key={asset.src} className="overflow-hidden rounded-3xl border border-[#dce6df] bg-white"><img src={asset.src} alt={asset.alt} width={asset.width} height={asset.height} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" /><figcaption className="p-4 text-sm leading-relaxed text-[#46635a]">{asset.alt}</figcaption></figure>)}
      </div>
    </div>
  </section>;
}

export function SchoolLinkArrow() {
  return <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />;
}

const detailStyles = {
  'pre-primary': { label: 'Early education', thought: 'Curiosity today. Confidence tomorrow.', words: ['Explore', 'Express', 'Discover'], Icon: BookOpen, bg: '#f5e6ca', ink: '#634b2d', accent: '#e6c383' },
  daycare: { label: 'Childcare', thought: 'Little routines. Meaningful connections.', words: ['Comfort', 'Care', 'Connection'], Icon: HeartHandshake, bg: '#f1e2df', ink: '#67483f', accent: '#ddbab0' },
  curriculum: { label: 'Our learning vision', thought: 'The joy of finding things out.', words: ['Wonder', 'Try', 'Understand'], Icon: Sprout, bg: '#dce9d5', ink: '#244c40', accent: '#a9c79e' },
  admissions: { label: 'Your next step', thought: 'A thoughtful beginning for your family.', words: ['Explore', 'Visit', 'Decide'], Icon: Compass, bg: '#e5e7f2', ink: '#454b71', accent: '#bfc5e2' },
  contact: { label: 'Visit us', thought: 'Come and get to know our school.', words: ['Find', 'Visit', 'Connect'], Icon: MapPin, bg: '#e4eadd', ink: '#244c40', accent: '#b8c9ab' },
} as const;

export function SchoolDetailVisual({ segment, compact = false }: { segment: string; compact?: boolean }) {
  const style = detailStyles[segment as keyof typeof detailStyles] ?? detailStyles.curriculum;
  const { Icon } = style;
  return <div className={'relative isolate flex flex-col justify-end overflow-hidden ' + (compact ? 'min-h-[220px]' : 'min-h-[260px] rounded-[1.75rem] sm:min-h-[300px]')} style={{ backgroundColor: style.bg, color: style.ink }}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><span className="absolute -right-12 -top-20 h-64 w-64 rounded-full opacity-65" style={{backgroundColor: style.accent}} /><span className="absolute right-9 top-9 h-32 w-32 rounded-full border border-current opacity-20" /><span className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-white/30" /><Icon className="absolute right-8 top-7 h-24 w-24 opacity-60" strokeWidth={1.25} /></div>
    <div className="relative p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.18em]">{style.label}</p><p className="mt-3 max-w-xs font-serif text-3xl leading-tight sm:text-4xl">{style.thought}</p><p className="mt-5 text-xs font-semibold tracking-wide sm:text-sm">{style.words.join(' · ')}</p></div>
  </div>;
}

export function SchoolDetailContent({ detail }: { detail: SchoolDetailPage }) {
  const isCurriculum = detail.segment === 'curriculum';
  const isJourney = detail.segment === 'admissions' || detail.segment === 'contact';
  const heading = isCurriculum ? 'Ideas that guide our learning' : detail.segment === 'daycare' ? 'Care that fits your family' : detail.segment === 'pre-primary' ? 'Foundations that matter' : detail.segment === 'admissions' ? 'Three steps towards admission' : 'Make the most of your visit';
  return <div>
    <h2 className="font-serif text-3xl leading-tight tracking-tight sm:text-4xl">{heading}</h2>
    {isCurriculum ? <div className="mt-5 divide-y divide-[#dce6df] rounded-[1.5rem] border border-[#dce6df] bg-white px-5 sm:px-8">{detail.sections.map(([title, copy], index) => <article key={title} className="grid gap-2 py-5 sm:grid-cols-[3rem_1fr_1.6fr] sm:items-baseline sm:gap-5"><span className="font-serif text-2xl text-[#426f60]">0{index + 1}</span><h3 className="text-lg font-bold">{title}</h3><p className="leading-relaxed text-[#46635a]">{copy}</p></article>)}</div>
      : isJourney ? <ol className={'mt-5 grid gap-4 ' + (detail.segment === 'admissions' ? 'md:grid-cols-3' : 'md:grid-cols-2')}>{detail.sections.map(([title, copy], index) => <li key={title} className="border-t-2 border-[#a9c79e] pt-4"><span className="font-serif text-3xl text-[#426f60]">0{index + 1}</span><h3 className="mt-2 text-lg font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[#46635a]">{copy}</p></li>)}</ol>
      : <div className="mt-5 grid gap-3 sm:grid-cols-2">{detail.sections.map(([title, copy], index) => <article key={title} className={'rounded-[1.5rem] p-5 sm:p-6 ' + (detail.segment === 'daycare' ? (index % 2 === 0 ? 'bg-[#f1e2df]' : 'bg-[#f3f0e8]') : (index === 0 ? 'bg-[#eaf2e8]' : 'border border-[#dce6df] bg-white'))}><span className="font-serif text-2xl text-[#426f60]">0{index + 1}</span><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[#46635a]">{copy}</p></article>)}</div>}
  </div>;
}

export function SchoolFaq({ entries }: { entries: [string, string][] }) {
  return <div className="mt-5 divide-y divide-[#dce6df] border-y border-[#dce6df]">{entries.map(([question, answer]) => <details key={question} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">{question}<ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[#426f60] group-open:rotate-180" /></summary><p className="mt-3 max-w-3xl pr-6 leading-relaxed text-[#46635a]">{answer}</p></details>)}</div>;
}
