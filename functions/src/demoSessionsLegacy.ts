import * as admin from 'firebase-admin';
import { createHash } from 'crypto';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import * as logger from 'firebase-functions/logger';
import { normalizeDemoStatus, normalizeFinancialStatus, normalizeLowerStatus } from './helpers/status';

if (!admin.apps.length) {
  admin.initializeApp();
}

const REGION = 'asia-south1';
const IST_OFFSET_MINUTES = 330;
const DEMO_COMPLETION_PAYOUT_AMOUNT = 100;
const DEMO_ENROLLMENT_BONUS_AMOUNT = 100;
const DEMO_UNIQUE_KEYS_COLLECTION = 'demoSessionUniqueKeys';
const VALID_DEMO_OUTCOMES = new Set([
  'completed',
  'parent_no_show',
  'teacher_no_show',
  'reschedule_requested',
  'not_interested',
  'follow_up_needed',
]);
const VALID_CHILD_LEVELS = new Set([
  'below_grade_level',
  'near_grade_level',
  'at_grade_level',
  'above_grade_level',
]);
const VALID_READING_LEVELS = new Set([
  'non_reader',
  'beginner_reader',
  'developing_reader',
  'fluent_reader',
]);
const VALID_PHONICS_AWARENESS = new Set(['needs_support', 'basic', 'good', 'strong']);
const VALID_GRAMMAR_EVALUATION = new Set(['needs_support', 'basic', 'good', 'strong']);
const VALID_SPEAKING_CONFIDENCE = new Set(['very_low', 'low', 'medium', 'high']);
const VALID_ATTENTION_SPAN = new Set(['short', 'moderate', 'good', 'strong']);
const VALID_PARENT_EXPECTATIONS = new Set([
  'school_support',
  'phonics_improvement',
  'grammar_improvement',
  'reading_improvement',
  'speaking_confidence',
  'exam_preparation',
  'mixed_goals',
]);
const VALID_NEXT_STEPS = new Set([
  'start_trial_classes',
  'start_weekly_program',
  'one_to_one_plan',
  'group_batch_plan',
  'reassess_later',
]);
const VALID_CONVERSION_STATUSES = new Set([
  'interested',
  'enrolled',
  'not_interested',
  'follow_up_later',
  'wrong_fit',
  'no_response',
]);
const VALID_CLASS_TYPES = new Set(['one_to_one', 'group']);
const VALID_FOLLOW_UP_CALL_STATUSES = new Set([
  'pending',
  'completed',
  'not_reachable',
  'not_required',
]);

type DemoStatus = 'open' | 'assigned' | 'completed' | 'cancelled';
type DemoTrack = 'phonics' | 'grammar' | 'speaking';
type LeadInterestTrack = 'phonics' | 'grammar' | 'public_speaking';
type LeadSource = 'website' | 'whatsapp' | 'instagram' | 'referral' | 'manual';
const MAX_HISTORY_ENTRIES = 40;

interface DemoHistoryEntry {
  action: string;
  actorId?: string | null;
  actorName?: string | null;
  atMs: number;
  note?: string | null;
}

interface CallerProfile {
  uid: string;
  role: string;
  displayName: string;
  isAdmin: boolean;
  isTeacher: boolean;
  eligibleTracks: DemoTrack[];
}

const normalizeRole = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const role = value.trim().toLowerCase();
  if (role === 'learningpartner') return 'learning-partner';
  return role;
};

const cleanRequiredText = (value: unknown, fieldName: string, maxLength = 500): string => {
  if (typeof value !== 'string') {
    throw new HttpsError('invalid-argument', `${fieldName} is required`);
  }
  const cleaned = value.trim();
  if (!cleaned) {
    throw new HttpsError('invalid-argument', `${fieldName} is required`);
  }
  if (cleaned.length > maxLength) {
    throw new HttpsError('invalid-argument', `${fieldName} is too long`);
  }
  return cleaned;
};

const cleanOptionalText = (value: unknown, maxLength = 2000): string | null => {
  if (value == null) return null;
  if (typeof value !== 'string') {
    throw new HttpsError('invalid-argument', 'Invalid text field');
  }
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (cleaned.length > maxLength) {
    throw new HttpsError('invalid-argument', 'Text field is too long');
  }
  return cleaned;
};

const DATE_INPUT_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const formatDateInput = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const todayDateInput = (): string => formatDateInput(new Date());

const requestDateTimestamp = (value: string): FirebaseFirestore.Timestamp =>
  admin.firestore.Timestamp.fromDate(new Date(`${value}T12:00:00+05:30`));

const cleanOptionalDateInput = (value: unknown, fieldName: string): string | null => {
  if (value == null) return null;
  if (typeof value !== 'string') {
    throw new HttpsError('invalid-argument', `${fieldName} is invalid`);
  }
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (!DATE_INPUT_REGEX.test(cleaned)) {
    throw new HttpsError('invalid-argument', `${fieldName} must be in YYYY-MM-DD format`);
  }

  const [yearText, monthText, dayText] = cleaned.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new HttpsError('invalid-argument', `${fieldName} is not a valid date`);
  }
  return cleaned;
};

const cleanOptionalEnum = (value: unknown, fieldName: string, allowedValues: Set<string>): string | null => {
  if (value == null) return null;
  if (typeof value !== 'string') {
    throw new HttpsError('invalid-argument', `${fieldName} is invalid`);
  }
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (!allowedValues.has(cleaned)) {
    throw new HttpsError('invalid-argument', `${fieldName} is invalid`);
  }
  return cleaned;
};

const cleanOptionalAge = (value: unknown): number | null => {
  if (value == null || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HttpsError('invalid-argument', 'childAge must be a valid number');
  }
  if (value < 0 || value > 25) {
    throw new HttpsError('invalid-argument', 'childAge is out of valid range');
  }
  return Math.round(value);
};

const pickOptionalText = (value: unknown, maxLength = 2000): string | null => {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  if (!cleaned) return null;
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
};

const toDate = (value: unknown): Date | null => {
  if (!value) return null;
  if (value instanceof Date && !isNaN(value.getTime())) return value;
  if (typeof value === 'object' && value !== null && typeof (value as any).toDate === 'function') {
    const date = (value as any).toDate();
    return date instanceof Date && !isNaN(date.getTime()) ? date : null;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string') {
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }
  return null;
};

