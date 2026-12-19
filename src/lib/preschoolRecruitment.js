// Recruitment is independent of campus marketing publication and online hiring.
import { getPublicSchoolCampus, getSchoolCatchment } from './publicSchoolCampuses.js';
const campus = getPublicSchoolCampus('dundigal');
export const PRESCHOOL_RECRUITMENT = Object.freeze({
  status: 'open',
  datePosted: '2026-12-04',
  role: 'Preschool / Pre-primary Teacher',
  campusSlug: 'dundigal',
  schoolName: 'Little Champs',
  locality: 'Dundigal, Telangana',
  streetAddress: campus.location.approvedStreetAddress,
  employmentType: 'OTHER',
  employmentLabel: 'Contract-based employment',
  workMode: 'On-site',
  category: 'pre-primary-teaching',
  vacancyCount: 4,
  monthlySalaryINR: 15000,
  workingHours: '8:30 AM – 4:00 PM',
  workingDays: 'Monday to Friday',
  joining: 'Immediate joining preferred; 1 January 2027 also considered.',
  qualification: 'Professional degree or any graduate degree, with fluency in English and patience.',
  subject: 'Preschool Teacher Enquiry — Little Champs, Dundigal',
});
const salaryLabel = '₹' + PRESCHOOL_RECRUITMENT.monthlySalaryINR.toLocaleString('en-IN');
const hoursLabel = PRESCHOOL_RECRUITMENT.workingHours;
// Recruitment catchment describes where applicants may live, never additional worksites.
export const PRESCHOOL_LOCAL_CATCHMENT = Object.freeze(getSchoolCatchment(campus).filter(area => area !== 'Dundigal'));
export const PRESCHOOL_HYDERABAD_CATCHMENT = Object.freeze(['Bachupally', 'Mallampet', 'Bowrampet', 'Gandimaisamma', 'Kompally']);
export const PRESCHOOL_COMMUTE_GUIDANCE = 'Candidates living near Dundigal, including ' + PRESCHOOL_LOCAL_CATCHMENT.join(', ') + ', are welcome. Candidates from ' + PRESCHOOL_HYDERABAD_CATCHMENT.join(', ') + ' and elsewhere in Hyderabad may also apply if they can commute to Dundigal or arrange accommodation independently. The only work location is Little Champs in Dundigal; accommodation is not provided as an advertised benefit.';

export const CAREERS_SEO = Object.freeze({
  title: 'Preschool Teacher Careers in Dundigal | Little Champs | Tiny Steps',
  description: 'Four preschool teacher vacancies at Little Champs, Dundigal. ' + salaryLabel + '/month, ' + hoursLabel + ', Mon–Fri. Immediate joining preferred. Online recruitment remains closed.',
  canonicalPath: '/careers',
  ogType: 'website',
});
export const PRESCHOOL_RECRUITMENT_MESSAGE = 'Hello Tiny Steps, I am interested in the preschool teaching position at Little Champs, Dundigal. I would like to know the next steps in the recruitment process. Thank you.';

export function buildPreschoolRecruitmentMailto(email) {
  if (PRESCHOOL_RECRUITMENT.status !== 'open' || typeof email !== 'string' || !/^[A-Za-z0-9._%+-]+@tinystepslearning\.com$/i.test(email)) return null;
  return 'mailto:' + email + '?subject=' + encodeURIComponent(PRESCHOOL_RECRUITMENT.subject) + '&body=' + encodeURIComponent(PRESCHOOL_RECRUITMENT_MESSAGE);
}

