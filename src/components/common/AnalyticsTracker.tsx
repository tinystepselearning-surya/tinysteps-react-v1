import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { observePublicScroll } from '../../lib/publicEngagementMeasurement';
import { isAnalyticsMeasurementEligible } from '../../lib/analyticsConsent';
import {
  getAnalyticsPreference, isAnalyticsPreferenceSurface, setAnalyticsPreference,
  subscribeAnalyticsPreference, trackPageView,
} from '../../lib/analytics';

export default function AnalyticsTracker() {
  const location = useLocation();
  const pagePath = `${location.pathname}${location.search}`;
  const preference = useSyncExternalStore(subscribeAnalyticsPreference, getAnalyticsPreference, () => 'undecided' as const);
  const [persistenceWarning, setPersistenceWarning] = useState(false);

  useEffect(() => {
    trackPageView(pagePath);
  }, [pagePath, preference]);

  useEffect(() => {
    if (!isAnalyticsMeasurementEligible(preference) || !isAnalyticsPreferenceSurface()) return;
    return observePublicScroll(location.pathname);
  }, [location.pathname, preference]);

  // No site-wide prompt. Keep the existing choice available on the privacy page.
  if (location.pathname.replace(/\/+$/, '') !== '/privacy-policy' || !isAnalyticsPreferenceSurface()) return null;

  return (
    <section aria-label="Optional analytics preferences" className="mx-auto my-3 max-w-6xl px-4">
      <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
        <p className="font-semibold text-slate-900">Optional website analytics</p>
        <p className="mt-1">We use analytics to improve our public website. You can change your preference here; it does not affect lessons, enquiries or access to services.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={preference === 'granted'} onClick={() => setPersistenceWarning(!setAnalyticsPreference('granted'))} className="rounded border border-slate-500 px-3 py-2 font-medium focus-visible:ring-2 focus-visible:ring-blue-600">Allow analytics</button>
          <button type="button" aria-pressed={preference === 'denied'} onClick={() => setPersistenceWarning(!setAnalyticsPreference('denied'))} className="rounded border border-slate-500 px-3 py-2 font-medium focus-visible:ring-2 focus-visible:ring-blue-600">Decline analytics</button>
          <a href="/privacy-policy" className="underline">Privacy policy</a>
        </div>
        <p role="status" className="mt-2">{preference === 'granted' ? 'Analytics allowed.' : preference === 'denied' ? 'Analytics declined.' : preference === 'automatic' ? 'Regional analytics defaults apply.' : 'Analytics is off.'}{persistenceWarning ? ' Your browser could not save your choice. Analytics remains off.' : ''}</p>
      </div>
    </section>
  );
}
