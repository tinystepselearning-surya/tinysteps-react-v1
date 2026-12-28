import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(__dirname, '../../..');
const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
const analyticsSource = fs.readFileSync(path.join(repoRoot, 'src/lib/analytics.ts'), 'utf8');

async function getPolicy() {
  // @ts-expect-error Node build policy is an intentionally untyped .mjs module.
  return import('../../../scripts/clarity-route-policy.mjs') as Promise<{
    isClarityAllowedPath: (pathname: string) => boolean;
  }>;
}

describe('Microsoft Clarity route policy', () => {
  it('allows public routes from the authoritative public route policy', async () => {
    const { isClarityAllowedPath } = await getPolicy();
    for (const route of [
      '/',
      '/free-english-games-for-kids',
      '/free-games/word-meaning-flashcards',
      '/games/english-excellence',
      '/online-phonics-reading-classes',
      '/resources/grammar/a-an-articles-for-kids',
      '/phonics/age-3',
      '/phonics/age-4',
      '/phonics/age-5',
      '/phonics/age-6',
      '/group-phonics-classes-for-kids',
      '/group-grammar-classes-for-kids',
      '/group-public-speaking-classes-for-kids',
      '/blog/what-is-phonics-for-kids',
      '/courses/phonics-foundation',
      '/curriculum',
      '/pricing',
      '/contact',
      '/class-samples',
      '/schools', '/schools/our-approach', '/schools/curriculum', '/schools/dundigal', '/schools/dundigal/pre-primary', '/schools/dundigal/daycare', '/schools/dundigal/curriculum', '/schools/dundigal/admissions', '/schools/dundigal/contact',
    ]) {
      expect(isClarityAllowedPath(route), route).toBe(true);
    }
  });

  it('blocks private, auth, payment-sensitive and unknown routes', async () => {
    const { isClarityAllowedPath } = await getPolicy();
    for (const route of [
      '/admin',
      '/surya/analytics',
      '/Surya/login',
      '/teacher/teacher-1/students',
      '/parent/profile', '/parent/school',
      '/parents/payments',
      '/kids/games/phonics',
      '/student/dashboard',
      '/login',
      '/signup',
      '/auth/callback',
      '/messages/thread-1',
      '/learning-partner/dashboard',
      '/unauthorized',
      '/dev/comet-courier',
      '/future-protected-area',
      '/school/owned', '/school/owned/login', '/schools/dundigal/private', '/schools/unpublished-campus', '/school-preview/dundigal',
      '/phonics/age-7',
      '/group-unknown-class-for-kids',
    ]) {
      expect(isClarityAllowedPath(route), route).toBe(false);
    }
  });

  it('keeps Clarity paused until a separately verified replay isolation boundary exists', () => {
    expect(indexHtml).not.toContain('www.clarity.ms/tag/');
    expect(indexHtml).not.toContain('Microsoft Clarity: public routes only');
    expect(analyticsSource).not.toMatch(/clarity\.ms\/tag\//);
    expect(analyticsSource).not.toMatch(/\bloadClarity\s*\(/);
    expect(analyticsSource).toContain("script.async = true");
    expect(analyticsSource).toContain('loadScript();');
    expect(analyticsSource).toContain('isPublicAnalyticsPath');
    expect(analyticsSource).not.toContain('clarity("set"');
  });
});
