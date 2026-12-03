import * as admin from 'firebase-admin';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { isLeadAttributionPath, isPublicAnalyticsPath } from './leadAttributionPathPolicy';

if (!admin.apps.length) admin.initializeApp();

const REGION = 'asia-south1';
const MAX_LEAD_AGE_MS = 20 * 60 * 1000;
const AUTO_ID_PATTERN = /^[A-Za-z0-9]{20}$/;

type AttributionPayload = {
  landingPage?: unknown;
  conversionPage?: unknown;
  submittedFromUrl?: unknown;
  firstSeenAt?: unknown;
  sourceEvidence?: unknown;
  referrer?: unknown;
  referrerDomain?: unknown;
  utm_source?: unknown;
  utm_medium?: unknown;
  utm_campaign?: unknown;
  utm_content?: unknown;
  utm_term?: unknown;
  gclid?: unknown;
  fbclid?: unknown;
  msclkid?: unknown;
};

type EnrichmentRequest = {
  leadId?: unknown;
  attribution?: AttributionPayload;
};

type AcquisitionChannel =
  | 'google_organic'
  | 'google_ads'
  | 'bing_organic'
  | 'microsoft_ads'
  | 'chatgpt'
  | 'google_gemini'
  | 'perplexity'
  | 'microsoft_copilot'
  | 'claude'
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'youtube'
  | 'referral'
  | 'direct'
  | 'unknown'
  | 'other';

function sanitize(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function sanitizePath(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 200 ||
      !/^(?:\/[A-Za-z0-9_-]+)*\/?$/.test(value) || !value.startsWith('/')) return undefined;
  return isPublicAnalyticsPath(value) ? value : undefined;
}

function safeReferrer(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        /(^|\.)tinystepslearning\.com$/i.test(url.hostname) || url.origin.length > 300) return undefined;
    return url.origin;
  } catch { return undefined; }
}

function safeReferrerDomain(value: unknown): string | undefined {
  const domain = typeof value === 'string' ? value.trim().toLowerCase().replace(/^www\./, '') : '';
  if (!domain || domain.length > 160 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain) ||
      /(^|\.)tinystepslearning\.com$/.test(domain)) return undefined;
  return domain;
}

function safeFirstSeen(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms <= Date.now() && new Date(ms).toISOString() === value ? value : undefined;
}

function safeCampaign(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string' || /[\x00-\x1f\x7f@]/.test(value) ||
      /(?:https?:\/\/|\b\d{10,}\b)/i.test(value)) return undefined;
  return sanitize(value, maxLength);
}

function safeClickId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9._~-]{1,200}$/.test(value) ? value : undefined;
}

function safeSubmittedPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const path = sanitizePath(value);
  if (path) return path;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['tinystepslearning.com', 'www.tinystepslearning.com'].includes(url.hostname) ||
        url.username || url.password) return undefined;
    return sanitizePath(url.pathname);
  } catch { return undefined; }
}

function deriveReferrerDomain(referrer?: string): string | undefined {
  if (!referrer) return undefined;
  try {
    return new URL(referrer).hostname.toLowerCase().replace(/^www\./, '').slice(0, 160);
  } catch {
    return undefined;
  }
}

function normalize(value: string | undefined): string {
  return String(value || '').trim().toLowerCase();
}

function isPaidMedium(medium: string): boolean {
  return /(^|[_\-])(cpc|ppc|paid|paidsearch|paid_search|display|retargeting|remarketing)([_\-]|$)/.test(medium);
}

function matchesSource(value: string, aliases: string[]): boolean {
  return aliases.includes(value);
}

function matchesDomain(domain: string, roots: string[]): boolean {
  return roots.some((root) => domain === root || domain.endsWith(`.${root}`));
}

function isGoogleDomain(domain: string): boolean {
  return /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(domain);
}

