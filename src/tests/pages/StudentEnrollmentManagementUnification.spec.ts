import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const studentManagementSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/StudentManagement/StudentManagementTab.tsx'),
  'utf8',
);
const studentListSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/StudentManagement/StudentList.tsx'),
  'utf8',
);
const enrollmentsListSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/EnrollmentManagement/EnrollmentsList.tsx'),
  'utf8',
);
const sidebarSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/components/Sidebar.tsx'),
  'utf8',
);
const headerSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/components/Header.tsx'),
  'utf8',
);
const enrollmentDetailSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/EnrollmentManagement/EnrollmentDetailView.tsx'),
  'utf8',
);
const assignTeacherSource = readFileSync(
  join(process.cwd(), 'src/pages/admin/StudentManagement/AssignTeacherModal.tsx'),
  'utf8',
);

describe('unified student and enrollment management', () => {
  it('exposes Students and Enrollments as two views of one workspace', () => {
    expect(studentManagementSource).toContain("type ManagementView = 'students' | 'enrollments'");
    expect(studentManagementSource).toContain("import EnrollmentsList from '../EnrollmentManagement/EnrollmentsList'");
    expect(studentManagementSource).toContain('Students & Enrollments');
    expect(studentManagementSource).toContain("switchView('students')");
    expect(studentManagementSource).toContain("switchView('enrollments')");
    expect(studentManagementSource).toContain('<EnrollmentsList reloadKey={refreshKey} />');
  });

  it('gives student and enrollment search fields a full-width, touch-sized mobile row', () => {
    expect(studentListSource).toContain('w-full min-w-0 lg:w-auto lg:min-w-[200px] lg:flex-1');
    expect(studentListSource).toContain('className="h-11 w-full rounded-md text-base lg:h-9 lg:text-sm"');
    expect(studentListSource).toContain('aria-label="Search students by name or parent email"');
    expect(enrollmentsListSource).toContain('flex w-full min-w-0 flex-wrap items-center gap-2 text-xs lg:w-auto');
    expect(enrollmentsListSource).toContain('className="h-11 w-full rounded-md text-base lg:h-8 lg:w-[240px] lg:text-xs"');
    expect(studentManagementSource.match(/className="h-11 w-full rounded-md text-base lg:h-9 lg:w-64 lg:text-xs"/g)).toHaveLength(2);
    expect(studentManagementSource).toContain('aria-label="Search matching students"');
    expect(studentManagementSource).toContain('aria-label="Search active enrollments"');
  });

  it('turns the reconciliation summary into actionable, plain-language controls', () => {
    expect(studentManagementSource).toContain('type SummaryFocus =');
    expect(studentManagementSource).toContain("label: 'Enrolled Students'");
    expect(studentManagementSource).toContain("label: 'Active Enrollments'");
    expect(studentManagementSource).toContain("label: 'Without Enrollment'");
    expect(studentManagementSource).toContain('student counts are unique profiles; enrollment counts are course-registration records');
    expect(studentManagementSource).toContain('aria-pressed={selected}');
    expect(studentManagementSource).toContain("focus: 'without-enrollment'");
  });

  it('provides direct lifecycle-safe actions for students who need enrollment review', () => {
    expect(studentManagementSource).toContain('Students Needing Enrollment Review');
    expect(studentManagementSource).toContain("'Set Up Admission'");
    expect(studentManagementSource).toContain("'Manage Courses'");
    expect(studentManagementSource).toContain('Add Additional Course');
    expect(studentManagementSource).toContain('Continue Setup');
    expect(studentManagementSource).toContain('Change / Manage Course');
    expect(studentManagementSource).toContain('EnrollmentDetailView');
    expect(studentManagementSource).toContain('Historical records are preserved.');
  });

  it('removes duplicate enrollment summaries while keeping repair tools only when needed', () => {
    expect(enrollmentsListSource).not.toContain('Student–Enrollment Reconciliation');
    expect(enrollmentsListSource).not.toContain('Enrollment Cleanup Actions');
    expect(enrollmentsListSource).not.toContain('reconciliation.totalEnrollments}</div></div>');
    expect(enrollmentsListSource).toContain("issue.actionType !== 'review_student'");
    expect(enrollmentsListSource).toContain('Routine students without enrollment are handled from the main Without Enrollment card above.');
    expect(enrollmentsListSource).toContain('Review data issues');
    expect(enrollmentsListSource).toContain('Repair Link');
    expect(enrollmentsListSource).toContain('Restore Child Profile');
  });

  it('keeps routine enrollment filters simple and shows integrity filters only when relevant', () => {
    expect(enrollmentsListSource).toContain("setStatusTab('active')");
    expect(enrollmentsListSource).toContain("setStatusTab('past')");
    expect(enrollmentsListSource).toContain("setStatusTab('archived')");
    expect(enrollmentsListSource).toContain('reconciliation.brokenLinks > 0');
    expect(enrollmentsListSource).toContain('reconciliation.possibleDuplicates > 0');
  });

  it('removes the duplicate desktop Enrollment Management navigation entry', () => {
    expect(sidebarSource).toContain("{ id: 'students', label: 'Students & Enrollments'");
    expect(sidebarSource).not.toContain("{ id: 'enrollments', label: 'Enrollment Management'");
    expect(headerSource).toContain("students: 'Students & Enrollments'");
    expect(headerSource).toContain("enrollments: 'Students & Enrollments'");
  });

  it('archives student records instead of hard-deleting canonical child history', () => {
    expect(studentManagementSource).not.toContain("from '../../../services/kidsService'");
    expect(studentManagementSource).not.toContain('deleteKid(');
    expect(studentManagementSource).toContain("httpsCallable(functions, 'archiveKid')");
    expect(studentManagementSource).toContain('Historical enrollments, schedules, attendance, payments, earnings and audit history will be preserved.');
  });

  it('keeps teacher reassignment and course changes on lifecycle-safe backend callables', () => {
    expect(assignTeacherSource).toContain("httpsCallable(functions, 'reassignEnrollmentTeacher')");
    expect(enrollmentDetailSource).toContain("httpsCallable(functions, 'transitionEnrollmentCourse')");
    expect(enrollmentDetailSource).toContain('Historical records were preserved.');
    expect(studentManagementSource).toContain('teacher/schedule setup is resumable');
    expect(studentManagementSource).toContain('creates a linked enrollment');
  });
});
