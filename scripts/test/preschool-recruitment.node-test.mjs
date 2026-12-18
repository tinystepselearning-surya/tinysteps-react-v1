import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESCHOOL_RECRUITMENT, CAREERS_SEO, PRESCHOOL_JOB_SEO, PRESCHOOL_RECRUITMENT_MESSAGE, buildPreschoolRecruitmentMailto } from '../../src/lib/preschoolRecruitment.js';

test('owner-confirmed terms are represented in one recruitment configuration', () => {
  assert.equal(PRESCHOOL_RECRUITMENT.status,'open');
  assert.equal(PRESCHOOL_RECRUITMENT.category,'pre-primary-teaching');
  assert.equal(PRESCHOOL_RECRUITMENT.vacancyCount,4);
  assert.equal(PRESCHOOL_RECRUITMENT.monthlySalaryINR,15000);
  assert.equal(PRESCHOOL_RECRUITMENT.workingHours,'8:30 AM – 4:00 PM');
  assert.equal(PRESCHOOL_RECRUITMENT.workingDays,'Monday to Friday');
  assert.equal(PRESCHOOL_RECRUITMENT.joining,'Immediate joining preferred; 1 January 2027 also considered.');
  assert.match(PRESCHOOL_RECRUITMENT.qualification,/graduate degree.*fluency in English and patience/i);
  assert.match(CAREERS_SEO.description,/Four.*₹15,000.*8:30 AM – 4:00 PM.*Mon–Fri.*Immediate joining preferred.*Online recruitment remains closed/);
  assert.match(PRESCHOOL_JOB_SEO.description,/₹15,000.*8:30 AM – 4:00 PM/);
});
test('official recruitment channels use preschool-specific messages and existing constants', () => {
  const url=buildPreschoolRecruitmentMailto('RavaliPriyaVannala@tinystepslearning.com');
  assert.ok(url.startsWith('mailto:RavaliPriyaVannala@tinystepslearning.com?'));
  assert.match(decodeURIComponent(url),/Preschool Teacher Enquiry.*Little Champs, Dundigal/);
  assert.match(PRESCHOOL_RECRUITMENT_MESSAGE,/preschool teaching position at Little Champs, Dundigal/);
  assert.equal(buildPreschoolRecruitmentMailto('other@example.com'),null);
  const page=readFileSync(new URL('../../src/pages/public/schools/PreschoolRecruitmentSection.tsx',import.meta.url),'utf8');
  assert.match(page,/buildPublicWhatsAppUrl\(PRESCHOOL_RECRUITMENT_MESSAGE\)/);
  assert.match(page,/buildPreschoolRecruitmentMailto\(PUBLIC_CONTACT_EMAIL\)/);
  assert.match(page,/data-no-booking-intercept="1"/);
  assert.match(page,/job\.workingDays/);
  assert.match(page,/job\.joining/);
  assert.doesNotMatch(page,/teacherInquiries|firebase|generate_lead|localStorage/);
  assert.match(page,/<PreschoolApplicationForm/);
  const form = readFileSync(new URL('../../src/pages/public/schools/PreschoolApplicationForm.tsx',import.meta.url),'utf8');
  assert.match(form,/submitPreschoolTeacherInquiry/);
  assert.doesNotMatch(form,/teacherInquiries|generate_lead|localStorage/);
});

test('campus recruitment search details and conversion path stay aligned', () => {
  assert.match(PRESCHOOL_JOB_SEO.title,/Hyderabad.*Dundigal/);
  assert.match(PRESCHOOL_JOB_SEO.canonicalPath,/^\/schools\/dundigal\/careers\/preschool-teacher$/);
  const page = readFileSync(new URL('../../src/pages/public/schools/PreschoolRecruitmentSection.tsx',import.meta.url),'utf8');
  assert.match(page,/href="#preschool-apply"/);
  assert.match(page,/id="preschool-apply"/);
});