const monthKeyFromTimestampIST = (value: unknown): string => {
  const baseDate = toDate(value) || new Date();
  const istMs = baseDate.getTime() + IST_OFFSET_MINUTES * 60 * 1000;
  const istDate = new Date(istMs);
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const normalizeStatusValue = (value: unknown): string => {
  return normalizeLowerStatus(value);
};

const toFiniteNumber = (value: unknown): number => {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
      ? Number(value)
      : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

const resolveEarningPaidAmount = (earning: Record<string, unknown>, amount: number): number => {
  const status = normalizeFinancialStatus(earning.status);
  const paidAmountRaw = Math.max(toFiniteNumber(earning.paidAmount), 0);
  if (paidAmountRaw > 0) {
    return Math.min(amount, paidAmountRaw);
  }
  if (status === 'paid' || status === 'settled') {
    return amount;
  }
  return 0;
};

const isDemoTeacherEarningSource = (value: unknown): boolean => {
  const source = normalizeStatusValue(value);
  return source === 'demo_completed' || source === 'demo_enrolled_bonus';
};

const normalizeTextForKey = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizePhoneForKey = (value: string): string => value.replace(/[^\d]/g, '');

const chunkArray = <T>(items: T[], size: number): T[][] => {
  if (size <= 0 || items.length === 0) return [];
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const buildDemoDedupeKey = (childName: string, parentPhone: string): string => {
  const normalizedChild = normalizeTextForKey(childName);
  const normalizedPhone = normalizePhoneForKey(parentPhone);
  if (!normalizedChild || !normalizedPhone) {
    throw new HttpsError('invalid-argument', 'Child name and parent phone are required');
  }

  return createHash('sha256')
    .update(`${normalizedChild}|${normalizedPhone}`)
    .digest('hex');
};

const normalizeTrack = (value: string): DemoTrack | null => {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.includes('phonics') || normalized.includes('reading')) return 'phonics';
  if (normalized.includes('grammar') || normalized.includes('writing')) return 'grammar';
  if (
    normalized.includes('speaking') ||
    normalized.includes('communication') ||
    normalized.includes('public speaking')
  ) {
    return 'speaking';
  }
  return null;
};

const mapCourseInterestedToLeadTrack = (value: string): LeadInterestTrack => {
  const normalized = value.trim().toLowerCase();
  if (normalized.includes('grammar') || normalized.includes('writing')) return 'grammar';
  if (
    normalized.includes('public speaking') ||
    normalized.includes('speaking') ||
    normalized.includes('communication')
  ) {
    return 'public_speaking';
  }
  return 'phonics';
};

const mapDemoSourceToLeadSource = (value: string | null): LeadSource => {
  const normalized = (value || '').trim().toLowerCase();
  if (normalized === 'website') return 'website';
  if (normalized === 'whatsapp') return 'whatsapp';
  if (normalized === 'instagram') return 'instagram';
  if (normalized === 'referral') return 'referral';
  return 'manual';
};

const toStringArray = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  if (typeof value === 'string') return [value];
  return [];
};

const normalizeHistory = (value: unknown): DemoHistoryEntry[] => {
  if (!Array.isArray(value)) return [];

  const history = value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      action: typeof item.action === 'string' ? item.action : '',
      actorId: typeof item.actorId === 'string' ? item.actorId : null,
      actorName: typeof item.actorName === 'string' ? item.actorName : null,
      atMs: typeof item.atMs === 'number' ? item.atMs : 0,
      note: typeof item.note === 'string' ? item.note : null,
    }))
    .filter((item) => item.action && item.atMs > 0);

  return history.slice(-MAX_HISTORY_ENTRIES);
};

const appendHistoryEntry = (
  existing: unknown,
  entry: DemoHistoryEntry,
): DemoHistoryEntry[] => [...normalizeHistory(existing).slice(-(MAX_HISTORY_ENTRIES - 1)), entry];

const makeHistoryEntry = (
  action: string,
  caller: CallerProfile,
  note?: string | null,
): DemoHistoryEntry => ({
  action,
  actorId: caller.uid,
  actorName: caller.displayName,
  atMs: Date.now(),
  note: note || null,
});

const assertAuth = (auth: { uid?: string } | null | undefined): string => {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sign in required');
  }
  return auth.uid;
};

async function getCallerProfile(auth: any): Promise<CallerProfile> {
  const uid = assertAuth(auth);
  const db = admin.firestore();
  const userSnap = await db.collection('users').doc(uid).get();

  if (!userSnap.exists) {
    throw new HttpsError('permission-denied', 'User profile not found');
  }

  const userData = userSnap.data() || {};
  const status = normalizeStatusValue(userData.status);
  if (status && status !== 'active') {
    throw new HttpsError('permission-denied', 'User profile is not active');
  }

  const role =
    normalizeRole(userData.role) ||
    (
      Array.isArray(userData.roles)
        ? userData.roles
            .map((value: unknown) => normalizeRole(value))
            .find((value: CallerProfile['role'] | null) => Boolean(value)) || null
        : null
    );

  if (!role) {
    throw new HttpsError('permission-denied', 'User role not found');
  }

  const displayName =
    pickOptionalText(userData.name, 120) ||
    pickOptionalText(userData.displayName, 120) ||
    pickOptionalText(auth?.token?.name, 120) ||
    pickOptionalText(auth?.token?.email, 120) ||
    'Teacher';

  const rawTrackValues = [
    ...toStringArray(userData.specialization),
    ...toStringArray(userData.specializations),
    ...toStringArray(userData.subjects),
  ];
  const eligibleTracks = Array.from(
    new Set(
      rawTrackValues
        .map((value) => normalizeTrack(value))
        .filter((value): value is DemoTrack => Boolean(value)),
    ),
  );

  return {
    uid,
    role,
    displayName,
    isAdmin: role === 'admin',
    isTeacher: role === 'teacher',
    eligibleTracks,
  };
}

interface DemoEarningWriteInput {
  demoId: string;
  teacherId: string;
  teacherName: string;
  amount: number;
  monthKey: string;
  earningId: string;
  earningSource: string;
  courseInterested: unknown;
  parentName: unknown;
  childName: unknown;
}

async function createDemoTeacherEarningIfMissing(input: DemoEarningWriteInput): Promise<boolean> {
  const db = admin.firestore();
  // Canonical finance source: teacherEarnings event docs.
  // Monthly teacher rollups are derived downstream by onTeacherEarningsRollupWrite.
  const earningRef = db.collection('teacherEarnings').doc(input.earningId);
  const courseInterested = pickOptionalText(input.courseInterested, 120);
  const parentName = pickOptionalText(input.parentName, 120);
  const childName = pickOptionalText(input.childName, 120);

  return db.runTransaction(async (tx) => {
    const earningSnap = await tx.get(earningRef);
    const existing = earningSnap.exists ? ((earningSnap.data() || {}) as Record<string, unknown>) : null;
    const existingStatus = normalizeStatusValue(existing?.status);
    const existingAmount = Math.max(toFiniteNumber(existing?.amount), 0);
    const existingPaidAmount =
      existing && existingAmount > 0 ? resolveEarningPaidAmount(existing, existingAmount) : 0;

    if (earningSnap.exists && (existingStatus !== 'void' || existingPaidAmount > 0)) return false;

    const earningPayload: Record<string, unknown> = {
      demoId: input.demoId,
      teacherId: input.teacherId,
      teacherName: input.teacherName,
      amount: input.amount,
      currency: 'INR',
      status: 'unpaid',
      monthKey: input.monthKey,
      source: input.earningSource,
      courseId: courseInterested || null,
      enrollmentId: null,
      kidId: null,
      parentName: parentName || null,
      childName: childName || null,
      earnedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      // Ensure a previously voided payout can be re-issued after reopen + second completion.
      paidAmount: admin.firestore.FieldValue.delete(),
      paidAt: admin.firestore.FieldValue.delete(),
      payoutIds: admin.firestore.FieldValue.delete(),
      voidedAt: admin.firestore.FieldValue.delete(),
      voidReason: admin.firestore.FieldValue.delete(),
      correctedBy: admin.firestore.FieldValue.delete(),
      correctedAt: admin.firestore.FieldValue.delete(),
    };

    if (!earningSnap.exists) {
      earningPayload.createdAt = admin.firestore.FieldValue.serverTimestamp();
    }

    tx.set(earningRef, earningPayload, { merge: true });

    return true;
  });
}

