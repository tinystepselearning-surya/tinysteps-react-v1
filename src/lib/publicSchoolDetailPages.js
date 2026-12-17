import { schoolCatchmentGuidance } from './publicSchoolCampuses.js';

// Finite editorial catalogue for physical school pages. Confirmed class facts
// are read from the campus configuration; no inferred operational facts.
// Owner-approved public disclosure for Dundigal, academic year 2027–28 only.
// This editorial source does not create or modify student billing contracts.
const dundigalFees = Object.freeze({
  academicYear: '2027–28',
  payableMonths: 10,
  monthlyAcademic: Object.freeze({ 'pre-k': 4000, k1: 4500, k2: 5000 }),
  transport: Object.freeze([
    Object.freeze({ label: 'Up to 2 km', monthly: 1500, conditional: false }),
    Object.freeze({ label: 'Over 2 to 4 km', monthly: 2000, conditional: false }),
    Object.freeze({ label: 'Over 4 to 6 km', monthly: 2500, conditional: true }),
  ]),
});
const rupees = amount => '₹' + amount.toLocaleString('en-IN');
function feeDefinition(campus) {
  const fees = dundigalFees;
  const levels = campus.earlyYears?.classes ?? [];
  if (campus.slug !== 'dundigal' || !campus.offerings.some(item => item.key === 'pre-primary') ||
      levels.length !== 3 || new Set(levels.map(level => level.key)).size !== 3 ||
      !levels.every(level => Object.hasOwn(fees.monthlyAcademic, level.key))) return null;
  const amount = monthly => rupees(monthly) + ' per month; ' + rupees(monthly * fees.payableMonths) + ' for ' + fees.payableMonths + ' payable months.';
  return {
    label: 'Fees', heading: 'Preschool fees for ' + fees.academicYear,
    title: 'Preschool Fees ' + fees.academicYear,
    description: 'View approved academic fees and planned optional transport pricing for ' + fees.academicYear,
    programme: 'pre-primary',
    introduction: 'Academic fees for the ' + fees.academicYear + ' school year are payable for ' + fees.payableMonths + ' months. The planned optional transport service is not yet confirmed operational.',
    sections: [
      ...levels.map(level => [level.name + ' (' + level.familiarName + '), ages ' + level.minAge + '–' + level.maxAge, amount(fees.monthlyAcademic[level.key])]),
      ...fees.transport.map(tier => ['Planned optional transport — ' + tier.label, amount(tier.monthly) + (tier.conditional ? ' Future coverage, subject to review.' : '')]),
      ['Beyond 6 km', 'Transport pricing and coverage are subject to review.'],
      ['Transport availability', 'Proposed initial coverage is up to 4 km. Pickup and drop are optional and subject to route, seat availability and commencement confirmation.'],
    ],
    faq: [
      ['How many months are payable?', 'Academic fees and planned optional transport rates are shown for 10 payable months.'],
      ['Is transport available now?', 'No operational commencement has been confirmed. Ask the school about route and seat availability.'],
      ['Are other charges included?', 'Books, uniforms, admission charges, concessions and any other extras are not confirmed in this published schedule. Confirm applicable terms before enrolment.'],
      ['Do these rates change existing contracts?', 'No. This schedule applies to the 2027–28 academic year; existing student contracts and historical billing are unchanged.'],
    ],
  };
}

