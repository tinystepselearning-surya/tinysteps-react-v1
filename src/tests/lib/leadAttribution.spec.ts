// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest';
import { captureLeadAttribution } from '../../lib/leadAttribution';
import { isLeadAttributionPath } from '../../lib/leadAttributionPathPolicy';
import { isUsableFirstSeenAt } from '../../lib/leadAttributionLifetime';
import { buildLeadAttributionEnrichment, buildPublicLeadPayload, getPublicLeadAttribution } from '../../lib/publicLeadForm';

describe('leadAttribution helper', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: '',
    });
  });

  it('persists first-touch landing, referrer, UTM and click ids across later pages', () => {
    window.history.replaceState({}, '', '/blog/example-article?utm_source=google&utm_medium=organic');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://www.google.com/search?q=tiny+steps',
    });

    const firstCapture = captureLeadAttribution();

    expect(firstCapture).toMatchObject({
      landingPage: '/blog/example-article',
      submittedFromPath: '/blog/example-article',
      submittedFromUrl: '/blog/example-article',
      referrer: 'https://www.google.com',
      referrerDomain: 'google.com',
      utmSource: 'google',
      utmMedium: 'organic',
    });
    expect(firstCapture.firstSeenAt).toBeTruthy();
    expect(window.sessionStorage.getItem('ts_landing_page_v1')).toBe('/blog/example-article');
    expect(window.sessionStorage.getItem('ts_public_lead_attribution_v2')).toContain('organic');

    window.history.replaceState({}, '', '/phonics?fbclid=later-fbclid');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://tinystepslearning.com/phonics',
    });

    const secondCapture = captureLeadAttribution();

    window.history.replaceState({}, '', '/book-demo');
    const conversionCapture = captureLeadAttribution();

    expect(secondCapture).toMatchObject({
      landingPage: '/blog/example-article',
      submittedFromPath: '/phonics',
      submittedFromUrl: '/phonics',
      referrer: 'https://www.google.com',
      referrerDomain: 'google.com',
      utmSource: 'google',
      utmMedium: 'organic',
    });
    expect(secondCapture.fbclid).toBeUndefined();
    expect(secondCapture.firstSeenAt).toBe(firstCapture.firstSeenAt);
    expect(conversionCapture).toMatchObject({
      landingPage: '/blog/example-article',
      submittedFromPath: '/book-demo',
      submittedFromUrl: '/book-demo',
      referrer: 'https://www.google.com',
      referrerDomain: 'google.com',
      utmSource: 'google',
      utmMedium: 'organic',
      firstSeenAt: firstCapture.firstSeenAt,
    });
  });

  it.each([
    {
      landingPage: '/reading-classes-for-kids',
      mainConcern: 'Reading speed and word accuracy' as const,
      expectedProgram: 'Reading',
    },
    {
      landingPage: '/grammar',
      mainConcern: 'Grammar while speaking or writing' as const,
      expectedProgram: 'Grammar',
    },
  ])(
    'preserves $landingPage first-touch attribution through /book-demo without expanding the anonymous lead schema',
    ({ landingPage, mainConcern, expectedProgram }) => {
      window.history.replaceState({}, '', `${landingPage}?utm_source=google&utm_medium=organic`);
      Object.defineProperty(document, 'referrer', {
        configurable: true,
        value: 'https://www.google.co.in/search?q=online+classes+for+kids',
      });

      const firstTouch = captureLeadAttribution();
      expect(firstTouch.landingPage).toBe(landingPage);
      expect(firstTouch.utmSource).toBe('google');

      window.history.replaceState({}, '', '/book-demo');
      const bookingAttribution = getPublicLeadAttribution();

      expect(bookingAttribution).toMatchObject({
        landingPage,
        sourcePath: '/book-demo',
        submittedFromPath: '/book-demo',
        referrerDomain: 'google.co.in',
        utm_source: 'google',
        utm_medium: 'organic',
        acquisitionChannel: 'google_organic',
      });

      const payload = buildPublicLeadPayload(
        {
          parentName: 'Test Parent',
          childName: 'Test Child',
          whatsapp: '+919999999999',
          childAge: '7',
          mainConcern,
          classFormatPreference: 'one_to_one',
          urgency: '',
        },
        { source: 'book_demo_page', attribution: bookingAttribution },
      );

      expect(payload).toMatchObject({
        source: 'website',
        sourceDetail: 'book_demo_page',
        sourcePath: '/book-demo',
        programInterest: expectedProgram,
        mainConcern,
        classFormatPreference: 'one_to_one',
      });
      // First touch goes to the guarded server enrichment, not the
      // anonymously writable Firestore create document.
      expect(payload).not.toHaveProperty('landingPage');
      expect(payload).not.toHaveProperty('acquisitionChannel');

      expect(buildLeadAttributionEnrichment(bookingAttribution)).toMatchObject({
        landingPage,
        conversionPage: '/book-demo',
        referrerDomain: 'google.co.in',
        utm_source: 'google',
        utm_medium: 'organic',
      });
    },
  );

  it('ignores same-origin referrers as acquisition sources', () => {
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'http://localhost:3000/phonics',
    });
    window.history.replaceState({}, '', '/book-demo');

    const capture = captureLeadAttribution();

    expect(capture.referrer).toBeUndefined();
    expect(capture.referrerDomain).toBeUndefined();
  });
});