export const onDemoSessionEarningsWrite = onDocumentWritten(
  {
    document: 'demoSessions/{demoId}',
    region: REGION,
  },
  async (event) => {
    const change = event.data;
    if (!change || !change.after.exists) return;

    const demoId = String(event.params.demoId || '').trim();
    if (!demoId) return;
    const before = change.before.exists ? change.before.data() || {} : {};
    const after = change.after.data() || {};

    const beforeStatus = normalizeDemoStatus(before.status);
    const afterStatus = normalizeDemoStatus(after.status);
    const beforeConversion = normalizeStatusValue(before.conversionStatus);
    const afterConversion = normalizeStatusValue(after.conversionStatus);

    const shouldCreditCompletion = beforeStatus !== 'completed' && afterStatus === 'completed';
    const shouldCreditEnrollment = beforeConversion !== 'enrolled' && afterConversion === 'enrolled';
    if (!shouldCreditCompletion && !shouldCreditEnrollment) return;

    const teacherId = pickOptionalText(after.assignedTeacherId, 120);
    const teacherName = pickOptionalText(after.assignedTeacherName, 120) || 'Teacher';

    if (!teacherId) {
      logger.warn('Skipping demo payout: assigned teacher missing', {
        demoId,
        shouldCreditCompletion,
        shouldCreditEnrollment,
      });
      return;
    }

    if (shouldCreditCompletion) {
      const completionMonthKey = monthKeyFromTimestampIST(
        after.completedAt || after.lastUpdatedAt || new Date(),
      );
      const completionEarningId = `demo_${demoId}_completion`;
      const createdCompletionEarning = await createDemoTeacherEarningIfMissing({
        demoId,
        teacherId,
        teacherName,
        amount: DEMO_COMPLETION_PAYOUT_AMOUNT,
        monthKey: completionMonthKey,
        earningId: completionEarningId,
        earningSource: 'demo_completed',
        courseInterested: after.courseInterested,
        parentName: after.parentName,
        childName: after.childName,
      });

      if (createdCompletionEarning) {
        logger.info('Demo completion earning credited', {
          demoId,
          teacherId,
          earningId: completionEarningId,
          amount: DEMO_COMPLETION_PAYOUT_AMOUNT,
          monthKey: completionMonthKey,
        });
      }
    }

    if (shouldCreditEnrollment) {
      const enrollmentMonthKey = monthKeyFromTimestampIST(after.lastUpdatedAt || new Date());
      const enrollmentEarningId = `demo_${demoId}_enrollment_bonus`;
      const createdEnrollmentEarning = await createDemoTeacherEarningIfMissing({
        demoId,
        teacherId,
        teacherName,
        amount: DEMO_ENROLLMENT_BONUS_AMOUNT,
        monthKey: enrollmentMonthKey,
        earningId: enrollmentEarningId,
        earningSource: 'demo_enrolled_bonus',
        courseInterested: after.courseInterested,
        parentName: after.parentName,
        childName: after.childName,
      });

      if (createdEnrollmentEarning) {
        logger.info('Demo enrollment bonus credited', {
          demoId,
          teacherId,
          earningId: enrollmentEarningId,
          amount: DEMO_ENROLLMENT_BONUS_AMOUNT,
          monthKey: enrollmentMonthKey,
        });
      }
    }
  },
);

interface AdminUpsertDemoSessionRequest {
  demoId?: string;
  leadId?: string | null;
  forceCreate?: boolean;
  parentName: string;
  parentPhone: string;
  leadType?: string | null;
  childName: string;
  childGrade: string;
  childAge?: number | null;
  courseInterested: string;
  source?: string | null;
  demoMode?: string | null;
  preferredDateTimeText: string;
  requestReceivedDate?: string | null;
  timezone?: string | null;
  adminNotes?: string | null;
}

interface AdminUpsertDemoSessionResponse {
  ok: boolean;
  demoId: string;
  status: DemoStatus;
}

interface AdminCheckDemoPhoneConflictsRequest {
  parentPhone: string;
}

interface AdminCheckDemoPhoneConflictsResponse {
  ok: boolean;
  normalizedPhone: string;
  hasConflicts: boolean;
  counts: {
    demoRequests: number;
    leads: number;
    parentProfiles: number;
    enrollments: number;
  };
  samples: {
    demoIds: string[];
    leadIds: string[];
    parentIds: string[];
    enrollmentIds: string[];
  };
}

interface AdminUpdateDemoConversionRequest {
  demoId: string;
  conversionStatus?: string | null;
  recommendedCourse?: string | null;
  recommendedClassType?: string | null;
  recommendedFrequency?: string | null;
  feeDiscussed?: string | null;
  followUpDate?: string | null;
  followUpCallStatus?: string | null;
  followUpCallCompletedAt?: string | null;
  admissionNotConfirmedReason?: string | null;
  idempotencyKey?: string | null;
}

export const adminUpdateDemoConversion = onCall<AdminUpdateDemoConversionRequest>(
  { region: REGION },
  async (request): Promise<AdminUpsertDemoSessionResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can update conversion follow-up');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const conversionStatus = cleanOptionalEnum(
      request.data?.conversionStatus,
      'conversionStatus',
      VALID_CONVERSION_STATUSES,
    );
    const recommendedCourse = cleanOptionalText(request.data?.recommendedCourse, 120);
    const recommendedClassType = cleanOptionalEnum(
      request.data?.recommendedClassType,
      'recommendedClassType',
      VALID_CLASS_TYPES,
    );
    const recommendedFrequency = cleanOptionalText(request.data?.recommendedFrequency, 120);
    const feeDiscussed = cleanOptionalText(request.data?.feeDiscussed, 200);
    const followUpDate = cleanOptionalDateInput(request.data?.followUpDate, 'followUpDate');
    const followUpCallStatus = cleanOptionalEnum(
      request.data?.followUpCallStatus,
      'followUpCallStatus',
      VALID_FOLLOW_UP_CALL_STATUSES,
    );
    const followUpCallCompletedAt = cleanOptionalDateInput(
      request.data?.followUpCallCompletedAt,
      'followUpCallCompletedAt',
    );
    const admissionNotConfirmedReason = cleanOptionalText(
      request.data?.admissionNotConfirmedReason,
      500,
    );
    const idempotencyKey = cleanOptionalText(request.data?.idempotencyKey, 120);

    // The full-edit forms send all fields, including explicit nulls. Quick
    // decisions and partial editors omit fields they do not own. Only apply
    // validated, supplied fields; never replace an omitted value with null.
    const validatedFields = {
      conversionStatus,
      recommendedCourse,
      recommendedClassType,
      recommendedFrequency,
      feeDiscussed,
      followUpDate,
      followUpCallStatus,
      followUpCallCompletedAt,
      admissionNotConfirmedReason,
    };
    const conversionPatch = Object.fromEntries(
      Object.entries(validatedFields).filter(([key]) =>
        Object.prototype.hasOwnProperty.call(request.data, key) &&
        request.data[key as keyof AdminUpdateDemoConversionRequest] !== undefined,
      ),
    );
    if (Object.keys(conversionPatch).length === 0) {
      throw new HttpsError('invalid-argument', 'At least one conversion field is required');
    }

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);
    let currentStatus: DemoStatus = 'open';

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as {
        status?: DemoStatus;
        history?: unknown;
        lastConversionUpdateKey?: string | null;
      };
      currentStatus = normalizeDemoStatus(demo.status || 'open') as DemoStatus;

      const previousUpdateKey = pickOptionalText(demo.lastConversionUpdateKey, 120);
      if (idempotencyKey && previousUpdateKey === idempotencyKey) {
        return;
      }

      const noteParts: string[] = ['Admin updated conversion follow-up'];
      if (conversionStatus) noteParts.push(`Conversion: ${conversionStatus}`);
      if (followUpCallStatus) noteParts.push(`Call: ${followUpCallStatus}`);
      if (followUpDate) noteParts.push(`Follow-up date: ${followUpDate}`);

      tx.update(demoRef, {
        ...conversionPatch,
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry('follow_up_updated', caller, noteParts.join(' | ')),
        ),
        ...(idempotencyKey ? { lastConversionUpdateKey: idempotencyKey } : {}),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: currentStatus,
    };
  },
);

const uniqueKeyRef = (db: FirebaseFirestore.Firestore, dedupeKey: string) =>
  db.collection(DEMO_UNIQUE_KEYS_COLLECTION).doc(dedupeKey);

const assertDemoUniqueAvailability = (
  uniqueSnap: FirebaseFirestore.DocumentSnapshot,
  dedupeKey: string,
  requestedDemoId?: string,
) => {
  if (!uniqueSnap.exists) return;
  const currentDemoId = pickOptionalText(uniqueSnap.data()?.demoId, 120);
  if (currentDemoId && requestedDemoId && currentDemoId === requestedDemoId) return;

  throw new HttpsError(
    'already-exists',
    currentDemoId
      ? `A demo for this child and parent phone already exists (ID: ${currentDemoId}).`
      : 'A demo for this child and parent phone already exists.',
    { dedupeKey, demoId: currentDemoId || null },
  );
};

