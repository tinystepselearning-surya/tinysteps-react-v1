import { describe, expect, it } from 'vitest';
import type { DemoSession } from '../../types/models';
import {
  buildFutureDemoMilestones,
  parseFutureDemoCutover,
  type FutureWebsiteLead,
} from './futureDemoMilestones';

const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) });
const CUTOVER = '2026-11-14T10:00:00+05:30';
const NOW = Date.parse('2026-11-20T23:00:00+05:30');
const before = '2026-11-13T12:00:00+05:30';
const after = '2026-11-14T10:02:00+05:30';
const hash = (char: string) => char.repeat(64);

function lead(id: string, identity: string, when = after): FutureWebsiteLead {
  return {
    id, source: 'website', firstInquiryAt: ts(when),
    dedupeIdentityKey: hash(identity), dedupeCanonicalLeadId: id,
  };
}

function demo(id: string, leadId: string, overrides: Partial<DemoSession> = {}): DemoSession {
  return {
    id, leadId, parentName: 'Parent', childName: 'Child', childGrade: '1',
    courseInterested: 'Phonics', preferredDateTimeText: 'Evenings',
    createdBy: 'system', status: 'open',
    createdAt: ts('2026-11-14T10:03:00+05:30') as any,
    ...overrides,
  };
}

const scheduled = {
  status: 'assigned' as const,
  assignedTeacherId: 'teacher-a',
  assignedAt: ts('2026-11-14T10:04:00+05:30') as any,
  teacherConfirmedDate: '2026-11-15',
  teacherConfirmedTime: '17:30',
};

const delivered = {
  ...scheduled,
  status: 'completed' as const,
  outcome: 'completed' as const,
  completedAt: ts('2026-11-15T18:05:00+05:30') as any,
};

