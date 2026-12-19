/**
 * functions/src/index.ts
 *
 * Export barrel for all Cloud Functions.
 * Each function is defined in its own module for better organization and testing.
 *
 * IMPORTANT: This file should ONLY contain exports, never function implementations.
 * Callable functions are for manual retry only; UI should NOT auto-call.
 * Firestore triggers handle automatic background processing.
 */

// Session completion (attendance + credit processing + billing)
// Callable is for manual retry only; teacher UI must not auto-call to prevent double-processing
export { onSessionComplete } from "./onSessionComplete";

// Session-linked revenue accrual uses immutable class financial terms.
export { onSessionRevenueWrite } from "./sessionRevenue";

// Revenue payment/payout/admin maintenance callables.
export {
  recordPayment,
  recordTeacherPayout,
  previewFinanceCutoverArchive,
  archiveFinanceRecordsThroughMonth,
  reconcileSessionRevenueMonthKeys,
  adminVoidSessionCharge,
} from "./revenue";
// Brick 5 payout path keeps earning month separate from the real cash payment date.
export { recordTeacherPayoutV2 } from "./recordTeacherPayoutV2";
export { voidTeacherOrphanEarnings } from "./voidTeacherOrphanEarnings";
export { onTeacherEarningsRollupWrite } from "./teacherEarningsRollupTrigger";
export {
  getWalletAutomationConfig,
  setWalletAutomationConfig,
  previewMissingWalletDeductions,
  backfillMissingWalletDeductions,
  onBillingChargeWalletSync,
  adminReceiveParentPayment,
  adminTopupParentWallet,
  adminAdjustParentWallet,
  initParentWalletOpeningDeficit,
  reconcileParentWallet,
} from "./wallet";
export { auditParentPaymentBackfillDryRun } from "./parentPaymentBackfillDryRun";
export { applyParentPaymentBackfillForSafeParents } from "./parentPaymentBackfillWriteMode";
export { runFinanceReconciliationAudit, runFinanceReconciliationAuditDaily } from "./financeReconciliationReport";
export { auditTeacherEarningsCanonicalCoverage } from "./auditTeacherEarningsCanonicalCoverage";
export { certifyTeacherEarningsSessionCreateFastPath } from "./certifyTeacherEarningsSessionCreateFastPath";
export { prepareTeacherFinanceAnalyticsRollups } from "./prepareTeacherFinanceAnalyticsRollups";
export { reconcileParentPaymentsMonthReadModels } from "./reconcileParentPaymentsMonthReadModels";
export { recordLegacyFallbackUsage } from "./legacyFallbackMetrics";