export const adminCheckDemoPhoneConflicts = onCall<AdminCheckDemoPhoneConflictsRequest>(
  { region: REGION },
  async (request): Promise<AdminCheckDemoPhoneConflictsResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can check demo phone conflicts');
    }

    const parentPhone = cleanRequiredText(request.data?.parentPhone, 'parentPhone', 60);
    const normalizedPhone = normalizePhoneForKey(parentPhone);
    if (!normalizedPhone) {
      throw new HttpsError('invalid-argument', 'parentPhone must contain digits');
    }

    const db = admin.firestore();
    const demoPrivateQuery = db
      .collection('demoSessionsPrivate')
      .where('parentPhoneKey', '==', normalizedPhone)
      .limit(50);
    const leadsQuery = db.collection('leads').where('phoneNormalized', '==', normalizedPhone).limit(50);
    const usersNormalizedQuery = db.collection('users').where('normalizedPhone', '==', normalizedPhone).limit(50);
    const usersLegacyQuery = db.collection('users').where('phoneNormalized', '==', normalizedPhone).limit(50);
    const enrollmentsByPhoneKeyQuery = db
      .collection('enrollments')
      .where('parentPhoneKey', '==', normalizedPhone)
      .limit(50);
    const enrollmentsByPhoneNormalizedQuery = db
      .collection('enrollments')
      .where('parentPhoneNormalized', '==', normalizedPhone)
      .limit(50);

    const [
      demoPrivateSnap,
      leadsSnap,
      usersNormalizedSnap,
      usersLegacySnap,
      enrollmentsByPhoneKeySnap,
      enrollmentsByPhoneNormalizedSnap,
    ] = await Promise.all([
      demoPrivateQuery.get(),
      leadsQuery.get(),
      usersNormalizedQuery.get(),
      usersLegacyQuery.get(),
      enrollmentsByPhoneKeyQuery.get(),
      enrollmentsByPhoneNormalizedQuery.get(),
    ]);

    const parentIds = new Set<string>();
    const collectParentIds = (snap: FirebaseFirestore.QuerySnapshot) => {
      snap.docs.forEach((docSnap) => {
        const data = docSnap.data() as { role?: unknown };
        if (normalizeRole(data.role) === 'parent') {
          parentIds.add(docSnap.id);
        }
      });
    };
    collectParentIds(usersNormalizedSnap);
    collectParentIds(usersLegacySnap);

    const enrollmentIds = new Set<string>();
    const collectEnrollmentIds = (snap: FirebaseFirestore.QuerySnapshot) => {
      snap.docs.forEach((docSnap) => enrollmentIds.add(docSnap.id));
    };
    collectEnrollmentIds(enrollmentsByPhoneKeySnap);
    collectEnrollmentIds(enrollmentsByPhoneNormalizedSnap);

    const parentIdChunks = chunkArray(Array.from(parentIds), 10);
    for (const chunk of parentIdChunks) {
      const [byParentIdSnap, byParentIdsSnap] = await Promise.all([
        db.collection('enrollments').where('parentId', 'in', chunk).limit(100).get(),
        db.collection('enrollments').where('parentIds', 'array-contains-any', chunk).limit(100).get(),
      ]);
      collectEnrollmentIds(byParentIdSnap);
      collectEnrollmentIds(byParentIdsSnap);
    }

    const demoIds = demoPrivateSnap.docs.map((docSnap) => docSnap.id);
    const leadIds = leadsSnap.docs.map((docSnap) => docSnap.id);
    const parentIdList = Array.from(parentIds);
    const enrollmentIdList = Array.from(enrollmentIds);

    const counts = {
      demoRequests: demoIds.length,
      leads: leadIds.length,
      parentProfiles: parentIdList.length,
      enrollments: enrollmentIdList.length,
    };
    const hasConflicts =
      counts.demoRequests > 0 ||
      counts.leads > 0 ||
      counts.parentProfiles > 0 ||
      counts.enrollments > 0;

    return {
      ok: true,
      normalizedPhone,
      hasConflicts,
      counts,
      samples: {
        demoIds: demoIds.slice(0, 5),
        leadIds: leadIds.slice(0, 5),
        parentIds: parentIdList.slice(0, 5),
        enrollmentIds: enrollmentIdList.slice(0, 5),
      },
    };
  },
);

export const adminCreateDemoSession = onCall<AdminUpsertDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<AdminUpsertDemoSessionResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can create demo sessions');
    }

    const parentName = cleanRequiredText(request.data?.parentName, 'parentName', 120);
    const parentPhone = cleanRequiredText(request.data?.parentPhone, 'parentPhone', 60);
    const leadType = request.data?.leadType === 'Group Class' ? 'Group Class' : '1:1';
    const childName = cleanRequiredText(request.data?.childName, 'childName', 120);
    const childGrade = cleanRequiredText(request.data?.childGrade, 'childGrade', 60);
    const childAge = cleanOptionalAge(request.data?.childAge);
    const courseInterested = cleanRequiredText(request.data?.courseInterested, 'courseInterested', 120);
    const source = cleanOptionalText(request.data?.source, 120);
    const demoMode = cleanOptionalText(request.data?.demoMode, 120);
    const preferredDateTimeText = cleanRequiredText(
      request.data?.preferredDateTimeText,
      'preferredDateTimeText',
      500,
    );
    const requestReceivedDate =
      cleanOptionalDateInput(request.data?.requestReceivedDate, 'requestReceivedDate') ||
      todayDateInput();
    const timezone = cleanOptionalText(request.data?.timezone, 120);
    const adminNotes = cleanOptionalText(request.data?.adminNotes, 2000);
    const leadId = cleanOptionalText(request.data?.leadId, 120);
    const forceCreate = request.data?.forceCreate === true;
    const dedupeKey = buildDemoDedupeKey(childName, parentPhone);

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc();
    const privateRef = db.collection('demoSessionsPrivate').doc(demoRef.id);
    const dedupeRef = uniqueKeyRef(db, dedupeKey);
    const canonicalLeadId = leadId || `demo_${demoRef.id}`;
    const leadRef = db.collection('leads').doc(canonicalLeadId);

    await db.runTransaction(async (tx) => {
      const [dedupeSnap, leadSnap] = await Promise.all([tx.get(dedupeRef), tx.get(leadRef)]);
      if (!forceCreate) {
        assertDemoUniqueAvailability(dedupeSnap, dedupeKey);
      }
      const mappedDemoId = pickOptionalText(dedupeSnap.data()?.demoId, 120);
      const existingLead = leadSnap.exists ? (leadSnap.data() || {}) : {};
      const existingLeadStatus = normalizeStatusValue(existingLead.status);
      const terminalLeadStatus = new Set([
        'admitted_confirmed',
        'not_interested',
        'wrong_fit',
        'no_response',
        'lost',
      ]).has(existingLeadStatus);

      const leadPayload: Record<string, unknown> = {
        parentName,
        primaryPhone: existingLead.primaryPhone || parentPhone,
        phoneNormalized: normalizePhoneForKey(parentPhone),
        childName,
        childGrade,
        childAge,
        interestTrack: mapCourseInterestedToLeadTrack(courseInterested),
        programInterest: courseInterested,
        source: existingLead.source || mapDemoSourceToLeadSource(source),
        status: terminalLeadStatus ? existingLeadStatus : 'demo_pending_schedule',
        demoSessionId: demoRef.id,
        demoIds: admin.firestore.FieldValue.arrayUnion(demoRef.id),
        demoStatus: 'open',
        lifecycleVersion: 2,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedBy: caller.uid,
      };
      if (!existingLead.receivedAt) {
        leadPayload.receivedAt =
          existingLead.requestedAt ||
          existingLead.createdAt ||
          requestDateTimestamp(requestReceivedDate);
      }
      if (!leadSnap.exists) {
        leadPayload.sourceDetail = 'manual_demo_request';
        leadPayload.priority = 'normal';
        leadPayload.createdAt = requestDateTimestamp(requestReceivedDate);
        leadPayload.createdBy = caller.uid;
      }
      tx.set(leadRef, leadPayload, { merge: true });

      tx.set(demoRef, {
        parentName,
        leadType,
        childName,
        childGrade,
        childAge,
        courseInterested,
        source,
        demoMode,
        preferredDateTimeText,
        requestReceivedDate,
        timezone,
        adminNotes,
        leadId: canonicalLeadId,
        dedupeKey,
        status: 'open',
        assignedTeacherId: null,
        assignedTeacherName: null,
        assignedAt: null,
        teacherConfirmedDate: null,
        teacherConfirmedTime: null,
        teacherPreDemoNote: null,
        outcome: null,
        teacherRemarks: null,
        teacherRecommendation: null,
        childLevelObserved: null,
        readingLevel: null,
        phonicsAwareness: null,
        grammarEvaluation: null,
        speakingConfidence: null,
        attentionSpan: null,
        parentExpectation: null,
        recommendedNextStep: null,
        releasedAt: null,
        reopenedAt: null,
        rescheduledFromDemoId: null,
        rescheduledToDemoId: null,
        history: [
          makeHistoryEntry(
            'created',
            caller,
            `Demo request created by admin (lead ${canonicalLeadId})`,
          ),
        ],
        conversionStatus: null,
        recommendedCourse: null,
        recommendedClassType: null,
        recommendedFrequency: null,
        feeDiscussed: null,
        followUpDate: null,
        followUpCallStatus: null,
        followUpCallCompletedAt: null,
        admissionNotConfirmedReason: null,
        archived: false,
        completedAt: null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: caller.uid,
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });

      tx.set(privateRef, {
        parentPhone,
        parentPhoneKey: normalizePhoneForKey(parentPhone),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: caller.uid,
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });

      if (!forceCreate || !dedupeSnap.exists || mappedDemoId === demoRef.id) {
        tx.set(dedupeRef, {
          demoId: demoRef.id,
          dedupeKey,
          childNameKey: normalizeTextForKey(childName),
          parentPhoneKey: normalizePhoneForKey(parentPhone),
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          createdBy: caller.uid,
          lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastUpdatedBy: caller.uid,
        });
      }
    });

    return {
      ok: true,
      demoId: demoRef.id,
      status: 'open',
    };
  },
);

