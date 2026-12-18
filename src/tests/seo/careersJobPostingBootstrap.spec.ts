import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(__dirname, '../../..');
const read = (relativePath: string) => fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');

describe('preschool recruitment open, online recruitment closed', () => {
  it('keeps JobPosting off the general Careers page and uses the dedicated vacancy page', () => {
    const indexHtml = read('index.html');
    const careersSource = read('src/pages/public/CareersPage.tsx');
    expect(indexHtml).not.toContain("if (pathname !== '/careers') return;");
    expect(indexHtml).not.toContain("'@type': 'JobPosting'");
    expect(indexHtml).not.toContain('2026-12-31T23:59:59+05:30');
    expect(careersSource).not.toContain("'@type': 'JobPosting'");
    expect(careersSource).not.toContain('directApply: true');
    expect(careersSource).not.toContain('2026-12-31T23:59:59+05:30');
    expect(careersSource).toContain('jsonLd: [faqSchema, breadcrumbSchema]');
  });

  it('publishes one canonical campus vacancy and redirects the previous URL', () => {
    const routes = read('src/lib/publicRouteManifest.js');
    const hosting = JSON.parse(read('firebase.json'));
    expect(routes).toContain("route('/schools/dundigal/careers/preschool-teacher', 'static')");
    expect(routes).not.toContain("route('/careers/preschool-teacher-dundigal', 'static')");
    expect(hosting.hosting.redirects).toContainEqual({source:'/careers/preschool-teacher-dundigal', destination:'/schools/dundigal/careers/preschool-teacher', type:301});
    expect(read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx')).toContain("label: 'Careers'");
  });

  it('preserves the closed online cycle and restricts new recruitment to preschool', () => {
    const careersSource = read('src/pages/public/CareersPage.tsx');
    const headerSource = read('src/components/common/Header.tsx');
    const seoRegistry = read('src/lib/routeSeoRegistry.js');
    const rules = read('firestore.rules');
    expect(careersSource).toContain('11 October 2026');
    expect(careersSource).toContain('Teacher Recruitment Closed');
    expect(careersSource).not.toContain('CareerApplicationForm');
    expect(careersSource).not.toContain("',,");
    expect(careersSource).not.toMatch(/question: '[^\n]+'\s*\n\s*answer:/);
    expect(careersSource).toContain('id="apply"');
    expect(careersSource).not.toContain('wa.me/');
    expect(careersSource).not.toContain("collection(db, 'teacherInquiries')");
    expect(headerSource).not.toContain('disabled={isCareersPage}');
    expect(headerSource).toContain('Preschool Careers');
    expect(headerSource).toContain("document.getElementById('preschool-openings')");
    expect(seoRegistry).toContain("'/careers': CAREERS_SEO");
    expect(careersSource).toContain('<PreschoolRecruitmentSection />');
    const preschool = read('src/pages/public/schools/PreschoolRecruitmentSection.tsx');
    const recruitment = read('src/lib/preschoolRecruitment.js');
    expect(preschool).toContain('buildPreschoolRecruitmentMailto(PUBLIC_CONTACT_EMAIL)');
    expect(preschool).toContain('buildPublicWhatsAppUrl(PRESCHOOL_RECRUITMENT_MESSAGE)');
    expect(preschool).toContain('job.monthlySalaryINR');
    expect(preschool).toContain('job.workingHours');
    expect(preschool).toContain('job.vacancyCount');
    expect(preschool).toContain('PRESCHOOL_QUALITIES.map');
    expect(recruitment).toContain('PRESCHOOL_RECRUITMENT.qualification');
    expect(preschool).toContain('<PreschoolApplicationForm');
    const form = read('src/pages/public/schools/PreschoolApplicationForm.tsx');
    expect(form).toContain("'submitPreschoolTeacherInquiry'");
    expect(form).not.toContain("collection(db, 'teacherInquiries')");
    expect(read('src/pages/public/PreschoolTeacherJobPage.tsx')).toContain('buildPreschoolJobSchema()');
    const jobPage = read('src/pages/public/PreschoolTeacherJobPage.tsx');
    expect(jobPage).toContain('getSchoolPreview(PRESCHOOL_RECRUITMENT.campusSlug)');
    expect(jobPage).toContain('showMap && campus.mapsEmbedUrl');
    expect(jobPage).toContain('href={campus.mapsShareUrl}');
    expect(jobPage).toContain('loading="lazy"');
    expect(preschool).not.toContain("'@type': 'JobPosting'");
    expect(preschool).not.toContain('teacherInquiries');
    expect(recruitment).toContain("status: 'open'");
    expect(recruitment).toContain("category: 'pre-primary-teaching'");
    expect(recruitment).toContain('Online English teacher recruitment remains closed');
    const teacherBlock = rules.split('match /teacherInquiries/{inquiryId} {')[1]?.split('}')[0] || '';
    expect(teacherBlock).toContain('allow create: if isAdmin();');
    expect(teacherBlock).toContain('allow read, update, delete: if isAdmin();');
    expect(teacherBlock).not.toContain('request.resource.data');
    expect(careersSource).not.toContain('current incentive plan');
  });
});
