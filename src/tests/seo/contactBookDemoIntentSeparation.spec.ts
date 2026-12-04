import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = process.cwd();
const read = (relativePath: string) => fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');

const contact = read('src/pages/ContactPage.tsx');
const bookDemo = read('src/pages/public/BookDemoPage.tsx');
const header = read('src/components/common/Header.tsx');
const registry = read('src/lib/routeSeoRegistry.js');

describe('Contact and book-demo intent separation', () => {
  it('keeps /contact focused on support rather than duplicating the assessment form', () => {
    expect(contact).toContain("getRouteConfig('/contact')");
    expect(contact).toContain('How Can We Help?');
    expect(contact).toContain('Admissions & New Enrolments');
    expect(contact).toContain('Existing Parent Support');
    expect(contact).toContain('School Partnerships');
    expect(contact).toContain('Contact & Support FAQs');
    expect(contact).toContain('to="/book-demo"');
    expect(contact).toContain('data-no-booking-intercept="1"');
    expect(contact).toContain('Book Free 35-Minute Demo Assessment');
    expect(contact).not.toContain('Book Free Demo Assessment');

    expect(contact).not.toContain('PublicAssessmentForm');
    expect(contact).not.toContain('BookAssessmentForm');
    expect(contact).not.toContain('TestimonialSnippets');
  });

  it('keeps /book-demo focused on assessment conversion and parent decision support', () => {
    expect(bookDemo).toContain('PublicAssessmentForm');
    expect(bookDemo).toContain('Book a Free {FREE_DEMO_DURATION_MINUTES}-Minute 1:1 English Assessment');
    expect(bookDemo).toContain('One free session per child');
    expect(bookDemo).toContain('What Happens in the Demo Assessment?');
    expect(bookDemo).toContain('What Will You Understand After the Assessment?');
    expect(bookDemo).toContain('Before You Enrol');
    expect(bookDemo).toContain('Watch Class Samples');
    expect(bookDemo).toContain('to="/class-samples"');
  });

  it('makes the global book-demo CTA scroll to the form instead of opening a suppressed modal', () => {
    expect(header).toContain("if (location.pathname === '/book-demo')");
    expect(header).toContain("document.getElementById('assessment-form')");
    expect(header).toContain('window.scrollTo({');
  });

  it('gives the two indexable routes distinct build-time metadata', () => {
    expect(registry).toContain("title: 'Contact Tiny Steps Learning | Admissions & Parent Support'");
    expect(registry).toContain("title: 'Free 35-Minute 1:1 English Assessment | Tiny Steps'");
    expect(registry).toContain("canonicalPath: '/contact'");
    expect(registry).toContain("canonicalPath: '/book-demo'");
  });
});

describe('LG-05A mobile assessment access', () => {
  const groupBranch = bookDemo.slice(bookDemo.indexOf('  if (groupTrack) {'), bookDemo.indexOf('  return (\n    <div className="min-h-screen overflow-x-clip'));
  const individualBranch = bookDemo.slice(bookDemo.indexOf('  return (\n    <div className="min-h-screen overflow-x-clip'));

  it('provides a direct group enquiry jump after the batch-matching caveat', () => {
    expect(groupBranch).toContain('Continue to Group Enquiry');
    expect(groupBranch).toContain('href="#assessment-form"');
    expect(groupBranch.indexOf('Registering interest does not confirm a place')).toBeLessThan(groupBranch.indexOf('Continue to Group Enquiry'));
    expect(groupBranch).toContain('preferredFormat="small_group"');
    expect(groupBranch).toContain('preferredMainConcern={groupMainConcern}');
    expect(groupBranch).toContain('source={`group_${groupTrack}_page`}');
    expect(groupBranch).toContain('id="assessment-form" tabIndex={-1} className="min-w-0 scroll-mt-28"');
  });

  it('preserves one-to-one assessment access and class-sample evidence', () => {
    expect(individualBranch).toContain('href="#assessment-form"');
    expect(individualBranch).toContain('min-h-[48px] w-full');
    expect(individualBranch).toContain('id="assessment-form" tabIndex={-1} className="min-w-0 scroll-mt-28 lg:py-2"');
    expect(individualBranch).toContain('to="/class-samples"');
    expect(individualBranch).toContain('source={assessmentSource}');
    expect(individualBranch).toContain('onMeasuredSuccess={blogDemoContext ? () => trackBlogDemoSubmit(blogDemoContext) : undefined}');
  });

  it('keeps exactly one form per rendered branch without duplicating conversion controls', () => {
    for (const branch of [groupBranch, individualBranch]) {
      expect(branch.match(/<PublicAssessmentForm\b/g)).toHaveLength(1);
      expect(branch.match(/id="assessment-form"/g)).toHaveLength(1);
      expect(branch).toContain('scroll-mt-28');
    }
    expect(bookDemo).not.toContain('autoFocusFirstField');
  });
});

describe('CR-07 decision support without competing form exits', () => {
  const formStart = bookDemo.indexOf('source={assessmentSource}');
  const formEnd = bookDemo.indexOf('</section>', formStart);
  const formArea = bookDemo.slice(formStart, formEnd);
  const evidenceStart = bookDemo.indexOf('aria-labelledby="decision-heading"');
  const evidenceEnd = bookDemo.indexOf('</section>', evidenceStart);
  const evidence = bookDemo.slice(evidenceStart, evidenceEnd);
  it('moves existing team and parent feedback access to the lower decision support section', () => {
    expect(formStart).toBeGreaterThan(0);
    expect(formEnd).toBeGreaterThan(formStart);
    expect(evidenceStart).toBeGreaterThan(formEnd);
    expect(evidenceEnd).toBeGreaterThan(evidenceStart);
    for (const route of ['/team', '/testimonials', '/pricing']) {
      expect(formArea).not.toContain('to="' + route + '"');
      expect(evidence.match(new RegExp('to="' + route + '"', 'g'))).toHaveLength(1);
      expect(registry).toContain("canonicalPath: '" + route + "'");
    }
    expect(evidence).toContain('Parent feedback reflects individual experiences; learning progress varies.');
    expect(bookDemo).not.toContain('<nav aria-label="Before requesting an assessment"');
  });
  it('preserves existing samples, curriculum, no-commitment offer and group enquiry caveat', () => {
    expect(evidence).toContain('to="/class-samples"');
    expect(evidence).toContain('to="/curriculum"');
    expect(bookDemo).toContain('helperText="No enrolment commitment"');
    expect(bookDemo).toContain('Registering interest does not confirm a place or an immediate group demo.');
    expect(bookDemo.indexOf('  return (\n    <div className="min-h-screen overflow-x-clip')).toBeLessThan(evidenceStart);
  });
});
