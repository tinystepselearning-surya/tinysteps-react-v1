import { useId } from 'react';
import type { EarlyYearsProgramme } from '../../../lib/publicSchoolCampuses.js';

const surfaces = [
  'bg-[var(--ts-sunrise-blue)]',
  'bg-[var(--ts-sunrise-lavender)]',
  'bg-[var(--ts-sunrise-cream)]',
];

export default function EarlyYearsPathway({ programme, enquiryHref, onChooseClass }: { programme: EarlyYearsProgramme; enquiryHref?: string; onChooseClass?: (key: string) => void }) {
  const headingId = useId();
  if (!programme.classes.length) return null;
  const minAge = Math.min(...programme.classes.map(level => level.minAge));
  const maxAge = Math.max(...programme.classes.map(level => level.maxAge));
  return <div aria-labelledby={headingId}>
    <p className="text-sm font-semibold uppercase tracking-wider text-[var(--ts-sunrise-text-purple)]">Ages {minAge}–{maxAge} years</p>
    <h2 id={headingId} className="mt-3 font-heading text-3xl font-bold tracking-tight text-[var(--ts-sunrise-ink)] sm:text-4xl">{programme.title}</h2>
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      {programme.classes.map((level, index) => <article key={level.key} className={'min-w-0 rounded-[1.5rem] border border-[var(--ts-sunrise-border)] p-5 sm:p-6 ' + surfaces[index % surfaces.length]}>
        <h3 className="font-heading text-3xl font-bold text-[var(--ts-sunrise-ink)]">{level.name}</h3>
        <p className="mt-1 text-sm font-semibold text-[var(--ts-sunrise-text-purple)]">{level.familiarName}</p>
        <p className="mt-4 text-sm text-[var(--ts-sunrise-body)]">Ages {level.minAge}–{level.maxAge} years</p>
        <p className="mt-2 text-lg font-semibold text-[var(--ts-sunrise-ink)]">{level.theme}</p>
        {level.learningFocus && <p className="mt-3 text-sm leading-relaxed text-[var(--ts-sunrise-body)]">Learning focus: {level.learningFocus}</p>}
        {enquiryHref && onChooseClass && <a href={enquiryHref} onClick={() => onChooseClass(level.key)} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--ts-sunrise-ink)] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Enquire about {level.name}</a>}
      </article>)}
    </div>
    <p className="mt-4 text-sm leading-relaxed text-[var(--ts-sunrise-body)]">Confirm your child's class placement and admission age cut-off with the school.</p>
  </div>;
}