function classify(input: {
  referrerDomain?: string;
  utmSource?: string;
  utmMedium?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
}): { channel: AcquisitionChannel; source: string } {
  const source = normalize(input.utmSource);
  const medium = normalize(input.utmMedium);
  const referrerDomain = normalize(input.referrerDomain);
  // Match the existing client rule: explicit IDs outrank provider/medium
  // inference. If both IDs appear, preserve the existing Google-first tie.
  if (input.gclid) {
    return { channel: 'google_ads', source: source || 'google' };
  }
  if (input.msclkid) {
    return { channel: 'microsoft_ads', source: source || 'microsoft' };
  }
  const hasChatGpt =
    matchesSource(source, ['chatgpt', 'chatgpt.com', 'openai', 'openai.com']) ||
    matchesDomain(referrerDomain, ['chatgpt.com', 'openai.com']);
  const hasGemini =
    matchesSource(source, ['gemini', 'google_gemini', 'google-gemini', 'gemini.google.com']) ||
    matchesDomain(referrerDomain, ['gemini.google.com']);
  const hasPerplexity =
    matchesSource(source, ['perplexity', 'perplexity_ai', 'perplexity-ai', 'perplexity.ai']) ||
    matchesDomain(referrerDomain, ['perplexity.ai']);
  const hasCopilot =
    matchesSource(source, ['copilot', 'microsoft_copilot', 'microsoft-copilot', 'copilot.microsoft.com', 'copilot.com']) ||
    matchesDomain(referrerDomain, ['copilot.microsoft.com', 'copilot.com']);
  const hasClaude =
    matchesSource(source, ['claude', 'claude.ai', 'anthropic', 'anthropic.com']) ||
    matchesDomain(referrerDomain, ['claude.ai', 'anthropic.com']);

  const hasGoogle =
    matchesSource(source, ['google', 'google_ads', 'google-ads', 'googleads', 'adwords']) ||
    isGoogleDomain(referrerDomain);
  const hasBing =
    matchesSource(source, ['bing', 'microsoft', 'microsoft_ads', 'microsoft-ads']) ||
    matchesDomain(referrerDomain, ['bing.com', 'microsoft.com']);
  const hasInstagram =
    matchesSource(source, ['instagram', 'instagram_ads', 'instagram-ads', 'ig']) ||
    matchesDomain(referrerDomain, ['instagram.com']);
  const hasFacebook =
    matchesSource(source, ['facebook', 'facebook_ads', 'facebook-ads', 'fb', 'meta', 'meta_ads', 'meta-ads']) ||
    matchesDomain(referrerDomain, ['facebook.com', 'fb.com', 'meta.com']);
  const hasLinkedIn =
    matchesSource(source, ['linkedin', 'linkedin_ads', 'linkedin-ads']) ||
    matchesDomain(referrerDomain, ['linkedin.com']);
  const hasYouTube =
    matchesSource(source, ['youtube', 'youtube_ads', 'youtube-ads']) ||
    matchesDomain(referrerDomain, ['youtube.com', 'youtu.be']);

  if (hasGoogle && isPaidMedium(medium)) {
    return { channel: 'google_ads', source: source || 'google' };
  }
  if (hasBing && isPaidMedium(medium)) {
    return { channel: 'microsoft_ads', source: source || 'microsoft' };
  }
  if (hasChatGpt) {
    return { channel: 'chatgpt', source: source || referrerDomain || 'chatgpt' };
  }
  if (hasGemini) {
    return { channel: 'google_gemini', source: source || referrerDomain || 'gemini' };
  }
  if (hasPerplexity) {
    return { channel: 'perplexity', source: source || referrerDomain || 'perplexity' };
  }
  if (hasCopilot) {
    return { channel: 'microsoft_copilot', source: source || referrerDomain || 'copilot' };
  }
  if (hasClaude) {
    return { channel: 'claude', source: source || referrerDomain || 'claude' };
  }
  if (hasInstagram) {
    return { channel: 'instagram', source: source || referrerDomain || 'instagram' };
  }
  if (hasFacebook || input.fbclid) {
    return { channel: 'facebook', source: source || referrerDomain || 'facebook' };
  }
  if (hasLinkedIn) {
    return { channel: 'linkedin', source: source || referrerDomain || 'linkedin' };
  }
  if (hasYouTube) {
    return { channel: 'youtube', source: source || referrerDomain || 'youtube' };
  }
  if (hasGoogle) {
    return { channel: 'google_organic', source: referrerDomain || source || 'google' };
  }
  if (hasBing) {
    return { channel: 'bing_organic', source: referrerDomain || source || 'bing' };
  }
  if (source) {
    return { channel: 'other', source };
  }
  if (referrerDomain) {
    return { channel: 'referral', source: referrerDomain };
  }
  return { channel: 'direct', source: 'direct' };
}