describe('LG-02B session first-party route eligibility', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });

  it.each([
    '/free-letter-sounds-game-for-kids', '/free-sound-listening-game-for-kids',
    '/free-word-building-game-for-kids', '/free-spelling-game-for-kids',
    '/free-sentence-making-game-for-kids', '/free-reading-fluency-game-for-kids',
    '/free-grammar-practice-game-for-kids', '/free-speaking-practice-game-for-kids',
    '/free-letter-tracing-game-for-kids', '/letter-tracing-with-sounds-game',
    '/free-balloon-pop-phonics-game-for-kids', '/free-games/word-meaning-flashcards',
    '/seasonal/christmas-tree', '/games/english-excellence',
  ])('does not collect or persist campaign evidence on play surface %s', path => {
    window.history.replaceState({}, '', path + '?play=1&gclid=synthetic');
    Object.defineProperty(document, 'referrer', { configurable: true, value: 'https://www.google.com/' });
    expect(captureLeadAttribution()).toEqual({ submittedFromPath: path });
    expect(window.sessionStorage.getItem('ts_public_lead_attribution_v2')).toBeNull();
    expect(window.sessionStorage.getItem('ts_landing_page_v1')).toBeNull();
  });

  it.each(['/admin/leads', '/parent/dashboard', '/parents/payments', '/messages',
    '/teacher/dashboard', '/kids/games', '/login', '/unreviewed-route'])(
    'does not collect private or unreviewed paths %s', path => {
      window.history.replaceState({}, '', path + '?utm_source=google');
      expect(captureLeadAttribution()).toEqual({});
      expect(window.sessionStorage.length).toBe(0);
    },
  );

  it('preserves a legitimate parent journey through a play surface without updating storage there', () => {
    window.history.replaceState({}, '', '/parents/reading-at-home?utm_source=google&utm_medium=organic');
    const first = captureLeadAttribution();
    const stored = window.sessionStorage.getItem('ts_public_lead_attribution_v2');
    window.history.replaceState({}, '', '/free-letter-tracing-game-for-kids?gclid=later');
    expect(captureLeadAttribution()).toEqual({ submittedFromPath: '/free-letter-tracing-game-for-kids' });
    expect(window.sessionStorage.getItem('ts_public_lead_attribution_v2')).toBe(stored);
    window.history.replaceState({}, '', '/book-demo');
    expect(getPublicLeadAttribution()).toMatchObject({
      landingPage: '/parents/reading-at-home', sourcePath: '/book-demo',
      firstSeenAt: first.firstSeenAt, acquisitionChannel: 'google_organic',
    });
    expect(getPublicLeadAttribution().gclid).toBeUndefined();
  });

  it('does not import old game-origin acquisition evidence or its legacy landing key', () => {
    window.sessionStorage.setItem('ts_public_lead_attribution_v2', JSON.stringify({
      landingPage: '/free-spelling-game-for-kids', firstSeenAt: new Date().toISOString(), gclid: 'old-game',
    }));
    window.sessionStorage.setItem('ts_landing_page_v1', '/free-spelling-game-for-kids');
    window.history.replaceState({}, '', '/book-demo');
    const next = captureLeadAttribution();
    expect(next.landingPage).toBe('/book-demo');
    expect(next.gclid).toBeUndefined();
  });

  it('keeps reviewed public information routes eligible and rejects malformed paths', () => {
    for (const path of ['/', '/phonics', '/speaking', '/parents/reading-at-home',
      '/resources/phonics', '/blog/example-article', '/courses/advanced-grammar', '/book-demo']) {
      expect(isLeadAttributionPath(path), path).toBe(true);
    }
    for (const path of ['', '//example.invalid', '/phonics?gclid=synthetic',
      '/blog/%2fprivate', '/blog/a#token', '/parents/payments/', '/FREE-SPELLING-GAME-FOR-KIDS/']) {
      expect(isLeadAttributionPath(path), path).toBe(false);
    }
  });
});