// Production cutover compatibility surface. Existing clients may continue using the
// legacy callable names. Generation/repair routes are permanently disabled;
// timetable and lifecycle routes update recurrence without creating future sessions.
export {
  createSessionsFromSchedule,
  saveEnrollmentScheduleAndGenerateSessions,
  repairEnrollmentFutureSessionsFromSchedule,
  repairCancelledFutureRegularSessionsForEnrollment,
  pauseEnrollmentUpcomingSessions,
  resumeEnrollmentSchedule,
  setEnrollmentStatus,
  createEnrollment,
} from "./scheduling/rollingScheduleCompatibility";
// Course transitions are cut over unconditionally: every destination enrollment is rolling,
// even when the source enrollment predates the rolling scheduler.
export { transitionEnrollmentCourse } from "./scheduling/rollingScheduleCourseTransition";
export {
  saveRollingEnrollmentSchedule,
  setRollingEnrollmentLifecycle,
} from "./scheduling/rollingScheduleLifecycle";
export { reconcileRollingEnrollmentSchedule } from "./scheduling/rollingScheduleReconciliation";
export { adminRepairRollingScheduleMaterialization } from "./scheduling/rollingScheduleRepair";
export { createMakeupSessionFromCredit } from "./createMakeupSessionFromCredit";
export { saveTeacherSessionProgress, adminAttendanceCorrection } from "./saveTeacherSessionProgress";
// Explicit attendance-on-demand and one-off teacher bookings: no daily session pre-generation.
export {
  ensureTeacherCalendarAttendanceSession,
  createTeacherCalendarAdHocSession,
} from "./scheduling/teacherCalendarActions";
export { runAttendanceValidationRange } from "./attendanceValidation/runValidationCallable";
export { updateAttendanceValidationMonthlyParentProgress } from "./attendanceValidation/monthlyParentProgressCallable";
export { revalidateAttendanceValidationGroupCached } from "./attendanceValidation/cachedGroupRevalidationCallable";
export { adminVerifyAttendanceValidationGroup } from "./attendanceValidation/manualVerificationCallable";
export { onAttendanceValidationHistoricalSessionCreated } from "./attendanceValidation/classSessionCreateDirtyTrigger";
export { runAttendanceValidationLatestCheck } from "./attendanceValidation/latestCheckCallable";
export { forceRefreshAttendanceValidationEvidence } from "./attendanceValidation/forceFreshEvidenceCallable";
export { forceRefreshAttendanceValidationRange } from "./attendanceValidation/forceFreshRangeCallable";
export { runAttendanceValidationFirstTimeBaseline } from "./attendanceValidation/firstTimeBaselineCallable";
export { onAdminAttendanceCorrectionCompletionBridge } from "./adminAttendanceCorrectionCompletionBridge";
export {
  prepareAdminAttendanceCorrectionTeacherPayDecision,
  cancelAdminAttendanceCorrectionTeacherPayDecision,
  onAdminAttendanceCorrectionTeacherPayDecisionLink,
} from "./adminAttendanceCorrectionTeacherPayDecision";
export { onTeacherPayWithholdingSync } from "./teacherPayWithholdingSync";
export { getAdminTeacherPayWithholdings } from "./getAdminTeacherPayWithholdings";
export { onTeacherEarningAdjustmentSync } from "./teacherEarningAdjustmentSync";
export { getAdminTeacherEarningAdjustments } from "./getAdminTeacherEarningAdjustments";
export { createAdminHistoricalAttendanceSession } from "./createAdminHistoricalAttendanceSession";
export { getAdminHistoricalAttendanceCandidates } from "./getAdminHistoricalAttendanceCandidates";
export {
  adminSyncCanonicalPhonicsCurriculum,
  onCurriculumTopicsCanonicalize,
} from "./phonicsCurriculumEnforcer";
export { onParentUserReadModelWrite } from "./parentMonthlyReadModels";
export { onStudentProgressReadModelWrite } from "./childCourseProgressProjection";
export {
  onBillingChargeReadModelWrite,
  onPaymentReadModelWrite,
} from "./parentMonthlyBillingProjectionV2";
export { onClassSessionReadModelWrite } from "./parentMonthlyAttendanceProjection";
export {
  bootstrapParentCourseProgress,
  onParentProjectionBootstrapRequest,
} from "./parentCanonicalProjectionBootstrap";
export { bootstrapParentClassAttendance } from "./bootstrapParentClassAttendanceV2";

// Admin user management
export { adminCreateUser } from "./adminCreateUser";
export { backfillTeacherDocs } from "./adminCreateUser";
export { adminDeleteUser } from "./adminDeleteUser";
export { adminArchiveUser } from "./adminArchiveUser";
export { getFounderEditorialReviewState, setFounderEditorialReviewDecision } from "./founderEditorialReview";
export { adminUpdateUser } from "./adminUpdateUser";
export { adminGenerateResetLink } from "./adminGenerateResetLink";
export { adminResetPassword } from "./adminResetPassword";
export { resolveLoginIdentifier } from "./resolveLoginIdentifier";

// Admin Sessions Management snapshot: one authoritative rebuild at 04:00 IST plus explicit admin refresh.
export {
  getSessionsManagementSnapshot,
  adminRefreshSessionsManagementSnapshot,
  getSessionsManagementDateSnapshot,
  refreshSessionsManagementSnapshot4am,
  onSessionsManagementEnrollmentWrite,
  onSessionsManagementClassSessionWrite,
} from './sessionsManagementSnapshot';