export const SCHOOL_CAREERS_PATH = '/schools/dundigal/careers';
export const PRESCHOOL_JOB_PATH = '/schools/dundigal/careers/preschool-teacher';
export const SCHOOL_CAREERS_SEO = Object.freeze({
  title: 'Little Champs Preschool Careers | Teaching Jobs in Dundigal',
  description: 'Explore preschool teaching vacancies at Little Champs in Dundigal, Hyderabad. View the current role, pay, eligibility and application process.',
  canonicalPath: SCHOOL_CAREERS_PATH,
  ogType: 'website',
});
export const PRESCHOOL_JOB_SEO = Object.freeze({
  title: 'Preschool Teacher Jobs in Hyderabad – Dundigal | Little Champs',
  description: 'Preschool, nursery and kindergarten teacher vacancy at Little Champs, Dundigal, Hyderabad. ' + salaryLabel + '/month, Mon–Fri, ' + hoursLabel + '. Apply directly.',
  canonicalPath: PRESCHOOL_JOB_PATH,
  ogType: 'website',
});
export const PRESCHOOL_RESPONSIBILITIES = Object.freeze([
  'Plan and facilitate age-appropriate, play-based learning experiences.',
  'Encourage language development, curiosity, independence and positive social interaction.',
  'Observe children’s progress and communicate constructively with parents and colleagues.',
  'Maintain a caring, respectful classroom and follow school child-safety procedures.',
]);
export const PRESCHOOL_QUALITIES = Object.freeze([
  PRESCHOOL_RECRUITMENT.qualification,
  'Interest in early childhood education and working with young children.',
  'Clear communication, patience and a warm, professional teaching approach.',
  'Relevant preschool teaching experience or early childhood training is welcome.',
  'Availability to work on-site at the Dundigal campus.',
]);
export const PRESCHOOL_JOB_FAQS = Object.freeze([
  { question: 'Where is the preschool teaching job?', answer: 'Little Champs, managed by Tiny Steps, ' + campus.location.approvedPostalAddress + '. This is an on-site preschool and pre-primary teaching role.' },
  { question: 'What are the salary and working hours?', answer: salaryLabel + ' per month, Monday to Friday, ' + hoursLabel + '.' },
  { question: 'What qualifications are required?', answer: PRESCHOOL_RECRUITMENT.qualification + ' Relevant preschool experience or early childhood training is welcome.' },
  { question: 'Can candidates from other parts of Hyderabad apply?', answer: 'Yes. Candidates across Hyderabad are welcome if they can commute to the Dundigal campus or arrange accommodation independently.' },
  { question: 'Is hostel accommodation provided by the school?', answer: 'Accommodation is not an advertised employment benefit. Candidates who need a hostel or other accommodation should arrange it independently and check their commute before joining.' },
  { question: 'Is this a nursery or kindergarten teaching vacancy?', answer: 'This is a preschool and pre-primary teaching role at Little Champs, which offers Pre-K (Nursery), K1 and K2. Class assignment will be confirmed by the school.' },
  { question: 'Is the job remote or work from home?', answer: 'No. The vacancy is on-site at Little Champs in Dundigal, Hyderabad. Working hours are ' + hoursLabel + ', Monday to Friday.' },
  { question: 'How do I apply?', answer: 'Submit your name and mobile number using the application form. The recruitment team will contact candidates regarding the next steps.' },
  { question: 'Are online English teaching applications open?', answer: 'No. Online English teacher recruitment remains closed. This vacancy is for on-site preschool teaching only.' },
]);
export function buildPreschoolJobSchema() {
  const job = PRESCHOOL_RECRUITMENT;
  if (job.status !== 'open') return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.role,
    description: '<p>On-site preschool and pre-primary teaching at Little Champs, managed by Tiny Steps, Dundigal, Hyderabad, Telangana. ' + job.vacancyCount + ' vacancies. ' + salaryLabel + ' per month. ' + hoursLabel + ', Monday to Friday. ' + job.employmentLabel + '. Location: ' + campus.location.approvedPostalAddress + '. ' + job.joining + '</p><p>' + PRESCHOOL_COMMUTE_GUIDANCE + '</p><p>The school offers Pre-K (Nursery), K1 and K2 (Kindergarten). Class assignment will be confirmed by the school.</p><h3>Responsibilities</h3><ul>' + PRESCHOOL_RESPONSIBILITIES.map(item => '<li>' + item + '</li>').join('') + '</ul><h3>Qualifications</h3><ul>' + PRESCHOOL_QUALITIES.map(item => '<li>' + item + '</li>').join('') + '</ul>',
    datePosted: job.datePosted,
    employmentType: job.employmentType,
    // Recruitment has no confirmed application deadline. Google recommends omitting validThrough in this case.
    identifier: { '@type': 'PropertyValue', name: 'Tiny Steps', value: 'preschool-teacher-dundigal-2026-12' },
    hiringOrganization: { '@type': 'Organization', name: 'Little Champs (managed by Tiny Steps)', sameAs: 'https://tinystepslearning.com/schools/dundigal' },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', streetAddress: job.streetAddress, addressLocality: campus.locality, addressRegion: campus.region, postalCode: campus.postalCode, addressCountry: 'IN' }, hasMap: campus.location.mapsShareUrl },
    baseSalary: { '@type': 'MonetaryAmount', currency: 'INR', value: { '@type': 'QuantitativeValue', value: job.monthlySalaryINR, unitText: 'MONTH' } },
    totalJobOpenings: job.vacancyCount,
    directApply: true,
    url: 'https://tinystepslearning.com' + PRESCHOOL_JOB_PATH,
  };
}