const definitions = Object.freeze({
  'pre-primary': Object.freeze({
    label: 'Pre-primary', heading: 'Preschool, play school and pre-primary education',
    title: 'Preschool, Play School & Pre-primary',
    description: 'Explore nursery and kindergarten classes, play-based early learning and preschool admission guidance',
    programme: 'pre-primary',
    introduction: 'The early years shape how children see themselves as learners. Our vision is to nurture curious minds, confident voices and growing independence through purposeful early learning.',
    sections: [
      ['Language and expression', 'Through stories, conversation and listening, children can discover new words, express their ideas and find the confidence to speak.'],
      ['Thinking and discovery', 'Sorting, comparing, counting and exploring everyday objects turn early maths into something children can discover and understand.'],
      ['Independence and social development', 'Choosing activities, taking turns, looking after materials and expressing needs can help children become more independent.'],
      ['Preparing for the next stage', 'School readiness is more than knowing letters and numbers. Confidence, curiosity and a willingness to try are important foundations too.'],
      ['Getting ready for preschool at home', 'Practise a predictable morning routine, let your child put away a toy or carry a small bag, and share a picture book together. Encourage your child to ask for help and express simple needs. These are opportunities to build confidence, not entry tests.'],
    ],
    faq: [
      ['Are preschool and pre-primary separate programmes?', 'These terms describe the early education offering at this campus. Ask the school which classes are available and appropriate for your child.'],
      ['How do I choose a preschool or play school?', 'Visit the classroom and observe how teachers talk with children. Ask about play, language, early maths, independence, safety, daily routines and age-appropriate class placement. Compare actual experiences rather than choosing by a school name alone.'],
      ['What do Nursery, LKG and UKG mean?', 'These are familiar names for stages of early education in India. Class names and age cut-offs vary between schools; use the Early Years class information on this page and discuss placement with the school.'],
      ['Does my child need to read or write before preschool?', 'Children enter preschool with different experiences. Rather than drilling letters or handwriting, encourage conversation, listening, drawing, pretend play and everyday independence. Discuss appropriate class placement and the school’s actual admission requirements with the team.'],
      ['What should I ask about class placement?', 'Discuss your child’s age, previous learning experiences and readiness. Confirm the available classes and eligibility with the school.'],
      ['What are the school hours and fees?', 'Confirm the current school hours, fee schedule and admission availability with the school.'],
    ],
  }),
  daycare: Object.freeze({
    label: 'Daycare', heading: 'Daycare and childcare',
    title: 'Daycare & Childcare',
    description: 'Explore daycare and childcare, daily routines, pickup arrangements, care hours and eligibility',
    programme: 'daycare',
    introduction: 'Choosing childcare is a deeply personal decision. Little Champs offers daycare as a distinct service, with the aim of helping families find care that fits their child’s needs and everyday routine.',
    sections: [
      ['Daily care arrangements', 'A predictable rhythm can help children feel comfortable. Explore the available care hours, supervision and daily arrangements when choosing daycare.'],
      ['Your child’s routine', 'Every child has different needs. Rest, food, comfort and personal routines are important parts of the conversation when planning care.'],
      ['Safety and handover', 'Clear communication about authorised pickup, emergency contacts and handover procedures helps families make informed care decisions.'],
      ['Choosing care alongside education', 'Daycare and pre-primary education serve different needs. Discuss whether the available arrangements fit your family’s schedule.'],
      ['Preparing for the transition to daycare', 'Talk to your child about who will collect them and what to expect. Share their usual food, rest and comfort routines with the caregiver privately. Ask whether a gradual settling-in plan is available and how the team communicates when a child is upset.'],
    ],
    faq: [
      ['Is daycare offered at this campus?', 'Yes, daycare is a current offering. Confirm age eligibility, available places and care hours with the school.'],
      ['What should I ask during a daycare visit?', 'Ask who supervises children throughout the day, how handovers are recorded, what happens if a child becomes unwell, how allergies are managed, and how families receive updates. Observe the actual environment and confirm arrangements before enrolling.'],
      ['Can I combine daycare and pre-primary education?', 'Ask the school whether the current arrangements and timings can meet your child’s needs.'],
      ['What should I look for in a daycare near my home?', 'Ask about supervision, authorised pickup, hygiene, rest, food, emergency contacts, communication with families and the daily schedule. Check the commute at your usual pickup and drop-off times.'],
      ['Are meals, rest arrangements or extended hours included?', 'Please confirm the actual arrangements and fees with the school before choosing care.'],
    ],
  }),
  curriculum: Object.freeze({
    label: 'Our approach', heading: 'Learning through discovery',
    title: 'Play-Based Early Learning & Curriculum',
    description: 'Understand the educational vision of purposeful play, independence, language and curiosity',
    programme: 'not-sure',
    introduction: 'We believe early education should begin with a child’s curiosity. Our vision is to encourage children to explore, communicate, make choices and discover ideas for themselves. These examples illustrate the learning principles we aim to develop.',
    sections: [
      ['Purposeful play', 'A child building a tower can explore balance, size and problem-solving. Thoughtful questions encourage observation rather than simply giving an answer.'],
      ['Hands-on early learning', 'Activities such as matching objects, pouring water between containers and sorting materials by shape or size can help children practise coordination, concentration and reasoning. These are examples of purposeful learning.'],
      ['Language and communication', 'Talking about a story, asking questions and explaining an idea are ways to build expression and listening.'],
      ['Montessori-inspired practical experiences', 'Examples include transferring objects with a spoon, matching shapes and returning materials to their places. These activities can support concentration, coordination and independence; they do not imply formal Montessori certification.'],
      ['Physical development and expression', 'Movement games, balancing, drawing, music and simple dramatic play give children ways to explore their bodies, express ideas and practise coordination.'],
      ['Growing independence', 'Small everyday choices and manageable responsibilities can help children develop confidence and self-direction.'],
      ['Learning with others', 'Cooperative activities, turn-taking and respectful conversation support social development.'],
      ['Observing progress', 'Meaningful observation starts with what a child can do, what they are beginning to understand and where they may need guidance. Progress should reflect the child, not just a completed worksheet.'],
      ['Try purposeful play at home', 'Use safe, age-appropriate everyday objects with adult supervision. Sort socks into pairs, compare the number of spoons needed at a meal, or make a story from three pictures. Ask “How did you decide?” or “What might happen next?” Give the child time to explain, try another idea and correct their own thinking.'],
    ],
    faq: [
      ['What is the school’s educational vision?', 'We aim to encourage purposeful play, curiosity, language, independence and confidence.'],
      ['Does play mean children do not learn academic skills?', 'Purposeful play can help children explore language, early number ideas, reasoning and social skills through meaningful experiences.'],
      ['How can parents support early learning without worksheets?', 'Read a picture book together and discuss the pictures, count real objects while setting the table, and invite your child to explain a drawing or solve a simple everyday problem. Follow their interest and keep the experience playful rather than turning it into a test.'],
      ['Can I see the learning approach in practice?', 'Discuss a campus visit and ask about the actual learning materials, classroom routines and teacher guidance.'],
    ],
  }),
  admissions: Object.freeze({
    label: 'Admissions', heading: 'Find the right start for your child',
    title: 'Preschool Admissions & Campus Visits',
    description: 'Find preschool admission guidance, nursery and kindergarten class placement, daycare enquiries and campus visits',
    programme: 'not-sure',
    introduction: 'Every child deserves a thoughtful beginning. Explore our preschool and daycare offerings, prepare for a campus visit and discuss the right next step for your family.',
    sections: [
      ['Choose a programme', 'Consider pre-primary education, daycare or ask the school for guidance about your family’s needs.'],
      ['Visit the campus', 'See where the school is located and arrange a suitable time to visit.'],
      ['Confirm admission details', 'Review eligibility, class placement, available places, fees and required documents before enrolment.'],
      ['Prepare for your first visit', 'Bring questions about the child’s daily routine, language, interests, care needs and previous learning experience. Ask which enrolment documents are required; do not send sensitive records through an initial enquiry.'],
      ['Observe the learning environment', 'Ask how teachers guide children through activities, support separation from parents and respond when a child needs help. Look for opportunities for conversation, exploration, movement and independent choices.'],
    ],
    faq: [
      ['How do I enquire about admission?', 'Choose a programme and enquiry purpose below. Contact the school using the available contact options.'],
      ['Does an enquiry reserve a seat?', 'No. An enquiry or contact click does not reserve a place or confirm a booking.'],
      ['What should I compare before enrolling in a preschool?', 'Ask for the fee breakdown, class placement, daily routine, learning approach, school hours and admission process. If you need daycare or transport, confirm availability and separate charges before enrolling.'],
      ['How can I confirm eligibility and fees?', 'Contact the school to confirm the current terms and availability before enrolling.'],
    ],
  }),
  contact: Object.freeze({
    label: 'Contact & visit', heading: 'Visit our school in person',
    title: 'Contact, Location & Directions',
    description: 'Find the campus location, Google Maps directions and contact options',
    programme: 'not-sure',
    introduction: 'A visit is a meaningful way to get to know a school. Find our campus in Dundigal, plan your journey and bring the questions that matter most to your family.',
    sections: [
      ['Plan your visit', 'Discuss a suitable time with the school and use the location information below for directions.'],
      ['What to ask when you visit', 'Explore the learning environment, ask about the available programmes and discuss your child’s needs.'],
    ],
    faq: [
      ['Where is the school?', 'The campus locality and Google Maps listing are displayed below.'],
      ['How do I check my travel time?', 'Use Google Maps to check the route from your home during your usual travel hours. Confirm school timings and visit arrangements separately.'],
      ['How can I arrange a visit?', 'Contact the school to arrange a suitable time. Directions alone do not confirm a visit appointment.'],
    ],
  }),
});

