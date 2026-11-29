import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { approveEnrollmentSessionRequest } from '../../pages/admin/StudentManagement/sessionRequestApproval';

const projectId = 'demo-tinysteps-schedule-approval';
const actor = 'test-admin';
const teacher = 'test-teacher';
const kid = 'test-kid';
const enrollmentId = 'test-enrollment';
const startAt = new Date('2026-11-29T18:45:00Z');
const endAt = new Date('2026-11-29T19:20:00Z');
const sessionId = enrollmentId + '_20261130_0015';
const request = (id = 'request-1') => ({
  id, path: 'teachers/' + teacher + '/sessionRequests/' + id,
  teacherId: teacher, kidId: kid, startAt, endAt, durationMins: 35, note: 'makeup', status: 'requested',
});
const requestData = {
  teacherId: teacher, kidId: kid, startAt: Timestamp.fromDate(startAt),
  endAt: Timestamp.fromDate(endAt), durationMins: 35, note: 'makeup', status: 'requested',
};
let env: RulesTestEnvironment;
// Rules testing exposes the compat SDK type. Modular Firestore operations
// unwrap its delegate at runtime; keep this bridge restricted to test fixtures.
const asModularFirestore = (db: ReturnType<ReturnType<RulesTestEnvironment['authenticatedContext']>['firestore']>): Firestore => db as unknown as Firestore;
const adminDb = () => asModularFirestore(env.authenticatedContext(actor).firestore());
const approve = (id = 'request-1') => approveEnrollmentSessionRequest(adminDb(), request(id), { id: enrollmentId }, undefined, actor);
const snapshot = async () => {
  const db = adminDb();
  return { request: await getDoc(doc(db, request().path)), sessions: await getDocs(collection(db, 'classSessions')) };
};

describe('admin session approval against real Firestore rules and transactions', () => {
  beforeAll(async () => {
    if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8085' ||
      process.env.GCLOUD_PROJECT !== projectId || process.env.GOOGLE_CLOUD_PROJECT !== projectId ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_TOKEN) {
      throw new Error('Refusing non-isolated scheduling emulator environment');
    }
    env = await initializeTestEnvironment({ projectId, firestore: {
      host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8'),
    } });
  });
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await Promise.all([
        setDoc(doc(db, 'users', actor), { role: 'admin', status: 'active' }),
        setDoc(doc(db, 'users', teacher), { role: 'teacher', status: 'active' }),
        setDoc(doc(db, 'enrollments', enrollmentId), { kidId: kid, kidIds: [kid], teacherId: teacher, courseId: 'grammar', parentId: 'test-parent', parentIds: ['test-parent'], status: 'active', feePerClass: 400 }),
        setDoc(doc(db, request().path), requestData),
      ]);
    });
  });
  afterAll(async () => { await env?.cleanup(); });

  it('creates the canonical IST session and consumes the request atomically', async () => {
    await approve();
    const state = await snapshot();
    expect(state.request.exists()).toBe(false);
    expect(state.sessions.size).toBe(1);
    expect(state.sessions.docs[0].id).toBe(sessionId);
    expect(state.sessions.docs[0].data()).toMatchObject({
      enrollmentId, teacherId: teacher, kidIds: [kid], parentId: 'test-parent',
      courseId: 'grammar', status: 'scheduled', attendance: null, feeAmount: 400,
      date: '2026-11-30', startTime: '00:15', endTime: '00:50', createdBy: actor,
    });
  });

  it('preserves an existing completed, billed class and the pending request', async () => {
    const old = { status: 'completed', attendance: { [kid]: 'present' }, feeAmount: 400, revenueAccrued: true, locked: true };
    await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), 'classSessions', sessionId), old));
    await expect(approve()).rejects.toThrow('A class already exists');
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.size).toBe(1);
    expect(state.sessions.docs[0].data()).toEqual(old);
  });

  it.each(['discontinued', 'completed', 'paused', 'archived'])('rejects %s enrollment and preserves request', async status => {
    await updateDoc(doc(adminDb(), 'enrollments', enrollmentId), { status });
    await expect(approve()).rejects.toThrow('no longer eligible');
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.empty).toBe(true);
  });

  it('rejects a changed request without consuming it', async () => {
    await updateDoc(doc(adminDb(), request().path), { note: 'changed' });
    await expect(approve()).rejects.toThrow('request changed');
    const state = await snapshot();
    expect(state.request.data()?.note).toBe('changed');
    expect(state.sessions.empty).toBe(true);
  });

  it('rejects a reassigned teacher without consuming the request', async () => {
    await updateDoc(doc(adminDb(), 'enrollments', enrollmentId), { teacherId: 'new-teacher' });
    await expect(approve()).rejects.toThrow('no longer eligible');
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.empty).toBe(true);
  });

  it('does not convert a group enrollment into an individual session', async () => {
    await updateDoc(doc(adminDb(), 'enrollments', enrollmentId), { kidIds: [kid, 'other-kid'] });
    await expect(approve()).rejects.toThrow('no longer eligible');
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.empty).toBe(true);
  });

  it('keeps the request when Firestore rejects session creation', async () => {
    await updateDoc(doc(adminDb(), 'enrollments', enrollmentId), { parentId: null, parentIds: [] });
    await expect(approve()).rejects.toThrow();
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.empty).toBe(true);
  });

  it('allows just one concurrent approval of the same request', async () => {
    const results = await Promise.allSettled([approve(), approve()]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    const state = await snapshot();
    expect(state.request.exists()).toBe(false);
    expect(state.sessions.size).toBe(1);
  });

  it('allows only one of two requests for the same enrollment and slot', async () => {
    await setDoc(doc(adminDb(), request('request-2').path), requestData);
    const results = await Promise.allSettled([approve(), approve('request-2')]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    const db = adminDb();
    const remaining = await Promise.all([getDoc(doc(db, request().path)), getDoc(doc(db, request('request-2').path))]);
    expect(remaining.filter(s => s.exists())).toHaveLength(1);
    expect((await getDocs(collection(db, 'classSessions'))).size).toBe(1);
  });

  it('denies a teacher attempting direct approval even with their own request', async () => {
    const db = asModularFirestore(env.authenticatedContext(teacher).firestore());
    await expect(approveEnrollmentSessionRequest(db, request(), { id: enrollmentId }, undefined, teacher)).rejects.toThrow();
    const state = await snapshot();
    expect(state.request.exists()).toBe(true);
    expect(state.sessions.empty).toBe(true);
  });
});