function sanitizeAttribution(raw: AttributionPayload | undefined) {
  const landing = sanitizePath(raw?.landingPage);
  const conversion = sanitizePath(raw?.conversionPage);
  const pathUnavailable = !landing || !conversion || !isLeadAttributionPath(landing) || !isLeadAttributionPath(conversion);
  const expired = raw?.sourceEvidence === 'expired';
  const unavailable = expired || pathUnavailable;
  const referrer = unavailable ? undefined : safeReferrer(raw?.referrer);
  const referrerDomain = unavailable ? undefined : referrer
    ? safeReferrerDomain(deriveReferrerDomain(referrer))
    : raw?.referrer ? undefined : safeReferrerDomain(raw?.referrerDomain);
  const landingPage = landing && isLeadAttributionPath(landing) ? landing : null;
  const conversionPage = conversion || null;

  const attribution = {
    landingPage,
    conversionPage,
    submittedFromUrl: conversion && safeSubmittedPath(raw?.submittedFromUrl) === conversion ? conversion : null,
    firstSeenAt: safeFirstSeen(raw?.firstSeenAt) || null,
    ...(expired ? { sourceEvidence: 'expired' } : pathUnavailable ? { sourceEvidence: 'path_unavailable' } : {}),
    referrer: referrer || null,
    referrerDomain: referrerDomain || null,
    utm_source: unavailable ? null : safeCampaign(raw?.utm_source, 120) || null,
    utm_medium: unavailable ? null : safeCampaign(raw?.utm_medium, 120) || null,
    utm_campaign: unavailable ? null : safeCampaign(raw?.utm_campaign, 160) || null,
    utm_content: unavailable ? null : safeCampaign(raw?.utm_content, 160) || null,
    utm_term: unavailable ? null : safeCampaign(raw?.utm_term, 160) || null,
    gclid: unavailable ? null : safeClickId(raw?.gclid) || null,
    fbclid: unavailable ? null : safeClickId(raw?.fbclid) || null,
    msclkid: unavailable ? null : safeClickId(raw?.msclkid) || null,
  };

  const acquisition = unavailable ? { channel: 'unknown' as const, source: 'unknown' } : classify({
    referrerDomain: referrerDomain || undefined,
    utmSource: attribution.utm_source || undefined,
    utmMedium: attribution.utm_medium || undefined,
    gclid: attribution.gclid || undefined,
    fbclid: attribution.fbclid || undefined,
    msclkid: attribution.msclkid || undefined,
  });

  return { attribution, acquisition };
}

function assertRecent(timestamp: unknown, unavailableMessage: string): void {
  if (!(timestamp instanceof admin.firestore.Timestamp)) {
    throw new HttpsError('failed-precondition', unavailableMessage);
  }
  const age = Date.now() - timestamp.toMillis();
  if (age < 0 || age > MAX_LEAD_AGE_MS) {
    throw new HttpsError('failed-precondition', 'Lead attribution enrichment window expired');
  }
}