// Owned-school administration and scoped services
export { ownedSchoolManageCentre } from './schoolOS/ownedSchool/centreAdminCallable';
export { ownedSchoolListCentres } from './schoolOS/ownedSchool/directoryCallable';
export { ownedSchoolReadSis } from './schoolOS/ownedSchool/sisReadCallable';
export { ownedSchoolSetupSis } from './schoolOS/ownedSchool/sisSetupCallable';
export { ownedSchoolManageAdmission } from './schoolOS/ownedSchool/sisAdmissionCallable';
export { ownedSchoolManageIntake } from './schoolOS/ownedSchool/sisIntakeCallable';
export { ownedSchoolManageProfile } from './schoolOS/ownedSchool/sisProfileCallable';
export { ownedSchoolManageStaff } from './schoolOS/ownedSchool/staffCallable';
export { ownedSchoolTeacherWorkspace } from './schoolOS/ownedSchool/teacherCallable';
export { ownedSchoolDailyAttendance } from './schoolOS/ownedSchool/attendanceCallable';
export { ownedSchoolManageFees } from './schoolOS/ownedSchool/feeCallable';
export { ownedSchoolSubmitPublicEnquiry, ownedSchoolManageEnquiries } from './schoolOS/ownedSchool/enquiryCallable';
export { ownedSchoolReviewFamily } from './schoolOS/ownedSchool/sisFamilyCallable';

// Admin / school management
export {
  adminCreateSchool,
  adminUpdateSchool,
  adminAssignSchoolLearningPartner,
  adminLinkSchoolUser,
  adminUnlinkSchoolUser,
} from './schools';

// School Partnership programme
export {
  schoolCreateAcademicYear,
  schoolSetCurrentAcademicYear,
  schoolUpsertGrade,
  schoolSetGradeStatus,
  schoolUpsertSection,
  schoolSetSectionStatus,
  schoolUpsertTeacher,
  schoolSetTeacherStatus,
} from './schoolAcademic';
export {
  schoolUpdateCurriculumProgress,
  schoolUpdateTeacherTraining,
} from './schoolProgress';
export {
  schoolCreateReview,
  schoolRecordAssessmentSummary,
} from './schoolEvidence';
export { schoolGetProgrammeSnapshot } from './schoolRead';
export {
  onSchoolAcademicYearActivity,
  onSchoolGradeActivity,
  onSchoolSectionActivity,
  onSchoolTeacherActivity,
  onSchoolCurriculumActivity,
  onSchoolTrainingActivity,
  onSchoolReviewActivity,
  onSchoolAssessmentActivity,
} from './schoolActivityTriggers';

// Learning Partner assignment
export {
  assignLPToParent,
  unassignLPFromParent,
  assignLPToTeacher,
  unassignLPFromTeacher,
  adminSetUserRole
} from "./assignLP";
export { updateTeacherProfile } from "./updateTeacherProfile";

// Game progress tracking
export { onGameProgressWrite } from "./gameProgressSummary";
export { onGameSessionCreateTrigger } from "./triggers/onGameSessionCreate";

// Parent data access
export { createStudentForParent } from "./parentStudents";
export { adminCreateStudent } from "./adminCreateStudent";
export { adminUpdateStudent } from "./adminUpdateStudent";

// Insights & analytics
export { runInsightsRollupNow } from "./runInsightsRollupNow";
export { setInsightsEnabled } from "./setInsightsEnabled";

// Scheduled batch insights rollups
export {
  batchInsightsRollup11am,
  batchInsightsRollup5pm,
  batchInsightsRollup11pm,
} from "./scheduled/batchInsightsRollup";
export { globalLearnersRollup } from "./scheduled/globalLearnersRollup";
// Obsolete automatic recurrence schedulers and Firestore reconciliation triggers
// were permanently retired at the October 2026 virtual-calendar cutover.
// They are intentionally NOT exported or deployed. Real sessions are persisted
// only by authorized attendance, ad hoc, and admin-history actions.

// Games: catalog management and level results
export { ensureGamesCatalogNow } from "./games/ensureGamesCatalogNow";
export { cleanupGamesCatalogNow } from "./games/cleanupGamesCatalogNow";
export { recordLevelResult } from "./games/recordLevelResult";
export { createLessonAccessSession, resolveLessonAccessViewer } from "./createLessonAccessSession";
export { getParentWorksheetResources } from "./getParentWorksheetResources";

export {
  onWave1LegacyUserIdentityWrite,
  onWave1LegacyKidIdentityWrite,
  onWave1LegacySchoolIdentityWrite,
  onWave1LegacySchoolUserIdentityWrite,
} from './identityLegacySyncTriggers';

