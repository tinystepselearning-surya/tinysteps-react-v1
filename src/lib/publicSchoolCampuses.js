// Marketing identity only; never use for authorisation or operational enrolments.
export const SCHOOL_DIRECTORY_PATH = '/schools';
export const SCHOOL_FRAMEWORK_PATHS = Object.freeze(['/schools/our-approach', '/schools/curriculum']);
export const SCHOOL_SITE_ORIGIN = 'https://tinystepslearning.com';

// Owner-confirmed search catchment; not a verified transport service area.
const DUNDIGAL_CATCHMENT = Object.freeze(['Dundigal', 'Gagillapur', 'Chetlapotharam', 'Gaddapotharam', 'Sambhupur', 'Air Force Academy, Dundigal']);
export function getSchoolCatchment(campus) { return campus?.slug === 'dundigal' ? DUNDIGAL_CATCHMENT : []; }
export function schoolCatchmentGuidance(campus) {
  const areas = getSchoolCatchment(campus);
  return areas.length ? 'Families comparing preschool, play school or daycare options in ' + areas.slice(1, -1).join(', ') + ' and the residential area around ' + areas.at(-1) + ' can use our Google Maps link to plan their journey. Little Champs has one campus in Dundigal; please confirm actual travel time, transport availability and visit arrangements separately.' : null;
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export const PUBLIC_SCHOOL_CAMPUSES = freeze([{
  slug: 'dundigal',
  publication: 'published',
  brandName: 'Little Champs',
  listedBusinessName: 'Little champs play school and day care',
  managementName: 'Tiny Steps',
  locality: 'Dundigal',
  region: 'Telangana',
  country: 'India',
  postalCode: '500043',
  // Owner confirmed parental permission for the original campus photograph on 16 December 2026.
  media: [{
    src: '/images/schools/dundigal/indoor-playroom.webp',
    alt: 'Indoor playroom at Little Champs Preschool and Day Care in Dundigal with slides, a swing, colourful murals and green play flooring',
    width: 1672, height: 941, placement: 'hero', kind: 'campus-photo',
    publication: 'approved', publicationRightsConfirmed: true, depictsActualCampus: true,
  }, {
    // Original office photograph selected by the owner; remote asset verified.
    src: '/images/schools/dundigal/priya-office.webp',
    alt: 'Priya, founder of Tiny Steps Learning, in the Little Champs school office in Dundigal',
    width: 1672, height: 941, placement: 'leadership', kind: 'campus-photo',
    publication: 'approved', publicationRightsConfirmed: true, depictsActualCampus: true,
  }],
  earlyYears: {
    title: 'Early Years Programme',
    classes: [
      { key: 'pre-k', name: 'Pre-K', familiarName: 'Nursery', minAge: 3, maxAge: 4, theme: 'Discover & Explore', learningFocus: 'Develop language through stories and conversation, explore sorting and counting, and practise simple self-care and social routines.' },
      { key: 'k1', name: 'K1', familiarName: 'Kindergarten 1', minAge: 4, maxAge: 5, theme: 'Think & Create', learningFocus: 'Explore sounds and early literacy, compare quantities and patterns, express ideas through art and play, and build confidence in making choices.' },
      { key: 'k2', name: 'K2', familiarName: 'Kindergarten 2', minAge: 5, maxAge: 6, theme: 'Apply & Grow', learningFocus: 'Build on early reading, writing and number concepts, explain thinking, solve simple problems and develop independence for the next stage of learning.' },
    ],
  },
  offerings: [
    { key: 'pre-primary', label: 'Preschool / Pre-primary', availability: 'current' },
    { key: 'daycare', label: 'Daycare', availability: 'current' },
    { key: 'primary', label: 'Primary education', availability: 'planned' },
  ],
  location: {
    listedAddress: 'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India',
    listedPhone: '+91 88866 37457',
    approvedPostalAddress: 'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India',
    approvedStreetAddress: 'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram',
    approvedAdmissionsPhone: '+91 96183 98383',
    approvedAdmissionsWhatsApp: '+91 96183 98383',
    verifiedEntranceCoordinates: null,
    verifiedPlaceId: null,
    mapsShareUrl: 'https://maps.app.goo.gl/fzqGiFbbZjFFZs1Z7',
    mapsEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d230397.20191129317!2d78.10685729453125!3d17.603686999999997!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bcb8f00792ca8d7%3A0x50a55dea64e8aa4a!2sLittle%20champs%20play%20school%20and%20day%20care!5e1!3m2!1sen!2sin!4v1797356509573!5m2!1sen!2sin',
  },
  pages: ['', 'programmes', 'pre-primary', 'daycare', 'curriculum', 'campus', 'teachers', 'admissions', 'fees', 'school-life', 'contact'].map(segment => ({ segment, publication: ['', 'pre-primary', 'daycare', 'curriculum', 'admissions', 'fees', 'contact'].includes(segment) ? 'published' : 'draft' })).concat([{ segment: 'primary', publication: 'planned' }]),
}]);

export function getPublicSchoolCampus(slug) {
  return PUBLIC_SCHOOL_CAMPUSES.find(campus => campus.slug === slug);
}
export function schoolCampusPath(campus) {
  if (typeof campus?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(campus.slug)) throw new TypeError('Invalid school campus slug');
  return SCHOOL_DIRECTORY_PATH + '/' + campus.slug;
}
export function schoolCampusEntityId(campus) {
  return SCHOOL_SITE_ORIGIN + schoolCampusPath(campus) + '#school';
}
export function getPublishedSchoolPaths() {
  const campuses = PUBLIC_SCHOOL_CAMPUSES.filter(campus => campus.publication === 'published' && campus.pages.some(page => page.segment === '' && page.publication === 'published'));
  if (!campuses.length) return [];
  return [SCHOOL_DIRECTORY_PATH, ...SCHOOL_FRAMEWORK_PATHS, ...campuses.flatMap(campus => campus.pages.filter(page => page.publication === 'published').filter(page => !campus.offerings.some(offering => offering.key === page.segment && offering.availability !== 'current')).map(page => schoolCampusPath(campus) + (page.segment ? '/' + page.segment : '')))];
}
