import { describe, expect, it } from 'vitest';
import {
  ANALYTICS_PREFERENCE_KEY, analyticsAdvertisingDefaults, analyticsOptOutSignals,
  readAnalyticsMeasurementPreference, isAnalyticsMeasurementEligible,
} from '../../lib/analyticsConsent';

describe('read-only analytics compatibility', () => {
  it('does not require a historical affirmative choice for automatic measurement', () => {
    for (const value of [null, 'granted']) {
      const storage = { getItem: (key: string) => key === ANALYTICS_PREFERENCE_KEY ? value : null };
      expect(readAnalyticsMeasurementPreference(storage)).toBe('automatic');
      expect(isAnalyticsMeasurementEligible(readAnalyticsMeasurementPreference(storage))).toBe(true);
    }
  });
  it('honours existing refusals and GPC, and fails closed if legacy refusal status cannot be read', () => {
    expect(readAnalyticsMeasurementPreference({ getItem: () => 'denied' })).toBe('denied');
    expect(readAnalyticsMeasurementPreference({ getItem: () => 'granted' }, true)).toBe('denied');
    expect(readAnalyticsMeasurementPreference({ getItem: () => null }, true)).toBe('denied');
    expect(readAnalyticsMeasurementPreference(null)).toBe('undecided');
    expect(readAnalyticsMeasurementPreference({ getItem: () => { throw new Error('blocked'); } })).toBe('undecided');
    for (const value of ['', 'invalid', '{}']) expect(readAnalyticsMeasurementPreference({ getItem: () => value })).toBe('undecided');
    expect(isAnalyticsMeasurementEligible('denied')).toBe(false);
    expect(isAnalyticsMeasurementEligible('undecided')).toBe(false);
  });
  it('never overrides automatic analytics storage or enables advertising', () => {
    expect(analyticsAdvertisingDefaults).toEqual({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    expect(analyticsAdvertisingDefaults).not.toHaveProperty('analytics_storage');
    expect(analyticsOptOutSignals).toEqual({ ...analyticsAdvertisingDefaults, analytics_storage: 'denied' });
  });
});
