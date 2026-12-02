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
 * Explicit choice only. If persistence fails the caller may apply the choice
 * to this page in memory, but must not infer permission on a later page load.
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
