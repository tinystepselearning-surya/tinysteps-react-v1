/**
 * Versioned, non-identifying analytics preference. This module deliberately
 * has no Google/Firebase/Clarity side effects and does not access storage on
 * import. The caller must also enforce the public-route and runtime boundary.
 */
export const ANALYTICS_PREFERENCE_KEY = 'ts.analytics.preference.v1';

export type AnalyticsPreference = 'undecided' | 'granted' | 'denied';
export type AnalyticsChoice = Exclude<AnalyticsPreference, 'undecided'>;
type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function decodeAnalyticsPreference(value: unknown): AnalyticsPreference {
  return value === 'granted' || value === 'denied' ? value : 'undecided';
}

export function readAnalyticsPreference(
  storage?: Pick<Storage, 'getItem'> | null,
): AnalyticsPreference {
  try {
    return decodeAnalyticsPreference(storage?.getItem(ANALYTICS_PREFERENCE_KEY));
  } catch {
    // A blocked or unavailable store must never imply permission.
    return 'undecided';
  }
}

/**
 * Explicit choices only. A failed write must never imply an affirmative grant.
 * Automatic measurement is represented separately below.
 */
export function persistAnalyticsChoice(
  storage: PreferenceStorage | null | undefined,
  choice: AnalyticsChoice,
): boolean {
  if (!storage || (choice !== 'granted' && choice !== 'denied')) return false;
  try {
    storage.setItem(ANALYTICS_PREFERENCE_KEY, choice);
    return storage.getItem(ANALYTICS_PREFERENCE_KEY) === choice;
  } catch {
    return false;
  }
}

/** No implicit opt-in from interaction, sign-in, or enquiry consent. */
export function isAnalyticsPermitted(preference: AnalyticsPreference): boolean {
  return preference === 'granted';
}

export function analyticsConsentSignals(preference: AnalyticsPreference) {
  return {
    analytics_storage: isAnalyticsPermitted(preference) ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  } as const;
}

// Automatic measurement is not an affirmative user choice. For eligible public
// pages, the native tag/CMP must own the applicable analytics consent default.
export type AnalyticsMeasurementPreference = AnalyticsPreference | 'automatic';

export function readAnalyticsMeasurementPreference(
  storage?: Pick<Storage, 'getItem'> | null,
  globalPrivacyControl = false,
): AnalyticsMeasurementPreference {
  if (globalPrivacyControl) return 'denied';
  if (!storage) return 'undecided';
  try {
    const value = storage.getItem(ANALYTICS_PREFERENCE_KEY);
    return value === null ? 'automatic' : decodeAnalyticsPreference(value);
  } catch {
    return 'undecided';
  }
}

export function isAnalyticsMeasurementEligible(preference: AnalyticsMeasurementPreference): boolean {
  return preference === 'automatic' || preference === 'granted';
}

// Do not impose a global denied analytics-storage override on an automatic
// visit, and do not manufacture an affirmative grant. The production Google
// tag and any required consent mechanism must set the applicable defaults
// before collection; this candidate is conditional on that configuration.
// Advertising remains disabled for this children's education service.
export function analyticsInitialConsentSignals(preference: AnalyticsMeasurementPreference) {
  const { analytics_storage, ...advertising } = analyticsConsentSignals('denied');
  return preference === 'automatic' ? advertising : { ...advertising, analytics_storage };
}