describe('LG-02B2A session URL minimisation', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });

  it('retains AI source and explicit campaign evidence but never raw URL parameters', () => {
    window.history.replaceState({}, '', '/phonics?utm_source=chatgpt&utm_medium=referral&token=synthetic-secret');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://chatgpt.com/c/synthetic-private?token=synthetic-secret#fragment',
    });
    const first = captureLeadAttribution();
    expect(first).toMatchObject({
      landingPage: '/phonics', submittedFromUrl: '/phonics', referrer: 'https://chatgpt.com',
      referrerDomain: 'chatgpt.com', utmSource: 'chatgpt', utmMedium: 'referral',
    });
    window.history.replaceState({}, '', '/book-demo?from=blog&token=synthetic-secret');
    const attribution = getPublicLeadAttribution();
    expect(attribution.acquisitionChannel).toBe('chatgpt');
    expect(buildLeadAttributionEnrichment(attribution)).toMatchObject({
      landingPage: '/phonics', conversionPage: '/book-demo', submittedFromUrl: '/book-demo',
      referrer: 'https://chatgpt.com', referrerDomain: 'chatgpt.com',
    });
    const stored = window.sessionStorage.getItem('ts_public_lead_attribution_v2');
    expect(stored).not.toContain('synthetic-secret');
    expect(stored).not.toContain('synthetic-private');
  });

  it('redacts an old session URL while retaining valid first-touch fields', () => {
    const recent = new Date(Date.now() - 86400000).toISOString();
    window.sessionStorage.setItem('ts_public_lead_attribution_v2', JSON.stringify({
      landingPage: '/reading-classes-for-kids', firstSeenAt: recent,
      referrer: 'https://www.google.com/search?q=synthetic-private', referrerDomain: 'google.com',
      submittedFromUrl: '/reading-classes-for-kids?token=synthetic-secret',
      utmSource: 'google', utmMedium: 'cpc', gclid: 'first-click',
    }));
    window.history.replaceState({}, '', '/book-demo?gclid=later');
    const a = getPublicLeadAttribution();
    expect(a).toMatchObject({
      landingPage: '/reading-classes-for-kids', firstSeenAt: recent,
      referrer: 'https://www.google.com', submittedFromUrl: '/book-demo',
      gclid: 'first-click', acquisitionChannel: 'google_ads',
    });
    expect(window.sessionStorage.getItem('ts_public_lead_attribution_v2')).not.toContain('synthetic-private');
    expect(window.sessionStorage.getItem('ts_public_lead_attribution_v2')).not.toContain('synthetic-secret');
  });

  it.each(['javascript:alert(1)', 'file:///synthetic-private', 'not-a-url'])(
    'ignores non-web or malformed referrer %s', referrer => {
      window.history.replaceState({}, '', '/phonics');
      Object.defineProperty(document, 'referrer', { configurable: true, value: referrer });
      const a = captureLeadAttribution();
      expect(a.referrer).toBeUndefined();
      expect(a.referrerDomain).toBeUndefined();
    },
  );

  it('removes referrer credentials, path, query and fragment without losing the source host', () => {
    window.history.replaceState({}, '', '/phonics');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://synthetic-user:synthetic-password@www.google.co.in/search?q=private#fragment',
    });
    expect(captureLeadAttribution()).toMatchObject({
      referrer: 'https://www.google.co.in', referrerDomain: 'google.co.in',
    });
  });
});

