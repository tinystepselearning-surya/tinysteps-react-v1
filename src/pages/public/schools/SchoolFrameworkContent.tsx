import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, HeartHandshake } from 'lucide-react';

const heading = 'font-heading font-bold leading-tight tracking-tight text-[var(--ts-sunrise-ink)]';
const panel = 'rounded-[1.5rem] border border-[var(--ts-sunrise-border)] bg-white p-5 sm:p-7';
const body = 'leading-relaxed text-[var(--ts-sunrise-body)]';
const link = 'inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2';

const principles = [
  ['Play comes first', 'Balance child-led free play, teacher-supported guided play and structured activities with a clear learning purpose.'],
  ['Learn by doing', 'Use real objects, sensory exploration, nature, experiments, games and everyday situations to build understanding before symbols and worksheets.'],
  ['Curiosity and independence', 'Offer choices and open-ended questions. Give children time to try, solve problems and explain their thinking rather than supplying every answer.'],
  ['Relationships and inclusion', 'Build warm relationships, respect individual developmental pace, adapt activities to different abilities and make every child feel welcome.'],
  ['Language for understanding', 'Welcome the child’s home or familiar language, using it to support understanding and a gradual, meaningful introduction to additional languages, including English.'],
  ['Movement, creativity and culture', 'Make time for outdoor play, indoor movement, stories, songs, art, dramatic play and local cultural experiences.'],
  ['Safe, stimulating environments', 'Our commitment is to clean, secure, accessible, well-organised learning spaces with age-appropriate materials and opportunities to explore.'],
  ['Teachers as facilitators', 'Our commitment is to recruit and develop caring educators who plan purposeful experiences, observe children closely, adapt support and reflect on learning.'],
];

const domains = [
  { title: 'Physical development', goals: [['CG-1', 'Healthy habits, hygiene and personal safety'], ['CG-2', 'Developing and refining the senses'], ['CG-3', 'Strength, balance, flexibility and coordination']], activity: 'Movement games, outdoor play, puzzles, threading and sensory exploration.' },
  { title: 'Socio-emotional and ethical development', goals: [['CG-4', 'Recognising emotions, self-regulation and positive social relationships'], ['CG-5', 'Respect for meaningful work, helping others and service'], ['CG-6', 'Care and respect for the natural environment']], activity: 'Cooperative play, classroom responsibilities, conversations about feelings and caring for plants.' },
  { title: 'Cognitive development', goals: [['CG-7', 'Observation, reasoning and making sense of the world'], ['CG-8', 'Mathematical thinking through quantity, shape and measurement']], activity: 'Sorting, comparing, counting, patterns, block construction and simple investigations.' },
  { title: 'Language and literacy development', goals: [['CG-9', 'Communicating effectively in everyday situations in two languages'], ['CG-10', 'Progress towards fluent reading and writing in Language 1'], ['CG-11', 'Beginning reading and writing in Language 2']], activity: 'Stories, conversations, rhymes, sound games, shared books, drawing and emergent writing.' },
  { title: 'Aesthetic and cultural development', goals: [['CG-12', 'Expression, appreciation and creativity in visual and performing arts']], activity: 'Painting, collage, music, dance, storytelling, puppetry and dramatic play.' },
  { title: 'Positive learning habits', goals: [['CG-13', 'Habits that support active engagement in learning environments']], activity: 'Making choices, following routines, sustaining attention, persevering and reflecting on activities.' },
];

const stages = [
  ['Pre-K', '3–4 years', 'Explore and settle', 'Sensory play, movement, oral language, simple sorting, self-help routines, social interaction and creative expression.'],
  ['K1', '4–5 years', 'Discover and connect', 'More purposeful conversations, patterns, counting with objects, sound awareness, cooperation and increasingly independent exploration.'],
  ['K2 (Balvatika)', '5–6 years', 'Build readiness for Grade 1', 'Growing number sense, oral expression, early reading and writing experiences, reasoning, physical coordination and confidence in learning.'],
];