export const adminUpdateDemoSessionDetails = onCall<AdminUpsertDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<AdminUpsertDemoSessionResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can edit demo sessions');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const parentName = cleanRequiredText(request.data?.parentName, 'parentName', 120);
    const parentPhone = cleanRequiredText(request.data?.parentPhone, 'parentPhone', 60);
    const childName = cleanRequiredText(request.data?.childName, 'childName', 120);
    const childGrade = cleanRequiredText(request.data?.childGrade, 'childGrade', 60);
    const childAge = cleanOptionalAge(request.data?.childAge);
    const courseInterested = cleanRequiredText(request.data?.courseInterested, 'courseInterested', 120);
    const source = cleanOptionalText(request.data?.source, 120);
    const demoMode = cleanOptionalText(request.data?.demoMode, 120);
    const preferredDateTimeText = cleanRequiredText(
      request.data?.preferredDateTimeText,
      'preferredDateTimeText',
      500,
    );
    const requestReceivedDate = cleanOptionalDateInput(
      request.data?.requestReceivedDate,
      'requestReceivedDate',
    );
    const timezone = cleanOptionalText(request.data?.timezone, 120);
    const adminNotes = cleanOptionalText(request.data?.adminNotes, 2000);
    const newDedupeKey = buildDemoDedupeKey(childName, parentPhone);

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);
    const privateRef = db.collection('demoSessionsPrivate').doc(demoId);
    let currentStatus: DemoStatus = 'open';

    await db.runTransaction(async (tx) => {
      const [demoSnap, privateSnap] = await Promise.all([tx.get(demoRef), tx.get(privateRef)]);
      if (!demoSnap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = demoSnap.data() as {
        status?: DemoStatus;
        childName?: string | null;
        dedupeKey?: string | null;
        history?: unknown;
        leadId?: string | null;
      };
      currentStatus = normalizeDemoStatus(demo.status || 'open') as DemoStatus;
      const linkedLeadId = pickOptionalText(demo.leadId, 120);

      const linkedLeadRef = linkedLeadId ? db.collection('leads').doc(linkedLeadId) : null;
      const linkedLeadSnap = linkedLeadRef ? await tx.get(linkedLeadRef) : null;

      const existingPhone = pickOptionalText(privateSnap.data()?.parentPhone, 60);
      const existingChild = pickOptionalText(demo.childName, 120);
      let previousDedupeKey = pickOptionalText(demo.dedupeKey, 128);
      if (!previousDedupeKey && existingPhone && existingChild) {
        previousDedupeKey = buildDemoDedupeKey(existingChild, existingPhone);
      }

      const nextDedupeRef = uniqueKeyRef(db, newDedupeKey);
      const nextDedupeSnap = await tx.get(nextDedupeRef);
      assertDemoUniqueAvailability(nextDedupeSnap, newDedupeKey, demoId);
      const previousDedupeRef =
        previousDedupeKey && previousDedupeKey !== newDedupeKey
          ? uniqueKeyRef(db, previousDedupeKey)
          : null;
      const previousDedupeSnap = previousDedupeRef ? await tx.get(previousDedupeRef) : null;

      tx.update(demoRef, {
        parentName,
        childName,
        childGrade,
        childAge,
        courseInterested,
        source,
        demoMode,
        preferredDateTimeText,
        requestReceivedDate,
        timezone,
        adminNotes,
        dedupeKey: newDedupeKey,
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry('admin_details_updated', caller, 'Admin updated demo details'),
        ),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });

      tx.set(
        privateRef,
        {
          parentPhone,
          parentPhoneKey: normalizePhoneForKey(parentPhone),
          lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastUpdatedBy: caller.uid,
        },
        { merge: true },
      );

      const dedupePayload: Record<string, unknown> = {
        demoId,
        dedupeKey: newDedupeKey,
        childNameKey: normalizeTextForKey(childName),
        parentPhoneKey: normalizePhoneForKey(parentPhone),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      };
      if (!nextDedupeSnap.exists) {
        dedupePayload.createdAt = admin.firestore.FieldValue.serverTimestamp();
        dedupePayload.createdBy = caller.uid;
      }
      tx.set(nextDedupeRef, dedupePayload, { merge: true });

      if (linkedLeadRef && linkedLeadSnap?.exists) {
        tx.update(linkedLeadRef, {
          parentName,
          primaryPhone: parentPhone,
          phoneNormalized: normalizePhoneForKey(parentPhone),
          childName,
          childGrade,
          childAge,
          interestTrack: mapCourseInterestedToLeadTrack(courseInterested),
          source: mapDemoSourceToLeadSource(source),
          preferredTimingText: preferredDateTimeText,
          timezone,
          demoSessionId: demoId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedBy: caller.uid,
        });
      }

      if (previousDedupeRef && previousDedupeSnap) {
        const previousMappedDemoId = pickOptionalText(previousDedupeSnap.data()?.demoId, 120);
        if (previousMappedDemoId === demoId) {
          tx.delete(previousDedupeRef);
        }
      }
    });

    return {
      ok: true,
      demoId,
      status: currentStatus,
    };
  },
);

interface ClaimDemoSessionRequest {
  demoId: string;
  teacherConfirmedDate: string;
  teacherConfirmedTime: string;
  teacherPreDemoNote?: string;
}

interface DemoSessionCallableResponse {
  ok: boolean;
  demoId: string;
  status: DemoStatus;
  rescheduledDemoId?: string;
  reversedEarningsCount?: number;
}

