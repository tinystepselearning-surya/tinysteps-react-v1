// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  preference: 'undecided' as 'undecided' | 'granted' | 'denied' | 'automatic',
  listeners: new Set<() => void>(),
  trackEvent: vi.fn(),
  capturePublicAttribution: vi.fn(),
}));
vi.mock('../../lib/analytics', () => ({
  getAnalyticsPreference: () => mocks.preference,
  isAnalyticsPreferenceSurface: () => true,
  subscribeAnalyticsPreference: (listener: () => void) => {
    mocks.listeners.add(listener);
    return () => { mocks.listeners.delete(listener); };
  },
  trackEvent: mocks.trackEvent,
}));
vi.mock('../../lib/leadAttribution', () => ({
  captureLeadAttribution: mocks.capturePublicAttribution,
}));
import ConversionTracker from '../../components/common/ConversionTracker';
import { buildLeadAttributionPayload, captureLeadAttribution } from '../../lib/conversionTracking';

function choose(preference: typeof mocks.preference) {
  act(() => {
    mocks.preference = preference;
    for (const listener of mocks.listeners) listener();
  });
}
function count(event: string) {
  return mocks.trackEvent.mock.calls.filter(([name]) => name === event).length;
}

describe('commercial tracker consent transition', () => {
  beforeEach(() => {
    mocks.preference = 'undecided';
    mocks.trackEvent.mockClear();
    mocks.capturePublicAttribution.mockClear();
    window.localStorage.clear();
  });
  afterEach(cleanup);

  it('preserves first-party attribution, measures the current landing on opt-in and stops on withdrawal', () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={['/pricing']}>
        <ConversionTracker />
        <a href="/book-demo" onClick={event => event.preventDefault()}>Book free assessment</a>
      </MemoryRouter>,
    );
    expect(mocks.capturePublicAttribution).toHaveBeenCalled();
    expect(window.localStorage.getItem('ts_lead_attribution_v1')).not.toBeNull();
    expect(mocks.trackEvent).not.toHaveBeenCalled();
    fireEvent.click(getByText('Book free assessment'));
    expect(mocks.trackEvent).not.toHaveBeenCalled();
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(1);
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(1);
    fireEvent.click(getByText('Book free assessment'));
    expect(count('book_assessment_click')).toBe(1);
    choose('denied');
    fireEvent.click(getByText('Book free assessment'));
    expect(count('book_assessment_click')).toBe(1);
    choose('granted');
    expect(count('funnel_landing_page_view')).toBe(2);
  });

  it('measures a new eligible landing under automatic measurement', () => {
    mocks.preference = 'automatic';
    render(<MemoryRouter initialEntries={['/pricing']}><ConversionTracker /></MemoryRouter>);
    expect(count('funnel_landing_page_view')).toBe(1);
    expect(mocks.capturePublicAttribution).toHaveBeenCalled();
  });

  it('measures the current resource after consent instead of deduping a suppressed view', () => {
    render(<MemoryRouter initialEntries={['/resources/phonics']}><ConversionTracker /></MemoryRouter>);
    expect(count('resource_page_view')).toBe(0);
    choose('granted');
    expect(count('resource_page_view')).toBe(1);
    choose('granted');
    expect(count('resource_page_view')).toBe(1);
  });
});

