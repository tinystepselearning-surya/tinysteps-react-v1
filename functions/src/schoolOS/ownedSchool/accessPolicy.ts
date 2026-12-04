/**
 * SMS-01: pure, fail-closed owned-school authorization policy.
 * Server-only. The caller MUST obtain every input from authenticated,
 * authoritative records, never from client-supplied claims or request payloads.
 * This policy is not an authorization endpoint and is not yet wired to one.
 */
export const OWNED_SCHOOL_ACTIONS = [
  'school.read', 'students.manage', 'staff.manage', 'attendance.read',
  'attendance.mark', 'attendance.correct', 'fees.read', 'fees.manage',
  'communications.read', 'communications.send', 'announcements.publish',
] as const;
export type OwnedSchoolAction = (typeof OWNED_SCHOOL_ACTIONS)[number];

/** Structural subset of CurrentAuthAccessPrincipal; loaded by the existing server adapter. */
export interface OwnedSchoolPrincipal {
  personId: string;
  accessActive: boolean;
  personStatus: string;
  authStatus: string;
  globalRoles: readonly string[];
  schoolAdminOrganisationIds: readonly string[];
}

/** Explicit ownership classification must be provisioned and verified by central admin. */
export interface OwnedSchoolScope {
  organisationId: string;
  status: 'active' | 'paused' | 'archived';
  operatingModel: 'owned' | 'partnership';
}

/** A resource is a verified school-scoped record, not an ID supplied by the client. */
export interface OwnedSchoolResource {
  organisationId: string;
  learnerPersonId?: string;
}

/** Derived from current canonical membership, teaching assignments and guardian relationships. */
export interface OwnedSchoolRelationshipEvidence {
  organisationId: string;
  personId: string;
  learnerPersonId: string;
  kind: 'teacherAssignment' | 'guardianRelationship';
  active: boolean;
}

const actions: ReadonlySet<string> = new Set(OWNED_SCHOOL_ACTIONS);
const teacherActions: ReadonlySet<string> = new Set([
  'attendance.read', 'attendance.mark', 'communications.read', 'communications.send',
]);
const guardianActions: ReadonlySet<string> = new Set([
  'attendance.read', 'fees.read', 'communications.read',
]);
function validId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 &&
    id === id.trim() && !id.includes('/') && id !== '.' && id !== '..';
}

export function canAccessOwnedSchool(input: {
  principal: OwnedSchoolPrincipal | null;
  school: OwnedSchoolScope | null;
  action: OwnedSchoolAction;
  resource: OwnedSchoolResource | null;
  relationships?: readonly OwnedSchoolRelationshipEvidence[];
}): boolean {
  const { principal, school, action, resource } = input;
  if (!principal || !school || !resource || !actions.has(action) ||
      principal.accessActive !== true || principal.personStatus !== 'active' ||
      principal.authStatus !== 'active' || !validId(principal.personId) ||
      !validId(school.organisationId) || school.operatingModel !== 'owned' ||
      school.status !== 'active' || resource.organisationId !== school.organisationId ||
      !Array.isArray(principal.globalRoles) || !Array.isArray(principal.schoolAdminOrganisationIds)) {
    return false;
  }
  if (resource.learnerPersonId !== undefined && !validId(resource.learnerPersonId)) return false;
  if (principal.globalRoles.includes('admin') ||
      principal.schoolAdminOrganisationIds.includes(school.organisationId)) return true;

  // Teachers and parents receive no centre-wide access through this student policy.
  if (!validId(resource.learnerPersonId) || !Array.isArray(input.relationships)) return false;
  return input.relationships.some((evidence) => {
    if (!evidence || evidence.active !== true || evidence.personId !== principal.personId ||
        evidence.organisationId !== school.organisationId ||
        evidence.learnerPersonId !== resource.learnerPersonId) return false;
    return (evidence.kind === 'teacherAssignment' && teacherActions.has(action)) ||
      (evidence.kind === 'guardianRelationship' && guardianActions.has(action));
  });
}