describe('prospective website demo milestone evidence', () => {
  it('refuses missing, invalid, future, or pre-policy cutover values', () => {
    for (const value of ['', '2026-11-13', '2026-11-14T10:00:00Z',
      '2026-11-12T23:59:59+05:30', '2026-11-21T10:00:00+05:30',
      '2026-13-14T10:00:00+05:30']) {
      expect(parseFutureDemoCutover(value, NOW)).toBeNull();
      expect(buildFutureDemoMilestones([], [], value, NOW)).toBeNull();
    }
    expect(parseFutureDemoCutover(CUTOVER, NOW)).toBe(Date.parse(CUTOVER));
  });

  it('counts one milestone per canonical parent-child regardless of repeat demo attempts', () => {
    const leads = [lead('first-child', 'a'), lead('second-child', 'b')];
    const attempts = [
      demo('auto-open', 'first-child'),
      demo('teacher-slot', 'first-child', scheduled),
      demo('repeated-demo', 'first-child', {
        ...delivered, conversionStatus: 'enrolled',
        enrolledAt: ts('2026-11-16T10:00:00+05:30') as any,
      }),
      demo('second-child-request', 'second-child'),
    ];
    const result = buildFutureDemoMilestones(leads, attempts, CUTOVER, NOW);
    expect(result).toEqual({
      cutoverIst: CUTOVER,
      websiteEnquiries: 2, demoRequests: 2,
      teacherScheduledSlots: 1, deliveredAssessments: 1, recordedEnrolments: 1,
      unresolvedNewWebsiteRecords: 0,
      completedWithoutDeliveryEvidence: 0,
      ambiguousDemoRecords: 0,
    });
  });

  it('never treats auto-created open or teacher assignment without slot as confirmed appointments', () => {
    const leads = [lead('open', 'a'), lead('assigned-no-time', 'b')];
    const result = buildFutureDemoMilestones(leads, [
      demo('open-demo', 'open'),
      demo('incomplete-slot', 'assigned-no-time', {
        status: 'assigned',
        assignedTeacherId: 'teacher-a',
        assignedAt: ts('2026-11-14T10:05:00+05:30') as any,
      }),
    ], CUTOVER, NOW);
    expect(result?.demoRequests).toBe(2);
    expect(result?.teacherScheduledSlots).toBe(0);
    expect(result?.deliveredAssessments).toBe(0);
  });

  it('excludes no-shows and reschedules even when they were marked completed', () => {
    const leads = [lead('parent-no-show', 'a'), lead('teacher-no-show', 'b'),
      lead('reschedule', 'c')];
    const outcomes = ['parent_no_show', 'teacher_no_show', 'reschedule_requested'] as const;
    const attempts = outcomes.map((outcome, index) => demo(
      'attempt-' + index, leads[index].id, {
        ...delivered, outcome, conversionStatus: 'enrolled',
        enrolledAt: ts('2026-11-16T10:00:00+05:30') as any,
      },
    ));
    const result = buildFutureDemoMilestones(leads, attempts, CUTOVER, NOW);
    expect(result?.deliveredAssessments).toBe(0);
    expect(result?.recordedEnrolments).toBe(0);
  });

  it('counts no old leads and no pre-cutover demo events or unenforced enrolment timestamps', () => {
    const leads = [lead('old', 'a', before), lead('new', 'b')];
    const result = buildFutureDemoMilestones(leads, [
      demo('old-attempt', 'old', delivered),
      demo('pre-cutover-attempt', 'new', {
        ...delivered, createdAt: ts(before) as any,
      }),
      demo('missing-enrolled-at', 'new', {
        ...delivered, conversionStatus: 'enrolled',
        enrolledAt: null,
      }),
    ], CUTOVER, NOW);
    expect(result?.websiteEnquiries).toBe(1);
    expect(result?.demoRequests).toBe(1);
    expect(result?.deliveredAssessments).toBe(1);
    expect(result?.recordedEnrolments).toBe(0);
  });

  it('keeps identity conflicts unresolved and never links a demo owned by another child', () => {
    const leads: FutureWebsiteLead[] = [
      lead('child-a', 'a'),
      { ...lead('child-b', 'b'), dedupeCanonicalLeadId: 'child-a' },
      { ...lead('child-c', 'c'), dedupeIdentityKey: null },
      lead('repeat-doc', 'a'),
      lead('child-d', 'd'),
    ];
    leads[4].demoSessionId = 'conflicting-owner';
    const result = buildFutureDemoMilestones(leads, [
      demo('conflicting-owner', 'someone-else', delivered),
    ], CUTOVER, NOW);
    expect(result?.websiteEnquiries).toBe(1);
    expect(result?.unresolvedNewWebsiteRecords).toBe(4);
    expect(result?.demoRequests).toBe(0);
  });

  it('LG-08C requires explicit delivered outcome and reports an evidence gap once per child', () => {
    const leads = [lead('a', 'a'), lead('b', 'b'), lead('c', 'c')];
    const result = buildFutureDemoMilestones(leads, [
      demo('missing-1', 'a', { ...delivered, outcome: undefined }),
      demo('missing-2', 'a', { ...delivered, outcome: 'legacy_unknown' as any }),
      demo('valid-b', 'b', { ...delivered, outcome: 'follow_up_needed' }),
      demo('missing-b', 'b', { ...delivered, outcome: undefined }),
      demo('valid-c', 'c', { ...delivered, outcome: 'not_interested' }),
    ], CUTOVER, NOW);
    expect(result?.deliveredAssessments).toBe(2);
    expect(result?.completedWithoutDeliveryEvidence).toBe(1);
  });

  it('LG-08C excludes future demo creation and invalid schedule or completion chronology', () => {
    const result = buildFutureDemoMilestones([lead('a', 'a'), lead('b', 'b'), lead('c', 'c')], [
      demo('future', 'a', { ...delivered, createdAt: ts('2026-11-21T10:00:00+05:30') as any }),
      demo('bad-slot', 'b', { ...scheduled, teacherConfirmedDate: '2026-11-31' }),
      demo('bad-completion', 'c', { ...delivered, assignedAt: ts(after) as any,
        completedAt: ts(after) as any }),
    ], CUTOVER, NOW);
    expect(result?.demoRequests).toBe(2);
    expect(result?.teacherScheduledSlots).toBe(0);
    expect(result?.deliveredAssessments).toBe(0);
    expect(result?.completedWithoutDeliveryEvidence).toBe(1);
  });

  it('LG-08C rejects future completion and enrolment before delivery or after observation', () => {
    const result = buildFutureDemoMilestones([lead('a', 'a'), lead('b', 'b'), lead('c', 'c')], [
      demo('future-completion', 'a', { ...delivered, completedAt: ts('2026-11-21T10:00:00+05:30') as any }),
      demo('early-enrolment', 'b', { ...delivered, conversionStatus: 'enrolled', enrolledAt: ts(after) as any }),
      demo('future-enrolment', 'c', { ...delivered, conversionStatus: 'enrolled',
        enrolledAt: ts('2026-11-21T10:00:00+05:30') as any }),
    ], CUTOVER, NOW);
    expect(result?.deliveredAssessments).toBe(2);
    expect(result?.recordedEnrolments).toBe(0);
    expect(result?.completedWithoutDeliveryEvidence).toBe(1);
  });

  it('L1-06 excludes conflicting canonical claims independent of row order', () => {
    const leads = [lead('a', 'a'), lead('b', 'a'), lead('c', 'c')];
    const demos = [demo('a-demo', 'a', delivered), demo('c-demo', 'c', delivered)];
    const result = buildFutureDemoMilestones(leads, demos, CUTOVER, NOW);
    expect(result?.websiteEnquiries).toBe(1);
    expect(result?.unresolvedNewWebsiteRecords).toBe(2);
    expect(result?.deliveredAssessments).toBe(1);
    expect(buildFutureDemoMilestones([...leads].reverse(), demos, CUTOVER, NOW)).toEqual(result);
  });

  it('L1-07 excludes a shared unowned demo while retaining explicit ownership', () => {
    const leads = [lead('a', 'a'), lead('b', 'b'), lead('c', 'c'), lead('d', 'd')];
    leads[0].demoSessionId = leads[1].demoSessionId = 'shared';
    leads[2].demoSessionId = leads[3].demoSessionId = 'owned';
    const result = buildFutureDemoMilestones(leads, [
      demo('shared', '', delivered), demo('owned', 'c', delivered),
    ], CUTOVER, NOW);
    expect(result?.websiteEnquiries).toBe(4);
    expect(result?.demoRequests).toBe(1);
    expect(result?.deliveredAssessments).toBe(1);
    expect(result?.ambiguousDemoRecords).toBe(1);
  });

  it('L3-11 excludes a new canonical claim when a conflicting prior claim is loaded', () => {
    const leads = [lead('prior', 'a', before), lead('current', 'a'), lead('other','b')];
    const result = buildFutureDemoMilestones(leads, [], CUTOVER, NOW);
    expect(result?.websiteEnquiries).toBe(1);
    expect(result?.unresolvedNewWebsiteRecords).toBe(1);
    expect(buildFutureDemoMilestones([...leads].reverse(), [], CUTOVER, NOW)).toEqual(result);
  });

  it('L3-11 excludes unowned demo shared with a loaded pre-cutover lead', () => {
    const leads = [lead('prior','a',before),lead('current','b')];
    leads[0].demoSessionId = leads[1].demoSessionId = 'shared';
    const result = buildFutureDemoMilestones(leads,[demo('shared','',delivered)],CUTOVER,NOW);
    expect(result?.websiteEnquiries).toBe(1);
    expect(result?.deliveredAssessments).toBe(0);
    expect(result?.ambiguousDemoRecords).toBe(1);
  });

  it('is a pure projection with no Firestore, GA4, ledger, or WhatsApp side effects', async () => {
    const source = await import('./futureDemoMilestones?raw').then((mod) => mod.default as string);
    for (const prohibited of ['firebase/firestore', 'httpsCallable', 'trackEvent',
      'window.open', 'addDoc(', 'updateDoc(', 'setDoc(', 'onSnapshot(']) {
      expect(source).not.toContain(prohibited);
    }
  });
});