// Public website contact form
export { contactForm } from "./contactForm";
export { submitPreschoolTeacherInquiry } from './submitPreschoolTeacherInquiry';
export { enrichPublicLeadAttribution } from "./enrichPublicLeadAttribution";
export { onWebsiteLeadIdentityWrite } from "./websiteLeadDeduplication";
// ARG-2: restricted, read-only prospective parent-child acquisition summary.
export { getProspectiveAcquisitionSummary } from './getProspectiveAcquisitionSummary';
// notFoundRoute retired after C1 moved public 404 handling and legacy redirects to Firebase Hosting.

// Enrollment lifecycle helpers not replaced by the compatibility surface.
export {
  reassignEnrollmentTeacher,
  repairEnrollmentTeacherSessionConsistency,
  archiveKid,
  createAdminManualSession,
  cancelAdminManualSession,
} from "./lifecycle";
export { auditTeacherTodaySessions } from "./auditTeacherTodaySessions";
export { auditAllTransferredSessionSnapshotIssues } from "./auditAllTransferredSessionSnapshotIssues";
export { repairTransferredTeacherSessionSnapshots } from "./repairTransferredTeacherSessionSnapshots";
export { adminRepairTeacherStudentSnapshots } from "./repairTeacherStudentSnapshots";
export { traceStudentTransferHistory } from "./traceStudentTransferHistory";
export { adminBackfillEnrollmentCanonicalFields } from "./enrollmentCanonicalBackfill";
export {
  runEnrollmentCanonicalCoverage,
  runEnrollmentCanonicalCoverageDaily,
} from "./enrollmentCanonicalCoverage";

// Admin-only purge (temporary)

// Demo sessions assignment workflow
export {
  onDemoSessionEarningsWrite,
  adminCheckDemoPhoneConflicts,
  adminCreateDemoSession,
  adminUpdateDemoSessionDetails,
  adminUpdateDemoConversion,
  claimDemoSession,
  updateDemoSessionSchedule,
  completeDemoSession,
  reassignDemoSession,
  cancelDemoSession,
  releaseDemoSession,
  deleteDemoSession,
  reopenDemoSession,
} from "./demoSessions";

// Canonical lead -> demo -> enrollment lifecycle synchronization
export {
  onLeadCreatedCanonicalize,
  onDemoLeadLifecycleWrite,
  teacherCancelAssignedDemo,
  onDemoPayoutIntegrityWrite,
} from "./leadLifecycle";
export {
  onLeadEnsureDemoRequest,
  adminRetryLeadDemoRequest,
  onOrphanDemoIdentityRepair,
} from './leadDemoAutoWorkflow';
export { adminBackfillLeadLifecycle } from './leadLifecycleBackfill';
export {
  adminUpdateLeadWorkflowRecord,
  adminDeleteLeadWorkflowRecord,
} from './adminLeadWorkflow';
export { adminCorrectDemoCompletion } from './adminCorrectDemoCompletion';

// Public website knowledge-base refresh tooling
export { refreshPublicKb } from "./ai/refreshPublicKb";

// Meta WhatsApp Cloud API integration intentionally retired until explicitly reintroduced.
// Normal website lead forms and website WhatsApp contact links are independent and remain active.

// Internal messaging
export { createOrSyncMessageThread } from './messaging/createOrSyncMessageThread';
export {
  sendMessage,
  markMessageThreadRead,
  reconcileMyUnreadMessageCount,
} from './messaging/sendMessage';
export { syncMessageThreadsForActiveStudents } from './messaging/syncMessageThreadsForActiveStudents';
export {
  onEnrollmentMessageThreadAutoSync,
  onKidMessageThreadAutoSync,
  onStudentMessageThreadAutoSync,
} from './messaging/autoSyncMessageThreads';

// Push notification token support stays available for app testing.
// The scheduled 15-minute class reminder is intentionally not exported until the parent app goes live.
export {
  registerNotificationToken,
  sendTestPushNotification,
} from './notifications/classReminders';

// Closed-day business analytics: capture once after midnight; publish at 01:00 IST.
export { captureMonthlyBusinessTrendsDaily, refreshMonthlyBusinessTrendsDaily } from './scheduled/monthlyBusinessTrends';

export { ownedSchoolParentWorkspace } from './schoolOS/ownedSchool/parentCallable';
export { ownedSchoolFamilyIntake } from './schoolOS/ownedSchool/familyIntakeCallable';
