// Finite editorial catalogue for physical school pages. No inferred classes,
 // hours, pricing, facilities or other operational facts.
const definitions = Object.freeze({
  'pre-primary': Object.freeze({
    label: 'Pre-primary', heading: 'Preschool and pre-primary education',
    title: 'Preschool & Pre-primary',
    description: 'Explore early childhood education, learning priorities and questions about class placement',
    programme: 'pre-primary',
    introduction: 'The pre-primary years are a time to build confidence, develop language and discover how the world works. Our educational vision is to make early learning purposeful, joyful and suited to young children.',
    sections: [
      ['Language and expression', 'Conversation, stories, listening and describing experiences help young children develop vocabulary and confidence.'],
      ['Thinking and discovery', 'Sorting, matching, comparing and exploring everyday materials are ways to encourage early mathematical thinking and curiosity.'],
      ['Independence and social development', 'Choosing activities, taking turns, looking after materials and expressing needs can help children become more independent.'],
      ['Preparing for the next stage', 'Discuss your child’s readiness, age eligibility and class placement with the school before making an admission decision.'],
    ],
    faq: [
      ['Are preschool and pre-primary separate programmes?', 'These terms describe the early education offering at this campus. Ask the school which classes are available and appropriate for your child.'],
      ['What should I ask about class placement?', 'Discuss your child’s age, previous learning experiences and readiness. Confirm the available classes and eligibility with the school.'],
      ['What are the school hours and fees?', 'Confirm the current school hours, fee schedule and admission availability with the school.'],
    ],
  }),
  daycare: Object.freeze({
    label: 'Daycare', heading: 'Daycare and childcare',
    title: 'Daycare & Childcare',
    description: 'Explore childcare and questions about routines, care hours and eligibility',
    programme: 'daycare',
    introduction: 'Daycare is a separate childcare service for families at this campus. We encourage parents to discuss the arrangements that will suit their child before choosing care.',
    sections: [
      ['Daily care arrangements', 'Ask about available care hours, age eligibility, supervision and how the daily routine is organised.'],
      ['Your child’s routine', 'Discuss your child’s rest, food, comfort and individual care needs with the school to understand what arrangements are available.'],
      ['Safety and handover', 'Ask about pickup authorisation, emergency contacts and the school’s procedures for handing children over to guardians.'],
      ['Choosing care alongside education', 'Daycare and pre-primary education serve different needs. Discuss whether the available arrangements fit your family’s schedule.'],
    ],
    faq: [
      ['Is daycare offered at this campus?', 'Yes, daycare is a current offering. Confirm age eligibility, available places and care hours with the school.'],
      ['Can I combine daycare and pre-primary education?', 'Ask the school whether the current arrangements and timings can meet your child’s needs.'],
      ['Are meals, rest arrangements or extended hours included?', 'Please confirm the actual arrangements and fees with the school before choosing care.'],
    ],
  }),
  curriculum: Object.freeze({
    label: 'Our approach', heading: 'Learning through discovery',
    title: 'Early Childhood Learning Approach',
    description: 'Understand the educational vision of purposeful play, independence, language and curiosity',
    programme: 'not-sure',
    introduction: 'Our educational vision puts children’s curiosity, confidence and growing independence at the centre of learning. The examples below explain the principles we aim to develop, rather than a promise of a particular daily timetable or curriculum accreditation.',
    sections: [
      ['Purposeful play', 'A child building a tower can explore balance, size and problem-solving. Thoughtful questions encourage observation rather than simply giving an answer.'],
      ['Language and communication', 'Talking about a story, asking questions and explaining an idea are ways to build expression and listening.'],
      ['Growing independence', 'Small everyday choices and manageable responsibilities can help children develop confidence and self-direction.'],
      ['Learning with others', 'Cooperative activities, turn-taking and respectful conversation support social development.'],
      ['Observing progress', 'When visiting, ask how teachers observe children’s strengths, emerging skills and next steps and communicate progress to families.'],
    ],
    faq: [
      ['What is the school’s educational vision?', 'We aim to encourage purposeful play, curiosity, language, independence and confidence.'],
      ['Does play mean children do not learn academic skills?', 'Purposeful play can help children explore language, early number ideas, reasoning and social skills through meaningful experiences.'],
      ['Can I see the learning approach in practice?', 'Discuss a campus visit and ask about the actual learning materials, classroom routines and teacher guidance.'],
    ],
  }),
  admissions: Object.freeze({
    label: 'Admissions', heading: 'Find the right start for your child',
    title: 'School Admissions & Campus Visits',
    description: 'Explore preschool and daycare enquiries, class eligibility and campus visits',
    programme: 'not-sure',
    introduction: 'Choosing a school begins with understanding your child’s needs. Explore the current offerings and speak with the school about eligibility, availability and the next steps.',
    sections: [
      ['Choose a programme', 'Consider pre-primary education, daycare or ask the school for guidance about your family’s needs.'],
      ['Visit the campus', 'Use the campus location page for directions and discuss visit arrangements with the school.'],
      ['Confirm admission details', 'Ask about class placement, fees, required documents, timings and availability before making a decision.'],
    ],
    faq: [
      ['How do I enquire about admission?', 'Choose a programme and enquiry purpose below. Use an approved contact option when available.'],
      ['Does an enquiry reserve a seat?', 'No. An enquiry or contact click does not reserve a place or confirm a booking.'],
      ['How can I confirm eligibility and fees?', 'Contact the school to confirm the current terms and availability before enrolling.'],
    ],
  }),
  contact: Object.freeze({
    label: 'Contact & visit', heading: 'Visit our school in person',
    title: 'Contact, Location & Directions',
    description: 'Find the campus location, Google Maps directions and contact options',
    programme: 'not-sure',
    introduction: 'Find the campus using the linked Google Maps listing. Ask the school to confirm visit arrangements before travelling.',
    sections: [
      ['Plan your visit', 'Discuss a suitable time with the school and use the location information below for directions.'],
      ['What to ask when you visit', 'Explore the learning environment, ask about the available programmes and discuss your child’s needs.'],
    ],
    faq: [
      ['Where is the school?', 'The campus locality and Google Maps listing are displayed below.'],
      ['How do I check my travel time?', 'Use Google Maps to check the route from your home during your usual travel hours. Confirm school timings and visit arrangements separately.'],
      ['How can I arrange a visit?', 'Use an approved school contact option when available. Directions alone do not confirm a visit appointment.'],
    ],
  }),
});

export const SCHOOL_DETAIL_SEGMENTS = Object.freeze(Object.keys(definitions));
export function getSchoolDetailPage(campus, segment) {
  if (!campus || !Object.hasOwn(definitions, segment) || !campus.detailSegments?.includes(segment)) return null;
  const definition = definitions[segment];
  if (definition.programme !== 'not-sure' && !campus.offerings.some(item => item.key === definition.programme)) return null;
  return {
    ...definition,
    segment,
    path: campus.path + '/' + segment,
    title: definition.title + ' in ' + campus.locality + ' | ' + campus.brandName,
    description: definition.description + ' at ' + campus.brandName + ', ' + campus.locality + '.',
  };
}
export function getSchoolDetailPages(campus) {
  return SCHOOL_DETAIL_SEGMENTS.map(segment => getSchoolDetailPage(campus, segment)).filter(Boolean);
}
