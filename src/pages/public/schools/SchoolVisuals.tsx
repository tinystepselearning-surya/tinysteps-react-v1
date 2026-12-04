import { ArrowUpRight, BookOpen, Heart, MessageCircle, Sprout } from 'lucide-react';
import type { SchoolPreview } from '../../../lib/publicSchoolPreviewModel.js';

export function SchoolHeroVisual({ campus }: { campus: SchoolPreview }) {
  const hero = campus.media.find(asset => asset.placement === 'hero');
  return <div className="relative isolate flex min-h-[340px] flex-col justify-end overflow-hidden rounded-[2rem] bg-[#244c40] text-white shadow-xl shadow-[#244c40]/10 sm:min-h-[420px]">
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
      <p className="mt-4 max-w-md text-3xl font-semibold leading-tight sm:text-5xl">A joyful start. A foundation for life.</p>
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
