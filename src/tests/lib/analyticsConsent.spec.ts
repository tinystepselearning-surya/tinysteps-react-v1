import { describe, expect, it, vi } from 'vitest';
import {
  ANALYTICS_PREFERENCE_KEY,
  analyticsConsentSignals,
  analyticsInitialConsentSignals,
  decodeAnalyticsPreference,
  isAnalyticsPermitted,
  persistAnalyticsChoice,
  readAnalyticsPreference,
  readAnalyticsMeasurementPreference,
  isAnalyticsMeasurementEligible,
} from '../../lib/analyticsConsent';

function memoryStorage() {
  const records = new Map<string, string>();
  return {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => { records.set(key, value); },
    records,
  };
}

describe('analytics preference policy', () => {
  it('defaults to no permission with missing, invalid or unavailable storage', () => {
    for (const value of [null, undefined, '', 'true', 'GRANTED', '{}', 1, true]) {
      expect(decodeAnalyticsPreference(value)).toBe('undecided');
    }
    expect(readAnalyticsPreference()).toBe('undecided');
    expect(readAnalyticsPreference({ getItem: () => { throw new Error('blocked'); } })).toBe('undecided');
    expect(isAnalyticsPermitted('undecided')).toBe(false);
    expect(isAnalyticsPermitted('denied')).toBe(false);
  });

  it('distinguishes automatic measurement from explicit permission and honours refusals', () => {
    const storage = memoryStorage();
    expect(readAnalyticsMeasurementPreference(storage)).toBe('automatic');
    expect(isAnalyticsMeasurementEligible('automatic')).toBe(true);
    expect(readAnalyticsPreference(storage)).toBe('undecided');
    expect(readAnalyticsMeasurementPreference(storage, true)).toBe('denied');
    expect(readAnalyticsMeasurementPreference(null)).toBe('undecided');
    expect(readAnalyticsMeasurementPreference({ getItem: () => { throw new Error('blocked'); } })).toBe('undecided');
    persistAnalyticsChoice(storage, 'denied');
    expect(readAnalyticsMeasurementPreference(storage)).toBe('denied');
    expect(isAnalyticsMeasurementEligible('denied')).toBe(false);
    persistAnalyticsChoice(storage, 'granted');
    expect(readAnalyticsMeasurementPreference(storage, true)).toBe('denied');
  });

  it('persists only the explicit non-identifying choice and supports withdrawal', () => {
    const storage = memoryStorage();
    expect(readAnalyticsPreference(storage)).toBe('undecided');
    expect(persistAnalyticsChoice(storage, 'granted')).toBe(true);
    expect(readAnalyticsPreference(storage)).toBe('granted');
    expect(isAnalyticsPermitted(readAnalyticsPreference(storage))).toBe(true);
    expect(persistAnalyticsChoice(storage, 'denied')).toBe(true);
    expect(readAnalyticsPreference(storage)).toBe('denied');
    expect(isAnalyticsPermitted(readAnalyticsPreference(storage))).toBe(false);
    expect([...storage.records.entries()]).toEqual([[ANALYTICS_PREFERENCE_KEY, 'denied']]);
  });

  it('reports persistence failure without silently granting a future session', () => {
    const storage = { getItem: () => null, setItem: vi.fn() };
    expect(persistAnalyticsChoice(storage, 'granted')).toBe(false);
    expect(readAnalyticsPreference(storage)).toBe('undecided');
    expect(persistAnalyticsChoice(null, 'denied')).toBe(false);
    expect(persistAnalyticsChoice({
      getItem: () => null, setItem: () => { throw new Error('blocked'); },
    }, 'granted')).toBe(false);
  });

  it('delegates automatic analytics consent to the configured native policy without a synthetic grant or global denial', () => {
    const signals = analyticsInitialConsentSignals('automatic');
    expect(signals).toEqual({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    expect(signals).not.toHaveProperty('analytics_storage');
    for (const choice of ['granted', 'denied', 'undecided'] as const) {
      expect(analyticsInitialConsentSignals(choice)).toEqual(analyticsConsentSignals('denied'));
    }
  });

  it('never enables advertising signals even with analytics permission', () => {
    for (const preference of ['undecided', 'denied', 'granted'] as const) {
      expect(analyticsConsentSignals(preference)).toEqual({
        analytics_storage: preference === 'granted' ? 'granted' : 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    }
  });
});
