import { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { observePublicScroll } from '../../lib/publicEngagementMeasurement';
import { isAnalyticsMeasurementEligible } from '../../lib/analyticsConsent';
import {
  getAnalyticsPreference, isAnalyticsPreferenceSurface,
  subscribeAnalyticsPreference, trackPageView,
} from '../../lib/analytics';

export default function AnalyticsTracker() {
  const location = useLocation();
  const pagePath = `${location.pathname}${location.search}`;
  // Read-only legacy opt-out subscription; no user-facing preference UI.
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference, () => 'undecided' as const);

  useEffect(() => {
    trackPageView(pagePath);
  }, [pagePath, preference]);

  useEffect(() => {
    if (!isAnalyticsMeasurementEligible(preference) || !isAnalyticsPreferenceSurface()) return;
    return observePublicScroll(location.pathname);
  }, [location.pathname, preference]);

  return null;
}