describe('LG-02A coherent legacy first-touch attribution', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => {
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
  });

  it.each([
    ['/phonics?utm_source=google&utm_medium=organic', '/grammar?utm_source=google&utm_medium=cpc&gclid=later-google'],
    ['/speaking?utm_source=chatgpt', '/pricing?utm_source=bing&utm_medium=cpc&msclkid=later-bing'],
    ['/grammar', '/phonics?utm_source=facebook&fbclid=later-meta'],
    ['/phonics?utm_source=google&utm_medium=cpc&gclid=first-google', '/speaking?utm_source=chatgpt'],
  ])('preserves the complete first observation from %s despite later %s', (firstPath, laterPath) => {
    window.history.replaceState({}, '', firstPath);
    const first = captureLeadAttribution();
    expect(first).not.toBeNull();
    const serialized = window.localStorage.getItem('ts_lead_attribution_v1');
    expect(serialized).not.toBeNull();

    window.history.replaceState({}, '', laterPath);
    expect(captureLeadAttribution()).toEqual(first);
    expect(window.localStorage.getItem('ts_lead_attribution_v1')).toBe(serialized);

    window.history.replaceState({}, '', '/book-demo');
    expect(buildLeadAttributionPayload().attribution).toEqual({
      ...first,
      conversionPage: '/book-demo',
    });
  });

  it('retains all present campaign fields captured during the first observation', () => {
    window.history.replaceState({}, '', '/phonics?utm_source=google&utm_medium=cpc&utm_campaign=first&gclid=first-click');
    const first = captureLeadAttribution();
    expect(first).toMatchObject({
      landingPage: '/phonics', utmSource: 'google', utmMedium: 'cpc',
      utmCampaign: 'first', gclid: 'first-click',
    });
    window.history.replaceState({}, '', '/book-demo?utm_campaign=later&msclkid=later');
    expect(buildLeadAttributionPayload().attribution).toMatchObject({
      landingPage: '/phonics', conversionPage: '/book-demo',
      utmCampaign: 'first', gclid: 'first-click',
    });
    expect(buildLeadAttributionPayload().attribution?.msclkid).toBeUndefined();
  });

  it.each(['null', '[]', '{}', '{invalid', '{"landingPage":"/phonics","firstSeenAt":"invalid","gclid":"stale"}'])(
    'recovers from malformed storage without carrying forward incomplete evidence: %s',
    (stored) => {
      window.localStorage.setItem('ts_lead_attribution_v1', stored);
      window.history.replaceState({}, '', '/grammar?utm_source=bing&utm_medium=organic');
      const recovered = captureLeadAttribution();
      expect(recovered).toMatchObject({
        landingPage: '/grammar', utmSource: 'bing', utmMedium: 'organic',
      });
      expect(recovered?.gclid).toBeUndefined();
      expect(Number.isFinite(Date.parse(recovered!.firstSeenAt))).toBe(true);
    },
  );
});

describe('LG-02B first-party capture boundaries', () => {
  beforeEach(() => {
    mocks.preference = 'undecided';
    mocks.capturePublicAttribution.mockClear();
    mocks.trackEvent.mockClear();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
  });

  it.each(['/admin/leads', '/parent/dashboard', '/parents/payments', '/messages',
    '/learning-partner/dashboard', '/login', '/free-letter-tracing-game-for-kids',
    '/free-spelling-game-for-kids', '/games/english-excellence', '/unreviewed-route'])(
    'does not capture from excluded router or direct browser surface %s', (path) => {
      window.history.replaceState({}, '', path + '?gclid=synthetic');
      render(<MemoryRouter initialEntries={[path]}><ConversionTracker /></MemoryRouter>);
      expect(mocks.capturePublicAttribution).not.toHaveBeenCalled();
      expect(captureLeadAttribution('/phonics')).toBeNull();
      expect(window.localStorage.getItem('ts_lead_attribution_v1')).toBeNull();
      expect(mocks.trackEvent).not.toHaveBeenCalled();
    },
  );

  it('captures eligible public parent guidance even without optional analytics consent', () => {
    window.history.replaceState({}, '', '/parents/reading-at-home?utm_source=google&utm_medium=organic');
    render(<MemoryRouter initialEntries={['/parents/reading-at-home']}><ConversionTracker /></MemoryRouter>);
    expect(mocks.capturePublicAttribution).toHaveBeenCalled();
    expect(captureLeadAttribution()).toMatchObject({
      landingPage: '/parents/reading-at-home', utmSource: 'google', utmMedium: 'organic',
    });
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });

  it('leaves valid legacy evidence unchanged across excluded activity and return to enquiry', () => {
    window.history.replaceState({}, '', '/phonics?utm_source=google');
    const first = captureLeadAttribution();
    const raw = window.localStorage.getItem('ts_lead_attribution_v1');
    window.history.replaceState({}, '', '/free-letter-tracing-game-for-kids?gclid=later');
    expect(captureLeadAttribution()).toBeNull();
    expect(window.localStorage.getItem('ts_lead_attribution_v1')).toBe(raw);
    window.history.replaceState({}, '', '/book-demo');
    expect(captureLeadAttribution()).toEqual(first);
  });

  it('does not reuse a stored first-touch record originating on an excluded surface', () => {
    window.localStorage.setItem('ts_lead_attribution_v1', JSON.stringify({
      landingPage: '/free-letter-tracing-game-for-kids', firstSeenAt: new Date().toISOString(), gclid: 'old-game',
    }));
    window.history.replaceState({}, '', '/book-demo');
    expect(captureLeadAttribution()).toMatchObject({ landingPage: '/book-demo' });
    expect(captureLeadAttribution()?.gclid).toBeUndefined();
  });
});

