import { describe, expect, it } from 'vitest';
import {
  canEditEnrollmentSchedule, chooseScheduleEnrollment, chooseRequestEnrollment,
  enrollmentStatusLabel, isPastEnrollmentStatus, enrollmentSelectionStatus,
} from '../../pages/admin/StudentManagement/enrollmentSelection';

describe('admin enrollment selection safety', () => {
  const active = { id: 'current', status: 'active', teacherId: 't1' };
  const old = { id: 'old', status: 'discontinued', teacherId: 't1' };

  it('selects the current course even when a discontinued course is first', () => {
    expect(chooseScheduleEnrollment([old, active])).toBe(active);
    expect(chooseScheduleEnrollment([active, old])).toBe(active);
  });
  it('requires explicit selection for multiple current courses', () => {
    expect(chooseScheduleEnrollment([active, { id: 'other', status: 'paused' }])).toBeNull();
    expect(chooseScheduleEnrollment([active, { id: 'other', status: 'active' }])).toBeNull();
  });
  it('does not select a terminal, missing, archived or unknown record', () => {
    for (const status of ['completed', 'discontinued', 'expired', 'cancelled', 'archived', 'inactive', 'canceled', 'unknown']) {
      expect(canEditEnrollmentSchedule({ id: status, status })).toBe(false);
    }
    expect(chooseScheduleEnrollment([old])).toBeNull();
    expect(canEditEnrollmentSchedule(null)).toBe(false);
    expect(canEditEnrollmentSchedule({ ...active, archived: true })).toBe(false);
    expect(canEditEnrollmentSchedule({ ...active, isArchived: true })).toBe(false);
    expect(canEditEnrollmentSchedule({ ...active, archivedAt: 'timestamp' })).toBe(false);
  });
  it('allows supported current states and preserves paused status', () => {
    for (const status of ['active', 'trial', 'paused', 'pending_teacher', 'pending_payment', 'ongoing']) {
      expect(canEditEnrollmentSchedule({ id: status, status })).toBe(true);
    }
    expect(enrollmentStatusLabel({ id: 'p', status: 'paused' })).toBe('Paused');
    expect(enrollmentStatusLabel({ id: 'c', status: 'completed' })).toBe('Completed');
    expect(enrollmentStatusLabel({ id: 'e', status: 'expired' })).toBe('Expired');
    expect(enrollmentStatusLabel({ id: 'c', status: 'canceled' })).toBe('Cancelled');
    expect(isPastEnrollmentStatus(enrollmentSelectionStatus({ ...active, archived: true }))).toBe(true);
  });
  it('never falls back to a historical or different teacher course for requests', () => {
    expect(chooseRequestEnrollment([old, active], 't1')).toBe(active);
    expect(chooseRequestEnrollment([old, active], 't2')).toBeNull();
    expect(chooseRequestEnrollment([old], 't1')).toBeNull();
    expect(chooseRequestEnrollment([active, active], 't1')).toBe(active);
    expect(chooseRequestEnrollment([active, { ...active, id: 'other' }], 't1')).toBeNull();
    expect(chooseRequestEnrollment([{ ...active, status: 'paused' }], 't1')).toBeNull();
  });
});