describe('LG-02B2B coherent session lifetime and compatibility mirror', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/grammar?utm_source=bing&utm_medium=organic');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });

  it('never treats an orphaned legacy landing key as a full first-touch observation', () => {
    window.sessionStorage.setItem('ts_landing_page_v1', '/phonics');
    const next = captureLeadAttribution();
    expect(next).toMatchObject({
      landingPage: '/grammar', utmSource: 'bing', utmMedium: 'organic',
    });
    expect(window.sessionStorage.getItem('ts_landing_page_v1')).toBe('/grammar');
  });

  it.each(['2099-01-01T00:00:00.000Z', '2026-11-01', '1', 'invalid'])(
    'rejects invalid observation and does not reconstruct it from the mirror: %s', firstSeenAt => {
      window.sessionStorage.setItem('ts_landing_page_v1', '/phonics');
      window.sessionStorage.setItem('ts_public_lead_attribution_v2', JSON.stringify({
        landingPage: '/phonics', firstSeenAt, gclid: 'invalid-observation',
      }));
      const next = captureLeadAttribution();
      expect(next).toMatchObject({
        landingPage: '/grammar', utmSource: 'bing', utmMedium: 'organic',
      });
      expect(next.gclid).toBeUndefined();
      expect(next.firstSeenAt).not.toBe(firstSeenAt);
    },
  );

  it('prefers a complete valid observation over an inconsistent legacy mirror', () => {
    const firstSeenAt = new Date(Date.now() - 86400000).toISOString();
    window.sessionStorage.setItem('ts_landing_page_v1', '/speaking');
    window.sessionStorage.setItem('ts_public_lead_attribution_v2', JSON.stringify({
      landingPage: '/phonics', firstSeenAt, utmSource: 'google',
    }));
    expect(captureLeadAttribution()).toMatchObject({
      landingPage: '/phonics', firstSeenAt, utmSource: 'google',
    });
    expect(window.sessionStorage.getItem('ts_landing_page_v1')).toBe('/phonics');
  });

  it('validates exact generated UTC timestamp and rejects future time relative to an explicit clock', () => {
    const now = Date.parse('2026-12-03T00:00:00.000Z');
    expect(isUsableFirstSeenAt('2026-12-03T00:00:00.000Z', now)).toBe(true);
    expect(isUsableFirstSeenAt('2026-12-02T23:59:59.999Z', now)).toBe(true);
    expect(isUsableFirstSeenAt('2026-12-03T00:00:00.001Z', now)).toBe(false);
    expect(isUsableFirstSeenAt('2026-12-03', now)).toBe(false);
    expect(isUsableFirstSeenAt(null, now)).toBe(false);
    expect(isUsableFirstSeenAt('2026-12-03T00:00:00.000Z', NaN)).toBe(false);
  });
});

describe('L1-04 bounded session acquisition evidence', () => {
  it('drops expired campaign and document referrer without replaying them as a fresh visit', () => {
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/book-demo?gclid=stale-document');
    Object.defineProperty(document, 'referrer', { configurable: true, value: 'https://google.com/search?q=old' });
    window.sessionStorage.setItem('ts_public_lead_attribution_v2', JSON.stringify({
      landingPage: '/phonics', firstSeenAt: new Date(Date.now() - 29 * 86400000).toISOString(), gclid: 'expired',
    }));
    const next = captureLeadAttribution();
    expect(next.landingPage).toBe('/book-demo');
    expect(next.gclid).toBeUndefined();
    expect(next.referrer).toBeUndefined();
    expect(next.sourceEvidence).toBe('expired');
    const form = getPublicLeadAttribution();
    expect(form.acquisitionChannel).toBe('unknown');
    expect(buildLeadAttributionEnrichment(form).sourceEvidence).toBe('expired');
    const stored = JSON.parse(window.sessionStorage.getItem('ts_public_lead_attribution_v2')!);
    expect(stored).toMatchObject({ landingPage: '/book-demo', sourceEvidence: 'expired' });
    for (const field of ['gclid', 'fbclid', 'msclkid', 'utmSource', 'utmMedium', 'utmCampaign', 'utmTerm', 'utmContent', 'referrer', 'referrerDomain']) {
      expect(stored).not.toHaveProperty(field);
    }
    expect(JSON.stringify(stored)).not.toContain('stale-document');
    expect(JSON.stringify(stored)).not.toContain('https://google.com');
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });
});

it('L3-03 drops obvious contact-like campaign values before persistence and submission', () => {
  window.sessionStorage.clear();
  window.history.replaceState({}, '', '/book-demo?utm_source=google&utm_term=private%40example.org&utm_campaign=12345678901&gclid=bad%20id');
  const attribution = getPublicLeadAttribution();
  expect(attribution.utm_source).toBe('google');
  expect(attribution.utm_term).toBeUndefined();
  expect(attribution.utm_campaign).toBeUndefined();
  expect(attribution.gclid).toBeUndefined();
  window.sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});
