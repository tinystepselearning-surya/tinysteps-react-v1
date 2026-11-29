import { doc, runTransaction, serverTimestamp, Timestamp, type Firestore } from 'firebase/firestore';
import { buildCanonicalOperationalTeacherWriteFields } from '../../../lib/teacherIdentity';
import { canCreateEnrollmentSession, enrollmentChildIds, enrollmentRequestIstSlot } from './enrollmentSelection';
import type { Student } from '../../../types/Student';

type EnrollmentLite = {
  id: string;
  status?: string;
  archived?: boolean;
  isArchived?: boolean;
  archivedAt?: unknown;
  kidId?: unknown;
  kidIds?: unknown;
  studentId?: unknown;
  courseId?: string;
  course?: { title?: string };
  teacherId?: string;
  teacher?: { name?: string; email?: string; uid?: string; id?: string };
  parentId?: string;
  parentIds?: string[];
  feePerClass?: number;
  currency?: string;
  joinUrl?: string;
  schedule?: {
    schemaVersion?: number;
    deliveryMode?: string;
    revision?: number;
    timezone?: string;
    // Weekday mapping follows JS Date.getDay(): 0=Sun, 1=Mon, ... 6=Sat.
    weeklySlots?: Array<{
      weekday?: number;
      time?: string;
      durationMinutes?: number;
      durationMins?: number;
    }>;
    weekdays?: number[];
    timeHHmm?: string;
    durationMins?: number;
    weeksAhead?: number;
    plannedSessions?: number;
    endDateYmd?: string;
  };
  scheduleProgress?: {
    plannedSessionsTarget?: number | null;
    consumedCount?: number;
    activeFutureCount?: number;
    pausedFutureCount?: number;
    remainingCount?: number;
    plannedCompleted?: boolean;
    completionMessage?: string | null;
  };
  schedulePause?: {
    active?: boolean;
    batchId?: string | null;
    requestedCount?: number;
    remainingCount?: number;
  };
  startDate?: any; // Timestamp
  startDateYmd?: string;
  classesStartDate?: any; // Timestamp
  classesStartDateYmd?: string;
};

type SessionRequestRow = {
  id: string;
  path: string;
  teacherId: string;
  kidId: string;
  startAt: Date;
  endAt: Date;
  durationMins: number;
  note?: string;
  status?: string;
};

function dateLikeToDate(value: any): Date | null {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    const dt = value.toDate();
    if (dt instanceof Date && !Number.isNaN(dt.getTime())) return dt;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return null;
}

