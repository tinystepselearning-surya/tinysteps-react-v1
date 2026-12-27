import { createHash } from 'node:crypto';
import * as admin from 'firebase-admin';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  onLeadEnsureDemoRequest,
  adminRetryLeadDemoRequest,
  onOrphanDemoIdentityRepair,
  shouldEnsureDemoForLead,
} from '../src/leadDemoAutoWorkflow';
import { adminUpdateDemoConversion, claimDemoSession, reassignDemoSession } from '../src/demoSessionsLegacy';

if (!admin.apps.length) admin.initializeApp();

const describeEmulator = process.env.FIRESTORE_EMULATOR_HOST ? describe : describe.skip;
const db = admin.firestore();

const clearCollection = async (path: string) => {
  const snapshot = await db.collection(path).get();
  await Promise.all(snapshot.docs.map((docSnap) => docSnap.ref.delete()));
};

describe('automatic lead -> demo workflow guards', () => {
  it('waits for website canonicalization before creating a demo', () => {
    expect(shouldEnsureDemoForLead('lead-1', {
      source: 'website',
      parentName: 'Parent',
      childName: 'Child',
      primaryPhone: '9440436379',
      status: 'new',
    })).toBe(false);

    expect(shouldEnsureDemoForLead('lead-1', {
      source: 'website',
      parentName: 'Parent',
      childName: 'Child',
      primaryPhone: '9440436379',
      status: 'new',
      dedupeCanonicalLeadId: 'lead-1',
      dedupeIdentityKey: 'canonical-key',
    })).toBe(true);
  });

  it('creates a demo request for every canonical class preference without scheduling a booking', () => {
    const canonical = {
      source: 'website', childName: 'Child', primaryPhone: '9440436379',
      status: 'new', dedupeCanonicalLeadId: 'lead-group',
      dedupeIdentityKey: 'canonical-key',
    };
    expect(shouldEnsureDemoForLead('lead-group', { ...canonical, classFormatPreference: 'small_group' })).toBe(true);
    expect(shouldEnsureDemoForLead('lead-group', { ...canonical, classFormatPreference: 'unsure' })).toBe(true);
    expect(shouldEnsureDemoForLead('lead-group', { ...canonical, classFormatPreference: 'one_to_one' })).toBe(true);
  });

  it('never auto-creates from synthetic compatibility leads or terminal leads', () => {
    expect(shouldEnsureDemoForLead('demo_demo-1', {
      source: 'manual',
      childName: 'Child',
      primaryPhone: '9440436379',
      status: 'new',
    })).toBe(false);

    expect(shouldEnsureDemoForLead('lead-closed', {
      source: 'whatsapp',
      childName: 'Child',
      primaryPhone: '9440436379',
      status: 'not_interested',
    })).toBe(false);
  });
});

