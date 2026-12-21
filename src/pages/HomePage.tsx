import { Link } from 'react-router-dom';
import ConversionHero from '../components/Home/ConversionHero';
import { formatINR, NEW_GROUP_CLASS_PLAN, ONE_TO_ONE_MONTHLY_PACKAGES, PER_CLASS_PRICE } from '../config/pricing';
import Meta from '../components/common/Meta';
import { HOMEPAGE_SEO_META } from '../lib/homeSeoMeta.js';
import { createWebPageSchema, organizationSchema, PUBLIC_FACTS, websiteSchema } from '../lib/schemas';

const homeSeo = HOMEPAGE_SEO_META;
const homeUrl = PUBLIC_FACTS.primaryWebsite + '/';

const homeWebPageSchema = {
  ...createWebPageSchema({
    name: homeSeo.title,
    description: homeSeo.description,
    url: homeUrl,
  }),
  '@id': homeUrl + '#webpage',
  mainEntity: { '@id': PUBLIC_FACTS.primaryWebsite + '/#educational-organization' },
  about: [
    { '@type': 'Thing', name: 'Online English learning for children' },
    { '@type': 'Thing', name: 'Letter sounds, phonics, blending, decoding and spelling' },
    { '@type': 'Thing', name: 'Reading fluency, vocabulary and comprehension' },
    { '@type': 'Thing', name: 'Grammar and sentence building' },
    { '@type': 'Thing', name: 'Spoken English and everyday conversation' },
    { '@type': 'Thing', name: 'Public speaking and communication skills' },
  ],
  audience: {
    '@type': 'EducationalAudience',
    educationalRole: 'student',
    audienceType: 'Children aged 3–12',
  },
};

const homepageSchemas = [organizationSchema, websiteSchema, homeWebPageSchema];

const learningPaths = [
  {
    label: 'Phonics',
    description: 'Connect sounds to letters, blend and decode words, and build spelling skills.',
    path: '/phonics',
  },
  {
    label: 'Reading',
    description: 'Build reading fluency, vocabulary and comprehension with meaningful texts.',
    path: '/reading-classes-for-kids',
  },
  {
    label: 'Grammar',
    description: 'Strengthen grammar, punctuation and sentence building for clearer expression.',
    path: '/grammar',
  },
  {
    label: 'Public Speaking',
    description: 'Develop storytelling, presentations and confident communication.',
    path: '/speaking',
  },
];

const reasons = [
  {
    label: 'Start with what the child knows',
    description: 'We identify strengths, learning gaps and readiness before choosing what to teach next.',
  },
  {
    label: 'Learn through active participation',
    description: 'Children think, read, speak, practise and try again with supportive teacher feedback.',
  },
  {
    label: 'Make progress visible',
    description: 'Teachers check how independently children use new skills and identify the next learning focus for parents.',
  },
];

const exploreLinks = [
  { title: 'Curriculum', description: 'See how the learning pathways are organised.', path: '/curriculum' },
  { title: 'Learning resources', description: 'Discover practical English-learning guides.', path: '/resources' },
  { title: 'Parent articles', description: 'Find answers to common learning questions.', path: '/blog' },
];