function safeNumber(v: any, fallback = 0): number {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

function toOptionalText(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function compactRecord<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as T;
}

export async function approveEnrollmentSessionRequest(db: Firestore, req: SessionRequestRow, candidate: { id: string }, student: Student | undefined, actorUid: string): Promise<void> {
  if (!actorUid || !req.kidId || !req.teacherId || req.path !== `teachers/${req.teacherId}/sessionRequests/${req.id}`) throw new Error('Invalid session request identity.');
  const requestRef = doc(db, req.path);
  const enrollmentRef = doc(db, 'enrollments', candidate.id);
  await runTransaction(db, async (tx) => {
    const [requestSnap, enrollmentSnap] = await Promise.all([tx.get(requestRef), tx.get(enrollmentRef)]);
    if (!requestSnap.exists() || !enrollmentSnap.exists()) throw new Error('Request or enrollment no longer exists. Refresh before retrying.');
    const currentRequest = requestSnap.data();
    const requestStart = dateLikeToDate(currentRequest.startAt);
    const requestEnd = dateLikeToDate(currentRequest.endAt);
    const requestDuration = safeNumber(currentRequest.durationMins, requestStart && requestEnd ? Math.round((requestEnd.getTime() - requestStart.getTime()) / 60000) : 35);
    const effectiveEnd = requestEnd || (requestStart ? new Date(requestStart.getTime() + requestDuration * 60000) : null);
    if (currentRequest.status !== 'requested' || currentRequest.kidId !== req.kidId || currentRequest.teacherId !== req.teacherId || requestStart?.getTime() !== req.startAt.getTime() || effectiveEnd?.getTime() !== req.endAt.getTime() || (currentRequest.note || '') !== (req.note || '')) {
      throw new Error('The request changed. Refresh and review it before approving.');
    }
    const enrollment = { ...enrollmentSnap.data(), id: enrollmentSnap.id } as EnrollmentLite;
    const members = enrollmentChildIds(enrollment);
    if (!canCreateEnrollmentSession(enrollment) || enrollment.teacherId !== req.teacherId || members.length !== 1 || members[0] !== req.kidId || !enrollment.courseId || safeNumber(enrollment.feePerClass, 0) <= 0) {
      throw new Error('The enrollment is no longer eligible for this request. Review its course, teacher and fee.');
    }

    const parentIds = (student?.parentIds || enrollment?.parentIds || []).filter(Boolean);
    const parentId = student?.primaryParentId || enrollment?.parentId || parentIds[0] || null;

    const feeAmount = safeNumber(enrollment?.feePerClass, 0);
    const currency = enrollment?.currency || 'INR';
    const courseId = enrollment?.courseId || null;
    const joinUrl = enrollment?.joinUrl || null;
    const enrollmentId = enrollment?.id || null;
    const studentName =
      toOptionalText(student?.fullName) ||
      toOptionalText((student as any)?.name) ||
      toOptionalText((student as any)?.displayName) ||
      toOptionalText((enrollment as any)?.studentName) ||
      toOptionalText((enrollment as any)?.kidName) ||
      null;
    const courseName =
      toOptionalText((enrollment as any)?.course?.title) ||
      toOptionalText((enrollment as any)?.course?.name) ||
      toOptionalText((enrollment as any)?.courseName) ||
      toOptionalText((enrollment as any)?.courseLabel) ||
      toOptionalText(courseId) ||
      null;
    const teacherName =
      toOptionalText((enrollment as any)?.teacher?.name) ||
      toOptionalText((enrollment as any)?.teacherName) ||
      toOptionalText(req.teacherId) ||
      null;
    const teacherEmail =
      toOptionalText((enrollment as any)?.teacher?.email) ||
      toOptionalText((enrollment as any)?.teacherEmail) ||
      null;

    const startAt = req.startAt;
    const endAt = req.endAt;
    if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || endAt <= startAt) throw new Error('Invalid requested session time.');
    const { date: dateStr, time: startTime } = enrollmentRequestIstSlot(startAt);
    const { time: endTime } = enrollmentRequestIstSlot(endAt);
    const hhmmCompact = startTime.replace(":", "");
    if (!enrollmentId) {
      throw new Error('No unique active or trial enrollment matches this student and teacher. Review the course assignment before approving.');
    }
    const sessionId = `${enrollmentId}_${dateStr.replace(/-/g, "")}_${hhmmCompact}`;

    const payload = compactRecord({
      enrollmentId,
      kidId: req.kidId,
      kidIds: [req.kidId],
      studentId: req.kidId,
      ...(studentName ? { studentName, kidName: studentName, childName: studentName } : {}),
      parentId,
      parentIds,
      ...buildCanonicalOperationalTeacherWriteFields(req.teacherId),
      ...(teacherName ? { teacherName } : {}),
      ...(teacherEmail ? { teacherEmail } : {}),
      courseId,
      ...(courseName ? { courseName } : {}),
      startAt: Timestamp.fromDate(startAt),
      endAt: Timestamp.fromDate(endAt),
      date: dateStr,
      startTime,
      endTime,
      status: 'scheduled',
      attendance: null,
      feeAmount,
      currency,
      joinUrl,
      notes: req.note || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: actorUid,
      updatedBy: actorUid,
      source: 'admin_approved_request',
    });

    const classSessionRef = doc(db, 'classSessions', sessionId);
    const existingSession = await tx.get(classSessionRef);
    if (existingSession.exists()) throw new Error('A class already exists for this enrollment and time. Review it before approving; the existing class and request are unchanged.');
    tx.set(classSessionRef, payload);
    tx.delete(requestRef);
  });
}
