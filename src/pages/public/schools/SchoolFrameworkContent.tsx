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

const learningAreas = [
  { key: 'physical', title: 'Physical development & self-care', goals: 'CG 1–3' },
  { key: 'social', title: 'Social, emotional & ethical growth', goals: 'CG 4–6' },
  { key: 'explore', title: 'Understanding our world', goals: 'CG 7' },
  { key: 'math', title: 'Foundational numeracy', goals: 'CG 8' },
  { key: 'oral', title: 'Listening, speaking & languages', goals: 'CG 9' },
  { key: 'literacy', title: 'Foundations of reading & writing', goals: 'CG 10–11' },
  { key: 'arts', title: 'Art, music, movement & culture', goals: 'CG 12' },
  { key: 'habits', title: 'Positive learning habits', goals: 'CG 13' },
] as const;

type LearningAreaKey = typeof learningAreas[number]['key'];

type LearningStage = {
  id: string; name: string; familiarName: string; age: string; focus: string; intro: string;
  areas: Record<LearningAreaKey, string[]>;
  experience: string;
};

// Original, parent-facing summaries of the first three developmental levels in
// NCF-FS 2022 Annexure 1. These are indicative learning pathways, not tests.
const stages: LearningStage[] = [
  {
    id: 'pre-k', name: 'Pre-K', familiarName: 'Nursery', age: '3–4 years', focus: 'Explore, communicate and settle',
    intro: 'A gentle beginning that builds security, confidence, oral language, movement and curiosity through everyday play.',
    areas: {
      physical: ['Practise handwashing, eating with a spoon, putting materials away and asking adults for help.', 'Explore walking, running, jumping, rolling and throwing a ball, and balancing with support.', 'Develop hand control through dough, tearing paper, sensory trays, large blocks and scribbling.'],
      social: ['Begin to identify feelings, express needs and form trusting relationships with adults.', 'Play alongside and gradually with peers, practise sharing and take turns with support.', 'Learn to treat plants, animals and classroom materials with care.'],
      explore: ['Name familiar people, foods, animals and objects during play and conversation.', 'Match colours and shapes, notice similarities and differences, and complete simple puzzles.', 'Explore changes through water, sand, light, shadows and everyday cause-and-effect experiences.'],
      math: ['Use number songs and familiar routines to say number names up to 5.', 'Match one object to one counting word and build a sense of how many in groups up to 3.', 'Compare small groups, explore big and small, sort by one feature and copy simple repeating patterns.'],
      oral: ['Listen to short stories, enjoy rhymes and talk about familiar pictures or experiences.', 'Use everyday words and short phrases to express needs, answer questions and participate in conversation.', 'Build understanding primarily through familiar languages, with playful oral exposure to additional languages.'],
      literacy: ['Enjoy picture books, identify familiar signs and notice that printed words are different from pictures.', 'Join in rhymes, echo syllables and experiment with making marks or drawing to express meaning.', 'Build readiness for print through hands-on play without requiring formal letter writing.'],
      arts: ['Explore colours, textures, clay, broad strokes and object printing freely.', 'Join in familiar songs, clap or tap to a beat and imitate movements.', 'Express ideas through pretend play, puppets and simple role-play.'],
      habits: ['Choose an activity and engage in it for short periods with adult reassurance.', 'Try a simple task, ask for help and return materials with guidance.', 'Become familiar with classroom routines through repetition and play.'],
    },
    experience: 'During a pretend fruit shop, children name fruits, give a friend three pieces, compare sizes, take turns and use words to ask for what they need.',
  },
  {
    id: 'k1', name: 'K1', familiarName: 'Kindergarten 1 / LKG', age: '4–5 years', focus: 'Discover, connect and practise',
    intro: 'Children build on familiar experiences, ask more questions, make connections and develop greater independence in play and communication.',
    areas: {
      physical: ['Build greater independence in washing, eating, dressing and organising personal belongings.', 'Practise hopping, balancing, walking along pathways and catching a large ball.', 'Refine hand control through threading, pouring, buttoning, drawing and safe supervised cutting.'],
      social: ['Name and communicate emotions using words, gestures and drawings.', 'Enjoy cooperative play, practise taking turns and learn to resolve small disagreements with adult help.', 'Contribute to simple classroom jobs and care for shared materials and living things.'],
      explore: ['Describe familiar objects independently, compare their features and sort using observable properties.', 'Talk about what happens when objects roll, float, melt or change and try simple investigations.', 'Explore familiar places, weather, plants and animals through stories, walks and observation.'],
      math: ['Say number names up to 10 and begin exploring the sequence beyond 10 towards 20.', 'Count groups up to 5 with understanding; begin recognising numerals up to 5 and relating them to actual quantities.', 'Combine and separate small groups of up to 5 objects, order objects by size and extend repeating patterns.'],
      oral: ['Take part in conversations, follow familiar multi-step directions and describe everyday experiences.', 'Recall story characters and events, retell parts of a story and use new vocabulary in context.', 'Use familiar languages to make meaning while participating in songs, stories and everyday talk in additional languages.'],
      literacy: ['Identify words that rhyme or begin similarly; listen for parts of spoken words and combine familiar syllables.', 'Explore print direction, recognise familiar name labels and link selected symbols in Language 1 with their sounds.', 'Experiment with meaningful drawing, marks and early letter forms as hand control develops.'],
      arts: ['Use a variety of drawing, painting and modelling materials to represent an idea.', 'Explore fast and slow rhythms, sing with others and enact familiar stories.', 'Make simple patterns or forms through craft, movement and local cultural experiences.'],
      habits: ['Stay with activities of interest and listen to a group story with appropriate adult support.', 'Follow familiar sequences, remember simple instructions and make choices about materials.', 'Try again when something does not work, explain an idea and help tidy the space.'],
    },
    experience: 'In a block-building challenge, children plan a bridge, count and compare pieces, test what supports it, talk about their solution and work together.',
  },
  {
    id: 'k2', name: 'K2 (Balvatika)', familiarName: 'Kindergarten 2 / UKG', age: '5–6 years', focus: 'Apply learning and build Grade 1 readiness',
    intro: 'The preparatory year brings together stronger oral language, early literacy and numeracy, independent thinking and social confidence without moving formal Grade 1 instruction into preschool.',
    areas: {
      physical: ['Practise independent self-care, safe use of classroom materials and healthy daily routines.', 'Improve balance, hopping, throwing and catching with varied equipment and movement games.', 'Coordinate hands and eyes with more precise drawing, cutting, construction and emerging letter or numeral formation.'],
      social: ['Talk about feelings and their causes, ask for help when needed and practise self-regulation.', 'Initiate play with peers, agree on roles and rules, listen to differing ideas and resolve disagreements with guidance.', 'Take increasing responsibility for shared spaces, show empathy and participate in caring for nature.'],
      explore: ['Notice and describe details, classify objects and explain how things are connected or used.', 'Make simple predictions, observe results and explain what happened using everyday evidence.', 'Investigate plants, seasons, materials and nearby environments through concrete experiences.'],
      math: ['Say number names up to 20 and count groups up to 10 with understanding, regardless of counting order.', 'Connect quantities to numerals up to 9, explore representing nothing as zero, and practise writing numerals when ready.', 'Use objects to put together or take away quantities within 9; create patterns, compare lengths and arrange objects by size or weight.'],
      oral: ['Use sentences to share experiences, describe observations, ask questions and explain thinking.', 'Retell familiar stories in sequence, describe characters and discuss what happened and why.', 'Build conversation and listening skills across familiar and additional languages with support appropriate to exposure.'],
      literacy: ['Recognise and produce rhymes, explore individual sounds in familiar words and practise joining sounds in Language 1.', 'Recognise frequently used letters or script forms in Language 1, explore simple familiar words and use pictures to anticipate story meaning.', 'Express ideas through drawings, emerging writing and familiar labels; in Language 2, build oral and sound awareness without forcing equal reading fluency in both languages.'],
      arts: ['Create art using mixed materials, patterns and three-dimensional constructions, individually and with peers.', 'Explore contrasting rhythms and use movement, music, puppetry and drama to express feelings or stories.', 'Share ideas about artwork, songs and cultural experiences while appreciating different preferences.'],
      habits: ['Plan an activity, choose materials and stay engaged for progressively longer periods.', 'Adapt to a change in rules, remember steps and participate in small-group challenges.', 'Explain a choice, review what worked, persist with challenges and follow classroom routines with increasing independence.'],
    },
    experience: 'Children set up a pretend market: they make picture signs, count objects, combine small groups, take turns, explain prices in play and reflect on how they organised the shop.',
  },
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
        <nav aria-label="Choose an age group" className="mt-6 grid gap-3 sm:grid-cols-3">{stages.map(stage => <a key={stage.id} href={'#' + stage.id} className={panel + ' flex flex-col gap-2 focus-visible:outline focus-visible:outline-2'}><span className="font-semibold text-[var(--ts-sunrise-text-purple)]">{stage.age}</span><span className={heading + ' text-2xl'}>{stage.name}</span><span className={body}>{stage.focus}</span><span className="mt-auto inline-flex items-center gap-2 font-semibold underline underline-offset-4">Explore learning outcomes <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0"/></span></a>)}</nav>
        <p className={body + ' mt-5 max-w-4xl'}>The age-wise pathways below are illustrative, progressive and flexible, based on Annexure 1 of NCF-FS 2022. They guide teachers rather than impose uniform deadlines or entry tests. Children may develop different competencies at different rates. Each year builds on earlier experiences; teaching is adapted to the child’s current understanding and language background.</p>
      </section>
      <section className="mt-10" aria-labelledby="age-wise-outcomes">
        <h2 id="age-wise-outcomes" className={heading + ' text-3xl'}>What children learn at each age</h2>
        <p className={body + ' mt-3 max-w-3xl'}>Eight learning areas translate the NCF’s 13 curricular goals into age-appropriate classroom experiences. Numeracy is built with real quantities before abstract symbols, and language development is grounded in the child’s home or familiar language.</p>
        {stages.map(stage => <article key={stage.id} id={stage.id} aria-labelledby={stage.id + '-heading'} className="mt-8 scroll-mt-6 rounded-[2rem] border border-[var(--ts-sunrise-border)] bg-[var(--ts-sunrise-lavender)] p-4 sm:p-7">
          <header className="mb-5"><p className="font-semibold text-[var(--ts-sunrise-text-purple)]">{stage.age} · {stage.familiarName}</p><h3 id={stage.id + '-heading'} className={heading + ' mt-2 text-3xl'}>{stage.name}: {stage.focus}</h3><p className={body + ' mt-3 max-w-3xl'}>{stage.intro}</p></header>
          <div className="grid gap-3 md:grid-cols-2">{learningAreas.map(area => <section key={area.key} className={panel}><h4 className={heading + ' text-lg'}>{area.title}</h4><p className="mt-1 text-sm font-semibold text-[var(--ts-sunrise-text-purple)]">{area.goals}</p><ul className={body + ' mt-3 list-disc space-y-2 pl-5'}>{stage.areas[area.key].map(outcome => <li key={outcome}>{outcome}</li>)}</ul></section>)}</div>
          <div className="mt-4 rounded-2xl bg-[var(--ts-sunrise-blue)] p-5"><h4 className={heading + ' text-lg'}>An example of learning through play</h4><p className={body + ' mt-2'}>{stage.experience}</p></div>
          <a href="#early-years-stages" className={link + ' mt-4'}>Compare age groups</a>
        </article>)}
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