export const claimDemoSession = onCall<ClaimDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isTeacher) {
      throw new HttpsError('permission-denied', 'Only teachers can claim demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const teacherConfirmedDate = cleanRequiredText(
      request.data?.teacherConfirmedDate,
      'teacherConfirmedDate',
      50,
    );
    const teacherConfirmedTime = cleanRequiredText(
      request.data?.teacherConfirmedTime,
      'teacherConfirmedTime',
      50,
    );
    const teacherPreDemoNote = cleanOptionalText(request.data?.teacherPreDemoNote, 2000);

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as {
        status?: string;
        history?: unknown;
        courseInterested?: string | null;
        classFormatPreference?: string | null;
        assessmentFormat?: string | null;
      };
      if (normalizeDemoStatus(demo.status) !== 'open') {
        throw new HttpsError('failed-precondition', 'Demo is no longer available');
      }
      if ((demo.classFormatPreference === 'small_group' || demo.classFormatPreference === 'unsure') &&
        !demo.assessmentFormat) {
        throw new HttpsError('failed-precondition', 'Admin must choose assessment delivery before a teacher can claim this enquiry.');
      }

      const demoTrack = normalizeTrack(demo.courseInterested || '');
      if (
        caller.eligibleTracks.length > 0 &&
        demoTrack &&
        !caller.eligibleTracks.includes(demoTrack)
      ) {
        throw new HttpsError(
          'permission-denied',
          `This demo is for ${demoTrack}. It is outside your eligible tracks.`,
        );
      }

      tx.update(demoRef, {
        status: 'assigned',
        assignedTeacherId: caller.uid,
        assignedTeacherName: caller.displayName,
        assignedAt: admin.firestore.FieldValue.serverTimestamp(),
        teacherConfirmedDate,
        teacherConfirmedTime,
        teacherPreDemoNote,
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry(
            'claimed',
            caller,
            `Confirmed for ${teacherConfirmedDate} ${teacherConfirmedTime}`,
          ),
        ),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: 'assigned',
    };
  },
);

interface UpdateDemoSessionScheduleRequest {
  demoId: string;
  teacherConfirmedDate: string;
  teacherConfirmedTime: string;
  teacherPreDemoNote?: string;
}

export const updateDemoSessionSchedule = onCall<UpdateDemoSessionScheduleRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isTeacher && !caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only assigned teacher or admin can update timing');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const teacherConfirmedDate = cleanRequiredText(
      request.data?.teacherConfirmedDate,
      'teacherConfirmedDate',
      50,
    );
    const teacherConfirmedTime = cleanRequiredText(
      request.data?.teacherConfirmedTime,
      'teacherConfirmedTime',
      50,
    );
    const teacherPreDemoNote = cleanOptionalText(request.data?.teacherPreDemoNote, 2000);

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as {
        status?: string;
        assignedTeacherId?: string | null;
        history?: unknown;
      };

      if (normalizeDemoStatus(demo.status) !== 'assigned') {
        throw new HttpsError('failed-precondition', 'Only assigned demos can be updated');
      }

      if (!caller.isAdmin && demo.assignedTeacherId !== caller.uid) {
        throw new HttpsError('permission-denied', 'Only assigned teacher can update this demo');
      }

      tx.update(demoRef, {
        teacherConfirmedDate,
        teacherConfirmedTime,
        teacherPreDemoNote,
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry(
            'schedule_updated',
            caller,
            `Updated to ${teacherConfirmedDate} ${teacherConfirmedTime}`,
          ),
        ),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: 'assigned',
    };
  },
);

interface CompleteDemoSessionRequest {
  demoId: string;
  outcome: string;
  teacherRemarks: string;
  teacherRecommendation?: string;
  childLevelObserved?: string;
  readingLevel?: string;
  phonicsAwareness?: string;
  grammarEvaluation?: string;
  speakingConfidence?: string;
  attentionSpan?: string;
  parentExpectation?: string;
  recommendedNextStep?: string;
}

