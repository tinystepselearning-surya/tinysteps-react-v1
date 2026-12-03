import type { DemoSession } from '../../types/models';
import { toMillis, type LeadFunnelLead } from './leadFunnelAnalytics';

export interface FutureWebsiteLead extends LeadFunnelLead {
  firstInquiryAt?: unknown;
  receivedAtOriginal?: unknown;
  dedupeCanonicalLeadId?: string | null;
  dedupeIdentityKey?: string | null;
  archived?: boolean;
}

export interface FutureDemoMilestones {
  cutoverIst: string;
  websiteEnquiries: number;
  demoRequests: number;
  teacherScheduledSlots: number;
  deliveredAssessments: number;
  recordedEnrolments: number;
  unresolvedNewWebsiteRecords: number;
  completedWithoutDeliveryEvidence: number;
  ambiguousDemoRecords: number;
}

const EARLIEST_ALLOWED_CUTOVER_MS = Date.parse('2026-11-13T00:00:00+05:30');
// The current teacher completion writer accepts exactly these delivered outcomes.
const DELIVERED_OUTCOMES = new Set(['completed', 'not_interested', 'follow_up_needed']);
const NON_DELIVERED_OUTCOMES = new Set(['parent_no_show', 'teacher_no_show', 'reschedule_requested']);

/** The release owner must set the actual production cutover timestamp in IST. */
export function parseFutureDemoCutover(value: string, nowMs: number): number | null {
  const normalized = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\+05:30$/.test(normalized)) {
    return null;
  }
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms) || ms < EARLIEST_ALLOWED_CUTOVER_MS || ms > nowMs) return null;
  const expectedIstDay = normalized.slice(0, 10);
  const actualIstDay = new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return expectedIstDay === actualIstDay ? ms : null;
}

const firstObservedAtMs = (lead: FutureWebsiteLead): number => {
  for (const field of [
    lead.firstInquiryAt, lead.receivedAtOriginal, lead.receivedAt, lead.requestedAt, lead.createdAt,
  ]) {
    const ms = toMillis(field);
    if (ms > 0) return ms;
  }
  return 0;
};

const observedEvent = (value: unknown, earliest: number, nowMs: number): boolean => {
  const ms = toMillis(value);
  return Number.isFinite(ms) && ms >= earliest && ms <= nowMs;
};

const validCalendarDate = (value: unknown): boolean => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
};

const hasTeacherScheduledSlot = (demo: DemoSession, nowMs: number): boolean =>
  ['assigned', 'completed'].includes(demo.status) &&
  Boolean(String(demo.assignedTeacherId || '').trim()) &&
  observedEvent(demo.assignedAt, toMillis(demo.createdAt), nowMs) &&
  validCalendarDate(demo.teacherConfirmedDate) &&
  /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(demo.teacherConfirmedTime || ''));

const isDelivered = (demo: DemoSession, nowMs: number): boolean =>
  demo.status === 'completed' &&
  observedEvent(demo.completedAt, toMillis(demo.createdAt), nowMs) &&
  DELIVERED_OUTCOMES.has(String(demo.outcome || ''));

/**
 * Prospective, read-only and website-only. Each canonical parent-child identity is
 * counted once, no matter how many retries or rescheduled demo attempts exist.
 * Parent-confirmed appointments and payments are NOT asserted by this projection.
 */