describeEmulator('automatic lead -> demo workflow emulator integrity', () => {
  beforeEach(async () => {
    await Promise.all([
      clearCollection('demoSessions'),
      clearCollection('demoSessionsPrivate'),
      clearCollection('demoSessionUniqueKeys'),
      clearCollection('leads'),
    ]);
  });

  describe('LG-06C conversion updates preserve omitted fields', () => {
    const adminUid = 'lg06c-synthetic-admin';
    const teacherUid = 'lg06c-synthetic-teacher';
    const existing = {
      status: 'completed', outcome: 'completed',
      conversionStatus: 'interested',
      recommendedCourse: 'Reading',
      recommendedClassType: 'group',
      recommendedFrequency: '3 classes / week',
      feeDiscussed: 'Synthetic quote',
      followUpDate: '2026-12-05',
      followUpCallStatus: 'completed',
      followUpCallCompletedAt: '2026-12-01',
      admissionNotConfirmedReason: 'Synthetic note',
      teacherRecommendation: 'Synthetic teacher evidence',
      history: [],
    };
    const seed = async () => {
      const ref = db.collection('demoSessions').doc('lg06c-synthetic-demo');
      await Promise.all([
        ref.set(existing),
        db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active' }),
        db.collection('users').doc(teacherUid).set({ role: 'teacher', status: 'active' }),
      ]);
      return ref;
    };
    const update = (demoId: string, data: Record<string, unknown>, uid = adminUid) =>
      adminUpdateDemoConversion.run({ auth: { uid }, data: { demoId, ...data } } as never);

    it('preserves all other conversion and teacher fields during a legacy status-only decision', async () => {
      const ref = await seed();
      const { history, ...preserved } = existing;
      expect(await update(ref.id, { conversionStatus: 'enrolled' }))
        .toMatchObject({ ok: true, demoId: ref.id, status: 'completed' });
      const result = (await ref.get()).data();
      expect(result).toMatchObject({ ...preserved, conversionStatus: 'enrolled' });
      expect(result?.history).toHaveLength(1);
      expect(result?.lastUpdatedBy).toBe(adminUid);
    });

    it('preserves call evidence and class type when the current Admin Review sends its subset', async () => {
      const ref = await seed();
      await update(ref.id, {
        conversionStatus: 'follow_up_later', recommendedCourse: 'Grammar',
        recommendedFrequency: null, feeDiscussed: ' Revised quote ',
        followUpDate: '2026-12-08', admissionNotConfirmedReason: null,
      });
      expect((await ref.get()).data()).toMatchObject({
        conversionStatus: 'follow_up_later', recommendedCourse: 'Grammar',
        recommendedFrequency: null, feeDiscussed: 'Revised quote',
        followUpDate: '2026-12-08', admissionNotConfirmedReason: null,
        recommendedClassType: 'group', followUpCallStatus: 'completed',
        followUpCallCompletedAt: '2026-12-01',
      });
    });

    it('allows full editors to explicitly clear fields and preserves existing validation', async () => {
      const ref = await seed();
      await update(ref.id, {
        conversionStatus: null, recommendedCourse: '', recommendedClassType: null,
        recommendedFrequency: null, feeDiscussed: null, followUpDate: null,
        followUpCallStatus: null, followUpCallCompletedAt: null, admissionNotConfirmedReason: null,
      });
      const cleared = (await ref.get()).data();
      for (const key of ['conversionStatus', 'recommendedCourse', 'recommendedClassType',
        'recommendedFrequency', 'feeDiscussed', 'followUpDate', 'followUpCallStatus',
        'followUpCallCompletedAt', 'admissionNotConfirmedReason']) {
        expect(cleared?.[key]).toBeNull();
      }
      await expect(update(ref.id, { conversionStatus: 'interested', followUpDate: '2026-02-30' }))
        .rejects.toMatchObject({ code: 'invalid-argument' });
      expect((await ref.get()).data()).toEqual(cleared);
    });

    it('preserves disjoint concurrent updates and rejects an immediate idempotent replay', async () => {
      const ref = await seed();
      await Promise.all([
        update(ref.id, { recommendedClassType: 'one_to_one' }),
        update(ref.id, { followUpCallStatus: 'not_reachable' }),
      ]);
      expect((await ref.get()).data()).toMatchObject({
        recommendedClassType: 'one_to_one', followUpCallStatus: 'not_reachable',
        recommendedCourse: 'Reading',
      });
      const payload = { feeDiscussed: 'Updated quote', idempotencyKey: 'lg06c-replay' };
      await update(ref.id, payload);
      const once = (await ref.get()).data();
      await update(ref.id, payload);
      expect((await ref.get()).data()).toEqual(once);
      expect(once?.history).toHaveLength(3);
    });

    it('rejects unauthorized, invalid and empty updates without modifying the record', async () => {
      const ref = await seed();
      const before = (await ref.get()).data();
      await expect(update(ref.id, { conversionStatus: 'enrolled' }, teacherUid))
        .rejects.toMatchObject({ code: 'permission-denied' });
      await expect(update(ref.id, { recommendedClassType: 'unknown' }))
        .rejects.toMatchObject({ code: 'invalid-argument' });
      await expect(update(ref.id, { idempotencyKey: 'no-fields' }))
        .rejects.toMatchObject({ code: 'invalid-argument' });
      expect((await ref.get()).data()).toEqual(before);
    });
  });

  it('auto-creates exactly one linked open demo for a canonical website enquiry', async () => {
    const leadRef = db.collection('leads').doc('website-lead-1');
    const before = await leadRef.get();
    await leadRef.set({
      parentName: 'Parent One',
      childName: 'Keerthi',
      childAge: 6,
      primaryPhone: '9440436379',
      phoneNormalized: '9440436379',
      source: 'website',
      sourceDetail: 'public_assessment_form',
      status: 'new',
      programInterest: 'Reading',
      mainConcern: 'Reading speed and word accuracy',
      urgency: 'This week',
      timezone: 'Asia/Kolkata',
      dedupeCanonicalLeadId: 'website-lead-1',
      dedupeIdentityKey: 'identity-key',
      createdAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });
    const after = await leadRef.get();

    await onLeadEnsureDemoRequest.run({
      params: { leadId: leadRef.id },
      data: { before, after },
    } as never);

    const expectedDemoId = `lead_${leadRef.id}`;
    const [leadSnap, demoSnap, privateSnap, demoList] = await Promise.all([
      leadRef.get(),
      db.collection('demoSessions').doc(expectedDemoId).get(),
      db.collection('demoSessionsPrivate').doc(expectedDemoId).get(),
      db.collection('demoSessions').get(),
    ]);

    expect(leadSnap.data()).toMatchObject({
      status: 'demo_pending_schedule',
      demoSessionId: expectedDemoId,
      demoStatus: 'open',
    });
    expect(demoSnap.data()).toMatchObject({
      leadId: leadRef.id,
      status: 'open',
      childName: 'Keerthi',
      courseInterested: 'Reading',
      autoCreatedFromLead: true,
    });
    expect(privateSnap.data()).toMatchObject({ parentPhone: '9440436379' });
    expect(demoList.size).toBe(1);

    const beforeRepeat = await leadRef.get();
    await leadRef.update({ updatedAt: admin.firestore.Timestamp.now() });
    const afterRepeat = await leadRef.get();
    await onLeadEnsureDemoRequest.run({
      params: { leadId: leadRef.id },
      data: { before: beforeRepeat, after: afterRepeat },
    } as never);

    expect((await db.collection('demoSessions').get()).size).toBe(1);
    expect((await leadRef.get()).data()?.demoSessionId).toBe(expectedDemoId);
  });

  it('retains the 13+ age band in the linked demo without inventing an exact age', async () => {
    const leadId = 'website-older-child';
    const leadRef = db.collection('leads').doc(leadId);
    const before = await leadRef.get();
    await leadRef.set({
      parentName: 'Parent One', childName: 'Teen Learner',
      childAge: null, childAgeBand: '13+',
      primaryPhone: '9440436399',
      source: 'website', sourceDetail: 'public_assessment_form',
      status: 'new', programInterest: 'Speaking',
      mainConcern: 'Speaking English with confidence',
      dedupeCanonicalLeadId: leadId, dedupeIdentityKey: 'older-child-key',
      createdAt: admin.firestore.Timestamp.now(),
    });
    const after = await leadRef.get();
    await onLeadEnsureDemoRequest.run({
      params: { leadId }, data: { before, after },
    } as never);
    const demo = (await db.collection('demoSessions').doc(`lead_${leadId}`).get()).data();
    expect(demo).toMatchObject({
      status: 'open', childAge: null, childGrade: 'Age 13+',
      childName: 'Teen Learner', leadId,
    });
    expect((await leadRef.get()).data()).toMatchObject({
      demoSessionId: `lead_${leadId}`, childAgeBand: '13+',
    });
  });

  it('automatically creates open requests for group and undecided new website leads', async () => {
    for (const [index, format] of ['small_group', 'unsure'].entries()) {
      const leadId = `auto-format-${index}`;
      const leadRef = db.collection('leads').doc(leadId);
      const before = await leadRef.get();
      await leadRef.set({
        parentName: 'Parent', childName: 'Keerthi', primaryPhone: `944043637${index}`,
        source: 'website', sourceDetail: 'public_assessment_form',
        status: 'new', classFormatPreference: format,
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: `unique-${index}`,
        programInterest: 'Phonics',
        createdAt: admin.firestore.Timestamp.now(),
      });
      const after = await leadRef.get();
      await onLeadEnsureDemoRequest.run({
        params: { leadId }, data: { before, after },
      } as never);
      const demoId = `lead_${leadId}`;
      expect((await leadRef.get()).data()).toMatchObject({
        demoSessionId: demoId, demoStatus: 'open',
      });
      expect((await db.collection('demoSessions').doc(demoId).get()).data())
        .toMatchObject({
          status: 'open', classFormatPreference: format, assessmentFormat: null,
          leadType: null, assignedTeacherId: null,
        });
    }
    expect((await db.collection('demoSessions').get()).size).toBe(2);
  });

  it('lets an authorised admin safely retry once without duplicating an existing demo', async () => {
    const leadId = 'retry-canonical';
    const leadRef = db.collection('leads').doc(leadId);
    const adminUid = 'admin-demo-retry-test';
    await db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active' });
    await leadRef.set({
      parentName: 'Parent',
      childName: 'Keerthi',
      primaryPhone: '9440436379',
      source: 'website',
      status: 'new',
      classFormatPreference: 'one_to_one',
      programInterest: 'Reading',
      dedupeCanonicalLeadId: leadId,
      dedupeIdentityKey: 'identity-key',
      createdAt: admin.firestore.Timestamp.now(),
    });
    const payload = { auth: { uid: adminUid }, data: { leadId } } as never;
    const first = await adminRetryLeadDemoRequest.run(payload);
    expect(first).toMatchObject({ ok: true, action: 'created', demoId: `lead_${leadId}` });
    const repeated = await adminRetryLeadDemoRequest.run(payload);
    expect(repeated).toMatchObject({ ok: true, action: 'already_linked', demoId: `lead_${leadId}` });
    expect((await db.collection('demoSessions').get()).size).toBe(1);
    expect((await leadRef.get()).data()?.demoSessionId).toBe(`lead_${leadId}`);
  });

  it('safely creates format-neutral demo requests for group and undecided enquiries on admin retry', async () => {
    const adminUid = 'admin-demo-retry-format-test';
    await db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active' });
    for (const [index, format] of ['small_group', 'unsure'].entries()) {
      const leadId = `retry-${format}`;
      const phone = `944043638${index}`;
      const leadRef = db.collection('leads').doc(leadId);
      await leadRef.set({
        childName: 'Keerthi', primaryPhone: phone, source: 'website',
        status: 'new', classFormatPreference: format,
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: `identity-${index}`,
      });
      const payload = { auth: { uid: adminUid }, data: { leadId } } as never;
      const result = await adminRetryLeadDemoRequest.run(payload);
      expect(result).toMatchObject({ ok: true, action: 'created', demoId: `lead_${leadId}` });
      expect(await adminRetryLeadDemoRequest.run(payload)).toMatchObject({ ok: true, action: 'already_linked' });
      const demo = (await db.collection('demoSessions').doc(result.demoId).get()).data();
      expect(demo).toMatchObject({ status: 'open', leadType: null, classFormatPreference: format, assessmentFormat: null });
      expect((await leadRef.get()).data()).toMatchObject({ demoStatus: 'open', demoSessionId: result.demoId });
    }
    expect((await db.collection('demoSessions').get()).size).toBe(2);
  });

  it('prevents teacher self-claim from bypassing the admin format decision', async () => {
    const adminUid = 'admin-claim-guard';
    const teacherUid = 'teacher-claim-guard';
    const leadId = 'undecided-claim-guard';
    await Promise.all([
      db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active' }),
      db.collection('users').doc(teacherUid).set({ role: 'teacher', status: 'active', name: 'Demo Teacher' }),
      db.collection('leads').doc(leadId).set({
        parentName: 'Parent', childName: 'Keerthi', primaryPhone: '9440436397',
        source: 'website', status: 'new', classFormatPreference: 'unsure',
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: 'guard-identity',
      }),
    ]);
    const result = await adminRetryLeadDemoRequest.run({
      auth: { uid: adminUid }, data: { leadId },
    } as never);
    const before = (await db.collection('demoSessions').doc(result.demoId).get()).data();
    expect(before).toMatchObject({ status: 'open', classFormatPreference: 'unsure', assessmentFormat: null });
    await expect(claimDemoSession.run({
      auth: { uid: teacherUid },
      data: { demoId: result.demoId, teacherConfirmedDate: '2026-11-16', teacherConfirmedTime: '10:00' },
    } as never)).rejects.toThrow(/Admin must choose assessment delivery/);
    const after = (await db.collection('demoSessions').doc(result.demoId).get()).data();
    expect(after).toMatchObject({ status: 'open', assignedTeacherId: null });
  });

  it('records the chosen assessment delivery without overwriting the parent group preference', async () => {
    const adminUid = 'admin-assessment-format';
    const teacherUid = 'teacher-assessment-format';
    const leadId = 'group-assessment-selection';
    await Promise.all([
      db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active', name: 'Admissions Admin' }),
      db.collection('users').doc(teacherUid).set({ role: 'teacher', status: 'active', name: 'Demo Teacher' }),
      db.collection('leads').doc(leadId).set({
        parentName: 'Parent', childName: 'Keerthi', primaryPhone: '9440436398',
        source: 'website', status: 'new', classFormatPreference: 'small_group',
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: 'group-format-identity',
      }),
    ]);
    const result = await adminRetryLeadDemoRequest.run({
      auth: { uid: adminUid }, data: { leadId },
    } as never);
    expect((await db.collection('demoSessions').doc(result.demoId).get()).data())
      .toMatchObject({ status: 'open', leadType: null, classFormatPreference: 'small_group' });

    await reassignDemoSession.run({
      auth: { uid: adminUid },
      data: {
        demoId: result.demoId,
        assignedTeacherId: teacherUid,
        assignedTeacherName: 'Demo Teacher',
        assessmentFormat: 'one_to_one',
      },
    } as never);

    expect((await db.collection('demoSessions').doc(result.demoId).get()).data()).toMatchObject({
      status: 'assigned',
      assessmentFormat: 'one_to_one',
      leadType: '1:1',
      classFormatPreference: 'small_group',
      assignedTeacherId: teacherUid,
    });
    expect((await db.collection('leads').doc(leadId).get()).data()?.classFormatPreference).toBe('small_group');
  });

  it('refuses inactive teachers and takes the assigned name from the verified teacher profile', async () => {
    const adminUid = 'admin-teacher-active-guard';
    const teacherUid = 'inactive-teacher-guard';
    const leadId = 'teacher-active-guard';
    await Promise.all([
      db.collection('users').doc(adminUid).set({ role: 'admin', status: 'active' }),
      db.collection('users').doc(teacherUid).set({ role: 'teacher', status: 'inactive', name: 'Verified Teacher' }),
      db.collection('leads').doc(leadId).set({
        parentName: 'Parent', childName: 'Keerthi', primaryPhone: '9440436396',
        source: 'website', status: 'new', classFormatPreference: 'unsure',
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: 'teacher-active-identity',
      }),
    ]);
    const { demoId } = await adminRetryLeadDemoRequest.run({
      auth: { uid: adminUid }, data: { leadId },
    } as never);
    const assignment = {
      auth: { uid: adminUid },
      data: {
        demoId, assignedTeacherId: teacherUid,
        assignedTeacherName: 'Unverified Name', assessmentFormat: 'one_to_one',
      },
    } as never;
    await expect(reassignDemoSession.run(assignment)).rejects.toThrow(/teacher is no longer active/i);
    expect((await db.collection('demoSessions').doc(demoId).get()).data()).toMatchObject({
      status: 'open', assignedTeacherId: null, assessmentFormat: null,
    });

    await db.collection('users').doc(teacherUid).update({ status: 'active' });
    await reassignDemoSession.run(assignment);
    expect((await db.collection('demoSessions').doc(demoId).get()).data()).toMatchObject({
      status: 'assigned', assignedTeacherId: teacherUid, assignedTeacherName: 'Verified Teacher',
    });
  });

  it('refuses a conflicting owned demo instead of creating a second parent-child request', async () => {
    const uid = 'admin-owned-conflict-test';
    const leadId = 'canonical-owned-conflict';
    const existingDemoId = 'existing-owned-demo';
    const key = createHash('sha256').update('keerthi|9440436379').digest('hex');
    await Promise.all([
      db.collection('users').doc(uid).set({ role: 'admin', status: 'active' }),
      db.collection('leads').doc(leadId).set({
        parentName: 'Parent', childName: 'Keerthi', primaryPhone: '9440436379',
        source: 'website', status: 'new', classFormatPreference: 'one_to_one',
        dedupeCanonicalLeadId: leadId, dedupeIdentityKey: 'identity-key',
      }),
      db.collection('demoSessions').doc(existingDemoId).set({
        childName: 'Keerthi', leadId: 'another-canonical-owner', status: 'open',
      }),
      db.collection('demoSessionsPrivate').doc(existingDemoId).set({
        parentPhone: '9440436379', parentPhoneKey: '9440436379',
      }),
      db.collection('demoSessionUniqueKeys').doc(key).set({
        demoId: existingDemoId, dedupeKey: key,
      }),
    ]);
    await expect(adminRetryLeadDemoRequest.run({
      auth: { uid }, data: { leadId },
    } as never)).rejects.toThrow(/identity or ownership review/);
    const demos = await db.collection('demoSessions').get();
    expect(demos.size).toBe(1);
    expect(demos.docs[0].id).toBe(existingDemoId);
    expect((await db.collection('leads').doc(leadId).get()).data()?.demoSessionId).toBeUndefined();
  });

  it('rejects unauthenticated demo retries without touching a lead', async () => {
    await expect(adminRetryLeadDemoRequest.run({
      data: { leadId: 'any-lead' },
    } as never)).rejects.toThrow(/Sign in required/);
    expect((await db.collection('demoSessions').get()).size).toBe(0);
  });

  it('repairs an orphan completed demo onto the real lead and removes the safe synthetic duplicate', async () => {
    const realLeadRef = db.collection('leads').doc('real-lead');
    const demoRef = db.collection('demoSessions').doc('demo-orphan');
    const syntheticLeadRef = db.collection('leads').doc('demo_demo-orphan');

    await Promise.all([
      realLeadRef.set({
        parentName: 'Parent',
        childName: 'Keerthi',
        primaryPhone: '9440436379',
        phoneNormalized: '9440436379',
        source: 'website',
        status: 'new',
        dedupeCanonicalLeadId: 'real-lead',
        dedupeIdentityKey: 'identity-key',
        createdAt: admin.firestore.Timestamp.now(),
      }),
      demoRef.set({
        parentName: 'Parent',
        childName: 'Keerthi',
        childGrade: '1',
        courseInterested: 'Reading',
        source: 'Website',
        status: 'completed',
        outcome: 'completed',
        leadId: 'demo_demo-orphan',
        assignedTeacherId: 'teacher-1',
        assignedTeacherName: 'Teacher One',
        completedAt: admin.firestore.Timestamp.now(),
        createdAt: admin.firestore.Timestamp.now(),
        lastUpdatedAt: admin.firestore.Timestamp.now(),
      }),
      db.collection('demoSessionsPrivate').doc('demo-orphan').set({
        parentPhone: '+91 94404 36379',
        parentPhoneKey: '919440436379',
      }),
      syntheticLeadRef.set({
        parentName: 'Parent',
        childName: 'Keerthi',
        primaryPhone: '+91 94404 36379',
        phoneNormalized: '9440436379',
        source: 'manual',
        sourceDetail: 'manual_demo_request',
        status: 'demo_completed',
        demoSessionId: 'demo-orphan',
        demoIds: ['demo-orphan'],
      }),
    ]);

    const before = await demoRef.get();
    await demoRef.update({ lastUpdatedAt: admin.firestore.Timestamp.now() });
    const after = await demoRef.get();

    await onOrphanDemoIdentityRepair.run({
      params: { demoId: demoRef.id },
      data: { before, after },
    } as never);

    expect((await demoRef.get()).data()?.leadId).toBe(realLeadRef.id);
    expect((await realLeadRef.get()).data()).toMatchObject({
      demoSessionId: demoRef.id,
      demoStatus: 'completed',
      status: 'demo_completed',
    });
    expect((await syntheticLeadRef.get()).exists).toBe(false);
  });
});