function LearningPathwaysSection() {
  return (
    <section id="learning-pathways" aria-labelledby="learning-pathways-title" className="scroll-mt-24 bg-[#F2F7FF] px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <p className="inline-block max-w-full rounded-lg bg-[#102A43] px-3 py-2 text-sm font-bold uppercase leading-6 tracking-[0.08em] text-[#FF7A00] sm:text-base">The complete English-learning journey</p>
        <h2 id="learning-pathways-title" className="mt-5 max-w-5xl text-3xl font-bold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
          From Letter Sounds to Confident Communication.
        </h2>
        <div className="mt-5 grid gap-4 text-base leading-7 text-slate-600 sm:mt-6 sm:gap-5 sm:text-lg sm:leading-8 lg:grid-cols-2 lg:gap-12">
          <p>
            Tiny Steps brings together phonics, blending and spelling; reading fluency, vocabulary and comprehension; grammar and sentence building; and spoken English, public speaking and communication skills.
          </p>
          <p>
            Instead of following one fixed sequence for every child, we assess their starting point and build the next skills through age-appropriate activities, guided practice and teacher feedback. If you are unsure which programme fits, explore our{' '}
            <Link to="/online-english-classes-for-kids" className="font-semibold text-[#102A43] underline decoration-[#FF7A00] decoration-2 underline-offset-4 hover:text-[#9B4300] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43]">online English classes for kids</Link>{' '}
            before choosing a learning path.
          </p>
        </div>
        <div className="mt-6 grid gap-px overflow-hidden rounded-[1.75rem] border border-slate-200 bg-slate-200 shadow-[0_8px_32px_rgba(16,42,67,0.035)] sm:mt-9 sm:grid-cols-2 lg:grid-cols-4">
          {learningPaths.map((path) => (
            <Link
              key={path.path}
              to={path.path}
              aria-label={`Explore ${path.label} online classes for kids`}
              className="group relative flex min-h-[164px] min-w-0 flex-col bg-white px-5 py-5 outline-none motion-safe:transition-colors motion-safe:duration-200 hover:bg-[#FAFBFD] focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#102A43] sm:min-h-[220px] sm:px-7 sm:py-8 lg:px-6"
            >
              <h3 className="text-[clamp(1.18rem,1.7vw,1.45rem)] font-semibold leading-tight tracking-[-0.035em] text-[#102A43]">
                {path.label}
              </h3>
              <p className="mt-3 flex-1 text-[15px] leading-6 text-slate-600">
                {path.description}
              </p>
              <span className="mt-4 w-fit border-b border-transparent pb-1 text-sm font-semibold tracking-[0.01em] text-[#102A43] motion-safe:transition-[border-color] motion-safe:duration-200 group-hover:border-[#FF7A00] group-focus-visible:border-[#FF7A00]">
                Explore
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-5 flex flex-col gap-x-10 gap-y-2 text-sm leading-6 text-slate-600 sm:mt-7 sm:flex-row sm:flex-wrap sm:leading-7">
          <p>
            Need conversation practice?{' '}
            <Link to="/spoken-english-classes-for-kids-online" className="rounded-sm font-semibold text-[#102A43] underline decoration-[#FF7A00] underline-offset-4 hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43]">
              Explore Spoken English Classes
            </Link>
          </p>
          <p>
            Looking for more courses?{' '}
            <Link to="/courses" className="rounded-sm font-semibold text-[#102A43] underline decoration-[#FF7A00] underline-offset-4 hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43]">
              Browse all courses
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

function DifferenceSection() {
  return (
    <section aria-labelledby="difference-title" className="bg-white px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#9B4300]">The Tiny Steps approach</p>
        <h2 id="difference-title" className="mt-4 max-w-4xl text-3xl font-bold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
          Child-Centred Teaching. Meaningful Progress.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:mt-5 sm:text-lg sm:leading-8">
          Every lesson combines clear learning goals, live teacher guidance and purposeful practice—helping
          children understand, apply and become more independent in English.
        </p>

        <div className="mt-7 grid gap-x-10 gap-y-5 sm:mt-10 sm:gap-y-8 md:grid-cols-3">
          {reasons.map((reason) => (
            <article key={reason.label} className="min-w-0 border-t border-slate-200 pt-6">
              <h3 className="max-w-[18rem] text-xl font-semibold leading-snug tracking-[-0.03em] text-[#102A43]">
                {reason.label}
              </h3>
              <p className="mt-3 text-[15px] leading-7 text-slate-600">{reason.description}</p>
            </article>
          ))}
        </div>

        <Link
          to="/why-tiny-steps"
          className="mt-7 inline-block rounded-sm border-b-2 border-[#FF7A00] pb-1 text-sm font-semibold text-[#102A43] transition-colors hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]"
        >
          See how Tiny Steps teaches
        </Link>
      </div>
    </section>
  );
}

function TechnologySection() {
  return (
    <section aria-labelledby="technology-title" className="bg-[#F2F7FF] px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-7 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#9B4300]">Connected learning</p>
          <h2 id="technology-title" className="mt-4 max-w-xl text-3xl font-bold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
            Live Teaching. A Connected Learning Experience.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:mt-5 sm:text-lg sm:leading-8">
            Children learn with real teachers through interactive online lessons, while parents can access
            class information, learning materials and progress updates through the Tiny Steps platform.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold sm:mt-7 sm:gap-y-4">
            <Link to="/curriculum" className="rounded-sm border-b-2 border-[#FF7A00] pb-1 text-[#102A43] hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]">
              Explore the curriculum
            </Link>
            <Link to="/class-samples" className="rounded-sm border-b-2 border-[#FF7A00] pb-1 text-[#102A43] hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]">
              Watch real classes
            </Link>
          </div>
        </div>
        <div className="min-w-0 rounded-[1.75rem] bg-[#102A43] p-5 text-white sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#F6CF7E]">Your learning connection</p>
          <div className="mt-4 divide-y divide-white/15 sm:mt-6">
            <div className="py-4 first:pt-0">
              <h3 className="text-lg font-semibold">Live online classrooms</h3>
              <p className="mt-2 text-sm leading-6 text-slate-200">
                Children participate, ask questions and receive teacher guidance in real time.
              </p>
            </div>
            <div className="py-4">
              <h3 className="text-lg font-semibold">Purposeful practice</h3>
              <p className="mt-2 text-sm leading-6 text-slate-200">
                Worksheets and interactive activities reinforce skills beyond the live lesson.
              </p>
            </div>
            <div className="py-4 last:pb-0">
              <h3 className="text-lg font-semibold">Parent portal</h3>
              <p className="mt-2 text-sm leading-6 text-slate-200">
                Parents can join scheduled classes, access worksheets and follow learning progress.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BeforeYouBookSection() {
  return (
    <section aria-labelledby="before-you-book-title" className="bg-white px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#9B4300]">Before you book</p>
        <h2 id="before-you-book-title" className="mt-4 max-w-4xl text-3xl font-bold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
          See the teaching. Compare the plans. Get answers.
        </h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600 sm:mt-4 sm:text-lg sm:leading-8">
          Explore real class moments, understand our standard live 1:1 options and check the details that matter to your family.
        </p>

        <div className="mt-6 grid items-stretch gap-4 sm:mt-9 sm:gap-5 lg:grid-cols-3">
          <article className="flex min-w-0 flex-col rounded-[1.5rem] bg-[#102A43] p-5 text-white sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F6CF7E]">Real class samples</p>
            <span aria-hidden="true" className="mt-6 inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xl text-white">
              ▶
            </span>
            <h3 className="mt-6 text-2xl font-semibold leading-tight tracking-[-0.035em]">
              See how Tiny Steps classes actually work.
            </h3>
            <p className="mt-3 flex-1 text-sm leading-7 text-slate-200">
              Watch short moments from live teaching in phonics, grammar and communication. See children participate, practise and receive guidance.
            </p>
            <Link to="/class-samples" className="mt-6 inline-flex w-fit rounded-sm border-b-2 border-[#FF9B45] pb-1 text-sm font-semibold text-white hover:text-[#F6CF7E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              Watch real class samples
              <span aria-hidden="true" className="ml-2">↗</span>
            </Link>
          </article>

          <article className="flex min-w-0 flex-col rounded-[1.5rem] border border-[#E3DDF3] bg-[#F5F0FF] p-5 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9B4300]">Standard live 1:1 pricing</p>
            <h3 className="mt-5 text-3xl font-bold tracking-[-0.045em] text-[#102A43]">
              <span>{formatINR(PER_CLASS_PRICE)}</span>{' '}<span className="text-base font-medium tracking-normal text-slate-600">per class</span>
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              A dedicated teacher and a {ONE_TO_ONE_MONTHLY_PACKAGES[0].durationMinutes}-minute live session. All standard 1:1 packages use the same per-class rate.
            </p>
            <div className="mt-5 divide-y divide-[#EAD6C5] border-y border-[#EAD6C5]">
              {ONE_TO_ONE_MONTHLY_PACKAGES.map((plan) => (
                <div key={plan.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span className="text-slate-700">{plan.classes} classes / month</span>
                  <span className="font-semibold tabular-nums text-[#102A43]">{formatINR(plan.monthlyFee)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-600">
              Standard plans only. Other teaching and group formats are priced separately.
            </p>
            <Link to="/pricing#standard-pricing" className="mt-auto w-fit rounded-sm border-b-2 border-[#FF7A00] pt-5 pb-1 text-sm font-semibold text-[#102A43] hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]">
              Compare standard plans
              <span aria-hidden="true" className="ml-2">↗</span>
            </Link>
          </article>

          <article className="flex min-w-0 flex-col rounded-[1.5rem] border border-[#D7E5F4] bg-[#F2F7FF] p-5 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9B4300]">Parent questions</p>
            <h3 className="mt-5 text-2xl font-semibold tracking-[-0.035em] text-[#102A43]">
              A few quick answers.
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Open only the question you need.
            </p>
            <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-sm text-sm font-semibold leading-6 text-[#102A43] marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43] [&::-webkit-details-marker]:hidden">
                  What happens in the free demo?
                  <span aria-hidden="true" className="shrink-0 text-lg font-normal text-slate-500 motion-safe:transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pt-2 pr-6 text-sm leading-6 text-slate-600">
                  Your child joins one free 35-minute live 1:1 assessment, helping us recommend a suitable learning starting point.
                </p>
              </details>
              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-sm text-sm font-semibold leading-6 text-[#102A43] marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43] [&::-webkit-details-marker]:hidden">
                  Are classes live or recorded?
                  <span aria-hidden="true" className="shrink-0 text-lg font-normal text-slate-500 motion-safe:transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pt-2 pr-6 text-sm leading-6 text-slate-600">
                  Classes are live and teacher-guided. The class samples are recordings that show our teaching approach.
                </p>
              </details>
              <details className="group py-3">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-sm text-sm font-semibold leading-6 text-[#102A43] marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102A43] [&::-webkit-details-marker]:hidden">
                  How can parents follow progress?
                  <span aria-hidden="true" className="shrink-0 text-lg font-normal text-slate-500 motion-safe:transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pt-2 pr-6 text-sm leading-6 text-slate-600">
                  Parents can follow learning progress through teacher feedback and the Tiny Steps parent portal.
                </p>
              </details>
            </div>
            <Link to="/faq" className="mt-auto w-fit rounded-sm border-b-2 border-[#FF7A00] pt-5 pb-1 text-sm font-semibold text-[#102A43] hover:text-[#604577] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]">
              Browse all parent questions
              <span aria-hidden="true" className="ml-2">↗</span>
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}

function ExploreSection() {
  return (
    <section aria-labelledby="explore-title" className="bg-white px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#9B4300]">Go deeper</p>
        <h2 id="explore-title" className="mt-4 text-3xl font-bold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
          Explore what matters to you.
        </h2>
        <div className="mt-6 grid gap-x-10 sm:mt-9 sm:grid-cols-2 lg:grid-cols-3">
          {exploreLinks.map((item) => (
            <Link key={item.path} to={item.path} className="group flex items-start justify-between gap-3 border-b border-slate-200 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600">
              <span><span className="block text-base font-semibold text-slate-950 group-hover:text-[#604577]">{item.title}</span>
                <span className="mt-1 block text-sm leading-6 text-slate-600">{item.description}</span>
              </span>
              <span aria-hidden="true" className="text-slate-400 group-hover:text-[#604577]">↗</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function GroupClassDiscoverySection() {
  const groupCourses = [
    { name: 'Phonics', url: '/group-phonics-classes-for-kids', detail: 'Sound awareness, blending and early reading' },
    { name: 'Grammar', url: '/group-grammar-classes-for-kids', detail: 'Sentence building and grammar in use' },
    { name: 'Public Speaking', url: '/group-public-speaking-classes-for-kids', detail: 'Storytelling, expression and presentations' },
  ];

  return (
    <section id="choose-class-format" aria-labelledby="group-classes-title" className="relative scroll-mt-24 overflow-hidden border-y border-sky-100 bg-gradient-to-br from-[#E4F2FF] via-[#F0F1FF] to-[#FDECF0] px-5 py-14 sm:px-8 sm:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
      <div className="relative mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#1F6394]">Choose how your child learns</p>
        <h2 id="group-classes-title" className="mt-3 max-w-4xl text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">Two ways to learn at Tiny Steps</h2>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[#365873]">
          Explore personalised one-to-one teaching or live group classes. Both follow the Tiny Steps learning pathways, with guidance on the right starting level.
        </p>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <article className="rounded-[28px] border border-[#C5E2F5] bg-white p-6 shadow-[0_16px_44px_rgba(18,75,119,0.09)] sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1B699E]">Individual learning</p>
            <h3 className="mt-3 text-2xl font-bold text-[#102A43]">One-to-One Classes</h3>
            <p className="mt-3 leading-7 text-slate-600">A dedicated teacher, personalised pace and focused correction adapted to your child.</p>
            <p className="mt-6 text-3xl font-black tabular-nums text-[#102A43]">{formatINR(PER_CLASS_PRICE)} <span className="text-sm font-medium text-slate-600">per class · {ONE_TO_ONE_MONTHLY_PACKAGES[0].durationMinutes} minutes</span></p>
            <Link to="/courses" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#102A43] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1D456B]">Explore One-to-One Classes</Link>
          </article>
          <article className="rounded-[28px] border border-[#C5E2F5] bg-white p-6 shadow-[0_16px_44px_rgba(18,75,119,0.09)] sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1B699E]">Learn with peers</p>
            <h3 className="mt-3 text-2xl font-bold text-[#102A43]">Group Classes</h3>
            <p className="mt-3 leading-7 text-slate-600">Live, level-matched learning with practice, feedback and supportive peer interaction. New batches depend on suitable enrolments.</p>
            <p className="mt-6 text-3xl font-black tabular-nums text-[#102A43]">{formatINR(NEW_GROUP_CLASS_PLAN.monthlyFee / NEW_GROUP_CLASS_PLAN.classes)} <span className="text-sm font-medium text-slate-600">per child/class · {NEW_GROUP_CLASS_PLAN.durationMinutes} minutes</span></p>
            <p className="mt-5 text-sm font-semibold text-[#174A70]">Explore Group Classes by programme</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {groupCourses.map((course) => (
                <Link key={course.url} to={course.url} title={course.detail} className="inline-flex min-h-11 items-center rounded-full border border-sky-200 bg-[#EAF6FF] px-4 py-2 text-sm font-bold text-[#175C90] transition hover:border-sky-400 hover:bg-[#D9EEFF]">
                  {course.name}
                </Link>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function FinalInvitationSection() {
  return (
    <section id="homepage-final-invitation" aria-labelledby="final-invitation-title" className="border-t border-[#E3DDF3] bg-gradient-to-r from-[#E7F3FF] via-[#F5F0FF] to-[#FFF4DC] px-5 py-12 sm:px-8 sm:py-20">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 sm:gap-8 lg:flex-row lg:items-center lg:gap-12">
        <div className="min-w-0">
          <h2 id="final-invitation-title" className="max-w-2xl text-3xl font-semibold tracking-[-0.04em] text-[#102A43] sm:text-4xl">
            Start with a conversation about your child's learning.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
            One free 35-minute 1:1 demo assessment helps identify a suitable starting point.
          </p>
        </div>
        <Link to="/book-demo" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-[#102A43] px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2138] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#102A43]">
          Book Free 35-Minute Demo
        </Link>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Meta
        title={homeSeo.title}
        description={homeSeo.description}
        canonical={homeUrl}
        jsonLd={homepageSchemas}
      />
      <div className="bg-white">
        <ConversionHero />
        <section aria-label="Free Christmas activity" className="border-y border-emerald-100 bg-emerald-50 px-5 py-4 text-center text-[#102A43]">
          <Link to="/seasonal/christmas-tree" className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold underline decoration-emerald-600 underline-offset-4 hover:text-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            🎄 Play the free Christmas Tree Decorating Game for kids
          </Link>
        </section>
        <LearningPathwaysSection />
        <GroupClassDiscoverySection />
        <DifferenceSection />
        <TechnologySection />
        <BeforeYouBookSection />
        <ExploreSection />
        <FinalInvitationSection />
      </div>
    </>
  );
}
