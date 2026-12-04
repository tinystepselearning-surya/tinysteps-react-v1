import { httpsCallable, type HttpsCallableOptions } from 'firebase/functions';
import { getRegionalFunctions } from './firebaseConfig';

// Map known callable functions to the regions where they are actually deployed.
// This avoids relying on env misconfigurations and ensures game functions hit us-central1.
const FUNCTION_REGION_OVERRIDES: Record<string, string> = {
  // Game functions (us-central1)
  // (game-related functions removed)

  // Admin / payments / LP functions (asia-south1)
  verifyPhonePePayment: 'asia-south1',
  setUserRole: 'asia-south1',
  adminResetPassword: 'asia-south1',
  adminCreateUser: 'asia-south1',
  getFounderEditorialReviewState: 'asia-south1',
  setFounderEditorialReviewDecision: 'asia-south1',
  ownedSchoolListCentres: 'asia-south1',
  ownedSchoolManageCentre: 'asia-south1',
  ownedSchoolReadSis: 'asia-south1',
  ownedSchoolSetupSis: 'asia-south1',
  ownedSchoolManageAdmission: 'asia-south1',
  ownedSchoolManageIntake: 'asia-south1',
  ownedSchoolManageProfile: 'asia-south1',
  ownedSchoolManageStaff: 'asia-south1',
  ownedSchoolTeacherWorkspace: 'asia-south1',
  ownedSchoolDailyAttendance: 'asia-south1',
  ownedSchoolManageFees: 'asia-south1',
  ownedSchoolSubmitPublicEnquiry: 'asia-south1',
  ownedSchoolManageEnquiries: 'asia-south1',
  ownedSchoolReviewFamily: 'asia-south1',
  ownedSchoolParentWorkspace: 'asia-south1',
  adminCreateSchool: 'asia-south1',
  adminUpdateSchool: 'asia-south1',
  adminAssignSchoolLearningPartner: 'asia-south1',
  adminLinkSchoolUser: 'asia-south1',
  adminUnlinkSchoolUser: 'asia-south1',
  schoolGetProgrammeSnapshot: 'asia-south1',
  schoolCreateAcademicYear: 'asia-south1',
  schoolSetCurrentAcademicYear: 'asia-south1',
  schoolUpsertGrade: 'asia-south1',
  schoolSetGradeStatus: 'asia-south1',
  schoolUpsertSection: 'asia-south1',
  schoolSetSectionStatus: 'asia-south1',
  schoolUpsertTeacher: 'asia-south1',
  schoolSetTeacherStatus: 'asia-south1',
  schoolUpdateCurriculumProgress: 'asia-south1',
  schoolUpdateTeacherTraining: 'asia-south1',
  schoolCreateReview: 'asia-south1',
  schoolRecordAssessmentSummary: 'asia-south1',
  resolveLoginIdentifier: 'asia-south1',
  webhookPhonePe: 'asia-south1',
  assignLPToParent: 'asia-south1',
  unassignLPFromParent: 'asia-south1',
  createRazorpayOrder: 'asia-south1',
  unassignLPFromTeacher: 'asia-south1',
  createPhonePeOrder: 'asia-south1',
  adminGenerateResetLink: 'asia-south1',
  assignLPToTeacher: 'asia-south1',
  adminProcessEnrollmentCSV: 'asia-south1',
  adminCreateDemoSession: 'asia-south1',
  adminRetryLeadDemoRequest: 'asia-south1',
  runAttendanceValidationRange: 'asia-south1',
  updateAttendanceValidationMonthlyParentProgress: 'asia-south1',
  revalidateAttendanceValidationGroupCached: 'asia-south1',
  adminVerifyAttendanceValidationGroup: 'asia-south1',
  forceRefreshAttendanceValidationEvidence: 'asia-south1',
  forceRefreshAttendanceValidationRange: 'asia-south1',
  adminCheckDemoPhoneConflicts: 'asia-south1',
  adminUpdateDemoSessionDetails: 'asia-south1',
  createOrSyncMessageThread: 'asia-south1',
  syncMessageThreadsForActiveStudents: 'asia-south1',
  registerNotificationToken: 'asia-south1',
  sendTestPushNotification: 'asia-south1',
  createLessonAccessSession: 'asia-south1',
  getParentWorksheetResources: 'asia-south1',
  resolveLessonAccessViewer: 'asia-south1',
  claimDemoSession: 'asia-south1',
  updateDemoSessionSchedule: 'asia-south1',
  completeDemoSession: 'asia-south1',
  sendMessage: 'asia-south1',
  markMessageThreadRead: 'asia-south1',
  reconcileMyUnreadMessageCount: 'asia-south1',
  reassignDemoSession: 'asia-south1',
  cancelDemoSession: 'asia-south1',
  releaseDemoSession: 'asia-south1',
  deleteDemoSession: 'asia-south1',
  reopenDemoSession: 'asia-south1',
  recordLegacyFallbackUsage: 'asia-south1',
  bootstrapParentCourseProgress: 'asia-south1',
  bootstrapParentClassAttendance: 'asia-south1',
  getUidByEmail: 'asia-south1',
  subscribeNewsletter: 'asia-south1',
};

// Firebase Web callable requests default to a 70 second client deadline.
// The AVS range functions intentionally have a 540 second backend timeout, so
// keep their browser deadline slightly longer to avoid false deadline-exceeded
// errors while bounded server work is still completing.
const AVS_LONG_RUNNING_CALLABLE_TIMEOUT_MS = 600_000;

const CALLABLE_OPTIONS_OVERRIDES: Record<string, HttpsCallableOptions> = {
  runAttendanceValidationRange: {
    timeout: AVS_LONG_RUNNING_CALLABLE_TIMEOUT_MS,
  },
  forceRefreshAttendanceValidationRange: {
    timeout: AVS_LONG_RUNNING_CALLABLE_TIMEOUT_MS,
  },
};

const FALLBACK_REGIONS = Array.from(
  new Set(
    [import.meta?.env?.VITE_FUNCTIONS_REGION, 'us-central1', 'asia-south1'].filter(Boolean) as string[]
  )
);

/**
 * Calls a Firebase callable function, preferring the region where it is actually deployed.
 * Falls back across known regions if needed. Throws the last error if all regions fail.
 */
export async function callFunction<T = any, P = any>(name: string, payload?: P): Promise<T> {
  const preferredRegion = FUNCTION_REGION_OVERRIDES[name];
  const regionsToTry = preferredRegion ? [preferredRegion] : FALLBACK_REGIONS;

  let lastError: any = null;

  for (const region of regionsToTry) {
    try {
      const client = getRegionalFunctions(region);
      const callableOptions = CALLABLE_OPTIONS_OVERRIDES[name];
      const fn = callableOptions
        ? httpsCallable(client, name, callableOptions)
        : httpsCallable(client, name);
      const resp = await fn(payload as any);
      return (resp?.data as T) ?? (resp as unknown as T);
    } catch (err) {
      lastError = err;
      // Surface details in dev to help diagnose auth/region/network issues.
      if (import.meta.env?.DEV) {
        console.error(`Callable ${name} failed in region ${region}`, err);
      }
    }
  }

  if (lastError) {
    throw lastError;
  }

  throw new Error(`Callable ${name} failed in all regions`);
}

export default callFunction;