export const enrichPublicLeadAttribution = onCall<EnrichmentRequest>(
  { region: REGION, memory: '256MiB', timeoutSeconds: 30 },
  async (request) => {
    const leadId = sanitize(request.data?.leadId, 40);
    if (!leadId || !AUTO_ID_PATTERN.test(leadId)) {
      throw new HttpsError('invalid-argument', 'Invalid lead id');
    }

    const db = admin.firestore();
    const originalLeadRef = db.collection('leads').doc(leadId);
    const redirectRef = db.collection('leadMergeRedirects').doc(leadId);
    const { attribution, acquisition } = sanitizeAttribution(request.data?.attribution);

    const result = await db.runTransaction(async (tx) => {
      let targetRef = originalLeadRef;
      let targetSnap = await tx.get(originalLeadRef);
      let redirected = false;
      let promoteFirstTouch = false;
      let canonicalLeadId = leadId;

      if (!targetSnap.exists) {
        const redirectSnap = await tx.get(redirectRef);
        if (!redirectSnap.exists) {
          throw new HttpsError('not-found', 'Lead not found');
        }

        const redirect = redirectSnap.data() || {};
        canonicalLeadId = sanitize(redirect.canonicalLeadId, 40) || '';
        if (!AUTO_ID_PATTERN.test(canonicalLeadId)) {
          throw new HttpsError('failed-precondition', 'Lead merge redirect is invalid');
        }
        assertRecent(redirect.mergedAt, 'Lead merge timestamp is unavailable');
        promoteFirstTouch = redirect.promoteFirstTouch === true;
        targetRef = db.collection('leads').doc(canonicalLeadId);
        targetSnap = await tx.get(targetRef);
        if (!targetSnap.exists) {
          throw new HttpsError('failed-precondition', 'Canonical lead not found');
        }
        redirected = true;
      }

      const lead = targetSnap.data() || {};
      if (lead.source !== 'website') {
        throw new HttpsError('permission-denied', 'Only website leads can be enriched');
      }

      if (!redirected) {
        const originalInquiryRef = targetRef.collection('inquiries').doc(leadId);
        const originalInquirySnap = await tx.get(originalInquiryRef);
        const originalInquiry = originalInquirySnap.data();
        const hasMergedHistory = (typeof lead.inquiryCount === 'number' && lead.inquiryCount > 1) ||
          (Array.isArray(lead.mergedLeadIds) && lead.mergedLeadIds.length > 0);
        if (originalInquirySnap.exists && originalInquiry?.sourceLeadId !== leadId) {
          throw new HttpsError('failed-precondition', 'Original lead inquiry is inconsistent');
        }
        if (originalInquiry?.attributionEnrichedAt ||
            (!hasMergedHistory && lead.attributionEnrichedAt)) {
          return { alreadyEnriched: true, canonicalLeadId };
        }
        if (hasMergedHistory && !originalInquirySnap.exists) {
          // Do not recreate an ambiguous historical submission from the
          // canonical summary, which may describe a different enquiry.
          throw new HttpsError('failed-precondition', 'Original lead inquiry is unavailable');
        }
        assertRecent(lead.createdAt, 'Lead creation timestamp is unavailable');

        const timestampMillis = (value: unknown): number =>
          value instanceof admin.firestore.Timestamp ? value.toMillis() : 0;
        const inquiryMs = timestampMillis(originalInquiry?.receivedAt) ||
          timestampMillis(originalInquiry?.requestedAt) ||
          timestampMillis(originalInquiry?.originalCreatedAt) ||
          (!hasMergedHistory ? (timestampMillis(lead.receivedAt) ||
            timestampMillis(lead.requestedAt) || timestampMillis(lead.createdAt)) : 0);
        // Timestamp equality alone cannot distinguish separate receipts.
        // Legacy aggregates without explicit owners retain their summaries.
        const ownsFirst = !hasMergedHistory ||
          (lead.firstInquirySourceLeadId === leadId && inquiryMs > 0 &&
            inquiryMs === timestampMillis(lead.firstInquiryAt));
        const ownsLatest = hasMergedHistory && lead.lastInquirySourceLeadId === leadId && inquiryMs > 0 &&
          inquiryMs === timestampMillis(lead.lastInquiryAt);
        const fields = {
          acquisitionChannel: acquisition.channel,
          acquisitionSource: acquisition.source,
          landingPage: attribution.landingPage,
          conversionPage: attribution.conversionPage,
          attribution,
          attributionEnrichedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        const canonicalPatch: Record<string, unknown> = {
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        if (ownsFirst) Object.assign(canonicalPatch, fields);
        if (ownsLatest) {
          canonicalPatch.lastInquiryLandingPage = attribution.landingPage;
          canonicalPatch.lastInquiryConversionPage = attribution.conversionPage;
          canonicalPatch.lastInquiryAcquisitionChannel = acquisition.channel;
          canonicalPatch.lastInquiryAcquisitionSource = acquisition.source;
        }
        // Replace the attribution map as a whole when projecting this
        // observation, rather than retaining nested keys from another one.
        tx.update(targetRef, canonicalPatch);
        tx.set(originalInquiryRef, { sourceLeadId: leadId, ...fields },
          { mergeFields: ['sourceLeadId', ...Object.keys(fields)] });

        return {
          alreadyEnriched: false,
          acquisitionChannel: acquisition.channel,
          canonicalLeadId,
        };
      }

      const interactionRef = targetRef.collection('inquiries').doc(leadId);
      // The inquiry is the durable receipt for this particular submission.
      // A canonical lead's enrichment marker may belong to a different inquiry.
      // Read the receipt inside the transaction so concurrent retries and a
      // receipt migrated by deduplication cannot overwrite accepted evidence.
      const interactionSnap = await tx.get(interactionRef);
      const interaction = interactionSnap.data();
      if (!interactionSnap.exists || interaction?.sourceLeadId !== leadId) {
        throw new HttpsError('failed-precondition', 'Merged lead inquiry is unavailable');
      }
      if (interaction.attributionEnrichedAt) {
        return { alreadyEnriched: true, redirected: true, canonicalLeadId };
      }
      assertRecent(interaction.originalCreatedAt || interaction.requestedAt || interaction.receivedAt, 'Original enquiry timestamp is unavailable');
      tx.update(interactionRef, {
        landingPage: attribution.landingPage,
        conversionPage: attribution.conversionPage,
        acquisitionChannel: acquisition.channel,
        acquisitionSource: acquisition.source,
        attribution,
        attributionEnrichedAt: admin.firestore.FieldValue.serverTimestamp(),
        attributionRedirectedFromLeadId: leadId,
      });

      // Merge-time promotion is a historical hint. New merges may have
      // changed either chronological boundary since this redirect was created.
      const timestampMillis = (value: unknown): number =>
        value instanceof admin.firestore.Timestamp ? value.toMillis() : 0;
      const inquiryMs = timestampMillis(interaction.receivedAt) ||
        timestampMillis(interaction.requestedAt) || timestampMillis(interaction.originalCreatedAt);
      const rootMs = timestampMillis(lead.receivedAt) ||
        timestampMillis(lead.requestedAt) || timestampMillis(lead.createdAt);
      const firstMs = timestampMillis(lead.firstInquiryAt) || rootMs;
      const lastMs = timestampMillis(lead.lastInquiryAt) || rootMs;
      const isCurrentLatest = lead.lastInquirySourceLeadId === leadId && inquiryMs > 0 && inquiryMs === lastMs;
      promoteFirstTouch = lead.firstInquirySourceLeadId === leadId && inquiryMs > 0 && inquiryMs === firstMs;

      const canonicalPatch: Record<string, unknown> = {
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      if (isCurrentLatest) {
        canonicalPatch.lastInquiryLandingPage = attribution.landingPage;
        canonicalPatch.lastInquiryConversionPage = attribution.conversionPage;
        canonicalPatch.lastInquiryAcquisitionChannel = acquisition.channel;
        canonicalPatch.lastInquiryAcquisitionSource = acquisition.source;
      }

      if (promoteFirstTouch) {
        canonicalPatch.acquisitionChannel = acquisition.channel;
        canonicalPatch.acquisitionSource = acquisition.source;
        canonicalPatch.landingPage = attribution.landingPage;
        canonicalPatch.conversionPage = attribution.conversionPage;
        canonicalPatch.attribution = attribution;
        canonicalPatch.attributionEnrichedAt = admin.firestore.FieldValue.serverTimestamp();
      }

      tx.update(targetRef, canonicalPatch);

      return {
        alreadyEnriched: false,
        redirected: true,
        promoteFirstTouch,
        acquisitionChannel: acquisition.channel,
        canonicalLeadId,
      };
    });

    logger.info('[enrichPublicLeadAttribution] attribution persisted', {
      leadId,
      ...result,
    });

    return { ok: true, ...result };
  },
);