export function buildFutureDemoMilestones(
  leads: FutureWebsiteLead[],
  demos: DemoSession[],
  cutoverIst: string,
  nowMs: number,
): FutureDemoMilestones | null {
  const cutoverMs = parseFutureDemoCutover(cutoverIst, nowMs);
  if (cutoverMs === null) return null;

  const byLead = new Map<string, DemoSession[]>();
  const byDemoId = new Map<string, DemoSession>();
  for (const demo of demos) {
    if ((demo as DemoSession & { archived?: boolean }).archived === true) continue;
    if (!demo.id || !observedEvent(demo.createdAt, cutoverMs, nowMs)) continue;
    byDemoId.set(demo.id, demo);
    const explicitLeadId = String(demo.leadId || '').trim();
    if (!explicitLeadId) continue;
    const linked = byLead.get(explicitLeadId) || [];
    linked.push(demo);
    byLead.set(explicitLeadId, linked);
  }

  // Inspect all loaded active website claims, including prior cohorts.
  // Only prospective eligible rows enter the milestone denominator.
  const loaded = leads.filter(lead => lead.source === 'website' && lead.archived !== true && lead.id);
  const eligible = loaded.filter(lead =>
    Number.isFinite(firstObservedAtMs(lead)) && firstObservedAtMs(lead) >= cutoverMs && firstObservedAtMs(lead) <= nowMs);
  const identityClaims = new Map<string, Set<string>>();
  const demoClaims = new Map<string, Set<string>>();
  for (const lead of loaded) {
    const identity = String(lead.dedupeIdentityKey || '');
    if (/^[a-f0-9]{64}$/.test(identity) && lead.dedupeCanonicalLeadId === lead.id) {
      const claims = identityClaims.get(identity) || new Set<string>();
      claims.add(lead.id);
      identityClaims.set(identity, claims);
    }
    if (lead.demoSessionId) {
      const claims = demoClaims.get(lead.demoSessionId) || new Set<string>();
      claims.add(lead.id);
      demoClaims.set(lead.demoSessionId, claims);
    }
  }
  const eligibleDemoIds = new Set(eligible.map(lead => lead.demoSessionId).filter(Boolean));
  const ambiguousDemoIds = new Set<string>();
  for (const [id, claims] of demoClaims) {
    const demo = byDemoId.get(id);
    if (eligibleDemoIds.has(id) && demo && !String(demo.leadId || '').trim() && claims.size > 1) ambiguousDemoIds.add(id);
  }

  const uniqueIdentities = new Set<string>();
  const result: FutureDemoMilestones = {
    cutoverIst,
    websiteEnquiries: 0,
    demoRequests: 0,
    teacherScheduledSlots: 0,
    deliveredAssessments: 0,
    recordedEnrolments: 0,
    unresolvedNewWebsiteRecords: 0,
    completedWithoutDeliveryEvidence: 0,
    ambiguousDemoRecords: ambiguousDemoIds.size,
  };

  for (const lead of eligible) {
    const firstAt = firstObservedAtMs(lead);

    const identity = String(lead.dedupeIdentityKey || '');
    if (!/^[a-f0-9]{64}$/.test(identity) || lead.dedupeCanonicalLeadId !== lead.id ||
        (identityClaims.get(identity)?.size ?? 0) > 1) {
      result.unresolvedNewWebsiteRecords += 1;
      continue;
    }
    if (uniqueIdentities.has(identity)) continue;
    uniqueIdentities.add(identity);
    result.websiteEnquiries += 1;

    const matching = new Map<string, DemoSession>();
    for (const demo of byLead.get(lead.id) || []) {
      if (toMillis(demo.createdAt) >= firstAt) matching.set(demo.id, demo);
    }
    const explicit = lead.demoSessionId ? byDemoId.get(lead.demoSessionId) : undefined;
    if (
      explicit && !ambiguousDemoIds.has(explicit.id) &&
      (!explicit.leadId || explicit.leadId === lead.id) &&
      toMillis(explicit.createdAt) >= firstAt
    ) {
      matching.set(explicit.id, explicit);
    }
    const attempts = [...matching.values()];
    if (attempts.length > 0) result.demoRequests += 1;
    if (attempts.some((demo) => hasTeacherScheduledSlot(demo, nowMs))) {
      result.teacherScheduledSlots += 1;
    }
    const delivered = attempts.some((demo) => isDelivered(demo, nowMs));
    if (delivered) {
      result.deliveredAssessments += 1;
    } else if (attempts.some((demo) => demo.status === 'completed' &&
      (!NON_DELIVERED_OUTCOMES.has(String(demo.outcome || '')) ||
        !observedEvent(demo.completedAt, toMillis(demo.createdAt), nowMs)))) {
      result.completedWithoutDeliveryEvidence += 1;
    }
    if (attempts.some((demo) =>
      isDelivered(demo, nowMs) &&
      demo.conversionStatus === 'enrolled' &&
      observedEvent(demo.enrolledAt, toMillis(demo.completedAt), nowMs)
    )) {
      result.recordedEnrolments += 1;
    }
  }
  return result;
}
