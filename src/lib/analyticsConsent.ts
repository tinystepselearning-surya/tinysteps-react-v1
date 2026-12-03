/** Read-only compatibility for historical opt-outs. No application consent
 * prompt, preference writes, or affirmative Google consent commands.
 * The configured native consent mechanism owns applicable analytics permission.
 */
export const ANALYTICS_PREFERENCE_KEY = 'ts.analytics.preference.v1';

// 'granted' is retained only for the existing consumer type contract.
// A historical grant is never emitted as an affirmative consent signal.
export type AnalyticsMeasurementPreference = 'undecided' | 'granted' | 'denied' | 'automatic';

export function readAnalyticsMeasurementPreference(
  storage?: Pick<Storage, 'getItem'> | null,
  globalPrivacyControl = false,
): AnalyticsMeasurementPreference {
  if (globalPrivacyControl) return 'denied';
  if (!storage) return 'undecided';
  try {
    const previous = storage.getItem(ANALYTICS_PREFERENCE_KEY);
    if (previous === 'denied') return 'denied';
    return previous === null || previous === 'granted' ? 'automatic' : 'undecided';
  } catch {
    // If a historical refusal cannot be read, do not assume it was absent.
    return 'undecided';
  }
}

export function isAnalyticsMeasurementEligible(preference: AnalyticsMeasurementPreference): boolean {
  return preference === 'automatic' || preference === 'granted';
}

export const analyticsAdvertisingDefaults = {
  ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
} as const;

export const analyticsOptOutSignals = {
  ...analyticsAdvertisingDefaults, analytics_storage: 'denied',
} as const;