export const completeDemoSession = onCall<CompleteDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isTeacher && !caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only assigned teacher or admin can complete demo');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const outcome = cleanRequiredText(request.data?.outcome, 'outcome', 80);
    const teacherRemarks = cleanRequiredText(request.data?.teacherRemarks, 'teacherRemarks', 4000);
    const teacherRecommendation = cleanOptionalText(request.data?.teacherRecommendation, 2000);
    const childLevelObserved = cleanOptionalEnum(
      request.data?.childLevelObserved,
      'childLevelObserved',
      VALID_CHILD_LEVELS,
    );
    const readingLevel = cleanOptionalEnum(
      request.data?.readingLevel,
      'readingLevel',
      VALID_READING_LEVELS,
    );
    const phonicsAwareness = cleanOptionalEnum(
      request.data?.phonicsAwareness,
      'phonicsAwareness',
      VALID_PHONICS_AWARENESS,
    );
    const grammarEvaluation = cleanOptionalEnum(
      request.data?.grammarEvaluation,
      'grammarEvaluation',
      VALID_GRAMMAR_EVALUATION,
    );
    const speakingConfidence = cleanOptionalEnum(
      request.data?.speakingConfidence,
      'speakingConfidence',
      VALID_SPEAKING_CONFIDENCE,
    );
    const attentionSpan = cleanOptionalEnum(
      request.data?.attentionSpan,
      'attentionSpan',
      VALID_ATTENTION_SPAN,
    );
    const parentExpectation = cleanOptionalEnum(
      request.data?.parentExpectation,
      'parentExpectation',
      VALID_PARENT_EXPECTATIONS,
    );
    const recommendedNextStep = cleanOptionalEnum(
      request.data?.recommendedNextStep,
      'recommendedNextStep',
      VALID_NEXT_STEPS,
    );

    if (!VALID_DEMO_OUTCOMES.has(outcome)) {
      throw new HttpsError('invalid-argument', 'Invalid demo outcome');
    }

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);
    const privateRef = db.collection('demoSessionsPrivate').doc(demoId);
    let rescheduledDemoId: string | null = null;

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as {
        status?: string;
        assignedTeacherId?: string | null;
        assignedTeacherName?: string | null;
        history?: unknown;
        parentName?: string | null;
        childName?: string | null;
        dedupeKey?: string | null;
        childGrade?: string | null;
        childAge?: number | null;
        courseInterested?: string | null;
        source?: string | null;
        demoMode?: string | null;
        preferredDateTimeText?: string | null;
        timezone?: string | null;
        adminNotes?: string | null;
        leadId?: string | null;
        requestReceivedDate?: string | null;
        createdAt?: unknown;
        rescheduledFromDemoId?: string | null;
      };

      if (normalizeDemoStatus(demo.status) !== 'assigned') {
        throw new HttpsError('failed-precondition', 'Only assigned demos can be completed');
      }

      if (!caller.isAdmin && demo.assignedTeacherId !== caller.uid) {
        throw new HttpsError('permission-denied', 'Only assigned teacher can complete this demo');
      }

      const baseHistory = appendHistoryEntry(
        demo.history,
        makeHistoryEntry('completed', caller, `Outcome: ${outcome}`),
      );

      const updatePayload: Record<string, unknown> = {
        status: 'completed',
        outcome,
        teacherRemarks,
        teacherRecommendation,
        childLevelObserved,
        readingLevel,
        phonicsAwareness,
        grammarEvaluation,
        speakingConfidence,
        attentionSpan,
        parentExpectation,
        recommendedNextStep,
        completedByTeacherId: pickOptionalText(demo.assignedTeacherId, 120),
        completedByTeacherName: pickOptionalText(demo.assignedTeacherName, 120),
        history: baseHistory,
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      };

      if (outcome === 'reschedule_requested') {
        const followUpDemoRef = db.collection('demoSessions').doc();
        const followUpPrivateRef = db.collection('demoSessionsPrivate').doc(followUpDemoRef.id);
        const privateSnap = await tx.get(privateRef);
        const privateData = privateSnap.data() as { parentPhone?: string } | undefined;
        const parentPhone = pickOptionalText(privateData?.parentPhone, 60);
        const canonicalLeadId = pickOptionalText(demo.leadId, 120) || `demo_${demoId}`;
        const leadRef = db.collection('leads').doc(canonicalLeadId);
        const leadSnap = await tx.get(leadRef);
        const existingLead = leadSnap.exists ? (leadSnap.data() || {}) : {};
        const childNameForKey = pickOptionalText(demo.childName, 120) || 'child';
        let followUpDedupeKey = pickOptionalText(demo.dedupeKey, 128);
        if (!followUpDedupeKey && parentPhone) {
          try {
            followUpDedupeKey = buildDemoDedupeKey(childNameForKey, parentPhone);
          } catch (error) {
            logger.warn('Failed to derive dedupe key for rescheduled demo', {
              demoId,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }

        const followUpPreferredSlot =
          pickOptionalText(demo.preferredDateTimeText, 500) || 'Reschedule requested by parent';
        const followUpNote = `Auto-created from reschedule of demo ${demoId}.`;
        const carryAdminNotes = pickOptionalText(demo.adminNotes, 2000);
        const combinedAdminNotes = carryAdminNotes
          ? `${carryAdminNotes}\n${followUpNote}`
          : followUpNote;

        const originalReceivedAt =
          existingLead.receivedAt ||
          existingLead.requestedAt ||
          existingLead.createdAt ||
          (demo.requestReceivedDate && DATE_INPUT_REGEX.test(demo.requestReceivedDate)
            ? requestDateTimestamp(demo.requestReceivedDate)
            : demo.createdAt || admin.firestore.FieldValue.serverTimestamp());
        tx.set(
          leadRef,
          {
            parentName: existingLead.parentName || pickOptionalText(demo.parentName, 120) || 'Parent',
            primaryPhone: existingLead.primaryPhone || parentPhone || null,
            phoneNormalized: existingLead.phoneNormalized || (parentPhone ? normalizePhoneForKey(parentPhone) : null),
            childName: existingLead.childName || pickOptionalText(demo.childName, 120) || 'Child',
            childGrade: existingLead.childGrade || pickOptionalText(demo.childGrade, 60) || null,
            childAge: existingLead.childAge ?? (typeof demo.childAge === 'number' ? demo.childAge : null),
            interestTrack: existingLead.interestTrack || mapCourseInterestedToLeadTrack(
              pickOptionalText(demo.courseInterested, 120) || 'Phonics',
            ),
            programInterest: existingLead.programInterest || pickOptionalText(demo.courseInterested, 120) || null,
            source: existingLead.source || mapDemoSourceToLeadSource(pickOptionalText(demo.source, 120)),
            sourceDetail: existingLead.sourceDetail || 'legacy_demo_reschedule_repair',
            status: 'demo_pending_schedule',
            receivedAt: originalReceivedAt,
            demoSessionId: followUpDemoRef.id,
            demoIds: admin.firestore.FieldValue.arrayUnion(demoId, followUpDemoRef.id),
            demoStatus: 'open',
            lifecycleVersion: 2,
            createdAt: existingLead.createdAt || originalReceivedAt,
            createdBy: existingLead.createdBy || caller.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedBy: caller.uid,
          },
          { merge: true },
        );

        tx.set(followUpDemoRef, {
          parentName: pickOptionalText(demo.parentName, 120) || 'Parent',
          childName: pickOptionalText(demo.childName, 120) || 'Child',
          childGrade: pickOptionalText(demo.childGrade, 60) || 'N/A',
          childAge: typeof demo.childAge === 'number' ? demo.childAge : null,
          courseInterested: pickOptionalText(demo.courseInterested, 120) || 'General',
          source: pickOptionalText(demo.source, 120),
          demoMode: pickOptionalText(demo.demoMode, 120),
          preferredDateTimeText: followUpPreferredSlot,
          requestReceivedDate: todayDateInput(),
          timezone: pickOptionalText(demo.timezone, 120),
          adminNotes: combinedAdminNotes,
          leadId: canonicalLeadId,
          dedupeKey: followUpDedupeKey || null,
          status: 'open',
          assignedTeacherId: null,
          assignedTeacherName: null,
          assignedAt: null,
          teacherConfirmedDate: null,
          teacherConfirmedTime: null,
          teacherPreDemoNote: null,
          outcome: null,
          teacherRemarks: null,
          teacherRecommendation: null,
          childLevelObserved: null,
          readingLevel: null,
          phonicsAwareness: null,
          grammarEvaluation: null,
          speakingConfidence: null,
          attentionSpan: null,
          parentExpectation: null,
          recommendedNextStep: null,
          releasedAt: null,
          reopenedAt: null,
          rescheduledFromDemoId: demoId,
          rescheduledToDemoId: null,
          history: [
            makeHistoryEntry('created', caller, `Follow-up demo created from reschedule of ${demoId}`),
          ],
          conversionStatus: null,
          recommendedCourse: null,
          recommendedClassType: null,
          recommendedFrequency: null,
          feeDiscussed: null,
          followUpDate: null,
          followUpCallStatus: null,
          followUpCallCompletedAt: null,
          admissionNotConfirmedReason: null,
          completedAt: null,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          createdBy: caller.uid,
          lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastUpdatedBy: caller.uid,
        });

        if (parentPhone) {
          tx.set(followUpPrivateRef, {
            parentPhone,
            parentPhoneKey: normalizePhoneForKey(parentPhone),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            createdBy: caller.uid,
            lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
            lastUpdatedBy: caller.uid,
          });
        }

        if (followUpDedupeKey) {
          const followUpDedupeRef = uniqueKeyRef(db, followUpDedupeKey);
          tx.set(
            followUpDedupeRef,
            {
              demoId: followUpDemoRef.id,
              dedupeKey: followUpDedupeKey,
              childNameKey: normalizeTextForKey(childNameForKey),
              parentPhoneKey: parentPhone ? normalizePhoneForKey(parentPhone) : null,
              lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
              lastUpdatedBy: caller.uid,
            },
            { merge: true },
          );
        }

        updatePayload.rescheduledToDemoId = followUpDemoRef.id;
        updatePayload.leadId = canonicalLeadId;
        updatePayload.history = appendHistoryEntry(
          baseHistory,
          makeHistoryEntry(
            'reschedule_created',
            caller,
            `Created follow-up demo ${followUpDemoRef.id}`,
          ),
        );
        rescheduledDemoId = followUpDemoRef.id;
      } else {
        updatePayload.rescheduledToDemoId = null;
      }

      tx.update(demoRef, updatePayload);
    });

    return {
      ok: true,
      demoId,
      status: 'completed',
      rescheduledDemoId: rescheduledDemoId || undefined,
    };
  },
);

interface ReassignDemoSessionRequest {
  demoId: string;
  assignedTeacherId: string;
  assignedTeacherName?: string;
  assessmentFormat?: 'one_to_one' | 'small_group';
}

async function resolveTeacherProfile(
  tx: FirebaseFirestore.Transaction,
  db: FirebaseFirestore.Firestore,
  assignedTeacherId: string,
) {
  // Read the teacher in the SAME transaction as the demo assignment so a
  // concurrent deactivation cannot leave an inactive teacher assigned.
  const teacherSnap = await tx.get(db.collection('users').doc(assignedTeacherId));
  if (!teacherSnap.exists) {
    throw new HttpsError('not-found', 'Teacher not found');
  }

  const teacherData = teacherSnap.data() || {};
  if (normalizeRole(teacherData.role) !== 'teacher') {
    throw new HttpsError('invalid-argument', 'assignedTeacherId must belong to a teacher');
  }
  const teacherStatus = normalizeStatusValue(teacherData.status);
  if (
    ['suspended', 'archived', 'inactive', 'terminated', 'disabled'].includes(teacherStatus) ||
    teacherData.isDeleted === true || teacherData.archivedAt || teacherData.deletedAt
  ) {
    throw new HttpsError('failed-precondition', 'This teacher is no longer active. Choose an active teacher.');
  }

  // Never trust a client-provided teacher display name for the audit trail.
  return pickOptionalText(teacherData.name, 120) ||
    pickOptionalText(teacherData.displayName, 120) ||
    pickOptionalText(teacherData.email, 120) ||
    'Teacher';
}

