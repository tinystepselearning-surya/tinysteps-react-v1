// Recruitment is independent of campus marketing publication and online hiring.
export const PRESCHOOL_RECRUITMENT = Object.freeze({
  status: 'open',
  role: 'Preschool / Pre-primary Teacher',
  campusSlug: 'dundigal',
  schoolName: 'Little Champs',
  locality: 'Dundigal, Telangana',
  workMode: 'On-site',
  category: 'pre-primary-teaching',
  vacancyCount: 4,
  monthlySalaryINR: 12000,
  workingHours: '9:00 AM – 2:00 PM',
  workingDays: 'Monday to Friday',
  joining: 'Immediate joining preferred; 1 January 2027 also considered.',
  qualification: 'Professional degree or any graduate degree, with fluency in English and patience.',
  subject: 'Preschool Teacher Enquiry — Little Champs, Dundigal',
});
export const CAREERS_SEO = Object.freeze({
  title: 'Preschool Teacher Careers in Dundigal | Little Champs | Tiny Steps',
  description: 'Four preschool teacher vacancies at Little Champs, Dundigal. ₹12,000/month, 9 AM–2 PM, Mon–Fri. Immediate joining preferred. Online recruitment remains closed.',
  canonicalPath: '/careers',
  ogType: 'website',
});
export const PRESCHOOL_RECRUITMENT_MESSAGE = 'Hello Tiny Steps, I am interested in the preschool teaching position at Little Champs, Dundigal. I would like to know the next steps in the recruitment process. Thank you.';

export function buildPreschoolRecruitmentMailto(email) {
  if (PRESCHOOL_RECRUITMENT.status !== 'open' || typeof email !== 'string' || !/^[A-Za-z0-9._%+-]+@tinystepslearning\.com$/i.test(email)) return null;
  return 'mailto:' + email + '?subject=' + encodeURIComponent(PRESCHOOL_RECRUITMENT.subject) + '&body=' + encodeURIComponent(PRESCHOOL_RECRUITMENT_MESSAGE);
}
