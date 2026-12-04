import type { CentreTransaction, IdentityKeys, RecordData, OwnedCentreSummary } from './centreFoundation';

/** School-year placement, not a second canonical Person, guardian relationship or course enrollment. */
export class SisError extends Error {
  readonly code: 'invalid-argument' | 'permission-denied' | 'failed-precondition' | 'already-exists' | 'not-found';
  constructor(code: SisError['code']) {
    super(code);
    this.code = code;
    this.name = 'SisError';
  }
}
export interface SisAuthority {
  keys: IdentityKeys;
  guardianKey(guardianPersonId: string, learnerPersonId: string, relationshipType: 'parent' | 'guardian'): string;
  authorize(tx: CentreTransaction, keys: IdentityKeys, uid: string, organisationId: string): Promise<OwnedCentreSummary>;
}
function requireId(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 128 || value.trim() !== value || value.includes('/') || value === '.' || value === '..' || /[\u0000-\u001f\u007f]/.test(value)) throw new SisError('invalid-argument');
  return value;
}
function code(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(value)) throw new SisError('invalid-argument');
  return value;
}
function name(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120 || /[\u0000-\u001f\u007f]/.test(value)) throw new SisError('invalid-argument');
  return value.trim();
}
function date(value: unknown): string {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) throw new SisError('invalid-argument');
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new SisError('invalid-argument');
  return value;
}
function matches(data: RecordData | null, expected: RecordData): data is RecordData {
  return data !== null && Object.entries(expected).every(([key, value]) => data[key] === value);
}
function state(condition: boolean): asserts condition {
  if (!condition) throw new SisError('failed-precondition');
}
function root(organisationId: string) { return `ownedSchoolCentres/${requireId(organisationId)}`; }
function yearPath(organisationId: string, yearId: string) { return `${root(organisationId)}/academicYears/${code(yearId)}`; }
function sectionPath(organisationId: string, yearId: string, sectionId: string) { return `${yearPath(organisationId, yearId)}/sections/${code(sectionId)}`; }
function registrationPath(organisationId: string, yearId: string, learnerPersonId: string) { return `${yearPath(organisationId, yearId)}/yearRegistrations/${requireId(learnerPersonId)}`; }
async function actor(tx: CentreTransaction, authority: SisAuthority, callerUid: string, organisationId: string): Promise<string> {
  requireId(callerUid); requireId(organisationId);
  const centre = await authority.authorize(tx, authority.keys, callerUid, organisationId);
  if (centre.organisationId !== organisationId || centre.status !== 'active' || centre.operatingModel !== 'owned') throw new SisError('permission-denied');
  // The shared centre guard has already verified active canonical Auth/person and current scope.
  const identity = await tx.get(`authIdentities/${authority.keys.auth(callerUid)}`);
  state(identity !== null);
  return requireId(identity.personId);
}
function audit(tx: CentreTransaction, actorId: string): RecordData {
  const now = tx.timestamp();
  return {schemaVersion: 1, createdAt: now, updatedAt: now, createdBy: actorId, updatedBy: actorId};
}
export interface SchoolYear { organisationId: string; yearId: string; label: string; startDate: string; endDate: string; status: 'open' | 'closed' }
async function readYear(tx: CentreTransaction, organisationId: string, yearId: string, writable = false): Promise<SchoolYear> {
  const data = await tx.get(yearPath(organisationId, yearId));
  state(matches(data, {schemaVersion: 1, organisationId, yearId}));
  state(data.status === 'open' || data.status === 'closed');
  if (writable) state(data.status === 'open');
  const startDate = date(data.startDate), endDate = date(data.endDate);
  state(startDate <= endDate);
  return {organisationId, yearId, label: name(data.label), startDate, endDate, status: data.status as SchoolYear['status']};
}
export async function createSchoolYear(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string; label: string; startDate: string; endDate: string}): Promise<SchoolYear> {
  const organisationId = requireId(input.organisationId), yearId = code(input.yearId);
  const startDate = date(input.startDate), endDate = date(input.endDate);
  if (startDate > endDate) throw new SisError('invalid-argument');
  const label = name(input.label);
  const actorId = await actor(tx, authority, callerUid, organisationId);
  const path = yearPath(organisationId, yearId);
  if (await tx.get(path)) throw new SisError('already-exists');
  const year: SchoolYear = {organisationId, yearId, label, startDate, endDate, status: 'open'};
  tx.create(path, {...audit(tx, actorId), ...year});
  return year;
}
export async function closeSchoolYear(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string}): Promise<{changed: boolean}> {
  const actorId = await actor(tx, authority, callerUid, input.organisationId);
  const year = await readYear(tx, input.organisationId, input.yearId);
  if (year.status === 'closed') return {changed: false};
  const now = tx.timestamp();
  tx.update(yearPath(input.organisationId, input.yearId), {status: 'closed', closedAt: now, closedBy: actorId, updatedAt: now, updatedBy: actorId});
  return {changed: true};
}
export interface SchoolSection { organisationId: string; yearId: string; sectionId: string; className: string; sectionName: string; status: 'active' }
async function readSection(tx: CentreTransaction, organisationId: string, yearId: string, sectionId: string): Promise<SchoolSection> {
  const data = await tx.get(sectionPath(organisationId, yearId, sectionId));
  state(matches(data, {schemaVersion: 1, organisationId, yearId, sectionId, status: 'active'}));
  return {organisationId, yearId, sectionId, className: name(data.className), sectionName: name(data.sectionName), status: 'active'};
}
export async function createSchoolSection(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string; sectionId: string; className: string; sectionName: string}): Promise<SchoolSection> {
  const {organisationId, yearId} = input;
  const sectionId = code(input.sectionId), className = name(input.className), sectionName = name(input.sectionName);
  const actorId = await actor(tx, authority, callerUid, organisationId);
  await readYear(tx, organisationId, yearId, true);
  const path = sectionPath(organisationId, yearId, sectionId);
  if (await tx.get(path)) throw new SisError('already-exists');
  const section: SchoolSection = {organisationId, yearId, sectionId, className, sectionName, status: 'active'};
  tx.create(path, {...audit(tx, actorId), ...section});
  return section;
}
async function activeLearner(tx: CentreTransaction, learnerPersonId: string): Promise<string> {
  requireId(learnerPersonId);
  const person = await tx.get(`people/${learnerPersonId}`);
  const profile = await tx.get(`learnerProfiles/${learnerPersonId}`);
  state(matches(person, {schemaVersion: 1, personId: learnerPersonId, kind: 'learner', status: 'active'}));
  state(matches(profile, {schemaVersion: 1, personId: learnerPersonId, learnerProfileId: learnerPersonId, status: 'active'}));
  return name(person.displayName);
}
async function requireGuardian(tx: CentreTransaction, authority: SisAuthority, learnerPersonId: string, guardianPersonId: string, relationshipType: 'parent' | 'guardian'): Promise<void> {
  requireId(guardianPersonId);
  if (guardianPersonId === learnerPersonId || (relationshipType !== 'parent' && relationshipType !== 'guardian')) throw new SisError('invalid-argument');
  const relationshipId = requireId(authority.guardianKey(guardianPersonId, learnerPersonId, relationshipType));
  const guardian = await tx.get(`people/${guardianPersonId}`);
  const relationship = await tx.get(`guardianRelationships/${relationshipId}`);
  state(matches(guardian, {schemaVersion: 1, personId: guardianPersonId, kind: 'adult', status: 'active'}));
  state(matches(relationship, {schemaVersion: 1, guardianRelationshipId: relationshipId, guardianPersonId, learnerPersonId, relationshipType, status: 'active'}));
}
export interface SchoolRegistration { organisationId: string; yearId: string; sectionId: string; learnerPersonId: string; admissionDate: string; status: 'registered' }
/** Only existing, explicitly selected canonical learner and guardian identities. Never creates or modifies identity records. */
export async function registerExistingLearner(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string; sectionId: string; learnerPersonId: string; guardianPersonId: string; relationshipType: 'parent' | 'guardian'; admissionDate: string}): Promise<SchoolRegistration> {
  const {organisationId, yearId, sectionId, learnerPersonId} = input;
  const admissionDate = date(input.admissionDate);
  const actorId = await actor(tx, authority, callerUid, organisationId);
  // Global identity matching is a central-admin operation until an explicit
  // scoped admission approval exists. A head must not probe arbitrary learners.
  const adminRoleId = authority.keys.role(actorId, 'admin');
  if (!matches(await tx.get(`roleAssignments/${adminRoleId}`), {schemaVersion: 1, roleAssignmentId: adminRoleId, personId: actorId, role: 'admin', scopeType: 'global', scopeId: null, status: 'active'})) throw new SisError('permission-denied');
  const year = await readYear(tx, organisationId, yearId, true);
  if (admissionDate < year.startDate || admissionDate > year.endDate) throw new SisError('invalid-argument');
  await readSection(tx, organisationId, yearId, sectionId);
  await activeLearner(tx, learnerPersonId);
  await requireGuardian(tx, authority, learnerPersonId, input.guardianPersonId, input.relationshipType);
  const path = registrationPath(organisationId, yearId, learnerPersonId);
  if (await tx.get(path)) throw new SisError('already-exists');
  const registration: SchoolRegistration = {organisationId, yearId, sectionId, learnerPersonId, admissionDate, status: 'registered'};
  // Do not duplicate guardian identity/relationship or treat admission-time verification as a continuing grant.
  tx.create(path, {...audit(tx, actorId), ...registration});
  return registration;
}
/** Administrative student lookup only. Closed years remain readable; no teacher/guardian permission implied. */
export async function getRegisteredLearner(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string; learnerPersonId: string}): Promise<SchoolRegistration & {displayName: string; className: string; sectionName: string}> {
  const {organisationId, yearId, learnerPersonId} = input;
  await actor(tx, authority, callerUid, organisationId);
  const year = await readYear(tx, organisationId, yearId);
  const data = await tx.get(registrationPath(organisationId, yearId, learnerPersonId));
  if (!data) throw new SisError('not-found');
  state(matches(data, {schemaVersion: 1, organisationId, yearId, learnerPersonId, status: 'registered'}));
  const sectionId = code(data.sectionId), admissionDate = date(data.admissionDate);
  state(admissionDate >= year.startDate && admissionDate <= year.endDate);
  const section = await readSection(tx, organisationId, yearId, sectionId);
  // Historical registration is retained even if the learner is no longer active. Minimize fields.
  const person = await tx.get(`people/${learnerPersonId}`);
  state(matches(person, {schemaVersion: 1, personId: learnerPersonId, kind: 'learner'}));
  state(person.status === 'active' || person.status === 'suspended' || person.status === 'archived');
  return {organisationId, yearId, sectionId, learnerPersonId, admissionDate, status: 'registered', displayName: name(person.displayName), className: section.className, sectionName: section.sectionName};
}
