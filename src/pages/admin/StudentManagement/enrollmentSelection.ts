// UI selection policy. Backend callables remain the authority for mutations.
export type EnrollmentSelectionRecord = {
  id: string;
  status?: unknown;
  teacherId?: string | null;
  kidId?: unknown;
  kidIds?: unknown;
  studentId?: unknown;
  archived?: boolean;
  isArchived?: boolean;
  archivedAt?: unknown;
};

export function normalizeEnrollmentStatus(value: unknown): string {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return 'active';
  if (raw === 'pending_teacher') return 'trial';
  if (raw === 'pending_payment') return 'active';
  if (raw === 'enrolled' || raw === 'current' || raw === 'ongoing') return 'active';
  if (raw === 'canceled') return 'cancelled';
  return raw;
}

export function isPastEnrollmentStatus(status: string): boolean {
  return ['completed', 'discontinued', 'expired', 'cancelled', 'archived', 'inactive'].includes(status);
}

export function enrollmentSelectionStatus(enrollment: EnrollmentSelectionRecord): string {
  const status = normalizeEnrollmentStatus(enrollment.status);
  if (isPastEnrollmentStatus(status)) return status;
  if (enrollment.archived === true || enrollment.isArchived === true || enrollment.archivedAt) return 'archived';
  return status;
}

export function enrollmentStatusLabel(enrollment: EnrollmentSelectionRecord): string {
  const status = enrollmentSelectionStatus(enrollment);
  return status.replace(/_/g, ' ').replace(/^./, (first) => first.toUpperCase());
}

export function canEditEnrollmentSchedule(enrollment: EnrollmentSelectionRecord | null | undefined): boolean {
  return !!enrollment && ['active', 'trial', 'paused'].includes(enrollmentSelectionStatus(enrollment));
}

export function chooseScheduleEnrollment<T extends EnrollmentSelectionRecord>(enrollments: readonly T[]): T | null {
  const candidates = enrollments.filter(canEditEnrollmentSchedule);
  // Multi-course students must explicitly choose the intended enrollment.
  return candidates.length === 1 ? candidates[0] : null;
}

export function chooseRequestEnrollment<T extends EnrollmentSelectionRecord>(
  enrollments: readonly T[], teacherId: string,
): T | null {
  if (!teacherId) return null;
  const candidates = enrollments.filter((enrollment) =>
    enrollment.teacherId === teacherId &&
    ['active', 'trial'].includes(enrollmentSelectionStatus(enrollment)),
  );
  const unique = [...new Map(candidates.map((enrollment) => [enrollment.id, enrollment])).values()];
  return unique.length === 1 ? unique[0] : null;
}

/** Canonical membership takes precedence over the legacy studentId alias. */
export function enrollmentChildIds(enrollment: EnrollmentSelectionRecord): string[] {
  const asId = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
  const canonical = [enrollment.kidId, ...(Array.isArray(enrollment.kidIds) ? enrollment.kidIds : [])].map(asId).filter(Boolean);
  return [...new Set(canonical.length ? canonical : [asId(enrollment.studentId)].filter(Boolean))];
}

export function canCreateEnrollmentSession(enrollment: EnrollmentSelectionRecord | null | undefined): boolean {
  return !!enrollment && ['active', 'trial'].includes(enrollmentSelectionStatus(enrollment));
}

export function enrollmentRequestIstSlot(date: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value || '';
  return { date: [part('year'), part('month'), part('day')].join('-'), time: [part('hour'), part('minute')].join(':') };
}

/** Teacher assignment may also complete a known admission workflow state. */
export function canReassignEnrollmentTeacher(enrollment: EnrollmentSelectionRecord | null | undefined): boolean {
  return !!enrollment && ['active', 'trial', 'paused', 'pending_lp', 'pending_lp_assignment'].includes(enrollmentSelectionStatus(enrollment));
}