export function SchoolFrameworkLinks() {
  return <section aria-label="Our educational framework" className="mt-10 rounded-[2rem] bg-[var(--ts-sunrise-lavender)] p-6 sm:p-8">
    <h2 className={heading + ' text-2xl sm:text-3xl'}>Our curriculum and educational approach</h2>
    <p className={body + ' mt-3 max-w-3xl'}>Tiny Steps Schools adopts India’s National Curriculum Framework for Foundational Stage (NCF-FS 2022) as the educational foundation of our early years programmes. Play, exploration and whole-child development guide our commitment to learning.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <Link to="/schools/our-approach" className={panel + ' group flex items-center gap-3 font-semibold text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2'}><HeartHandshake aria-hidden="true" className="h-6 w-6 shrink-0"/><span className="flex-1">Our educational approach</span><ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0"/></Link>
      <Link to="/schools/curriculum" className={panel + ' group flex items-center gap-3 font-semibold text-[var(--ts-sunrise-ink)] focus-visible:outline focus-visible:outline-2'}><BookOpen aria-hidden="true" className="h-6 w-6 shrink-0"/><span className="flex-1">Our early years curriculum</span><ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0"/></Link>
    </div>
  </section>;
}

export function SchoolFrameworkContent({ curriculum }: { curriculum: boolean }) {
  return <>
    <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap gap-2 text-sm"><Link to="/schools" className="underline">Our schools</Link><span aria-hidden="true">/</span><span aria-current="page">{curriculum ? 'Curriculum' : 'Our approach'}</span></nav>
    <header className="rounded-[2rem] bg-[var(--ts-sunrise-blue)] p-6 sm:p-10">
      <h1 className={heading + ' max-w-3xl text-4xl sm:text-5xl'}>{curriculum ? 'Our early years curriculum' : 'A childhood filled with discovery'}</h1>
      <p className={body + ' mt-4 max-w-3xl text-lg'}>{curriculum ? 'Our curriculum is designed around the National Curriculum Framework for Foundational Stage (NCF-FS 2022). It brings together physical, emotional, cognitive, language and creative growth, with positive learning habits woven throughout.' : 'We believe children learn best when they feel safe, respected and curious. Our teaching approach adopts the pedagogical principles of the NCF-FS 2022, with meaningful play and real experiences at its heart.'}</p>
    </header>
    {curriculum ? <>
      <section className="mt-10" aria-labelledby="curricular-goals">
        <h2 id="curricular-goals" className={heading + ' text-3xl'}>Five developmental domains and positive learning habits</h2>
        <p className={body + ' mt-3 max-w-3xl'}>All 13 NCF curricular goals inform our planning. The goals below are parent-friendly summaries of the official Foundational Stage goals; classroom expectations advance gradually and are appropriate to each child’s age and development.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">{domains.map(domain => <article key={domain.title} className={panel}>
          <h3 className={heading + ' text-xl'}>{domain.title}</h3>
          <ul className="mt-4 space-y-3">{domain.goals.map(([code, goal]) => <li key={code} className="flex items-start gap-3"><span className="shrink-0 rounded-lg bg-[var(--ts-sunrise-blue)] px-2 py-1 text-xs font-semibold">{code}</span><span className={body}>{goal}</span></li>)}</ul>
          <p className={body + ' mt-5 border-t border-[var(--ts-sunrise-border)] pt-4 text-sm'}><strong>Example experiences:</strong> {domain.activity}</p>
        </article>)}</div>
      </section>
      <section className="mt-10" aria-labelledby="early-years-stages">
        <h2 id="early-years-stages" className={heading + ' text-3xl'}>The early years pathway</h2>
        <p className={body + ' mt-3 max-w-3xl'}>The national Foundational Stage spans ages 3–8, through Grade 2. Our preschool curriculum covers its first three years, ages 3–6. Balvatika is the year immediately before Grade 1. Class placement is discussed with each family.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">{stages.map(([name, age, focus, detail]) => <article key={name} className={panel}><p className="font-semibold text-[var(--ts-sunrise-text-purple)]">{age}</p><h3 className={heading + ' mt-2 text-2xl'}>{name}</h3><p className="mt-3 font-semibold">{focus}</p><p className={body + ' mt-2'}>{detail}</p></article>)}</div>
        <p className={body + ' mt-4 text-sm'}>These are developmental emphases, not rigid milestones or entry tests. Literacy and numeracy grow through play and interaction, not premature formal instruction.</p>
      </section>
    </> : <>
      <section className="mt-10" aria-labelledby="principles">
        <h2 id="principles" className={heading + ' text-3xl'}>Our principles of teaching and learning</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">{principles.map(([title, detail]) => <article key={title} className={panel}><h3 className={heading + ' text-xl'}>{title}</h3><p className={body + ' mt-3'}>{detail}</p></article>)}</div>
      </section>
      <section className={'mt-10 ' + panel}><h2 className={heading + ' text-2xl'}>What a learning experience can look like</h2><p className={body + ' mt-3'}>A child building a tower chooses materials, counts and compares blocks, uses fine motor skills, talks about the structure, and learns to work with others. A teacher can ask what might make it stronger and invite the child to try an idea. One playful experience supports several developmental goals.</p><p className={body + ' mt-3'}>We also draw on Montessori-inspired practical activities such as pouring, sorting and caring for materials where they support our NCF goals. These activities do not imply formal Montessori certification.</p></section>
    </>}
    <section className={'mt-10 ' + panel}>
      <h2 className={heading + ' text-2xl'}>{curriculum ? 'How we understand progress' : 'Our commitment to children and families'}</h2>
      <p className={body + ' mt-3'}>Our assessment approach is continuous and based on observation during play, conversations, children’s work and evidence of developmental progress. We do not use formal written examinations or ranking as preschool assessment. Teachers use observations to plan appropriate next experiences and communicate individual progress with families.</p>
      <p className={body + ' mt-3'}>Our educational leadership is committed to implementing these principles through suitable environments, teacher selection and development, curriculum planning and ongoing classroom review. Families are welcome to ask about the approach during a campus visit.</p>
    </section>
    <section className="mt-10" aria-labelledby="references">
      <h2 id="references" className={heading + ' text-2xl'}>Our national curriculum references</h2>
      <p className={body + ' mt-3'}>Our programme is independently developed using these official NCERT references as guidance, not a claim of government affiliation or certification.</p>
      <ul className="mt-4 space-y-2">
        <li><a className={link} href="https://www.ncert.nic.in/pdf/NCF_for_Foundational_Stage_20_October_2022.pdf">National Curriculum Framework for Foundational Stage (2022)</a></li>
        <li><a className={link} href="https://www.ncert.nic.in/pdf/publication/otherpublications/Learning_Outcome_for_the_Foundational_Stage.pdf">Learning Outcomes at the Foundational Stage</a></li>
        <li><a className={link} href="https://www.ncert.nic.in/division/dek/pdf/JP_Content/01_Jadui_Pitara_Manual_English.pdf">Jaadui Pitara user manual</a> — including references to Unmukh (Balvatika trainers’ handbook) and Anand (Balvatika activity book).</li>
      </ul>
    </section>
    <div className="mt-10 flex flex-wrap items-center gap-5"><Link className={link} to={curriculum ? '/schools/our-approach' : '/schools/curriculum'}>{curriculum ? 'Explore our educational approach' : 'Explore our early years curriculum'} <ArrowRight aria-hidden="true" className="h-4 w-4"/></Link><Link className={link} to="/schools">Find our schools <ArrowRight aria-hidden="true" className="h-4 w-4"/></Link></div>
  </>;
}
