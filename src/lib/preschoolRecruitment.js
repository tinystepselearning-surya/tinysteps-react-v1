// Recruitment is independent of campus marketing publication and online hiring.
export const PRESCHOOL_RECRUITMENT = Object.freeze({
  status: 'open',
  role: 'Preschool / Pre-primary Teacher',
  campusSlug: 'dundigal',
  schoolName: 'Little Champs',
  locality: 'Dundigal, Telangana',
  workMode: 'On-site',
  category: 'pre-primary-teaching',
  subject: 'Preschool Teacher Enquiry — Little Champs, Dundigal',
});
export const CAREERS_SEO = Object.freeze({
  title: 'Preschool Teacher Careers in Dundigal | Little Champs | Tiny Steps',
  description: 'Explore on-site preschool teaching opportunities at Little Champs, Dundigal, managed by Tiny Steps. Online English teacher recruitment remains closed.',
  canonicalPath: '/careers',
  ogType: 'website',
});
export function buildPreschoolRecruitmentMailto(email) {
  if (PRESCHOOL_RECRUITMENT.status !== 'open' || typeof email !== 'string' || !/^[A-Za-z0-9._%+-]+@tinystepslearning\.com$/i.test(email)) return null;
  const message = 'Hello Tiny Steps,\n\nI am interested in the preschool teaching position at Little Champs, Dundigal. Please share the application process and role details.\n\nThank you.';
  return 'mailto:' + email + '?subject=' + encodeURIComponent(PRESCHOOL_RECRUITMENT.subject) + '&body=' + encodeURIComponent(message);
}