export const SCHOOL_DETAIL_SEGMENTS = Object.freeze([...Object.keys(definitions), 'fees']);
export function getSchoolDetailPage(campus, segment) {
  if (!campus || !campus.detailSegments?.includes(segment)) return null;
  const definition = segment === 'fees' ? feeDefinition(campus) : Object.hasOwn(definitions, segment) ? definitions[segment] : null;
  if (!definition) return null;
  if (definition.programme !== 'not-sure' && !campus.offerings.some(item => item.key === definition.programme)) return null;
  return {
    ...definition,
    sections: [
      ...definition.sections,
      ...(segment === 'contact' && schoolCatchmentGuidance(campus) ? [['Visiting from nearby areas', schoolCatchmentGuidance(campus)]] : []),
    ],
    faq: [
      ...definition.faq,
      ...(segment === 'contact' && campus.address ? [['What is the exact campus address?', campus.address + '. Use the Google Maps directions link on this page.']] : []),
      ...(['pre-primary', 'admissions'].includes(segment) && campus.offerings.some(item => item.key === 'pre-primary') && campus.earlyYears?.classes?.length ? [[
        'Which Early Years classes are available?',
        campus.earlyYears.classes.map(level => level.name + ' (' + level.familiarName + '), ages ' + level.minAge + '–' + level.maxAge + ' years — ' + level.theme).join('; ') + '. Confirm the age cut-off and class placement with the school.',
      ]] : []),
    ],
    segment,
    path: campus.path + '/' + segment,
    title: definition.title + ' in ' + campus.locality + ' | ' + campus.brandName,
    description: definition.description + ' at ' + campus.brandName + ', ' + campus.locality + '.',
  };
}
export function getSchoolDetailPages(campus) {
  return SCHOOL_DETAIL_SEGMENTS.map(segment => getSchoolDetailPage(campus, segment)).filter(Boolean);
}

// Contextual navigation is limited to available pages on the same campus.
export function getSchoolDecisionLinks(campus, segment) {
  const choices = {
    'pre-primary': [['curriculum','Explore how children learn'],['fees','Review preschool fees'],['admissions','Explore admissions']],
    daycare: [['contact','Plan a campus visit'],['admissions','Ask about daycare arrangements']],
    curriculum: [['pre-primary','Explore Early Years classes'],['admissions','Discuss your child’s learning needs']],
    admissions: [['pre-primary','Compare Early Years classes'],['fees','Review academic and planned transport fees'],['contact','Find the campus and plan a visit']],
    fees: [['pre-primary','Explore the Early Years Programme'],['admissions','Discuss admission and fees']],
    contact: [['admissions','Explore the admission process'],['fees','Review academic fees']],
  };
  if (!campus || !Object.hasOwn(choices, segment) || !getSchoolDetailPage(campus, segment)) return [];
  return choices[segment].flatMap(([target,label])=>{
    const detail=getSchoolDetailPage(campus,target);
    return detail?[{path:detail.path,label}]:[];
  });
}
