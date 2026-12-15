import { useState } from 'react';
import { getSchoolPreview } from '../../lib/publicSchoolPreviewModel.js';
import { Link } from 'react-router-dom';
import Meta from '../../components/common/Meta';
import PreschoolRecruitmentSection from './schools/PreschoolRecruitmentSection';
import { PRESCHOOL_RECRUITMENT, PRESCHOOL_JOB_SEO, PRESCHOOL_JOB_PATH, PRESCHOOL_JOB_FAQS, buildPreschoolJobSchema } from '../../lib/preschoolRecruitment.js';
const origin = 'https://tinystepslearning.com';
const job = buildPreschoolJobSchema();
const schema = [
  {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Home',item:origin + '/'},
    {'@type':'ListItem',position:2,name:'Careers',item:origin + '/careers'},
    {'@type':'ListItem',position:3,name:'Preschool Teacher',item:origin + PRESCHOOL_JOB_PATH},
  ]},
  ...(job ? [job, {'@context':'https://schema.org','@type':'FAQPage',mainEntity:PRESCHOOL_JOB_FAQS.map(faq=>({'@type':'Question',name:faq.question,acceptedAnswer:{'@type':'Answer',text:faq.answer}}))}] : []),
];
export default function PreschoolTeacherJobPage() {
  const campus = getSchoolPreview(PRESCHOOL_RECRUITMENT.campusSlug);
  const [showMap, setShowMap] = useState(false);
  return <main className="min-h-screen bg-slate-50 text-slate-950">
    <Meta title={PRESCHOOL_JOB_SEO.title} description={PRESCHOOL_JOB_SEO.description} canonical={PRESCHOOL_JOB_PATH} jsonLd={schema} robots={job ? undefined : 'noindex, follow'} />
    <nav aria-label="Breadcrumb" className="mx-auto max-w-6xl px-5 py-4 text-sm"><Link to="/">Home</Link> / <Link to="/careers">Careers</Link> / Preschool Teacher</nav>
    <PreschoolRecruitmentSection detail />
    {campus && <section aria-labelledby="job-location-title" className="mx-auto max-w-6xl px-5 py-10">
      <h2 id="job-location-title" className="text-2xl font-bold">School location and directions</h2>
      <p className="mt-2 text-slate-700">{campus.brandName} · {campus.address}</p>
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {showMap && campus.mapsEmbedUrl ? <iframe src={campus.mapsEmbedUrl} title="Google Maps location of Little Champs, Dundigal" className="block h-72 w-full border-0 sm:h-96" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : campus.mapsEmbedUrl && <div className="p-6"><button type="button" onClick={() => setShowMap(true)} className="rounded-full border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2">Show Google Map</button></div>}
        {campus.mapsShareUrl && <div className="p-5"><a href={campus.mapsShareUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Open Google Maps for directions</a></div>}
      </div>
    </section>}
    <section className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-sm text-slate-600">Originally posted <time dateTime={PRESCHOOL_RECRUITMENT.datePosted}>4 December 2026</time>.</p>
      <p className="mt-2"><Link to="/schools/dundigal" className="font-semibold underline">Learn about Little Champs, Dundigal</Link></p>
      {job && <><h2 className="mt-8 text-2xl font-bold">Preschool teacher vacancy — FAQs</h2><dl className="mt-4 space-y-4">{PRESCHOOL_JOB_FAQS.map(faq=><div key={faq.question}><dt className="font-semibold">{faq.question}</dt><dd className="mt-1 text-slate-700">{faq.answer}</dd></div>)}</dl></>}
    </section>
  </main>;
}