export const reassignDemoSession = onCall<ReassignDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can reassign demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const assignedTeacherId = cleanRequiredText(
      request.data?.assignedTeacherId,
      'assignedTeacherId',
      120,
    );

    const assessmentFormat = pickOptionalText(request.data?.assessmentFormat, 40);
    if (assessmentFormat && assessmentFormat !== 'one_to_one' && assessmentFormat !== 'small_group') {
      throw new HttpsError('invalid-argument', 'Invalid assessment format');
    }

    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);

    await db.runTransaction(async (tx) => {
      const [snap, nextTeacherName] = await Promise.all([
        tx.get(demoRef),
        resolveTeacherProfile(tx, db, assignedTeacherId),
      ]);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as { status?: string; history?: unknown };
      const currentStatus = normalizeDemoStatus(demo.status);
      if (currentStatus !== 'open' && currentStatus !== 'assigned') {
        throw new HttpsError(
          'failed-precondition',
          'Only open or assigned demos can be assigned',
        );
      }

      const historyAction = currentStatus === 'open' ? 'assigned' : 'reassigned';
      const historyNote =
        currentStatus === 'open'
          ? `Assigned to ${nextTeacherName}`
          : `Reassigned to ${nextTeacherName}`;

      tx.update(demoRef, {
        status: 'assigned',
        ...(assessmentFormat ? {
          assessmentFormat,
          leadType: assessmentFormat === 'small_group' ? 'Group Class' : '1:1',
        } : {}),
        assignedTeacherId,
        assignedTeacherName: nextTeacherName,
        assignedAt: admin.firestore.FieldValue.serverTimestamp(),
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry(historyAction, caller, historyNote),
        ),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: 'assigned',
    };
  },
);

interface CancelDemoSessionRequest {
  demoId: string;
}

export const cancelDemoSession = onCall<CancelDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can cancel demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as { history?: unknown };

      tx.update(demoRef, {
        status: 'cancelled',
        history: appendHistoryEntry(demo.history, makeHistoryEntry('cancelled', caller, 'Demo cancelled')),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: 'cancelled',
    };
  },
);

interface ReleaseDemoSessionRequest {
  demoId: string;
}

export const releaseDemoSession = onCall<ReleaseDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can release demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as { status?: string; history?: unknown };
      if (normalizeDemoStatus(demo.status) !== 'assigned') {
        throw new HttpsError('failed-precondition', 'Only assigned demos can be released');
      }

      tx.update(demoRef, {
        status: 'open',
        assignedTeacherId: null,
        assignedTeacherName: null,
        assignedAt: null,
        teacherConfirmedDate: null,
        teacherConfirmedTime: null,
        teacherPreDemoNote: null,
        releasedAt: admin.firestore.FieldValue.serverTimestamp(),
        history: appendHistoryEntry(
          demo.history,
          makeHistoryEntry('released', caller, 'Released back to open pool'),
        ),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });
    });

    return {
      ok: true,
      demoId,
      status: 'open',
    };
  },
);

interface DeleteDemoSessionRequest {
  demoId: string;
}

export const deleteDemoSession = onCall<DeleteDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<{ ok: boolean; demoId: string }> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can delete demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);
    const privateRef = db.collection('demoSessionsPrivate').doc(demoId);
    const earningsQuery = db.collection('teacherEarnings').where('demoId', '==', demoId);

    const deletedEarningsCount = await db.runTransaction(async (tx) => {
      const demoSnap = await tx.get(demoRef);
      if (!demoSnap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      let deletedCount = 0;
      const demoData = demoSnap.data() as { dedupeKey?: string | null };
      const dedupeKey = pickOptionalText(demoData.dedupeKey, 128);
      const dedupeRef = dedupeKey ? uniqueKeyRef(db, dedupeKey) : null;
      const dedupeSnap = dedupeRef ? await tx.get(dedupeRef) : null;

      const earningsSnap = await tx.get(earningsQuery);
      const paidEarning = earningsSnap.docs.find((earningDoc) => {
        const earning = (earningDoc.data() || {}) as Record<string, unknown>;
        const status = normalizeFinancialStatus(earning.status);
        if (status === 'paid' || status === 'settled') return true;
        const amount = Math.max(toFiniteNumber(earning.amount), 0);
        return resolveEarningPaidAmount(earning, amount) > 0;
      });
      if (paidEarning) {
        throw new HttpsError(
          'failed-precondition',
          'Demo has a paid teacher earning and cannot be deleted. Preserve the payout audit trail.',
        );
      }
      for (const earningDoc of earningsSnap.docs) {
        tx.delete(earningDoc.ref);
        deletedCount += 1;
      }

      tx.delete(demoRef);
      tx.delete(privateRef);

      if (dedupeKey && dedupeRef && dedupeSnap) {
        const mappedDemoId = pickOptionalText(dedupeSnap.data()?.demoId, 120);
        if (mappedDemoId === demoId) {
          tx.delete(dedupeRef);
        }
      }

      return deletedCount;
    });

    logger.info('Demo session permanently deleted with linked earnings cleanup', {
      demoId,
      deletedEarningsCount,
      deletedBy: caller.uid,
    });

    return {
      ok: true,
      demoId,
    };
  },
);

interface ReopenDemoSessionRequest {
  demoId: string;
}

export const reopenDemoSession = onCall<ReopenDemoSessionRequest>(
  { region: REGION },
  async (request): Promise<DemoSessionCallableResponse> => {
    const caller = await getCallerProfile(request.auth);
    if (!caller.isAdmin) {
      throw new HttpsError('permission-denied', 'Only admin can reopen demos');
    }

    const demoId = cleanRequiredText(request.data?.demoId, 'demoId', 120);
    const db = admin.firestore();
    const demoRef = db.collection('demoSessions').doc(demoId);
    const earningsQuery = db.collection('teacherEarnings').where('demoId', '==', demoId);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(demoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Demo session not found');
      }

      const demo = snap.data() as { status?: string; history?: unknown };
      const normalizedDemoStatus = normalizeDemoStatus(demo.status);
      if (normalizedDemoStatus !== 'completed' && normalizedDemoStatus !== 'cancelled') {
        throw new HttpsError(
          'failed-precondition',
          'Only completed or cancelled demos can be reopened',
        );
      }

      let reversedEarningsCount = 0;
      const earningsSnap = await tx.get(earningsQuery);
      for (const earningDoc of earningsSnap.docs) {
        const earning = (earningDoc.data() || {}) as Record<string, unknown>;
        if (!isDemoTeacherEarningSource(earning.source)) continue;

        const status = normalizeStatusValue(earning.status);
        if (status === 'void') continue;

        const amount = Math.max(toFiniteNumber(earning.amount), 0);
        const paidAmount = resolveEarningPaidAmount(earning, amount);
        if (paidAmount > 0 || status === 'paid' || status === 'settled') {
          throw new HttpsError(
            'failed-precondition',
            'Demo payout already paid. Reverse teacher payout allocation before reopening.'
          );
        }

        tx.set(
          earningDoc.ref,
          {
            status: 'void',
            voidedAt: admin.firestore.FieldValue.serverTimestamp(),
            voidReason: 'Demo reopened to open pool',
            correctedBy: caller.uid,
            correctedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        reversedEarningsCount += 1;
      }

      tx.update(demoRef, {
        status: 'open',
        assignedTeacherId: null,
        assignedTeacherName: null,
        assignedAt: null,
        teacherConfirmedDate: null,
        teacherConfirmedTime: null,
        teacherPreDemoNote: null,
        outcome: null,
        teacherRemarks: null,
        teacherRecommendation: null,
        childLevelObserved: null,
        readingLevel: null,
        phonicsAwareness: null,
        grammarEvaluation: null,
        speakingConfidence: null,
        attentionSpan: null,
        parentExpectation: null,
        recommendedNextStep: null,
        completedByTeacherId: null,
        completedByTeacherName: null,
        conversionStatus: null,
        recommendedCourse: null,
        recommendedClassType: null,
        recommendedFrequency: null,
        feeDiscussed: null,
        followUpDate: null,
        followUpCallStatus: null,
        followUpCallCompletedAt: null,
        admissionNotConfirmedReason: null,
        completedAt: null,
        rescheduledToDemoId: null,
        reopenedAt: admin.firestore.FieldValue.serverTimestamp(),
        history: appendHistoryEntry(demo.history, makeHistoryEntry('reopened', caller, 'Demo reopened')),
        lastUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastUpdatedBy: caller.uid,
      });

      return { reversedEarningsCount };
    });

    logger.info('Demo reopened with earnings reversal', {
      demoId,
      reopenedBy: caller.uid,
      reversedEarningsCount: result.reversedEarningsCount,
    });

    return {
      ok: true,
      demoId,
      status: 'open',
      reversedEarningsCount: result.reversedEarningsCount,
    };
  },
);
