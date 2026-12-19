// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('web analytics privacy', () => {
  const gtag = vi.fn();
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubEnv('PROD', true);
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/pricing?utm_source=school-fair&utm_campaign=family%40example.test&kidId=fixture-child#auth-fixture'));
    window.localStorage.setItem('ts.analytics.preference.v1', 'granted');
    gtag.mockClear();
    vi.stubGlobal('gtag', gtag);
    vi.stubGlobal('dataLayer', []);
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://tinystepslearning.com/parent/profile?token=fixture');
  });

  afterEach(async () => {
    window.localStorage.removeItem('ts.analytics.preference.v1');
    // Cancel the pending interaction/idle work using the actual route gate.
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/parent/profile'));
    const { syncAnalyticsRoute } = await import('../../lib/analytics');
    syncAnalyticsRoute('/parent/profile');
    document.getElementById('ga4-script')?.remove();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('removes identifying fields from the actual Google tag invocation', async () => {
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('generate_lead', {
      submission_id: 'fixture-lead', documentId: 'fixture-record', kid_id: 'fixture-child',
      ChildName: 'Fixture Name', childAge: 7, mainConcern: 'private description',
      notes: 'private text', contact: 'fixture@invalid.test', recipient: '+91 98765 43210',
      extras: { kidId: 'nested-fixture' }, url: 'https://wa.me/example?text=fixture',
      utm_medium: 'referral', utm_campaign: 'fixture@invalid.test', utm_term: 'private text',
      sourcePath: '/pricing?token=fixture', destination_path: '/parent/profile?uid=fixture',
      page_location: 'https://other.test/?token=fixture',
      form_name: 'public_assessment_form', lead_type: 'parent_assessment_request', value: 1,
    });

    expect(gtag).toHaveBeenLastCalledWith('event', 'generate_lead', expect.objectContaining({
      form_name: 'public_assessment_form', lead_type: 'parent_assessment_request', value: 1,
      utm_medium: 'referral', sourcePath: '/pricing',
      page_location: 'https://tinystepslearning.com/pricing?utm_source=school-fair',
      page_referrer: 'https://tinystepslearning.com/',
    }));
    const [, , params] = gtag.mock.lastCall!;
    for (const key of [
      'submission_id', 'documentId', 'kid_id', 'ChildName', 'childAge', 'mainConcern',
      'notes', 'contact', 'recipient', 'extras', 'url', 'utm_campaign', 'utm_term', 'destination_path',
    ]) {
      expect(params).not.toHaveProperty(key);
    }
    expect(JSON.stringify(params)).not.toMatch(/fixture|private/i);
  });

  it('delivers the dedicated school conversion through the existing tag with fixed vocabulary and no PII', async () => {
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/schools/dundigal/admissions?childName=fixture&phone=9876543210'));
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('school_enquiry_submitted', {
      category:'owned_school', item_id:'dundigal', item_type:'k1', intent:'campus-visit',
      parentName:'Fixture Parent', childName:'Fixture Child', phone:'9876543210',
      enquiryId:'fixture-enquiry', requestId:'fixture-request', sourcePath:'/schools/dundigal/admissions',
    });
    expect(gtag).toHaveBeenLastCalledWith('event','school_enquiry_submitted',expect.objectContaining({
      category:'owned_school', item_id:'dundigal', item_type:'k1', intent:'campus-visit',
      sourcePath:'/schools/dundigal/admissions', page_location:'https://tinystepslearning.com/schools/dundigal/admissions',
      send_to:'G-5RMQVF1HGD',
    }));
    const params=gtag.mock.lastCall![2];
    expect(JSON.stringify(params)).not.toMatch(/fixture|9876543210/i);
    trackEvent('school_enquiry_submitted',{category:'Fixture Name',item_id:'Fixture Name',item_type:'Fixture Name',intent:'Fixture Name'});
    const invalid=gtag.mock.lastCall![2];
    for(const key of ['category','item_id','item_type','intent'])expect(invalid).not.toHaveProperty(key);
  });

  it('restricts preschool application events to recruitment routes and ignores all caller parameters', async () => {
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/schools/dundigal/careers/preschool-teacher?name=PrivateCandidate&phone=9876543210'));
    const { trackEvent } = await import('../../lib/analytics');
    for (const event of ['preschool_application_started','preschool_application_confirmed']) {
      trackEvent(event, {name:'PrivateCandidate',phone:'9876543210',item_id:'private-id',form_name:'PrivateCandidate',program:'phonics',page_path:'/pricing',sourcePath:'/careers'});
      expect(gtag).toHaveBeenLastCalledWith('event',event,expect.objectContaining({
        audience_type:'recruitment_visitor', commercial_intent:'none', page_cluster:'recruitment', program:'general',
        page_location:'https://tinystepslearning.com/schools/dundigal/careers/preschool-teacher',send_to:'G-5RMQVF1HGD',
      }));
      const params = gtag.mock.lastCall![2];
      expect(JSON.stringify(params)).not.toMatch(/PrivateCandidate|9876543210|private-id/);
      for (const key of ['form_name','item_id','page_path','sourcePath']) expect(params).not.toHaveProperty(key);
    }
    gtag.mockClear();
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/pricing'));
    trackEvent('preschool_application_confirmed');
    expect(gtag).not.toHaveBeenCalled();
  });

  it('sanitizes page-view, initial tag configuration and referrer URLs', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://example.test/path?email=fixture#auth');
    const { trackPageView } = await import('../../lib/analytics');
    trackPageView('/pricing?book=1&token=fixture');
    const expected = {
      page_location: 'https://tinystepslearning.com/pricing?utm_source=school-fair',
      page_referrer: '',
    };
    expect(gtag).toHaveBeenCalledWith('config', 'G-5RMQVF1HGD', {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...expected,
    });
    expect(gtag).toHaveBeenLastCalledWith('event', 'page_view', expect.objectContaining({
      ...expected, page_path: '/pricing', send_to: 'G-5RMQVF1HGD',
    }));
  });

  it('rejects unknown keys and Google tag control fields at the outbound boundary', async () => {
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('generate_lead', {
      form_name: 'public_assessment_form', lead_type: 'parent_assessment_request',
      value: 1, unexpected_field: 'Synthetic Private Name',
      send_to: 'G-UNAPPROVED', user_id: 'synthetic-user',
      page_location: 'https://invalid.test/private', page_referrer: 'https://invalid.test/private',
      item_id: 'unrelated-field', event_callback: 'unexpected',
    });
    const [, , params] = gtag.mock.lastCall!;
    expect(params).toMatchObject({ form_name: 'public_assessment_form', value: 1 });
    expect(params.send_to).toBe('G-5RMQVF1HGD');
    for (const key of ['unexpected_field', 'user_id', 'item_id', 'event_callback']) {
      expect(params).not.toHaveProperty(key);
    }
    expect(JSON.stringify(params)).not.toMatch(/Synthetic Private Name|G-UNAPPROVED|invalid\.test/);
  });

  it('does not disclose unregistered dynamic route segments or arbitrary article slugs', async () => {
    const { analyticsPageContext, safeAnalyticsParameters } = await import('../../lib/analyticsPrivacy');
    const context = analyticsPageContext(
      'https://tinystepslearning.com/blog/synthetic-private-name?token=synthetic',
      'https://tinystepslearning.com/courses/synthetic-private-id',
    );
    expect(context).toEqual({
      page_location: 'https://tinystepslearning.com/blog',
      page_referrer: 'https://tinystepslearning.com/courses',
    });
    expect(safeAnalyticsParameters({
      page_path: '/resources/grammar/synthetic-private-name',
      article_slug: 'synthetic-private-name',
      destination_path: '/courses/phonics-foundation',
    }, 'blog_article_view')).toEqual({
      page_path: '/resources/grammar',
      destination_path: '/courses/phonics-foundation',
    });
  });

  it('categorizes raw DOM labels without disclosing their text', async () => {
    const { safeAnalyticsParameters } = await import('../../lib/analyticsPrivacy');
    expect(safeAnalyticsParameters({
      cta_label: 'Book an assessment for Synthetic Private Name',
      link_label: 'Synthetic Private Name',
      page_title: 'Synthetic Private Name',
      error_message: 'Synthetic Private Name',
      interaction_target: 'Synthetic Private Name',
    }, 'funnel_cta_click')).toEqual({ cta_label: 'assessment', link_label: 'other' });
  });

  it('keeps approved attribution channels but rejects unreviewed campaign and query-derived source text', async () => {
    const { analyticsPageContext, safeAnalyticsParameters } = await import('../../lib/analyticsPrivacy');
    expect(analyticsPageContext(
      'https://tinystepslearning.com/pricing?utm_source=google&utm_medium=cpc&utm_campaign=Synthetic-Private-Name',
      '',
    )).toEqual({
      page_location: 'https://tinystepslearning.com/pricing?utm_source=google&utm_medium=cpc',
      page_referrer: '',
    });
    expect(safeAnalyticsParameters({
      lead_utm_source: 'Synthetic-Private-Name',
      utm_medium: 'referral',
      utm_campaign: 'Synthetic-Private-Name',
      source: 'blog|synthetic-private-name|private-family|private-position',
      source_context: 'Synthetic Private Name',
      form_name: 'public_assessment_form',
      value: 1,
    }, 'generate_lead')).toEqual({
      utm_medium: 'referral',
      source: 'blog',
      source_context: 'other',
      form_name: 'public_assessment_form',
      value: 1,
    });
  });

  it('routes all approved web events to B even if a stale build variable specifies A', async () => {
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-J3TTBH8CN9');
    const { trackPageView, trackEvent } = await import('../../lib/analytics');
    trackPageView('/pricing');
    trackEvent('book_assessment_click', { location: 'header', send_to: 'G-J3TTBH8CN9' });
    const configs = gtag.mock.calls.filter(([command]) => command === 'config');
    const events = gtag.mock.calls.filter(([command]) => command === 'event');
    expect(configs).toHaveLength(1);
    expect(configs[0][1]).toBe('G-5RMQVF1HGD');
    expect(events).toHaveLength(2);
    expect(events.every(([, , params]) => params.send_to === 'G-5RMQVF1HGD')).toBe(true);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain('G-J3TTBH8CN9');
  });

  it('deduplicates query-only route updates and suppresses explicit collection on portal and play surfaces', async () => {
    const { trackPageView, trackEvent } = await import('../../lib/analytics');
    trackPageView('/pricing');
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/pricing?book=1'));
    trackPageView('/pricing?book=1');
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/parent/profile'));
    trackPageView('/parent/profile');
    trackEvent('generate_lead', { value: 1 });
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-5RMQVF1HGD']).toBe(true);
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/free-letter-tracing-game-for-kids'));
    trackPageView('/free-letter-tracing-game-for-kids');
    trackEvent('letter_tracing_item_complete', { item_id: 'a' });
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/pricing'));
    trackPageView('/pricing');
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-5RMQVF1HGD']).toBe(false);
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(2);
  });

  it('does not start the web collector inside a native Capacitor runtime', async () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    const { trackPageView, trackEvent } = await import('../../lib/analytics');
    trackPageView('/pricing');
    trackEvent('generate_lead', { value: 1 });
    expect(gtag).not.toHaveBeenCalled();
  });
  it('starts immediately without imposing an analytics-storage default or manufacturing a grant', async () => {
    window.localStorage.removeItem('ts.analytics.preference.v1');
    const { trackPageView } = await import('../../lib/analytics');
    trackPageView('/pricing');
    expect(gtag).toHaveBeenCalledWith('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    expect(gtag.mock.calls.filter(([command]) => command === 'consent').every(([, , signals]) =>
      !Object.prototype.hasOwnProperty.call(signals, 'analytics_storage'))).toBe(true);
    expect(gtag.mock.calls.filter(([command, type]) => command === 'consent' && type === 'default')).toHaveLength(1);
    expect(gtag.mock.calls.some(([command, type]) => command === 'consent' && type === 'update')).toBe(false);
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
    expect(document.getElementById('ga4-script')).not.toBeNull();
    expect(document.getElementById('clarity-script')).toBeNull();
    expect(window.localStorage.getItem('ts.analytics.preference.v1')).toBeNull();
  });

  it('honours a previously declined choice before loading any tag', async () => {
    window.localStorage.setItem('ts.analytics.preference.v1', 'denied');
    const { trackPageView, trackEvent } = await import('../../lib/analytics');
    trackPageView('/pricing');
    trackEvent('generate_lead', { value: 1 });
    expect(gtag).not.toHaveBeenCalled();
    expect(document.getElementById('ga4-script')).toBeNull();
  });

  it('honours Global Privacy Control even when a stored grant exists', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    try {
      const { trackPageView } = await import('../../lib/analytics');
      trackPageView('/pricing');
      expect(gtag).not.toHaveBeenCalled();
      expect(document.getElementById('ga4-script')).toBeNull();
    } finally {
      delete (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
    }
  });

  it('stops collection on a legacy opt-out from another tab and never changes it', async () => {
    const { trackPageView, trackEvent } = await import('../../lib/analytics');
    trackPageView('/pricing');
    window.localStorage.setItem('ts.analytics.preference.v1', 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key: 'ts.analytics.preference.v1', newValue: 'denied', storageArea: window.localStorage }));
    trackEvent('generate_lead', { value: 1 });
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
    expect(window.localStorage.getItem('ts.analytics.preference.v1')).toBe('denied');
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-5RMQVF1HGD']).toBe(true);
  });

  it('disables collection when the router enters a private path without a marketing tracker', async () => {
    const { trackPageView, syncAnalyticsRoute } = await import('../../lib/analytics');
    trackPageView('/pricing');
    syncAnalyticsRoute('/teacher/dashboard');
    trackPageView('/pricing');
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-5RMQVF1HGD']).toBe(true);
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
  });

  it('retains the consent default across a private route excursion', async () => {
    window.localStorage.removeItem('ts.analytics.preference.v1');
    const { trackPageView, syncAnalyticsRoute } = await import('../../lib/analytics');
    trackPageView('/pricing');
    syncAnalyticsRoute('/teacher/dashboard');
    syncAnalyticsRoute('/pricing');
    trackPageView('/pricing');
    expect(gtag.mock.calls.some(([command, type]) => command === 'consent' && type === 'update')).toBe(false);
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(2);
  });

  it('discards owned pre-load events and config on a legacy opt-out without replay', async () => {
    vi.stubGlobal('gtag', undefined);
    const { trackPageView } = await import('../../lib/analytics');
    trackPageView('/pricing');
    const layer = (window as unknown as { dataLayer: IArguments[] }).dataLayer;
    expect(layer.some(command => command[0] === 'event')).toBe(true);
    window.localStorage.setItem('ts.analytics.preference.v1', 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key: 'ts.analytics.preference.v1', newValue: 'denied', storageArea: window.localStorage }));
    expect(layer.some(command => command[0] === 'event' || command[0] === 'config')).toBe(false);
    trackPageView('/pricing');
    expect(layer.filter(command => command[0] === 'event')).toHaveLength(0);
  });
  it('keeps registered route dimensions canonical and a reviewed programme selection', async () => {
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('funnel_cta_click', {
      page_path: '/pricing', page_cluster: 'other', analytics_scope: 'product_app',
      audience_type: 'synthetic-person', visitor_stage: 'unknown',
      commercial_intent: 'none', program: 'reading', funnel_name: 'website_lead_funnel',
      cta_label: 'View pricing', cta_location: 'card', diagnostic_id: 'synthetic-private-id',
    });
    expect(gtag).toHaveBeenLastCalledWith('event', 'funnel_cta_click', expect.objectContaining({
      analytics_scope: 'marketing_public', audience_type: 'commercial_visitor',
      visitor_stage: 'decision', commercial_intent: 'high', page_cluster: 'money',
      program: 'reading', funnel_name: 'website_lead_funnel',
      cta_label: 'pricing', cta_location: 'card', send_to: 'G-5RMQVF1HGD',
    }));
    expect(gtag.mock.lastCall![2]).not.toHaveProperty('diagnostic_id');
  });

  it('rejects arbitrary programme and funnel labels', async () => {
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/reading-fluency-program'));
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('funnel_landing_page_view', {
      program: 'Synthetic Private Name', funnel_name: 'Synthetic Family Name',
    });
    expect(gtag.mock.lastCall![2]).toMatchObject({ program: 'reading', page_cluster: 'program' });
    expect(gtag.mock.lastCall![2]).not.toHaveProperty('funnel_name');
  });

  it('keeps request and confirmed booking schemas distinct', async () => {
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('demo_request_received', { request_type: 'whatsapp_assessment_request', booking_type: 'scheduled', funnel_name: 'website_lead_funnel' });
    expect(gtag.mock.lastCall![2]).toMatchObject({ request_type: 'whatsapp_assessment_request' });
    expect(gtag.mock.lastCall![2]).not.toHaveProperty('booking_type');
    trackEvent('funnel_demo_booking_complete', { booking_type: 'scheduled', request_type: 'whatsapp_assessment_request', funnel_name: 'website_lead_funnel' });
    expect(gtag.mock.lastCall![2]).toMatchObject({ booking_type: 'scheduled' });
    expect(gtag.mock.lastCall![2]).not.toHaveProperty('request_type');
  });
  it('restricts engagement events to coarse milestones and reviewed sample categories', async () => {
    const { safeAnalyticsParameters } = await import('../../lib/analyticsPrivacy');
    expect(safeAnalyticsParameters({ step: 50, item_id: 'private-id', url: 'https://example.test' }, 'public_scroll_milestone')).toEqual({ step: 50 });
    expect(safeAnalyticsParameters({ step: 87 }, 'public_scroll_milestone')).toEqual({});
    expect(safeAnalyticsParameters({ category: 'phonics', item_id: 'private-id', page_title: 'Private title' }, 'class_sample_open')).toEqual({ category: 'phonics' });
    expect(safeAnalyticsParameters({ category: 'Synthetic Private Name' }, 'class_sample_open')).toEqual({});
  });
  it('does not replay async outcomes across route exits or a legacy withdrawal', async () => {
    const { captureAnalyticsInteraction, syncAnalyticsRoute } = await import('../../lib/analytics');
    syncAnalyticsRoute('/pricing');
    const beforeExit = captureAnalyticsInteraction();
    expect(beforeExit()).toBe(true);
    syncAnalyticsRoute('/parent/profile');
    syncAnalyticsRoute('/pricing');
    expect(beforeExit()).toBe(false);
    const allowed = captureAnalyticsInteraction();
    expect(allowed()).toBe(true);
    window.localStorage.setItem('ts.analytics.preference.v1', 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key: 'ts.analytics.preference.v1', newValue: 'denied', storageArea: window.localStorage }));
    expect(allowed()).toBe(false);
    expect(captureAnalyticsInteraction()()).toBe(false);
  });
  it('normalizes AI aliases, strips arbitrary referrers, and prevents caller-supplied acquisition overrides', async () => {
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/pricing?utm_source=chatgpt.com&token=fixture'));
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://chatgpt.com/c/fixture?email=fixture');
    const { trackEvent } = await import('../../lib/analytics');
    trackEvent('generate_lead', { acquisition_source: 'private-name', acquisition_channel: 'paid', lead_referrer_domain: 'private-subdomain.example.test', lead_utm_source: 'chatgpt.com' });
    const params = gtag.mock.lastCall![2];
    expect(params).toMatchObject({
      acquisition_channel: 'organic_ai', acquisition_source: 'chatgpt', acquisition_evidence: 'reviewed_source',
      page_location: 'https://tinystepslearning.com/pricing?utm_source=chatgpt',
      page_referrer: 'https://chatgpt.com/', lead_utm_source: 'chatgpt',
    });
    expect(params).not.toHaveProperty('lead_referrer_domain');
    expect(JSON.stringify(params)).not.toMatch(/fixture|private-name|private-subdomain/);
    vi.stubGlobal('location', new URL('https://tinystepslearning.com/phonics'));
    trackEvent('page_view');
    expect(gtag.mock.lastCall![2]).toMatchObject({ acquisition_channel: 'organic_ai', acquisition_source: 'chatgpt' });
  });
  it('fails closed when a stored grant is withdrawn in another tab before the storage event arrives', async () => {
    const { trackEvent, captureAnalyticsInteraction } = await import('../../lib/analytics');
    trackEvent('page_view');
    const pending = captureAnalyticsInteraction();
    expect(pending()).toBe(true);
    window.localStorage.setItem('ts.analytics.preference.v1', 'denied');
    trackEvent('generate_lead');
    expect(pending()).toBe(false);
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
    window.dispatchEvent(new StorageEvent('storage', { key: 'ts.analytics.preference.v1', newValue: 'denied', storageArea: window.localStorage }));
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-5RMQVF1HGD']).toBe(true);
  });

  it('does not write a new preference or synthesise consent from a historical grant', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const { getAnalyticsPreference, trackEvent } = await import('../../lib/analytics');
    expect(getAnalyticsPreference()).toBe('automatic');
    trackEvent('generate_lead');
    expect(write).not.toHaveBeenCalled();
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(1);
    expect(gtag.mock.calls.filter(([command]) => command === 'consent').every(([, , signals]) =>
      !Object.prototype.hasOwnProperty.call(signals, 'analytics_storage'))).toBe(true);
  });
  it('fails closed if the browser cannot read a historical refusal', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const { getAnalyticsPreference, trackEvent } = await import('../../lib/analytics');
    expect(getAnalyticsPreference()).toBe('undecided');
    trackEvent('generate_lead');
    expect(gtag.mock.calls.filter(([command]) => command === 'event')).toHaveLength(0);
  });
});
