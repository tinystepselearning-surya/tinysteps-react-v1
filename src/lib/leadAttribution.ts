import { deriveReferrerDomain } from './leadAcquisition';
import { isLeadAttributionPath } from './leadAttributionPathPolicy';
import { externalAttributionOrigin, safeCampaign, safeClickId } from './leadAttributionMinimization';
import { isUsableFirstSeenAt, isExpiredFirstSeenAt } from './leadAttributionLifetime';
import { isPublicAnalyticsPath } from './publicAnalyticsPathPolicy.js';

const LANDING_PAGE_SESSION_KEY = 'ts_landing_page_v1';
const ATTRIBUTION_SESSION_KEY = 'ts_public_lead_attribution_v2';

export type LeadAttributionCapture = {
  landingPage?: string;
  submittedFromPath?: string;
  submittedFromUrl?: string;
  firstSeenAt?: string;
  sourceEvidence?: 'expired';
  referrer?: string;
  referrerDomain?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
};

function sanitizeValue(value: string | null | undefined, maxLength = 300): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

function compactObject<T extends Record<string, string | undefined>>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => typeof entry === 'string' && entry.length > 0)) as Partial<T>;
}

function resolveSubmittedFromPath(): string {
  if (typeof window === 'undefined') return '/';
  return sanitizeValue(window.location.pathname, 200) || '/';
}

function readStoredAttribution(): LeadAttributionCapture | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LeadAttributionCapture;
    if (parsed && isExpiredFirstSeenAt(parsed.firstSeenAt)) {
      // Discard old campaign/referrer evidence. A long-lived SPA's document
      // referrer or current query may still be the original expired visit.
      return { landingPage: resolveSubmittedFromPath(), firstSeenAt: new Date().toISOString(), sourceEvidence: 'expired' };
    }
    return parsed && typeof parsed === 'object' &&
      isLeadAttributionPath(parsed.landingPage) &&
      isUsableFirstSeenAt(parsed.firstSeenAt)
      ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredAttribution(value: LeadAttributionCapture) {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(value));
    if (value.landingPage) {
      window.sessionStorage.setItem(LANDING_PAGE_SESSION_KEY, value.landingPage);
    }
  } catch {
    // Browsers can disable storage. Attribution must never block lead submission.
  }
}

function resolveExternalReferrer(): { referrer?: string; referrerDomain?: string } {
  if (typeof window === 'undefined' || typeof document === 'undefined') return {};

  const referrer = externalAttributionOrigin(document.referrer, window.location.origin);
  if (!referrer) return {};

  return {
    referrer,
    referrerDomain: sanitizeValue(deriveReferrerDomain(referrer), 160),
  };
}

export function captureLeadAttribution(): LeadAttributionCapture {
  if (typeof window === 'undefined') return {};

  // Guard actual browser location before reading either storage key or query/referrer.
  // A public play surface may still host a parent-initiated enquiry: retain only
  // its operational source path, never persist passive acquisition evidence there.
  if (!isLeadAttributionPath(window.location.pathname)) {
    return isPublicAnalyticsPath(window.location.pathname)
      ? { submittedFromPath: resolveSubmittedFromPath() }
      : {};
  }

  const submittedFromPath = resolveSubmittedFromPath();
  const params = new URLSearchParams(window.location.search);
  const existing = readStoredAttribution();
  const externalReferrer = resolveExternalReferrer();

  const next: LeadAttributionCapture = compactObject({
    // A path-only compatibility mirror is not a timestamped acquisition
    // observation. Never combine it with the current visit's campaign evidence.
    landingPage: existing?.landingPage || submittedFromPath,
    submittedFromPath,
    // Keep the legacy field name, but only the operational path. Explicit
    // campaign fields below remain separate; arbitrary query data is not stored.
    submittedFromUrl: submittedFromPath,
    firstSeenAt: existing?.firstSeenAt || new Date().toISOString(),
    sourceEvidence: existing?.sourceEvidence === 'expired' ? 'expired' : undefined,
    referrer: existing ? externalAttributionOrigin(existing.referrer, window.location.origin) : externalReferrer.referrer,
    referrerDomain: existing ? existing.referrerDomain : externalReferrer.referrerDomain,
    utmSource: safeCampaign(existing ? existing.utmSource : params.get('utm_source'), 120),
    utmMedium: safeCampaign(existing ? existing.utmMedium : params.get('utm_medium'), 120),
    utmCampaign: safeCampaign(existing ? existing.utmCampaign : params.get('utm_campaign'), 160),
    utmTerm: safeCampaign(existing ? existing.utmTerm : params.get('utm_term'), 160),
    utmContent: safeCampaign(existing ? existing.utmContent : params.get('utm_content'), 160),
    gclid: safeClickId(existing ? existing.gclid : params.get('gclid')),
    fbclid: safeClickId(existing ? existing.fbclid : params.get('fbclid')),
    msclkid: safeClickId(existing ? existing.msclkid : params.get('msclkid')),
  }) as LeadAttributionCapture;

  writeStoredAttribution(next);
  return next;
}