describe('LG-02B2A legacy URL minimisation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/phonics?utm_source=google&utm_medium=organic');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });
  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });

  it('captures only the external origin and retains explicit campaign fields', () => {
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://www.google.com/search?q=synthetic-private#fragment',
    });
    const first = captureLeadAttribution();
    expect(first).toMatchObject({
      referrer: 'https://www.google.com', referrerDomain: 'www.google.com',
      utmSource: 'google', utmMedium: 'organic',
    });
    expect(window.localStorage.getItem('ts_lead_attribution_v1')).not.toContain('synthetic-private');
  });

  it('redacts a legacy browser referrer without changing first-touch campaign or timestamp', () => {
    const existing = {
      landingPage: '/phonics', firstSeenAt: new Date(Date.now() - 86400000).toISOString(),
      referrer: 'https://chatgpt.com/c/synthetic-private?token=synthetic#fragment',
      referrerDomain: 'chatgpt.com', utmSource: 'chatgpt',
    };
    window.localStorage.setItem('ts_lead_attribution_v1', JSON.stringify(existing));
    window.history.replaceState({}, '', '/book-demo?gclid=later');
    const minimized = { ...existing, referrer: 'https://chatgpt.com' };
    expect(buildLeadAttributionPayload().attribution).toMatchObject({
      ...minimized, conversionPage: '/book-demo',
    });
    expect(JSON.parse(window.localStorage.getItem('ts_lead_attribution_v1')!)).toEqual(minimized);
    expect(captureLeadAttribution()?.gclid).toBeUndefined();
  });
});

describe('LG-02B2B legacy observation lifetime integrity', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/grammar?utm_source=bing&utm_medium=organic');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });
  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it.each(['2099-01-01T00:00:00.000Z', '2026-11-01', '1', 'invalid'])(
    'does not reuse a noncanonical or future first-touch timestamp: %s', firstSeenAt => {
      window.localStorage.setItem('ts_lead_attribution_v1', JSON.stringify({
        landingPage: '/phonics', firstSeenAt, gclid: 'invalid-observation',
      }));
      const next = captureLeadAttribution();
      expect(next).toMatchObject({
        landingPage: '/grammar', utmSource: 'bing', utmMedium: 'organic',
      });
      expect(next?.gclid).toBeUndefined();
      expect(next?.firstSeenAt).not.toBe(firstSeenAt);
    },
  );

  it('does not renew a valid first-touch timestamp on a subsequent visit', () => {
    const original = new Date(Date.now() - 86400000).toISOString();
    window.localStorage.setItem('ts_lead_attribution_v1', JSON.stringify({
      landingPage: '/phonics', firstSeenAt: original, utmSource: 'google',
    }));
    expect(captureLeadAttribution()).toMatchObject({
      landingPage: '/phonics', firstSeenAt: original, utmSource: 'google',
    });
  });
});

describe('L1-04 bounded persistent acquisition evidence', () => {
  it('replaces expired evidence with path-only observation without replaying campaign or referrer', () => {
    window.localStorage.clear();
    window.history.replaceState({}, '', '/book-demo?gclid=stale-document');
    Object.defineProperty(document, 'referrer', { configurable: true, value: 'https://google.com/search?q=old' });
    window.localStorage.setItem('ts_lead_attribution_v1', JSON.stringify({
      landingPage: '/phonics', firstSeenAt: new Date(Date.now() - 29 * 86400000).toISOString(), gclid: 'expired',
    }));
    const next = captureLeadAttribution();
    expect(next?.landingPage).toBe('/book-demo');
    expect(next?.gclid).toBeUndefined();
    expect(next?.referrer).toBeUndefined();
    const stored = JSON.parse(window.localStorage.getItem('ts_lead_attribution_v1')!);
    expect(stored).toMatchObject({ landingPage: '/book-demo', sourceEvidence: 'expired' });
    for (const field of ['gclid', 'fbclid', 'msclkid', 'utmSource', 'utmMedium', 'utmCampaign', 'utmTerm', 'utmContent', 'referrer', 'referrerDomain']) {
      expect(stored).not.toHaveProperty(field);
    }
    expect(JSON.stringify(stored)).not.toContain('stale-document');
    expect(JSON.stringify(stored)).not.toContain('https://google.com');
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
  });
});
