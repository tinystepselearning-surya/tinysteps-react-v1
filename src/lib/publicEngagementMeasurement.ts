import { isAnalyticsMeasurementEligible } from './analyticsConsent';
import { getAnalyticsPreference, isAnalyticsPreferenceSurface, trackEvent } from './analytics';
import { classifyMarketingPath, normalizeAnalyticsPath } from './analyticsClassification';
import { isPublicAnalyticsPath } from './publicAnalyticsPathPolicy.js';

const MILESTONES = [50, 90] as const;
const SAMPLE_CATEGORIES = new Set(['phonics', 'reading', 'grammar', 'communication', 'confidence']);

// Only parent-facing commercial, trust and editorial pages. No child games,
// interactive learning resources, portal routes or recruitment forms.
export function isPublicScrollSurface(pathname: string): boolean {
  const path = normalizeAnalyticsPath(pathname);
  if (!isPublicAnalyticsPath(path)) return false;
  const context = classifyMarketingPath(path);
  return context.audience_type === 'commercial_visitor' ||
    context.page_cluster === 'blog' || context.page_cluster === 'trust';
}

export function scrollPercentage(scrollY: number, scrollHeight: number, viewportHeight: number): number | null {
  if (![scrollY, scrollHeight, viewportHeight].every(Number.isFinite)) return null;
  const distance = scrollHeight - viewportHeight;
  if (distance <= 0 || viewportHeight <= 0) return null;
  return Math.max(0, Math.min(100, scrollY / distance * 100));
}

// Do not retrospectively emit thresholds already reached before consent or
// attach a listener to short, non-scrollable pages as a completed view.
export function createScrollMilestoneTracker(initial: number | null) {
  let previous = initial;
  const seen = new Set<number>(MILESTONES.filter(step => initial !== null && initial >= step));
  return (current: number | null): number[] => {
    if (current === null) { previous = null; return []; }
    if (previous === null) {
      for (const step of MILESTONES) if (current >= step) seen.add(step);
      previous = current;
      return [];
    }
    const crossed = MILESTONES.filter(step => !seen.has(step) && previous! < step && current >= step);
    previous = current;
    for (const step of crossed) seen.add(step);
    return crossed;
  };
}

export function observePublicScroll(pathname: string): (() => void) | undefined {
  const path = normalizeAnalyticsPath(pathname);
  if (!isPublicScrollSurface(path) || !isAnalyticsPreferenceSurface() || !isAnalyticsMeasurementEligible(getAnalyticsPreference())) return;
  const readDepth = () => scrollPercentage(window.scrollY, document.documentElement.scrollHeight, window.innerHeight);
  const update = createScrollMilestoneTracker(readDepth());
  let frame: number | undefined;
  let stopped = false;
  const onScroll = () => {
    if (frame !== undefined || stopped) return;
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      if (stopped || !isAnalyticsMeasurementEligible(getAnalyticsPreference()) || !isAnalyticsPreferenceSurface() ||
          normalizeAnalyticsPath(window.location.pathname) !== path || document.visibilityState === 'hidden') return;
      for (const step of update(readDepth())) {
        trackEvent('public_scroll_milestone', { page_path: path, step });
      }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    stopped = true;
    window.removeEventListener('scroll', onScroll);
    if (frame !== undefined) window.cancelAnimationFrame(frame);
  };
}

// Measures the explicit gallery activation only, not actual video playback.
export function trackClassSampleOpen(category: string): void {
  if (!SAMPLE_CATEGORIES.has(category)) return;
  if (typeof window === 'undefined' || normalizeAnalyticsPath(window.location.pathname) !== '/class-samples') return;
  trackEvent('class_sample_open', { page_path: '/class-samples', category });
}
