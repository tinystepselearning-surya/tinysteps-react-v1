import { createHash } from 'node:crypto';
import type {StaffKeys,ClassroomScope,CentreTransaction,IdentityKeys,RecordData,OwnedCentreSummary,requireSchoolTeacher,hasCurrentClassroomAssignment,requireClassroomTeacher} from './centreFoundation';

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
export interface SchoolRegistration { organisationId: string; yearId: string; sectionId: string; learnerPersonId: string; admissionDate: string; status: 'registered' | 'withdrawn' }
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
  const allocation=await prepareStudentNumber(tx,organisationId,learnerPersonId);
  const fields=audit(tx,actorId);
  commitStudentNumber(tx,organisationId,learnerPersonId,allocation,fields);
  const result={...registration,admissionNumber:allocation.admissionNumber};
  // Do not duplicate guardian identity/relationship or treat admission-time verification as a continuing grant.
  tx.create(path, {...fields,...result,revision:0});
  return result;
}
/** Administrative student lookup only. Closed years remain readable; no teacher/guardian permission implied. */
export async function getRegisteredLearner(tx: CentreTransaction, authority: SisAuthority, callerUid: string, input: {organisationId: string; yearId: string; learnerPersonId: string}): Promise<SchoolRegistration & {displayName: string; className: string; sectionName: string; admissionNumber?: string; revision?: number}> {
  const {organisationId, yearId, learnerPersonId} = input;
  await actor(tx, authority, callerUid, organisationId);
  const year = await readYear(tx, organisationId, yearId);
  const data = await tx.get(registrationPath(organisationId, yearId, learnerPersonId));
  if (!data) throw new SisError('not-found');
  state(matches(data, {schemaVersion: 1, organisationId, yearId, learnerPersonId}));
  state(data.status === 'registered' || data.status === 'withdrawn');
  const sectionId = code(data.sectionId), admissionDate = date(data.admissionDate);
  state(admissionDate >= year.startDate && admissionDate <= year.endDate);
  const section = await readSection(tx, organisationId, yearId, sectionId);
  // Historical registration is retained even if the learner is no longer active. Minimize fields.
  const person = await tx.get(`people/${learnerPersonId}`);
  state(matches(person, {schemaVersion: 1, personId: learnerPersonId, kind: 'learner'}));
  state(person.status === 'active' || person.status === 'suspended' || person.status === 'archived');
  const revision = data.revision;
  state(revision === undefined || (typeof revision === 'number' && Number.isSafeInteger(revision) && revision >= 0));
  return {organisationId, yearId, sectionId, learnerPersonId, admissionDate, status: data.status, displayName: name(person.displayName), className: section.className, sectionName: section.sectionName,
    ...(data.admissionNumber === undefined ? {} : {admissionNumber: admissionNumberCode(data.admissionNumber)}),
    ...(typeof revision === 'number' ? {revision} : {})};
}

// SMS-02B: reviewed admissions and school-local lifecycle. No new global identity or login is created.
interface AdmissionInput {
  organisationId: string; yearId: string; sectionId: string; learnerPersonId: string;
  guardianPersonId: string; relationshipType: 'parent' | 'guardian'; admissionDate: string;
  approvalId: string;
}
function approvalPath(organisationId: string, approvalId: string) {
  return `${root(organisationId)}/admissionApprovals/${code(approvalId)}`;
}
function numberPath(organisationId: string, admissionNumber: string) {
  return `${root(organisationId)}/admissionNumbers/${admissionNumberCode(admissionNumber)}`;
}
function learnerNumberPath(organisationId: string, learnerPersonId: string) {
  return `${root(organisationId)}/learnerAdmissionNumbers/${requireId(learnerPersonId)}`;
}
async function adminActor(tx: CentreTransaction, authority: SisAuthority, uid: string, organisationId: string): Promise<string> {
  const actorId = await actor(tx, authority, uid, organisationId);
  const roleId = authority.keys.role(actorId, 'admin');
  if (!matches(await tx.get(`roleAssignments/${roleId}`), {schemaVersion: 1, roleAssignmentId: roleId, personId: actorId, role: 'admin', scopeType: 'global', scopeId: null, status: 'active'})) throw new SisError('permission-denied');
  return actorId;
}
function admissionFields(input: AdmissionInput): AdmissionInput {
  const relationshipType = input.relationshipType;
  if (relationshipType !== 'parent' && relationshipType !== 'guardian') throw new SisError('invalid-argument');
  return {organisationId: requireId(input.organisationId), yearId: code(input.yearId), sectionId: code(input.sectionId), learnerPersonId: requireId(input.learnerPersonId), guardianPersonId: requireId(input.guardianPersonId), relationshipType, admissionDate: date(input.admissionDate), approvalId: code(input.approvalId)};
}
function admissionNumberCode(value:unknown):string {
  if(typeof value!=='string'||!/^[A-Z0-9][A-Z0-9-]{0,63}$/.test(value))throw new SisError('invalid-argument');
  return value;
}
async function existingStudentNumber(tx:CentreTransaction,organisationId:string,learnerPersonId:string):Promise<string|null>{
  const claim=await tx.get(learnerNumberPath(organisationId,learnerPersonId));
  if(!claim)return null;
  const admissionNumber=admissionNumberCode(claim.admissionNumber);
  const expected={schemaVersion:1,organisationId,learnerPersonId,admissionNumber};
  state(matches(claim,expected)&&matches(await tx.get(numberPath(organisationId,admissionNumber)),expected));
  return admissionNumber;
}
type NumberAllocation={admissionNumber:string;counterPath?:string;sequence?:number;newCounter?:boolean;prefix?:string};
/** Read the existing immutable claim first. Otherwise prepare one new number
 * under the centre's transactional counter. Never trust a caller-supplied ID. */
async function prepareStudentNumber(tx:CentreTransaction,organisationId:string,learnerPersonId:string):Promise<NumberAllocation>{
  const existing=await existingStudentNumber(tx,organisationId,learnerPersonId);
  if(existing!==null)return {admissionNumber:existing};
  const centre=await tx.get(root(organisationId));
  state(matches(centre,{schemaVersion:1,organisationId,operatingModel:'owned'}));
  const centreCode=code(centre.centreCode);
  state('owned-school-'+centreCode.toLowerCase()===organisationId);
  const prefix='TS-'+centreCode+'-';
  const counterPath=root(organisationId)+'/admissionCounters/student';
  const counter=await tx.get(counterPath);
  let last=0;
  if(counter){
    state(matches(counter,{schemaVersion:1,organisationId,prefix}));
    state(typeof counter.lastSequence==='number'&&Number.isSafeInteger(counter.lastSequence)&&counter.lastSequence>=0&&counter.lastSequence<Number.MAX_SAFE_INTEGER);
    last=counter.lastSequence as number;
  }
  const sequence=last+1;
  const admissionNumber=admissionNumberCode(prefix+String(sequence).padStart(4,'0'));
  // Counter/claim divergence requires reconciliation; never overwrite or reuse.
  state(await tx.get(numberPath(organisationId,admissionNumber))===null);
  return {admissionNumber,counterPath,sequence,newCounter:counter===null,prefix};
}
function commitStudentNumber(tx:CentreTransaction,organisationId:string,learnerPersonId:string,allocation:NumberAllocation,fields:RecordData):void{
  if(!allocation.counterPath)return;
  const numberFields={...fields,organisationId,learnerPersonId,admissionNumber:allocation.admissionNumber};
  tx.create(numberPath(organisationId,allocation.admissionNumber),numberFields);
  tx.create(learnerNumberPath(organisationId,learnerPersonId),numberFields);
  const counterFields={schemaVersion:1,organisationId,prefix:allocation.prefix,lastSequence:allocation.sequence,updatedAt:fields.updatedAt,updatedBy:fields.updatedBy};
  if(allocation.newCounter)tx.create(allocation.counterPath,{...fields,...counterFields});
  else tx.update(allocation.counterPath,counterFields);
}
async function checkAdmission(tx: CentreTransaction, authority: SisAuthority, input: AdmissionInput): Promise<SchoolRegistration> {
  const {organisationId, yearId, sectionId, learnerPersonId, guardianPersonId, relationshipType, admissionDate} = input;
  const year = await readYear(tx, organisationId, yearId, true);
  if (admissionDate < year.startDate || admissionDate > year.endDate) throw new SisError('invalid-argument');
  await readSection(tx, organisationId, yearId, sectionId);
  await activeLearner(tx, learnerPersonId);
  await requireGuardian(tx, authority, learnerPersonId, guardianPersonId, relationshipType);
  if (await tx.get(registrationPath(organisationId, yearId, learnerPersonId))) throw new SisError('already-exists');
  await existingStudentNumber(tx,organisationId,learnerPersonId);
  return {organisationId, yearId, sectionId, learnerPersonId, admissionDate, status: 'registered'};
}
/** The administrator must first verify identity match, legitimate admission and guardian consent outside this service. */
export async function approveSchoolAdmission(tx: CentreTransaction, authority: SisAuthority, uid: string, raw: AdmissionInput): Promise<{approvalId: string}> {
  const input = admissionFields(raw);
  const actorId = await adminActor(tx, authority, uid, input.organisationId);
  const path = approvalPath(input.organisationId, input.approvalId);
  if (await tx.get(path)) throw new SisError('already-exists');
  await checkAdmission(tx, authority, input);
  tx.create(path, {...audit(tx, actorId), ...input, status: 'approved'});
  return {approvalId: input.approvalId};
}
/** No learner, guardian, section or date is accepted from the consuming head. All are bound to the approval. */
export async function completeSchoolAdmission(tx: CentreTransaction, authority: SisAuthority, uid: string, input: {organisationId: string; approvalId: string}): Promise<SchoolRegistration & {admissionNumber: string}> {
  const actorId = await actor(tx, authority, uid, input.organisationId);
  const path = approvalPath(input.organisationId, input.approvalId);
  const raw = await tx.get(path);
  state(matches(raw, {schemaVersion: 1, organisationId: input.organisationId, approvalId: input.approvalId, status: 'approved'}));
  const approved = admissionFields(raw as unknown as AdmissionInput);
  const registration = await checkAdmission(tx, authority, approved);
  const allocation=await prepareStudentNumber(tx,approved.organisationId,approved.learnerPersonId);
  const fields = audit(tx, actorId);
  commitStudentNumber(tx,approved.organisationId,approved.learnerPersonId,allocation,fields);
  const result = {...registration, admissionNumber: allocation.admissionNumber};
  tx.create(registrationPath(approved.organisationId, approved.yearId, approved.learnerPersonId), {...fields, ...result, revision: 0, admissionApprovalId: approved.approvalId});
  tx.update(path, {status: 'consumed', admissionNumber:allocation.admissionNumber, consumedAt: fields.updatedAt, consumedBy: actorId, updatedAt: fields.updatedAt, updatedBy: actorId});
  return result;
}
export async function revokeSchoolAdmission(tx: CentreTransaction, authority: SisAuthority, uid: string, input: {organisationId: string; approvalId: string}): Promise<{changed: boolean}> {
  const actorId = await adminActor(tx, authority, uid, input.organisationId);
  const path = approvalPath(input.organisationId, input.approvalId);
  const raw = await tx.get(path);
  state(matches(raw, {schemaVersion: 1, organisationId: input.organisationId, approvalId: input.approvalId}));
  if (raw.status === 'revoked') return {changed: false};
  state(raw.status === 'approved');
  const now = tx.timestamp();
  tx.update(path, {status: 'revoked', revokedAt: now, revokedBy: actorId, updatedAt: now, updatedBy: actorId});
  return {changed: true};
}

export type SchoolLifecycleInput = {organisationId: string; yearId: string; learnerPersonId: string; expectedRevision: number; effectiveDate: string; reason: string} & (
  {action: 'transfer'; targetSectionId: string} | {action: 'withdraw'}
);
/** Append a dated event and update only the school's current registration in one transaction. */
export async function changeSchoolRegistration(tx: CentreTransaction, authority: SisAuthority, uid: string, input: SchoolLifecycleInput, currentSchoolDate: string): Promise<{revision: number; status: SchoolRegistration['status']; sectionId: string}> {
  const {organisationId, yearId, learnerPersonId, expectedRevision} = input;
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER || (input.action !== 'transfer' && input.action !== 'withdraw')) throw new SisError('invalid-argument');
  const effectiveDate = date(input.effectiveDate), reason = name(input.reason);
  const actorId = await actor(tx, authority, uid, organisationId);
  const year = await readYear(tx, organisationId, yearId, true);
  const path = registrationPath(organisationId, yearId, learnerPersonId);
  const raw = await tx.get(path);
  state(matches(raw, {schemaVersion: 1, organisationId, yearId, learnerPersonId, status: 'registered'}));
  const priorRevision = raw.revision === undefined ? 0 : raw.revision;
  state(priorRevision === expectedRevision);
  const admissionDate = date(raw.admissionDate);
  const previousDate = raw.lastLifecycleDate === undefined ? admissionDate : date(raw.lastLifecycleDate);
  state(admissionDate >= year.startDate && admissionDate <= previousDate && previousDate <= year.endDate);
  if (effectiveDate < previousDate || effectiveDate > year.endDate || effectiveDate > date(currentSchoolDate)) throw new SisError('invalid-argument');
  const priorSectionId = code(raw.sectionId);
  await readSection(tx, organisationId, yearId, priorSectionId);
  const sectionId = input.action === 'transfer' ? code(input.targetSectionId) : priorSectionId;
  if (input.action === 'transfer') {
    if (sectionId === priorSectionId) throw new SisError('invalid-argument');
    await readSection(tx, organisationId, yearId, sectionId);
  }
  const revision = expectedRevision + 1;
  const eventPath = `${path}/registrationEvents/${revision}`;
  state(await tx.get(eventPath) === null);
  const status = input.action === 'withdraw' ? 'withdrawn' : 'registered';
  const now = tx.timestamp();
  tx.create(eventPath, {schemaVersion: 1, organisationId, yearId, learnerPersonId, revision, action: input.action, previousSectionId: priorSectionId, sectionId, previousStatus: 'registered', status, effectiveDate, reason, createdBy: actorId, createdAt: now});
  tx.update(path, {sectionId, status, revision, lastLifecycleDate: effectiveDate, updatedAt: now, updatedBy: actorId});
  return {revision, status, sectionId};
}

/** SMS-02C1: bounded, school-scoped administrative directory reads. */
export interface SisReadTransaction extends CentreTransaction {
  listChildren(path: string, limit: number): Promise<Array<{id: string; data: RecordData}>>;
  listOrderedChildren(path:string,afterId:string|null,limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
const MAX_YEARS = 30;
const MAX_SECTIONS = 60;
const ROSTER_PAGE_SIZE = 25;
const ROSTER_SEARCH_SCAN = 100;
async function boundedChildren(tx: SisReadTransaction, path: string, max: number) {
  const rows = await tx.listChildren(path, max + 1);
  state(rows.length <= max);
  return rows;
}
export async function listSchoolYears(tx: SisReadTransaction, authority: SisAuthority, uid: string, organisationId: string): Promise<SchoolYear[]> {
  await actor(tx, authority, uid, organisationId);
  const rows = await boundedChildren(tx, root(organisationId) + '/academicYears', MAX_YEARS);
  const years = rows.map(({id, data}) => {
    const yearId = code(id);
    state(matches(data, {schemaVersion: 1, organisationId, yearId}));
    state(data.status === 'open' || data.status === 'closed');
    const startDate = date(data.startDate), endDate = date(data.endDate);
    state(startDate <= endDate);
    return {organisationId, yearId, label: name(data.label), startDate, endDate, status: data.status} as SchoolYear;
  });
  return years.sort((a,b) => b.startDate.localeCompare(a.startDate) || a.yearId.localeCompare(b.yearId));
}
export interface SchoolRosterRow extends SchoolRegistration {
  displayName: string; className: string; sectionName: string;
  admissionNumber?: string; revision?: number;
}
export interface SchoolRosterInput {
  organisationId:string;yearId:string;afterId?:string|null;sectionId?:string|null;
  status?:'all'|'registered'|'withdrawn';search?:string;
}
export async function listSchoolRoster(tx: SisReadTransaction, authority: SisAuthority, uid: string, input: SchoolRosterInput): Promise<{year: SchoolYear; sections: SchoolSection[]; students: SchoolRosterRow[]; nextCursor:string|null; scannedCount:number}> {
  const {organisationId, yearId} = input;
  await actor(tx, authority, uid, organisationId);
  const year = await readYear(tx, organisationId, yearId);
  const path = yearPath(organisationId, yearId);
  const afterId=input.afterId==null?null:requireId(input.afterId);
  const selectedSection=input.sectionId==null?null:code(input.sectionId);
  const status=input.status??'all';
  if(status!=='all'&&status!=='registered'&&status!=='withdrawn')throw new SisError('invalid-argument');
  const rawSearch=input.search??'';
  if(typeof rawSearch!=='string'||rawSearch.length>120||/[\u0000-\u001f\u007f]/.test(rawSearch))throw new SisError('invalid-argument');
  const search=rawSearch.trim().toLowerCase();
  const scanLimit=search||selectedSection||status!=='all'?ROSTER_SEARCH_SCAN:ROSTER_PAGE_SIZE;
  const [sectionRows, registrationRows] = await Promise.all([
    boundedChildren(tx, path + '/sections', MAX_SECTIONS),
    tx.listOrderedChildren(path + '/yearRegistrations',afterId,scanLimit+1),
  ]);
  state(registrationRows.length<=scanLimit+1);
  const sections: SchoolSection[] = sectionRows.map(({id, data}) => {
    const sectionId = code(id);
    state(matches(data, {schemaVersion: 1, organisationId, yearId, sectionId, status: 'active'}));
    return {organisationId, yearId, sectionId, className: name(data.className), sectionName: name(data.sectionName), status: 'active'};
  });
  const sectionMap = new Map(sections.map(item => [item.sectionId, item]));
  if(selectedSection!==null&&!sectionMap.has(selectedSection))throw new SisError('invalid-argument');
  // Scan only scoped registration documents. Canonical people are read only for
  // matching placements; name search uses the current canonical name, not a stale copy.
  const candidates=registrationRows.slice(0,scanLimit);
  const rows=await Promise.all(candidates.map(async({id,data}):Promise<SchoolRosterRow|null>=>{
    const learnerPersonId = requireId(id);
    state(matches(data, {schemaVersion: 1, organisationId, yearId, learnerPersonId}));
    state(data.status === 'registered' || data.status === 'withdrawn');
    const sectionId = code(data.sectionId), admissionDate = date(data.admissionDate);
    state(admissionDate >= year.startDate && admissionDate <= year.endDate);
    const section = sectionMap.get(sectionId);
    state(section !== undefined);
    const revision = data.revision;
    state(revision === undefined || (typeof revision === 'number' && Number.isSafeInteger(revision) && revision >= 0));
    const admissionNumber=data.admissionNumber===undefined?undefined:admissionNumberCode(data.admissionNumber);
    if((selectedSection&&sectionId!==selectedSection)||(status!=='all'&&data.status!==status))return null;
    const person = await tx.get('people/' + learnerPersonId);
    state(matches(person, {schemaVersion: 1, personId: learnerPersonId, kind: 'learner'}));
    state(person.status === 'active' || person.status === 'suspended' || person.status === 'archived');
    const displayName=name(person.displayName);
    if(search&&!displayName.toLowerCase().includes(search)&&!(admissionNumber??'').toLowerCase().includes(search))return null;
    return {organisationId,yearId,sectionId,learnerPersonId,admissionDate,status:data.status as SchoolRegistration['status'],displayName,className:section.className,sectionName:section.sectionName,
      ...(admissionNumber===undefined?{}:{admissionNumber}),...(typeof revision==='number'?{revision}:{})};
  }));
  const students:SchoolRosterRow[]=[];
  let scannedCount=0;
  for(const row of rows){
    scannedCount++;
    if(row)students.push(row);
    if(students.length===ROSTER_PAGE_SIZE)break;
  }
  // Use the last scanned registration, not the last match. An empty filtered
  // batch may still have a continuation; never claim the whole year is empty.
  const nextCursor=scannedCount>0&&(scannedCount<candidates.length||registrationRows.length>scanLimit)?candidates[scannedCount-1].id:null;
  sections.sort((a,b) => a.className.localeCompare(b.className) || a.sectionName.localeCompare(b.sectionName) || a.sectionId.localeCompare(b.sectionId));
  return {year,sections,students,nextCursor,scannedCount};
}

/** SMS-02C3A: central-admin-only family identity review. No identity writes. */
export interface SisFamilyTransaction extends CentreTransaction {
  findUsersByEmail(email: string, limit: number): Promise<Array<{id: string; data: RecordData}>>;
  listGuardianLinks(personId: string, limit: number): Promise<Array<{id: string; data: RecordData}>>;
}
export interface SisFamilyAuthority extends SisAuthority {
  parentRoleKey(personId: string): string;
}
export interface SchoolFamilyReview {
  parent: {accountUid: string; personId: string; displayName: string};
  learners: Array<{personId: string; displayName: string; relationshipType: 'parent' | 'guardian'; eligible: boolean}>;
}
export async function reviewSchoolFamily(tx: SisFamilyTransaction, authority: SisFamilyAuthority, uid: string, input: {organisationId: string; email: string}): Promise<SchoolFamilyReview | null> {
  // Global family lookup must NEVER be available to centre heads.
  await adminActor(tx, authority, uid, input.organisationId);
  if (typeof input.email !== 'string' || input.email.length > 254 || input.email !== input.email.trim().toLowerCase() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new SisError('invalid-argument');
  const users = await tx.findUsersByEmail(input.email, 2);
  if (!users.length) return null;
  state(users.length === 1);
  const {id: accountUid, data: user} = users[0];
  requireId(accountUid);
  state(user.email === input.email && user.role === 'parent' && user.status === 'active');
  state((user.uid === undefined || user.uid === accountUid) && (user.userId === undefined || user.userId === accountUid));
  const personId = requireId(user.canonicalPersonId === undefined ? accountUid : user.canonicalPersonId);
  const authId = authority.keys.auth(accountUid);
  const identity = await tx.get('authIdentities/' + authId);
  state(matches(identity,{schemaVersion:1,authIdentityId:authId,provider:'firebase',providerSubject:accountUid,personId,status:'active'}));
  const parent = await tx.get('people/' + personId);
  state(matches(parent,{schemaVersion:1,personId,kind:'adult',status:'active'}));
  const roleId = authority.parentRoleKey(personId);
  state(matches(await tx.get('roleAssignments/' + roleId),{schemaVersion:1,roleAssignmentId:roleId,personId,role:'parent',scopeType:'global',scopeId:null,status:'active'}));
  const links = await tx.listGuardianLinks(personId, 51);
  state(links.length <= 50);
  const learners: SchoolFamilyReview['learners'] = [];
  for (const {id, data: link} of links) {
    state(link.guardianPersonId === personId && link.schemaVersion === 1 && link.guardianRelationshipId === id);
    if (link.status === 'ended' || link.relationshipType === 'other') continue;
    state(link.status === 'active' && (link.relationshipType === 'parent' || link.relationshipType === 'guardian'));
    const relationshipType = link.relationshipType as 'parent' | 'guardian';
    const learnerId = requireId(link.learnerPersonId);
    state(learnerId !== personId && id === authority.guardianKey(personId,learnerId,relationshipType));
    const learner = await tx.get('people/' + learnerId);
    const profile = await tx.get('learnerProfiles/' + learnerId);
    state(matches(learner,{schemaVersion:1,personId:learnerId,kind:'learner'}));
    state(learner.status === 'active' || learner.status === 'suspended' || learner.status === 'archived');
    state(matches(profile,{schemaVersion:1,learnerProfileId:learnerId,personId:learnerId,status:learner.status}));
    learners.push({personId:learnerId,displayName:name(learner.displayName),relationshipType,eligible:learner.status === 'active'});
  }
  learners.sort((a,b)=>a.displayName.localeCompare(b.displayName) || a.personId.localeCompare(b.personId) || a.relationshipType.localeCompare(b.relationshipType));
  return {parent:{accountUid,personId,displayName:name(parent.displayName)},learners};
}

/** School-local intake is unverified contact data, not an identity or a guardian grant. */
export interface SchoolIntakeInput {
  organisationId:string; yearId:string; intakeId:string; sectionId:string; admissionDate:string;
  learnerName:string; guardianName:string; guardianEmail:string; contactPermissionConfirmed:true;
}
export interface SchoolIntakeRow {
  intakeId:string; organisationId:string; yearId:string; sectionId:string; admissionDate:string;
  status:'submitted'|'cancelled'|'approved'|'consumed'|'revoked';
  learnerName?:string; guardianName?:string; guardianEmail?:string; approvalId?:string; sourceReference?:string;
}
export interface SisIntakeTransaction extends CentreTransaction {
  listOrderedChildren(path:string, afterId:string|null, limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
function intakePath(organisationId:string,yearId:string,intakeId:string){
  return yearPath(organisationId,yearId)+'/admissionIntakes/'+code(intakeId);
}
function intakeEmail(value:unknown):string {
  if(typeof value!=='string'||value.length>254||/[\u0000-\u001f\u007f]/.test(value))throw new SisError('invalid-argument');
  const email=value.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new SisError('invalid-argument');
  return email;
}
function intakeFields(raw:SchoolIntakeInput):SchoolIntakeInput {
  if(raw.contactPermissionConfirmed!==true)throw new SisError('invalid-argument');
  return {organisationId:requireId(raw.organisationId),yearId:code(raw.yearId),intakeId:code(raw.intakeId),sectionId:code(raw.sectionId),admissionDate:date(raw.admissionDate),learnerName:name(raw.learnerName),guardianName:name(raw.guardianName),guardianEmail:intakeEmail(raw.guardianEmail),contactPermissionConfirmed:true};
}
export async function submitSchoolIntake(tx:CentreTransaction,authority:SisAuthority,uid:string,raw:SchoolIntakeInput):Promise<{intakeId:string;changed:boolean}> {
  const input=intakeFields(raw);
  const actorId=await actor(tx,authority,uid,input.organisationId);
  const path=intakePath(input.organisationId,input.yearId,input.intakeId);
  const existing=await tx.get(path);
  if(existing){
    if(matches(existing,{schemaVersion:1,...input,status:'submitted',createdBy:actorId}))return {intakeId:input.intakeId,changed:false};
    throw new SisError('already-exists');
  }
  const year=await readYear(tx,input.organisationId,input.yearId,true);
  state(input.admissionDate>=year.startDate&&input.admissionDate<=year.endDate);
  await readSection(tx,input.organisationId,input.yearId,input.sectionId);
  // Reserve the intake ID against an already existing approval in this centre.
  if(await tx.get(approvalPath(input.organisationId,input.intakeId)))throw new SisError('already-exists');
  tx.create(path,{...audit(tx,actorId),...input,status:'submitted'});
  return {intakeId:input.intakeId,changed:true};
}
export async function cancelSchoolIntake(tx:CentreTransaction,authority:SisAuthority,uid:string,input:{organisationId:string;yearId:string;intakeId:string}):Promise<{changed:boolean}>{
  const actorId=await actor(tx,authority,uid,input.organisationId);
  const path=intakePath(input.organisationId,input.yearId,input.intakeId);
  const row=await tx.get(path);
  state(matches(row,{schemaVersion:1,organisationId:input.organisationId,yearId:input.yearId,intakeId:input.intakeId}));
  if(row.status==='cancelled')return {changed:false};
  state(row.status==='submitted');
  const now=tx.timestamp();
  // No longer retain the unverified contact details in an operational cancelled record.
  tx.update(path,{status:'cancelled',learnerName:null,guardianName:null,guardianEmail:null,contactPermissionConfirmed:null,updatedAt:now,updatedBy:actorId,cancelledAt:now,cancelledBy:actorId});
  return {changed:true};
}
export async function approveSchoolIntake(tx:CentreTransaction,authority:SisAuthority,uid:string,input:{organisationId:string;yearId:string;intakeId:string;learnerPersonId:string;guardianPersonId:string;relationshipType:'parent'|'guardian';reviewConfirmed:true}):Promise<{approvalId:string}>{
  const actorId=await adminActor(tx,authority,uid,input.organisationId);
  if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
  const path=intakePath(input.organisationId,input.yearId,input.intakeId);
  const row=await tx.get(path);
  state(matches(row,{schemaVersion:1,organisationId:input.organisationId,yearId:input.yearId,intakeId:input.intakeId,status:'submitted',contactPermissionConfirmed:true}));
  const intake=intakeFields(row as unknown as SchoolIntakeInput);
  const approved=admissionFields({organisationId:intake.organisationId,yearId:intake.yearId,sectionId:intake.sectionId,admissionDate:intake.admissionDate,approvalId:intake.intakeId,learnerPersonId:input.learnerPersonId,guardianPersonId:input.guardianPersonId,relationshipType:input.relationshipType});
  const approval=approvalPath(approved.organisationId,approved.approvalId);
  if(await tx.get(approval))throw new SisError('already-exists');
  await checkAdmission(tx,authority,approved);
  const fields=audit(tx,actorId);
  // One transaction links a reviewed identity and the exact requested placement.
  tx.create(approval,{...fields,...approved,intakeId:intake.intakeId,status:'approved'});
  tx.update(path,{status:'linked',approvalId:approved.approvalId,learnerName:null,guardianName:null,guardianEmail:null,contactPermissionConfirmed:null,updatedAt:fields.updatedAt,updatedBy:actorId,reviewedAt:fields.updatedAt,reviewedBy:actorId});
  return {approvalId:approved.approvalId};
}
export async function listSchoolIntakes(tx:SisIntakeTransaction,authority:SisAuthority,uid:string,input:{organisationId:string;yearId:string;afterId:string|null}):Promise<{rows:SchoolIntakeRow[];nextCursor:string|null}>{
  await actor(tx,authority,uid,input.organisationId);
  const year=await readYear(tx,input.organisationId,input.yearId);
  const afterId=input.afterId===null?null:code(input.afterId);
  const page=await tx.listOrderedChildren(yearPath(input.organisationId,input.yearId)+'/admissionIntakes',afterId,26);
  state(page.length<=26);
  const rows:SchoolIntakeRow[]=[];
  for(const {id,data} of page.slice(0,25)){
    const intakeId=code(id);
    state(matches(data,{schemaVersion:1,organisationId:input.organisationId,yearId:input.yearId,intakeId}));
    const sectionId=code(data.sectionId),admissionDate=date(data.admissionDate);
    state(admissionDate>=year.startDate&&admissionDate<=year.endDate);
    const common={intakeId,organisationId:input.organisationId,yearId:input.yearId,sectionId,admissionDate,...(data.sourceReference===undefined?{}:{sourceReference:importReference(data.sourceReference)})};
    if(data.status==='submitted'){
      const intake=intakeFields(data as unknown as SchoolIntakeInput);
      rows.push({...common,status:'submitted',learnerName:intake.learnerName,guardianName:intake.guardianName,guardianEmail:intake.guardianEmail});
    }else if(data.status==='cancelled'){
      rows.push({...common,status:'cancelled'});
    }else{
      state(data.status==='linked'&&data.approvalId===intakeId);
      const approval=await tx.get(approvalPath(input.organisationId,intakeId));
      state(matches(approval,{schemaVersion:1,organisationId:input.organisationId,yearId:input.yearId,approvalId:intakeId,intakeId,sectionId,admissionDate}));
      state(approval.status==='approved'||approval.status==='consumed'||approval.status==='revoked');
      rows.push({...common,status:approval.status,approvalId:intakeId});
    }
  }
  return {rows,nextCursor:page.length>25?rows[24].intakeId:null};
}

/** SMS-02D1B: year-local school contacts, never canonical access grants. */
export type SchoolProfileScope={organisationId:string;yearId:string;learnerPersonId:string};
export type EmergencyContact={name:string;phone:string;relationship:string};
export type SchoolGuardianChoice={guardianPersonId:string;relationshipType:'parent'|'guardian'};
export type SchoolBloodGroup='A+'|'A-'|'B+'|'B-'|'AB+'|'AB-'|'O+'|'O-';
export type SchoolHealthDetails={bloodGroup:SchoolBloodGroup|null;allergyStatus:'unknown'|'none-reported'|'reported';allergyDetails:string|null};
const unknownHealth:SchoolHealthDetails={bloodGroup:null,allergyStatus:'unknown',allergyDetails:null};
/** Parent-reported information only; missing information never means no allergies. */
export function parseSchoolHealthDetails(value:unknown):SchoolHealthDetails|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=value as RecordData;
 if(Object.keys(d).length!==3||!['bloodGroup','allergyStatus','allergyDetails'].every(k=>Object.prototype.hasOwnProperty.call(d,k)))return null;
 if(d.bloodGroup!==null&&!['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(d.bloodGroup as string))return null;
 if(!['unknown','none-reported','reported'].includes(d.allergyStatus as string))return null;
 if(d.allergyStatus==='reported'){
  if(typeof d.allergyDetails!=='string'||!d.allergyDetails.trim()||d.allergyDetails.length>500||/[\u0000-\u001f\u007f]/.test(d.allergyDetails))return null;
 }else if(d.allergyDetails!==null)return null;
 return {bloodGroup:d.bloodGroup as SchoolBloodGroup|null,allergyStatus:d.allergyStatus as SchoolHealthDetails['allergyStatus'],allergyDetails:typeof d.allergyDetails==='string'?d.allergyDetails.trim():null};
}
export interface SchoolProfileDetails {
  revision:number;
  preferredLanguage:string|null;
  emergencyContact:EmergencyContact|null;
  contactGuardian:SchoolGuardianChoice|null;
  health:SchoolHealthDetails;
}
export interface SchoolProfileTransaction extends CentreTransaction {
  listLearnerGuardianLinks(learnerId:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
type GuardianDisplay=SchoolGuardianChoice & {displayName:string};
function profilePath(input:SchoolProfileScope){return registrationPath(input.organisationId,input.yearId,input.learnerPersonId)+'/schoolDetails/current';}
function language(value:unknown):string|null {
  if(value===null)return null;
  if(typeof value!=='string'||value.trim().length>60)throw new SisError('invalid-argument');
  return name(value);
}
function emergency(value:unknown):EmergencyContact|null {
  if(value===null)return null;
  if(typeof value!=='object'||Array.isArray(value)||!value)throw new SisError('invalid-argument');
  const d=value as RecordData;
  if(Object.keys(d).length!==3||typeof d.phone!=='string'||!/^\+[1-9]\d{7,14}$/.test(d.phone))throw new SisError('invalid-argument');
  return {name:name(d.name),phone:d.phone,relationship:name(d.relationship)};
}
function guardianChoice(value:unknown):SchoolGuardianChoice|null{
  if(value===null)return null;
  if(typeof value!=='object'||!value||Array.isArray(value))throw new SisError('invalid-argument');
  const d=value as RecordData;
  if(Object.keys(d).length!==2||(d.relationshipType!=='parent'&&d.relationshipType!=='guardian'))throw new SisError('invalid-argument');
  return {guardianPersonId:requireId(d.guardianPersonId),relationshipType:d.relationshipType};
}
async function readProfileDetails(tx:CentreTransaction,input:SchoolProfileScope):Promise<SchoolProfileDetails>{
  const raw=await tx.get(profilePath(input));
  if(!raw)return {revision:0,preferredLanguage:null,emergencyContact:null,contactGuardian:null,health:{...unknownHealth}};
  state(matches(raw,{schemaVersion:1,organisationId:input.organisationId,yearId:input.yearId,learnerPersonId:input.learnerPersonId}));
  state(typeof raw.revision==='number'&&Number.isSafeInteger(raw.revision)&&raw.revision>0);
  const health=raw.health===undefined?{...unknownHealth}:parseSchoolHealthDetails(raw.health);
  state(health!==null);
  return {health,revision:raw.revision as number,preferredLanguage:language(raw.preferredLanguage),emergencyContact:emergency(raw.emergencyContact),contactGuardian:guardianChoice(raw.contactGuardian)};
}
async function displayCurrentGuardian(tx:CentreTransaction,authority:SisAuthority,learnerPersonId:string,choice:SchoolGuardianChoice):Promise<GuardianDisplay|null>{
  const relationshipId=authority.guardianKey(choice.guardianPersonId,learnerPersonId,choice.relationshipType);
  const relationship=await tx.get('guardianRelationships/'+requireId(relationshipId));
  if(!matches(relationship,{schemaVersion:1,guardianRelationshipId:relationshipId,learnerPersonId,guardianPersonId:choice.guardianPersonId,relationshipType:choice.relationshipType,status:'active'}))return null;
  const guardian=await tx.get('people/'+choice.guardianPersonId);
  if(!matches(guardian,{schemaVersion:1,personId:choice.guardianPersonId,kind:'adult',status:'active'}))return null;
  return {...choice,displayName:name(guardian.displayName)};
}
export async function readSchoolStudentProfile(tx:SchoolProfileTransaction,authority:SisAuthority,uid:string,input:SchoolProfileScope){
  const actorId=await actor(tx,authority,uid,input.organisationId);
  const student=await getRegisteredLearner(tx,authority,uid,input);
  const year=await readYear(tx,input.organisationId,input.yearId);
  // Historical directory remains available, but operational contact details are not returned.
  if(year.status!=='open'||student.status!=='registered')return {student,details:null,contactGuardian:null,guardianNeedsReview:false,eligibleGuardians:[],canNominate:false};
  const person=await tx.get('people/'+input.learnerPersonId);
  if(!matches(person,{schemaVersion:1,personId:input.learnerPersonId,kind:'learner',status:'active'}))return {student,details:null,contactGuardian:null,guardianNeedsReview:false,eligibleGuardians:[],canNominate:false};
  const details=await readProfileDetails(tx,input);
  const current=details.contactGuardian?await displayCurrentGuardian(tx,authority,input.learnerPersonId,details.contactGuardian):null;
  const roleId=authority.keys.role(actorId,'admin');
  const canNominate=matches(await tx.get('roleAssignments/'+roleId),{schemaVersion:1,roleAssignmentId:roleId,personId:actorId,role:'admin',scopeType:'global',scopeId:null,status:'active'});
  const eligibleGuardians:GuardianDisplay[]=[];
  if(canNominate){
    const links=await tx.listLearnerGuardianLinks(input.learnerPersonId,51);
    state(links.length<=50);
    for(const {id,data:link} of links){
      state(matches(link,{schemaVersion:1,guardianRelationshipId:id,learnerPersonId:input.learnerPersonId}));
      if(link.status==='ended'||link.relationshipType==='other')continue;
      state(link.status==='active'&&(link.relationshipType==='parent'||link.relationshipType==='guardian'));
      const choice=guardianChoice({guardianPersonId:link.guardianPersonId,relationshipType:link.relationshipType});
      state(choice!==null&&choice.guardianPersonId!==input.learnerPersonId&&authority.guardianKey(choice.guardianPersonId,input.learnerPersonId,choice.relationshipType)===id);
      const display=await displayCurrentGuardian(tx,authority,input.learnerPersonId,choice);
      if(display)eligibleGuardians.push(display);
    }
  }
  // Never return stale nomination identity or details to the browser.
  return {student,details:{revision:details.revision,preferredLanguage:details.preferredLanguage,emergencyContact:details.emergencyContact,health:details.health},contactGuardian:current,guardianNeedsReview:details.contactGuardian!==null&&current===null,eligibleGuardians,canNominate};
}
async function writableProfile(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SchoolProfileScope,expectedRevision:number,centralOnly:boolean){
  const actorId=await (centralOnly?adminActor:actor)(tx,authority,uid,input.organisationId);
  const student=await getRegisteredLearner(tx,authority,uid,input);
  await readYear(tx,input.organisationId,input.yearId,true);
  state(student.status==='registered');
  await activeLearner(tx,input.learnerPersonId);
  const details=await readProfileDetails(tx,input);
  state(Number.isSafeInteger(expectedRevision)&&expectedRevision>=0&&expectedRevision<Number.MAX_SAFE_INTEGER&&expectedRevision===details.revision);
  return {actorId,details};
}
function saveProfile(tx:CentreTransaction,input:SchoolProfileScope,actorId:string,prior:SchoolProfileDetails,next:SchoolProfileDetails){
  const path=profilePath(input);
  const fields={organisationId:input.organisationId,yearId:input.yearId,learnerPersonId:input.learnerPersonId,...next};
  if(prior.revision===0)tx.create(path,{...audit(tx,actorId),...fields});
  else tx.update(path,{...fields,updatedAt:tx.timestamp(),updatedBy:actorId});
  return {revision:next.revision};
}
export async function updateSchoolStudentDetails(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SchoolProfileScope&{expectedRevision:number;preferredLanguage:string|null;emergencyContact:EmergencyContact|null;contactPermissionConfirmed:true}){
  if(input.contactPermissionConfirmed!==true)throw new SisError('invalid-argument');
  const preferredLanguage=language(input.preferredLanguage),emergencyContact=emergency(input.emergencyContact);
  const {actorId,details}=await writableProfile(tx,authority,uid,input,input.expectedRevision,false);
  return saveProfile(tx,input,actorId,details,{...details,preferredLanguage,emergencyContact,revision:details.revision+1});
}
export async function updateSchoolStudentHealth(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SchoolProfileScope&{expectedRevision:number;health:SchoolHealthDetails;healthPermissionConfirmed:true}){
 if(input.healthPermissionConfirmed!==true)throw new SisError('invalid-argument');
 const health=parseSchoolHealthDetails(input.health);
 if(!health)throw new SisError('invalid-argument');
 const {actorId,details}=await writableProfile(tx,authority,uid,input,input.expectedRevision,false);
 return saveProfile(tx,input,actorId,details,{...details,health,revision:details.revision+1});
}
export async function nominateSchoolGuardian(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SchoolProfileScope&{expectedRevision:number;contactGuardian:SchoolGuardianChoice|null;reviewConfirmed:true}){
  if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
  const choice=guardianChoice(input.contactGuardian);
  const {actorId,details}=await writableProfile(tx,authority,uid,input,input.expectedRevision,true);
  if(choice)await requireGuardian(tx,authority,input.learnerPersonId,choice.guardianPersonId,choice.relationshipType);
  return saveProfile(tx,input,actorId,details,{...details,contactGuardian:choice,revision:details.revision+1});
}

/** Correct academic metadata without changing stable IDs or invalidating prior dates. */
export interface AcademicEditTransaction extends CentreTransaction {
  listChildren(path:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
  listYearApprovals(organisationId:string,yearId:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
export type YearEditInput={organisationId:string;yearId:string;label:string;startDate:string;endDate:string;expectedLabel:string;expectedStartDate:string;expectedEndDate:string};
export type SectionEditInput={organisationId:string;yearId:string;sectionId:string;className:string;sectionName:string;expectedClassName:string;expectedSectionName:string};
export async function editSchoolYear(tx:AcademicEditTransaction,authority:SisAuthority,uid:string,input:YearEditInput):Promise<SchoolYear>{
 const {organisationId,yearId}=input;
 const actorId=await actor(tx,authority,uid,organisationId);
 const prior=await readYear(tx,organisationId,yearId,true);
 state(prior.label===name(input.expectedLabel)&&prior.startDate===date(input.expectedStartDate)&&prior.endDate===date(input.expectedEndDate));
 const label=name(input.label),startDate=date(input.startDate),endDate=date(input.endDate);
 if(startDate>endDate)throw new SisError('invalid-argument');
 // Range expansion is safe. A narrower interval is permitted only before
 // any admission/registration activity, including pending or revoked requests.
 if(startDate>prior.startDate||endDate<prior.endDate){
  const path=yearPath(organisationId,yearId);
  const [registrations,intakes,approvals]=await Promise.all([
   tx.listChildren(path+'/yearRegistrations',1),tx.listChildren(path+'/admissionIntakes',1),tx.listYearApprovals(organisationId,yearId,1),
  ]);
  state(registrations.length===0&&intakes.length===0&&approvals.length===0);
  state((await tx.listChildren(path+'/feePlans',1)).length===0);
 }
 if(label!==prior.label||startDate!==prior.startDate||endDate!==prior.endDate){
  tx.update(yearPath(organisationId,yearId),{label,startDate,endDate,updatedAt:tx.timestamp(),updatedBy:actorId});
 }
 return {...prior,label,startDate,endDate};
}
export async function editSchoolSection(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SectionEditInput):Promise<SchoolSection>{
 const {organisationId,yearId,sectionId}=input;
 const actorId=await actor(tx,authority,uid,organisationId);
 await readYear(tx,organisationId,yearId,true);
 const prior=await readSection(tx,organisationId,yearId,sectionId);
 state(prior.className===name(input.expectedClassName)&&prior.sectionName===name(input.expectedSectionName));
 const className=name(input.className),sectionName=name(input.sectionName);
 if(className!==prior.className||sectionName!==prior.sectionName){
  tx.update(sectionPath(organisationId,yearId,sectionId),{className,sectionName,updatedAt:tx.timestamp(),updatedBy:actorId});
 }
 return {...prior,className,sectionName};
}

/** Existing school migration: stage reviewed source rows, not identity writes. */
export interface SchoolImportRow {
 sourceReference:string;learnerName:string;guardianName:string;guardianEmail:string;sectionId:string;admissionDate:string;
}
export interface SchoolImportInput {
 organisationId:string;yearId:string;rows:SchoolImportRow[];contactPermissionConfirmed:true;preview:boolean;
}
function importReference(value:unknown):string{
 if(typeof value!=='string'||!/^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(value))throw new SisError('invalid-argument');
 return value;
}
function importIntakeId(organisationId:string,yearId:string,reference:string):string{
 return 'M-'+createHash('sha256').update(JSON.stringify([organisationId,yearId,reference])).digest('hex').slice(0,30).toUpperCase();
}
export async function importSchoolIntakes(tx:CentreTransaction,authority:SisAuthority,uid:string,input:SchoolImportInput){
 const {organisationId,yearId}=input;
 const actorId=await adminActor(tx,authority,uid,organisationId);
 if(input.contactPermissionConfirmed!==true||typeof input.preview!=='boolean'||!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>100)throw new SisError('invalid-argument');
 const year=await readYear(tx,organisationId,yearId,true);
 const refs=new Set<string>(),familyKeys=new Set<string>();
 const normalized=input.rows.map(row=>{
  const sourceReference=importReference(row.sourceReference);
  const intakeId=importIntakeId(organisationId,yearId,sourceReference);
  const intake=intakeFields({organisationId,yearId,intakeId,sectionId:row.sectionId,admissionDate:row.admissionDate,learnerName:row.learnerName,guardianName:row.guardianName,guardianEmail:row.guardianEmail,contactPermissionConfirmed:true});
  const familyKey=JSON.stringify([intake.learnerName.toLowerCase().replace(/\s+/g,' '),intake.guardianEmail]);
  if(refs.has(sourceReference)||familyKeys.has(familyKey))throw new SisError('already-exists');
  refs.add(sourceReference);familyKeys.add(familyKey);
  state(intake.admissionDate>=year.startDate&&intake.admissionDate<=year.endDate);
  return {sourceReference,intake};
 });
 // All reads precede writes. A failed row rejects the entire batch.
 for(const sectionId of new Set(normalized.map(row=>row.intake.sectionId)))await readSection(tx,organisationId,yearId,sectionId);
 const plans=await Promise.all(normalized.map(async({sourceReference,intake})=>{
  const path=intakePath(organisationId,yearId,intake.intakeId);
  const existing=await tx.get(path);
  const approval=await tx.get(approvalPath(organisationId,intake.intakeId));
  if(!existing){
   if(approval)throw new SisError('already-exists');
   return {sourceReference,intake,path,outcome:'new' as const};
  }
  state(matches(existing,{schemaVersion:1,organisationId,yearId,intakeId:intake.intakeId,sourceReference,importSource:'existing-school'}));
  if(existing.status==='submitted'){
   if(!matches(existing,{...intake,status:'submitted'})||approval)throw new SisError('already-exists');
  }else if(existing.status==='linked'){
   state(existing.approvalId===intake.intakeId&&matches(approval,{schemaVersion:1,organisationId,yearId,intakeId:intake.intakeId,approvalId:intake.intakeId})&&(approval.status==='approved'||approval.status==='consumed'||approval.status==='revoked'));
  }else{
   state(existing.status==='cancelled'&&approval===null);
  }
  return {sourceReference,intake,path,outcome:'existing' as const};
 }));
 if(!input.preview){
  const fields=audit(tx,actorId);
  for(const plan of plans)if(plan.outcome==='new')tx.create(plan.path,{...fields,...plan.intake,sourceReference:plan.sourceReference,importSource:'existing-school',status:'submitted'});
 }
 return {preview:input.preview,newCount:plans.filter(p=>p.outcome==='new').length,existingCount:plans.filter(p=>p.outcome==='existing').length,rows:plans.map(p=>({sourceReference:p.sourceReference,intakeId:p.intake.intakeId,outcome:p.outcome}))};
}

export interface TeacherAuthority extends StaffKeys {
 requireSchoolTeacher:typeof requireSchoolTeacher;
 hasCurrentClassroomAssignment:typeof hasCurrentClassroomAssignment;
 requireClassroomTeacher:typeof requireClassroomTeacher;
 authorize:SisAuthority['authorize'];
}
/** Teacher workspace uses the same authoritative registration data, with no family/contact projection. */
export interface TeacherRosterTransaction extends SisReadTransaction {
 listSectionRegistrations(path:string,sectionId:string,afterId:string|null,limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
export async function listTeacherYears(tx:SisReadTransaction,keys:TeacherAuthority,uid:string,organisationId:string):Promise<SchoolYear[]>{
 await keys.requireSchoolTeacher(tx,keys,uid,organisationId);
 const rows=await boundedChildren(tx,root(organisationId)+'/academicYears',MAX_YEARS);
 const years:SchoolYear[]=[];
 for(const {id,data} of rows){
  state(matches(data,{schemaVersion:1,organisationId,yearId:code(id)})&&(data.status==='open'||data.status==='closed'));
  if(data.status==='open')years.push(await readYear(tx,organisationId,id,true));
 }
 return years.sort((a,b)=>b.startDate.localeCompare(a.startDate)||a.yearId.localeCompare(b.yearId));
}
export async function listTeacherClassrooms(tx:SisReadTransaction,keys:TeacherAuthority,uid:string,input:{organisationId:string;yearId:string}):Promise<SchoolSection[]>{
 const {organisationId,yearId}=input;
 const p=await keys.requireSchoolTeacher(tx,keys,uid,organisationId);
 await readYear(tx,organisationId,yearId,true);
 const rows=await boundedChildren(tx,yearPath(organisationId,yearId)+'/sections',MAX_SECTIONS);
 const sections:SchoolSection[]=[];
 for(const {id,data} of rows){
  const sectionId=code(id);
  state(matches(data,{schemaVersion:1,organisationId,yearId,sectionId,status:'active'}));
  if(await keys.hasCurrentClassroomAssignment(tx,keys,p,{organisationId,yearId,sectionId}))sections.push(await readSection(tx,organisationId,yearId,sectionId));
 }
 return sections.sort((a,b)=>a.className.localeCompare(b.className)||a.sectionName.localeCompare(b.sectionName));
}
export async function readTeacherRoster(tx:TeacherRosterTransaction,keys:TeacherAuthority,uid:string,input:ClassroomScope&{afterId:string|null}){
 const {organisationId,yearId,sectionId}=input;
 await keys.requireClassroomTeacher(tx,keys,uid,{organisationId,yearId,sectionId});
 const year=await readYear(tx,organisationId,yearId,true);
 const section=await readSection(tx,organisationId,yearId,sectionId);
 const cursor=input.afterId===null?null:requireId(input.afterId);
 const rows=await tx.listSectionRegistrations(yearPath(organisationId,yearId)+'/yearRegistrations',sectionId,cursor,101);
 state(rows.length<=101);
 const students:Array<{learnerPersonId:string;displayName:string;admissionNumber?:string}>=[];
 let scanned=0;
 for(const {id,data} of rows.slice(0,100)){
  const learnerPersonId=requireId(id);
  state(matches(data,{schemaVersion:1,organisationId,yearId,sectionId,learnerPersonId})&&(data.status==='registered'||data.status==='withdrawn'));
  const admissionDate=date(data.admissionDate);
  state(admissionDate>=year.startDate&&admissionDate<=year.endDate);
  scanned++;
  if(data.status==='withdrawn')continue;
  const person=await tx.get('people/'+learnerPersonId);
  state(matches(person,{schemaVersion:1,personId:learnerPersonId,kind:'learner'}));
  state(person.status==='active'||person.status==='suspended'||person.status==='archived');
  if(person.status!=='active')continue;
  const admissionNumber=data.admissionNumber===undefined?undefined:admissionNumberCode(data.admissionNumber);
  students.push({learnerPersonId,displayName:name(person.displayName),...(admissionNumber===undefined?{}:{admissionNumber})});
  if(students.length===25)break;
 }
 return {organisationId,yearId,sectionId,year,section,students,nextCursor:scanned>0&&rows.length>scanned?rows[scanned-1].id:null};
}

/** One mark per centre, school-local day and canonical learner. No default absence. */
export type AttendanceStatus='present'|'absent';
export type AttendanceScope=ClassroomScope&{mode:'teacher'|'management'};
export type AttendanceChange={learnerPersonId:string;status:AttendanceStatus;expectedRevision:number};
type AttendanceRecord={status:AttendanceStatus;revision:number;sectionId:string;yearId:string};
function attendancePath(o:string,day:string,p:string){return root(o)+'/attendanceDays/'+date(day)+'/records/'+requireId(p);}
async function attendanceActor(tx:CentreTransaction,keys:TeacherAuthority,uid:string,scope:AttendanceScope){
 if(scope.mode==='teacher')return keys.requireClassroomTeacher(tx,keys,uid,{organisationId:scope.organisationId,yearId:scope.yearId,sectionId:scope.sectionId});
 if(scope.mode!=='management')throw new SisError('invalid-argument');
 const centre=await keys.authorize(tx,keys,uid,scope.organisationId);
 if(centre.status!=='active'||centre.organisationId!==scope.organisationId)throw new SisError('permission-denied');
 const auth=await tx.get('authIdentities/'+keys.auth(uid));state(auth!==null);
 return requireId(auth.personId);
}
async function attendanceContext(tx:CentreTransaction,keys:TeacherAuthority,uid:string,scope:AttendanceScope,today:string){
 const actorId=await attendanceActor(tx,keys,uid,scope);
 const year=await readYear(tx,scope.organisationId,scope.yearId,true);
 const section=await readSection(tx,scope.organisationId,scope.yearId,scope.sectionId);
 const day=date(today);
 state(day>=year.startDate&&day<=year.endDate);
 return {actorId,year,section,day};
}
function existingMark(raw:RecordData|null,organisationId:string,day:string,learnerPersonId:string):AttendanceRecord|null{
 if(!raw)return null;
 state(matches(raw,{schemaVersion:1,organisationId,day,learnerPersonId}));
 state(raw.status==='present'||raw.status==='absent');
 state(typeof raw.revision==='number'&&Number.isSafeInteger(raw.revision)&&raw.revision>=1&&raw.revision<Number.MAX_SAFE_INTEGER);
 return {status:raw.status,revision:raw.revision as number,sectionId:code(raw.sectionId),yearId:code(raw.yearId)};
}
async function eligibleAttendanceStudent(tx:CentreTransaction,scope:AttendanceScope,day:string,learnerPersonId:string,reg:RecordData|null){
 state(matches(reg,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,sectionId:scope.sectionId,learnerPersonId}));
 state(reg.status==='registered'||reg.status==='withdrawn');
 if(reg.status!=='registered'||date(reg.admissionDate)>day)return null;
 const person=await tx.get('people/'+learnerPersonId);
 state(matches(person,{schemaVersion:1,personId:learnerPersonId,kind:'learner'}));
 state(person.status==='active'||person.status==='suspended'||person.status==='archived');
 if(person.status!=='active')return null;
 return {learnerPersonId,displayName:name(person.displayName),...(reg.admissionNumber===undefined?{}:{admissionNumber:admissionNumberCode(reg.admissionNumber)})};
}
export async function readDailyAttendance(tx:TeacherRosterTransaction,keys:TeacherAuthority,uid:string,input:AttendanceScope&{afterId:string|null},today:string){
 const {day,year,section}=await attendanceContext(tx,keys,uid,input,today);
 const {organisationId,yearId,sectionId}=input;
 const cursor=input.afterId===null?null:requireId(input.afterId);
 const records=await tx.listSectionRegistrations(yearPath(organisationId,yearId)+'/yearRegistrations',sectionId,cursor,101);
 state(records.length<=101);
 const students:Array<{learnerPersonId:string;displayName:string;admissionNumber?:string;status:AttendanceStatus|null;revision:number;locked:boolean}>=[];
 let scanned=0;
 for(const {id,data} of records.slice(0,100)){
  scanned++;
  const student=await eligibleAttendanceStudent(tx,input,day,requireId(id),data);
  if(!student)continue;
  const mark=existingMark(await tx.get(attendancePath(organisationId,day,id)),organisationId,day,id);
  const locked=mark!==null&&(mark.sectionId!==sectionId||mark.yearId!==yearId);
  students.push({...student,status:locked?null:mark?.status??null,revision:locked?0:mark?.revision??0,locked});
  if(students.length===25)break;
 }
 return {organisationId,yearId,sectionId,day,year,section,students,nextCursor:scanned>0&&records.length>scanned?records[scanned-1].id:null};
}
export async function saveDailyAttendance(tx:CentreTransaction,keys:TeacherAuthority,uid:string,input:AttendanceScope&{day:string;changes:AttendanceChange[];correctionReason:string|null},today:string){
 const {day,actorId}=await attendanceContext(tx,keys,uid,input,today);
 if(date(input.day)!==day||!Array.isArray(input.changes)||input.changes.length<1||input.changes.length>25)throw new SisError('invalid-argument');
 const reason=input.correctionReason===null?null:name(input.correctionReason);
 const seen=new Set<string>();
 const plans=[];
 for(const change of input.changes){
  const p=requireId(change.learnerPersonId);
  if(seen.has(p)||(change.status!=='present'&&change.status!=='absent')||!Number.isSafeInteger(change.expectedRevision)||change.expectedRevision<0||change.expectedRevision>=Number.MAX_SAFE_INTEGER)throw new SisError('invalid-argument');
  seen.add(p);
  const reg=await tx.get(registrationPath(input.organisationId,input.yearId,p));
  state(await eligibleAttendanceStudent(tx,input,day,p,reg)!==null);
  const path=attendancePath(input.organisationId,day,p);
  const prior=existingMark(await tx.get(path),input.organisationId,day,p);
  state(prior===null||(prior.yearId===input.yearId&&prior.sectionId===input.sectionId));
  state((prior?.revision??0)===change.expectedRevision);
  if(prior?.status===change.status)continue;
  if(prior&&reason===null)throw new SisError('invalid-argument');
  const revision=(prior?.revision??0)+1;
  const eventPath=path+'/events/'+String(revision);
  state(await tx.get(eventPath)===null);
  plans.push({p,path,prior,revision,eventPath,status:change.status});
 }
 const fields=audit(tx,actorId);
 for(const plan of plans){
  const identity={organisationId:input.organisationId,yearId:input.yearId,sectionId:input.sectionId,day,learnerPersonId:plan.p};
  const mark={...identity,status:plan.status,revision:plan.revision,updatedAt:fields.updatedAt,updatedBy:actorId};
  if(plan.prior)tx.update(plan.path,mark);
  else tx.create(plan.path,{...fields,...mark});
  tx.create(plan.eventPath,{...fields,...identity,revision:plan.revision,previousStatus:plan.prior?.status??null,status:plan.status,reason:plan.prior?reason:null,actorMode:input.mode});
 }
 return {day,changed:plans.length};
}

/** Management-only historical reporting; recorded marks are the source of truth. */
export type AttendanceReportScope={organisationId:string;yearId:string};
export type AttendanceStudentScope=AttendanceReportScope&{learnerPersonId:string};
async function reportContext(tx:CentreTransaction,keys:TeacherAuthority,uid:string,scope:AttendanceReportScope){
 const centre=await keys.authorize(tx,keys,uid,scope.organisationId);
 if(centre.status!=='active'||centre.organisationId!==scope.organisationId)throw new SisError('permission-denied');
 const year=await readYear(tx,scope.organisationId,scope.yearId);
 const identity=await tx.get('authIdentities/'+keys.auth(uid));state(identity!==null);
 return {year,actorId:requireId(identity.personId)};
}
function reportDay(day:string,year:SchoolYear,today:string){
 const value=date(day);
 if(value<year.startDate||value>year.endDate||value>date(today))throw new SisError('invalid-argument');
 return value;
}
async function reportStudent(tx:CentreTransaction,scope:AttendanceStudentScope){
 const p=requireId(scope.learnerPersonId);
 const reg=await tx.get(registrationPath(scope.organisationId,scope.yearId,p));
 if(!reg)throw new SisError('not-found');
 state(matches(reg,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:p})&&(reg.status==='registered'||reg.status==='withdrawn'));
 const person=await tx.get('people/'+p);
 state(matches(person,{schemaVersion:1,personId:p,kind:'learner'}));
 return {learnerPersonId:p,displayName:name(person.displayName),admissionDate:date(reg.admissionDate),...(reg.admissionNumber===undefined?{}:{admissionNumber:admissionNumberCode(reg.admissionNumber)})};
}
export async function readSchoolAttendanceDay(tx:SisReadTransaction,keys:TeacherAuthority,uid:string,input:AttendanceReportScope&{day:string;sectionId:string|null;afterId:string|null},today:string){
 const {year}=await reportContext(tx,keys,uid,input);
 const day=reportDay(input.day,year,today);
 const {organisationId,yearId}=input;
 const selected=input.sectionId===null?null:code(input.sectionId),cursor=input.afterId===null?null:requireId(input.afterId);
 const [rows,sectionRows]=await Promise.all([tx.listOrderedChildren(root(organisationId)+'/attendanceDays/'+day+'/records',null,501),boundedChildren(tx,yearPath(organisationId,yearId)+'/sections',MAX_SECTIONS)]);
 state(rows.length<=500);
 const sections=sectionRows.map(({id,data})=>{
  const sectionId=code(id);state(matches(data,{schemaVersion:1,organisationId,yearId,sectionId,status:'active'}));
  return {sectionId,className:name(data.className),sectionName:name(data.sectionName),present:0,absent:0};
 });
 const sectionMap=new Map(sections.map(s=>[s.sectionId,s]));
 if(selected!==null&&!sectionMap.has(selected))throw new SisError('invalid-argument');
 const filtered:Array<{learnerPersonId:string;status:AttendanceStatus;revision:number;sectionId:string}>=[];
 let present=0,absent=0;
 for(const {id,data} of rows){
  const p=requireId(id),mark=existingMark(data,organisationId,day,p);
  state(mark!==null);
  if(mark.yearId!==yearId)continue;
  const section=sectionMap.get(mark.sectionId);state(section!==undefined);
  section[mark.status]++;
  if(mark.status==='present')present++;else absent++;
  if((selected===null||selected===mark.sectionId)&&(cursor===null||p>cursor))filtered.push({learnerPersonId:p,status:mark.status,revision:mark.revision,sectionId:mark.sectionId});
 }
 const marks=await Promise.all(filtered.slice(0,25).map(async(mark)=>{
  const student=await reportStudent(tx,{organisationId,yearId,learnerPersonId:mark.learnerPersonId});
  const section=sectionMap.get(mark.sectionId)!;
  state(student.admissionDate<=day);
  return {...mark,displayName:student.displayName,...(student.admissionNumber===undefined?{}:{admissionNumber:student.admissionNumber}),className:section.className,sectionName:section.sectionName};
 }));
 return {organisationId,yearId,day,sectionId:selected,present,absent,sections,marks,nextCursor:filtered.length>25?marks[24].learnerPersonId:null,yearOpen:year.status==='open'};
}
async function monthlyAttendanceMarks(tx:SisReadTransaction,input:AttendanceStudentScope&{month:string},year:SchoolYear,admissionDate:string,today:string){
 const {organisationId,yearId,learnerPersonId,month}=input;
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw new SisError('invalid-argument');
 const last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
 const days=Array.from({length:last},(_,i)=>month+'-'+String(i+1).padStart(2,'0')).filter(d=>d>=year.startDate&&d<=year.endDate&&d>=admissionDate&&d<=date(today));
 const marks=await Promise.all(days.map(async(day)=>{
  const mark=existingMark(await tx.get(attendancePath(organisationId,day,learnerPersonId)),organisationId,day,learnerPersonId);
  return {day,status:mark?.yearId===yearId?mark.status:null,sectionId:mark?.yearId===yearId?mark.sectionId:null};
 }));
 const present=marks.filter(m=>m.status==='present').length,absent=marks.filter(m=>m.status==='absent').length;
 return {present,absent,recordedDays:present+absent,days:marks};
}
export async function readStudentAttendanceMonth(tx:SisReadTransaction,keys:TeacherAuthority,uid:string,input:AttendanceStudentScope&{month:string},today:string){
 const {year}=await reportContext(tx,keys,uid,input);
 const {organisationId,yearId,learnerPersonId,month}=input;
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw new SisError('invalid-argument');
 const student=await reportStudent(tx,{organisationId,yearId,learnerPersonId});
 return {organisationId,yearId,month,student,...await monthlyAttendanceMarks(tx,input,year,student.admissionDate,today)};
}
export async function readAttendanceHistory(tx:SisReadTransaction,keys:TeacherAuthority,uid:string,input:AttendanceStudentScope&{day:string},today:string){
 const {year}=await reportContext(tx,keys,uid,input),day=reportDay(input.day,year,today);
 const {organisationId,yearId,learnerPersonId}=input;
 const student=await reportStudent(tx,{organisationId,yearId,learnerPersonId});
 const path=attendancePath(organisationId,day,learnerPersonId);
 const mark=existingMark(await tx.get(path),organisationId,day,learnerPersonId);
 if(!mark||mark.yearId!==yearId)throw new SisError('not-found');
 state(student.admissionDate<=day);
 const rows=await tx.listChildren(path+'/events',101);
 state(rows.length<=100&&rows.length===mark.revision);
 const events=rows.map(({id,data})=>{
  state(matches(data,{schemaVersion:1,organisationId,yearId,sectionId:mark.sectionId,day,learnerPersonId}));
  const revision=data.revision;state(typeof revision==='number'&&Number.isSafeInteger(revision)&&revision>=1&&id===String(revision));
  state((data.status==='present'||data.status==='absent')&&(data.previousStatus===null||data.previousStatus==='present'||data.previousStatus==='absent'));
  state(data.actorMode==='teacher'||data.actorMode==='management');
  return {revision:revision as number,status:data.status as AttendanceStatus,previousStatus:data.previousStatus as AttendanceStatus|null,reason:data.reason===null?null:name(data.reason),actorMode:data.actorMode,actorPersonId:requireId(data.createdBy)};
 }).sort((a,b)=>a.revision-b.revision);
 state(events.every((e,i)=>e.revision===i+1&&e.previousStatus===(i===0?null:events[i-1].status)&&(i===0?e.reason===null:e.reason!==null))&&events[events.length-1].status===mark.status);
 return {organisationId,yearId,learnerPersonId,day,sectionId:mark.sectionId,status:mark.status,revision:mark.revision,events,yearOpen:year.status==='open'};
}
export async function correctHistoricalAttendance(tx:CentreTransaction,keys:TeacherAuthority,uid:string,input:AttendanceStudentScope&{day:string;status:AttendanceStatus;expectedRevision:number;reason:string},today:string){
 const {year,actorId}=await reportContext(tx,keys,uid,input);
 const day=reportDay(input.day,year,today),{organisationId,yearId,learnerPersonId}=input;
 state(year.status==='open');
 if((input.status!=='present'&&input.status!=='absent')||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<1||input.expectedRevision>=Number.MAX_SAFE_INTEGER)throw new SisError('invalid-argument');
 const reason=name(input.reason),student=await reportStudent(tx,{organisationId,yearId,learnerPersonId});
 const path=attendancePath(organisationId,day,learnerPersonId),prior=existingMark(await tx.get(path),organisationId,day,learnerPersonId);
 state(prior!==null&&prior.yearId===yearId&&student.admissionDate<=day&&prior.revision===input.expectedRevision);
 await readSection(tx,organisationId,yearId,prior.sectionId);
 if(prior.status===input.status)return {day,revision:prior.revision,changed:false};
 const revision=prior.revision+1,eventPath=path+'/events/'+String(revision);
 state(await tx.get(eventPath)===null);
 const fields=audit(tx,actorId);
 tx.update(path,{status:input.status,revision,updatedAt:fields.updatedAt,updatedBy:actorId});
 tx.create(eventPath,{...fields,organisationId,yearId,sectionId:prior.sectionId,day,learnerPersonId,revision,previousStatus:prior.status,status:input.status,reason,actorMode:'management'});
 return {day,revision,changed:true};
}

/** SMS-05A: school fee assessment, not online billing or a payment receipt. */
export type FeeScope={organisationId:string;yearId:string};
export type FeeStudentScope=FeeScope&{learnerPersonId:string};
export type FeeItem={itemId:string;label:string;kind:'admission'|'tuition'|'other';dueDate:string;amountPaise:number};
export type FeePlanInput=FeeScope&{planId:string;sectionId:string;label:string;items:FeeItem[]};
export type SchoolFeePlan=FeePlanInput&{currency:'INR';totalPaise:number};
const MAX_FEE_PAISE=100000000;
function feeItems(value:unknown,year:SchoolYear):FeeItem[]{
 if(!Array.isArray(value)||value.length<1||value.length>24)throw new SisError('invalid-argument');
 const seen=new Set<string>();
 let total=0;
 return value.map(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==5)throw new SisError('invalid-argument');
  const itemId=code(raw.itemId),label=name(raw.label),dueDate=date(raw.dueDate);
  if(seen.has(itemId)||(raw.kind!=='admission'&&raw.kind!=='tuition'&&raw.kind!=='other')||dueDate<year.startDate||dueDate>year.endDate||typeof raw.amountPaise!=='number'||!Number.isSafeInteger(raw.amountPaise)||raw.amountPaise<1||raw.amountPaise>MAX_FEE_PAISE)throw new SisError('invalid-argument');
  seen.add(itemId);total+=raw.amountPaise;
  if(total>MAX_FEE_PAISE)throw new SisError('invalid-argument');
  return {itemId,label,kind:raw.kind,dueDate,amountPaise:raw.amountPaise};
 });
}
function feePlanPath(scope:FeeScope,planId:string){return yearPath(scope.organisationId,scope.yearId)+'/feePlans/'+code(planId);}
function feeAccountPath(scope:FeeStudentScope){return registrationPath(scope.organisationId,scope.yearId,scope.learnerPersonId)+'/finance/assessment';}
function feePlanFrom(raw:RecordData|null,scope:FeeScope,planId:string,year:SchoolYear):SchoolFeePlan{
 state(matches(raw,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,planId,currency:'INR'}));
 const items=feeItems(raw.items,year),totalPaise=items.reduce((sum,item)=>sum+item.amountPaise,0);
 state(raw.totalPaise===totalPaise);
 return {organisationId:scope.organisationId,yearId:scope.yearId,planId,sectionId:code(raw.sectionId),label:name(raw.label),items,currency:'INR',totalPaise};
}
export async function createSchoolFeePlan(tx:CentreTransaction,authority:SisAuthority,uid:string,input:FeePlanInput):Promise<SchoolFeePlan>{
 const actorId=await adminActor(tx,authority,uid,input.organisationId);
 const year=await readYear(tx,input.organisationId,input.yearId,true);
 const section=await readSection(tx,input.organisationId,input.yearId,input.sectionId);
 const planId=code(input.planId),label=name(input.label),items=feeItems(input.items,year);
 const path=feePlanPath(input,planId);
 if(await tx.get(path))throw new SisError('already-exists');
 const plan:SchoolFeePlan={organisationId:input.organisationId,yearId:input.yearId,planId,sectionId:section.sectionId,label,items,currency:'INR',totalPaise:items.reduce((sum,item)=>sum+item.amountPaise,0)};
 tx.create(path,{...audit(tx,actorId),...plan});
 return plan;
}
export async function listSchoolFeePlans(tx:SisReadTransaction,authority:SisAuthority,uid:string,scope:FeeScope){
 await actor(tx,authority,uid,scope.organisationId);
 const year=await readYear(tx,scope.organisationId,scope.yearId);
 const rows=await boundedChildren(tx,yearPath(scope.organisationId,scope.yearId)+'/feePlans',100);
 const plans=rows.map(({id,data})=>feePlanFrom(data,scope,code(id),year));
 return {organisationId:scope.organisationId,yearId:scope.yearId,yearOpen:year.status==='open',plans};
}
export type SchoolFeeAssessment=SchoolFeePlan&{learnerPersonId:string;admissionNumber:string;assessedDate:string};
function feeAssessmentFrom(raw:RecordData|null,scope:FeeStudentScope,year:SchoolYear):SchoolFeeAssessment|null{
 if(!raw)return null;
 state(matches(raw,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:scope.learnerPersonId,currency:'INR'}));
 return {...feePlanFrom(raw,scope,code(raw.planId),year),learnerPersonId:scope.learnerPersonId,admissionNumber:admissionNumberCode(raw.admissionNumber),assessedDate:date(raw.assessedDate)};
}
export async function readSchoolFeeAssessment(tx:CentreTransaction,authority:SisAuthority,uid:string,scope:FeeStudentScope){
 const student=await getRegisteredLearner(tx,authority,uid,scope);
 const year=await readYear(tx,scope.organisationId,scope.yearId);
 const assessment=feeAssessmentFrom(await tx.get(feeAccountPath(scope)),scope,year);
 if(assessment)state(student.admissionNumber===assessment.admissionNumber&&await existingStudentNumber(tx,scope.organisationId,scope.learnerPersonId)===assessment.admissionNumber);
 return {organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:scope.learnerPersonId,yearOpen:year.status==='open',student,assessment};
}
export async function assignSchoolFeePlan(tx:CentreTransaction,authority:SisAuthority,uid:string,input:FeeStudentScope&{planId:string;reviewConfirmed:true},today:string){
 const actorId=await actor(tx,authority,uid,input.organisationId);
 const year=await readYear(tx,input.organisationId,input.yearId,true);
 if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
 const student=await getRegisteredLearner(tx,authority,uid,input);
 const issued=await existingStudentNumber(tx,input.organisationId,input.learnerPersonId);
 state(issued!==null&&issued===student.admissionNumber);
 const path=feeAccountPath(input);
 const prior=feeAssessmentFrom(await tx.get(path),input,year),planId=code(input.planId);
 if(prior){
  state(prior.admissionNumber===issued);
  if(prior.planId!==planId)throw new SisError('already-exists');
  return {assessment:prior,changed:false};
 }
 state(student.status==='registered');
 await activeLearner(tx,input.learnerPersonId);
 const plan=feePlanFrom(await tx.get(feePlanPath(input,planId)),input,planId,year);
 state(plan.sectionId===student.sectionId);
 const assessment:SchoolFeeAssessment={...plan,learnerPersonId:input.learnerPersonId,admissionNumber:issued,assessedDate:date(today)};
 tx.create(path,{...audit(tx,actorId),...assessment});
 return {assessment,changed:true};
}

/** SMS-05B: append-only recorded collections and approved concessions. */
export type FeePaymentMethod='cash'|'upi'|'bank-transfer';
export type FeeLedgerCommand=FeeStudentScope&{operationId:string;itemId:string;amountPaise:number;reviewConfirmed:true}&(
 {kind:'payment';receivedDate:string;method:FeePaymentMethod;reference:string|null}|
 {kind:'concession';reason:string});
export type FeeAllocation={itemId:string;amountPaise:number};
export type FeeAllocatedPaymentCommand=FeeStudentScope&{operationId:string;kind:'payment';allocations:FeeAllocation[];receivedDate:string;method:FeePaymentMethod;reference:string|null;reviewConfirmed:true};
export type FeeRefundInput=FeeStudentScope&{operationId:string;originalOperationId:string;allocations:FeeAllocation[];refundedDate:string;method:FeePaymentMethod;reference:string|null;reason:string;reviewConfirmed:true};
export type FeeRefundEntry={operationId:string;itemId:string;amountPaise:number;entryDate:string;revision:number;allocations?:FeeAllocation[];kind:'refund';originalOperationId:string;receiptNumber:string;method:FeePaymentMethod;reference:string|null;reason:string};
export type FeeLedgerEntry=FeeRefundEntry|{operationId:string;itemId:string;amountPaise:number;entryDate:string;revision:number;allocations?:FeeAllocation[];kind:'payment';method:FeePaymentMethod;reference:string|null;receiptNumber:string}|{operationId:string;itemId:string;amountPaise:number;entryDate:string;revision:number;kind:'concession';reason:string}|{operationId:string;itemId:string;amountPaise:number;entryDate:string;revision:number;kind:'reversal';originalOperationId:string;receiptNumber:string;reason:string;allocations?:FeeAllocation[]};
function feeAmount(v:unknown):number{
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>MAX_FEE_PAISE)throw new SisError('invalid-argument');
 return v;
}
/** Canonical item order makes retries independent of allocation input ordering. */
function feeAllocations(value:unknown,minItems=2):FeeAllocation[]{
 if(!Array.isArray(value)||value.length<minItems||value.length>24)throw new SisError('invalid-argument');
 const ids=new Set<string>();let total=0;
 const allocations=value.map(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==2||!Object.prototype.hasOwnProperty.call(raw,'itemId')||!Object.prototype.hasOwnProperty.call(raw,'amountPaise'))throw new SisError('invalid-argument');
  const itemId=code(raw.itemId),amountPaise=feeAmount(raw.amountPaise);
  if(ids.has(itemId))throw new SisError('invalid-argument');
  ids.add(itemId);total+=amountPaise;
  if(total>MAX_FEE_PAISE)throw new SisError('invalid-argument');
  return {itemId,amountPaise};
 });
 return allocations.sort((a,b)=>a.itemId<b.itemId?-1:a.itemId>b.itemId?1:0);
}
function sameFeeAllocations(a:unknown,b:FeeAllocation[]|undefined):boolean{
 if(b===undefined)return a===undefined;
 if(!Array.isArray(a))return false;
 try{const normalized=feeAllocations(a);return JSON.stringify(normalized)===JSON.stringify(b)&&a.every((v,i)=>v.itemId===b[i]?.itemId&&v.amountPaise===b[i]?.amountPaise);}catch{return false;}
}
function entryAllocations(e:{itemId:string;amountPaise:number;allocations?:FeeAllocation[]}):FeeAllocation[]{
 return e.allocations??[{itemId:e.itemId,amountPaise:e.amountPaise}];
}
function paymentReference(method:FeePaymentMethod,v:unknown):string|null{
 if(method==='cash'){if(v!==null)throw new SisError('invalid-argument');return null;}
 if(method!=='upi'&&method!=='bank-transfer')throw new SisError('invalid-argument');
 if(typeof v!=='string'||! /^[A-Z0-9][A-Z0-9-]{3,79}$/.test(v))throw new SisError('invalid-argument');
 return v;
}
function ledgerPath(scope:FeeStudentScope){return feeAccountPath(scope)+'/entries';}
function ledgerStatePath(scope:FeeStudentScope){return feeAccountPath(scope)+'/controls/ledger';}
function feeIdentity(scope:FeeStudentScope){return {organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:scope.learnerPersonId};}
function feeOperationPath(scope:FeeStudentScope,op:string){return root(scope.organisationId)+'/feeOperations/'+code(op);}
function receiptPath(o:string,r:string){return root(o)+'/feeReceipts/'+admissionNumberCode(r);}
function openingBalancePath(scope:FeeStudentScope){return registrationPath(scope.organisationId,scope.yearId,scope.learnerPersonId)+'/finance/openingBalance';}
export type FeeOpeningItem={itemId:string;historicalPaidPaise:number;historicalConcessionPaise:number};
export type FeeOpeningInput=FeeStudentScope&{cutoffDate:string;sourceReference:string;items:FeeOpeningItem[];reviewConfirmed:true};
function openingItems(value:unknown,assessment:SchoolFeeAssessment):FeeOpeningItem[]{
 if(!Array.isArray(value)||value.length!==assessment.items.length)throw new SisError('invalid-argument');
 const seen=new Set<string>();
 const items=value.map(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==3||!Object.prototype.hasOwnProperty.call(raw,'itemId')||!Object.prototype.hasOwnProperty.call(raw,'historicalPaidPaise')||!Object.prototype.hasOwnProperty.call(raw,'historicalConcessionPaise'))throw new SisError('invalid-argument');
  const itemId=code(raw.itemId),item=assessment.items.find(i=>i.itemId===itemId);
  const paid=raw.historicalPaidPaise,concession=raw.historicalConcessionPaise;
  if(!item||seen.has(itemId)||typeof paid!=='number'||typeof concession!=='number'||!Number.isSafeInteger(paid)||!Number.isSafeInteger(concession)||paid<0||concession<0||paid>item.amountPaise||concession>item.amountPaise-paid)throw new SisError('invalid-argument');
  seen.add(itemId);return {itemId,historicalPaidPaise:paid,historicalConcessionPaise:concession};
 });
 return items.sort((a,b)=>a.itemId<b.itemId?-1:a.itemId>b.itemId?1:0);
}
function openingDetails(value:Pick<FeeOpeningInput,'cutoffDate'|'sourceReference'|'items'>,assessment:SchoolFeeAssessment,year:SchoolYear,today:string){
 const cutoffDate=date(value.cutoffDate),sourceReference=code(value.sourceReference);
 if(cutoffDate<year.startDate||cutoffDate>year.endDate||cutoffDate>today)throw new SisError('invalid-argument');
 return {cutoffDate,sourceReference,items:openingItems(value.items,assessment)};
}
function openingSnapshot(raw:RecordData|null,scope:FeeStudentScope,assessment:SchoolFeeAssessment,year:SchoolYear,today:string){
 if(!raw)return null;
 state(matches(raw,{schemaVersion:1,...feeIdentity(scope),admissionNumber:assessment.admissionNumber,planId:assessment.planId,currency:'INR',totalPaise:assessment.totalPaise}));
 const details=openingDetails({cutoffDate:raw.cutoffDate as string,sourceReference:raw.sourceReference as string,items:raw.items as FeeOpeningItem[]},assessment,year,today);
 state(Array.isArray(raw.items)&&raw.items.every((v,i)=>v.itemId===details.items[i]?.itemId&&v.historicalPaidPaise===details.items[i]?.historicalPaidPaise&&v.historicalConcessionPaise===details.items[i]?.historicalConcessionPaise));
 state(raw.fingerprint===openingFingerprint(scope,assessment,details));
 return details;
}
function openingFingerprint(scope:FeeStudentScope,assessment:SchoolFeeAssessment,details:ReturnType<typeof openingDetails>){
 return createHash('sha256').update(JSON.stringify([feeIdentity(scope),assessment.admissionNumber,assessment.planId,assessment.totalPaise,details])).digest('hex');
}
/** Central-admin-only, one immutable reviewed snapshot before any recorded ledger entry.
 * Not exposed to callable clients until migration/reporting UI is versioned.
 */
export async function prepareSchoolFeeOpening(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeOpeningInput,today:string,commit=false,expectedFingerprint?:string){
 const actorId=await adminActor(tx,authority,uid,input.organisationId);
 if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
 const now=date(today),year=await readYear(tx,input.organisationId,input.yearId,true);
 const r=await readSchoolFeeAssessment(tx,authority,uid,input);
 state(r.assessment!==null&&r.student.status==='registered');
 const assessment=r.assessment,details=openingDetails(input,assessment,year,now);
 const fingerprint=openingFingerprint(input,assessment,details),path=openingBalancePath(input);
 if(commit&&expectedFingerprint!==undefined&&expectedFingerprint!==fingerprint)throw new SisError('failed-precondition');
 const [existing,rows,control]=await Promise.all([tx.get(path),tx.listChildren(ledgerPath(input),1),tx.get(ledgerStatePath(input))]);
 const snapshot=openingSnapshot(existing,input,assessment,year,now);
 if(snapshot&&existing?.fingerprint!==fingerprint)throw new SisError('already-exists');
 if(!snapshot)state(rows.length===0&&control===null);
 const historicalPaidPaise=details.items.reduce((sum,i)=>sum+i.historicalPaidPaise,0),historicalConcessionPaise=details.items.reduce((sum,i)=>sum+i.historicalConcessionPaise,0);
 const totals={totalPaise:assessment.totalPaise,historicalPaidPaise,historicalConcessionPaise,openingOutstandingPaise:assessment.totalPaise-historicalPaidPaise-historicalConcessionPaise};
 if(commit&&!snapshot)tx.create(path,{...audit(tx,actorId),...feeIdentity(input),admissionNumber:assessment.admissionNumber,planId:assessment.planId,currency:'INR',totalPaise:assessment.totalPaise,...details,fingerprint});
 return {...feeIdentity(input),admissionNumber:assessment.admissionNumber,...details,...totals,fingerprint,changed:commit&&!snapshot,alreadyRecorded:!!snapshot};
}
async function ledgerFor(tx:SisReadTransaction,scope:FeeStudentScope,assessment:SchoolFeeAssessment,year:SchoolYear,today:string){
 const [rows,control,opening]=await Promise.all([tx.listChildren(ledgerPath(scope),201),tx.get(ledgerStatePath(scope)),tx.get(openingBalancePath(scope))]);
 const snapshot=openingSnapshot(opening,scope,assessment,year,today);
 state(rows.length<=200);
 if(control)state(matches(control,{schemaVersion:1,...feeIdentity(scope),revision:rows.length}));
 else state(rows.length===0);
 const entries:FeeLedgerEntry[]=rows.map(({id,data}):FeeLedgerEntry=>{
  const operationId=code(id),itemId=code(data.itemId),amountPaise=feeAmount(data.amountPaise),entryDate=date(data.entryDate);
  state(matches(data,{schemaVersion:1,...feeIdentity(scope),operationId,currency:'INR',admissionNumber:assessment.admissionNumber}));
  state(assessment.items.some(i=>i.itemId===itemId)&&entryDate<=today&&(!snapshot||entryDate>snapshot.cutoffDate));
  state(typeof data.revision==='number'&&Number.isSafeInteger(data.revision)&&data.revision>=1);
  const allocations=data.allocations===undefined?undefined:feeAllocations(data.allocations);
  if(allocations)state((data.kind==='payment'||data.kind==='reversal'||data.kind==='refund')&&sameFeeAllocations(data.allocations,allocations)&&allocations[0].itemId===itemId&&allocations.reduce((sum,a)=>sum+a.amountPaise,0)===amountPaise&&allocations.every(a=>assessment.items.some(i=>i.itemId===a.itemId)));
  const common={operationId,itemId,amountPaise,entryDate,revision:data.revision as number,...(allocations?{allocations}:{})};
  if(data.kind==='payment'){
   state(entryDate>=year.startDate&&entryDate<=year.endDate);
   const method=data.method;state(method==='cash'||method==='upi'||method==='bank-transfer');
   return {...common,kind:'payment',method,reference:paymentReference(method,data.reference),receiptNumber:admissionNumberCode(data.receiptNumber)};
  }
  if(data.kind==='refund'){
   state(entryDate>=year.startDate&&entryDate<=year.endDate);
   const method=data.method;state(method==='cash'||method==='upi'||method==='bank-transfer');
   return {...common,kind:'refund',originalOperationId:code(data.originalOperationId),receiptNumber:admissionNumberCode(data.receiptNumber),method,reference:paymentReference(method,data.reference),reason:name(data.reason)};
  }
  if(data.kind==='reversal')return {...common,kind:'reversal',originalOperationId:code(data.originalOperationId),receiptNumber:admissionNumberCode(data.receiptNumber),reason:name(data.reason)};
  state(data.kind==='concession');return {...common,kind:'concession',reason:name(data.reason)};
 }).sort((a,b)=>a.revision-b.revision);
 state(entries.every((e,i)=>e.revision===i+1));
 const items=assessment.items.map(i=>{
  const historical=snapshot?.items.find(a=>a.itemId===i.itemId);
  const historicalPaidPaise=historical?.historicalPaidPaise??0,historicalConcessionPaise=historical?.historicalConcessionPaise??0;
  return {...i,paidPaise:0,concessionPaise:0,historicalPaidPaise,historicalConcessionPaise,balancePaise:i.amountPaise-historicalPaidPaise-historicalConcessionPaise};
 });
 const reversed=new Set<string>(),refunded=new Map<string,Map<string,number>>();
 for(const e of entries){
  const allocations=entryAllocations(e);
  if(e.kind==='refund'){
   const original=entries.find(p=>p.operationId===e.originalOperationId);
   state(original?.kind==='payment'&&original.revision<e.revision&&original.receiptNumber===e.receiptNumber&&original.entryDate<=e.entryDate&&!reversed.has(original.operationId));
   const used=refunded.get(original.operationId)??new Map<string,number>();
   for(const a of allocations){
    const source=entryAllocations(original).find(p=>p.itemId===a.itemId),item=items.find(i=>i.itemId===a.itemId)!;
    const next=(used.get(a.itemId)??0)+a.amountPaise;
    state(source!==undefined&&next<=source.amountPaise&&item.paidPaise>=a.amountPaise);
    used.set(a.itemId,next);item.paidPaise-=a.amountPaise;item.balancePaise+=a.amountPaise;
   }
   refunded.set(original.operationId,used);continue;
  }
  if(e.kind==='reversal'){
   const original=entries.find(p=>p.operationId===e.originalOperationId);
   state(original?.kind==='payment'&&original.revision<e.revision&&original.receiptNumber===e.receiptNumber&&original.itemId===e.itemId&&original.amountPaise===e.amountPaise&&sameFeeAllocations(e.allocations,original.allocations)&&original.entryDate<=e.entryDate&&!reversed.has(original.operationId)&&!refunded.has(original.operationId));
   reversed.add(original.operationId);
   for(const a of allocations){const item=items.find(i=>i.itemId===a.itemId)!;state(item.paidPaise>=a.amountPaise);item.paidPaise-=a.amountPaise;item.balancePaise+=a.amountPaise;}
   continue;
  }
  for(const a of allocations){
   const item=items.find(i=>i.itemId===a.itemId)!;
   state(item.balancePaise>=a.amountPaise);
   item.balancePaise-=a.amountPaise;
   if(e.kind==='payment')item.paidPaise+=a.amountPaise;else item.concessionPaise+=a.amountPaise;
  }
 }
 const paidPaise=items.reduce((s,i)=>s+i.paidPaise,0),concessionPaise=items.reduce((s,i)=>s+i.concessionPaise,0),balancePaise=items.reduce((s,i)=>s+i.balancePaise,0);
 const historicalPaidPaise=items.reduce((s,i)=>s+i.historicalPaidPaise,0),historicalConcessionPaise=items.reduce((s,i)=>s+i.historicalConcessionPaise,0);
 const refundedPaise=entries.reduce((sum,e)=>sum+(e.kind==='refund'?e.amountPaise:0),0);
 return {entries,items,paidPaise,refundedPaise,grossValidCollectionsPaise:paidPaise+refundedPaise,concessionPaise,historicalPaidPaise,historicalConcessionPaise,openingCutoffDate:snapshot?.cutoffDate??null,openingSourceReference:snapshot?.sourceReference??null,balancePaise,overduePaise:items.filter(i=>i.dueDate<today).reduce((s,i)=>s+i.balancePaise,0),revision:rows.length,hasControl:control!==null};
}
export async function readSchoolFeeLedger(tx:SisReadTransaction,authority:SisAuthority,uid:string,scope:FeeStudentScope,today:string,allowAllocated=true,allowOpening=false,allowRefund=false){
 const r=await readSchoolFeeAssessment(tx,authority,uid,scope);
 state(r.assessment!==null);
 const year=await readYear(tx,scope.organisationId,scope.yearId);
 const {hasControl:_,...ledger}=await ledgerFor(tx,scope,r.assessment,year,date(today));
 state(allowAllocated||!ledger.entries.some(e=>'allocations' in e&&e.allocations!==undefined));
 state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
 return {...feeIdentity(scope),yearOpen:r.yearOpen,admissionNumber:r.assessment.admissionNumber,currency:'INR',asOf:today,totalPaise:r.assessment.totalPaise,...ledger};
}
export async function postSchoolFeeEntry(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeLedgerCommand|FeeAllocatedPaymentCommand,today:string,allowAllocated=true,allowOpening=false,allowRefund=false){
 const actorId=input.kind==='concession'?await adminActor(tx,authority,uid,input.organisationId):await actor(tx,authority,uid,input.organisationId);
 if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
 const year=await readYear(tx,input.organisationId,input.yearId,true);
 const r=await readSchoolFeeAssessment(tx,authority,uid,input);
 state(r.assessment!==null);
 const assessment=r.assessment,operationId=code(input.operationId),now=date(today);
 const allocations='allocations' in input?feeAllocations(input.allocations):undefined;
 state(allowAllocated||!allocations);
 if(allocations&&input.kind!=='payment')throw new SisError('invalid-argument');
 const itemId='allocations' in input?allocations![0].itemId:code(input.itemId);
 const amountPaise='allocations' in input?allocations!.reduce((sum,a)=>sum+a.amountPaise,0):feeAmount(input.amountPaise);
 const details=input.kind==='payment'?{kind:'payment' as const,receivedDate:date(input.receivedDate),method:input.method,reference:paymentReference(input.method,input.reference)}:input.kind==='concession'?{kind:'concession' as const,reason:name(input.reason)}:null;
 if(!details)throw new SisError('invalid-argument');
 if(details.kind==='payment'&&(details.receivedDate<year.startDate||details.receivedDate>year.endDate||details.receivedDate>now))throw new SisError('invalid-argument');
 const fingerprint=createHash('sha256').update(JSON.stringify(allocations?[feeIdentity(input),operationId,'allocated-payment',allocations,details]:[feeIdentity(input),operationId,itemId,amountPaise,details])).digest('hex');
 const opPath=feeOperationPath(input,operationId),claim=await tx.get(opPath);
 const ledger=await ledgerFor(tx,input,assessment,year,now);
 state(allowAllocated||!ledger.entries.some(e=>'allocations' in e&&e.allocations!==undefined));
 state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
 state(ledger.openingCutoffDate===null||(details.kind==='payment'?details.receivedDate:now)>ledger.openingCutoffDate);
 const prior=ledger.entries.find(e=>e.operationId===operationId);
 if(claim){
  if(!matches(claim,{schemaVersion:1,...feeIdentity(input),operationId,fingerprint}))throw new SisError('already-exists');
  state(prior!==undefined&&prior.kind===details.kind&&prior.itemId===itemId&&prior.amountPaise===amountPaise);
  if(prior.kind==='payment'){
   state(sameFeeAllocations(prior.allocations,allocations));
   const stored=await tx.get(receiptPath(input.organisationId,prior.receiptNumber));
   state(matches(stored,{schemaVersion:1,...feeIdentity(input),operationId,receiptNumber:prior.receiptNumber,itemId,amountPaise,receivedDate:prior.entryDate})&&sameFeeAllocations(stored.allocations,allocations));
  }
  return {entry:prior,changed:false};
 }
 state(prior===undefined&&ledger.revision<200);
 for(const allocation of allocations??[{itemId,amountPaise}]){
  const item=ledger.items.find(i=>i.itemId===allocation.itemId);
  state(item!==undefined&&item.balancePaise>=allocation.amountPaise);
 }
 const identity={...feeIdentity(input),operationId,admissionNumber:assessment.admissionNumber,currency:'INR'};
 const revision=ledger.revision+1,common={operationId,itemId,amountPaise,revision};
 let entry:FeeLedgerEntry;
 let receipt:{path:string;counterPath:string;counter:RecordData|null;prefix:string;sequence:number;referencePath:string|null}|null=null;
 if(details.kind==='payment'){
  const centre=await tx.get(root(input.organisationId));
  state(matches(centre,{schemaVersion:1,organisationId:input.organisationId,operatingModel:'owned'}));
  const centreCode=code(centre.centreCode);state('owned-school-'+centreCode.toLowerCase()===input.organisationId);
  const prefix='TS-'+centreCode+'-R-',counterPath=root(input.organisationId)+'/feeCounters/receipt',counter=await tx.get(counterPath);
  let last=0;
  if(counter){state(matches(counter,{schemaVersion:1,organisationId:input.organisationId,prefix})&&typeof counter.lastSequence==='number'&&Number.isSafeInteger(counter.lastSequence)&&counter.lastSequence>=0&&counter.lastSequence<Number.MAX_SAFE_INTEGER);last=counter.lastSequence as number;}
  const sequence=last+1,receiptNumber=admissionNumberCode(prefix+String(sequence).padStart(6,'0')),path=receiptPath(input.organisationId,receiptNumber);
  state(await tx.get(path)===null);
  const referencePath=details.reference===null?null:root(input.organisationId)+'/feePaymentReferences/'+createHash('sha256').update(details.reference).digest('hex');
  if(referencePath&&await tx.get(referencePath))throw new SisError('already-exists');
  receipt={path,counterPath,counter,prefix,sequence,referencePath};
  entry={...common,kind:'payment',entryDate:details.receivedDate,method:details.method,reference:details.reference,receiptNumber,...(allocations?{allocations}:{})};
 }else entry={...common,kind:'concession',entryDate:now,reason:details.reason};
 const fields=audit(tx,actorId),controlFields={...feeIdentity(input),revision,updatedAt:fields.updatedAt,updatedBy:actorId};
 tx.create(ledgerPath(input)+'/'+operationId,{...fields,...identity,...entry});
 tx.create(opPath,{...fields,...identity,fingerprint});
 if(ledger.hasControl)tx.update(ledgerStatePath(input),controlFields);else tx.create(ledgerStatePath(input),{...fields,...controlFields});
 if(receipt&&entry.kind==='payment'){
  tx.create(receipt.path,{...fields,...identity,receiptNumber:entry.receiptNumber,itemId,amountPaise,receivedDate:entry.entryDate,...(allocations?{allocations}:{})});
  const counterFields={organisationId:input.organisationId,prefix:receipt.prefix,lastSequence:receipt.sequence,updatedAt:fields.updatedAt,updatedBy:actorId};
  if(receipt.counter)tx.update(receipt.counterPath,counterFields);else tx.create(receipt.counterPath,{...fields,...counterFields});
  if(receipt.referencePath)tx.create(receipt.referencePath,{...fields,...identity,receiptNumber:entry.receiptNumber});
 }
 return {entry,changed:true};
}

/** Correct a wrongly recorded receipt, not a transfer of money or refund. */
export type FeeReversalInput=FeeStudentScope&{operationId:string;originalOperationId:string;reason:string;reviewConfirmed:true};
export async function reverseSchoolFeePayment(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeReversalInput,today:string,allowAllocated=true,allowOpening=false,allowRefund=false){
 const actorId=await adminActor(tx,authority,uid,input.organisationId);
 if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
 const year=await readYear(tx,input.organisationId,input.yearId,true),r=await readSchoolFeeAssessment(tx,authority,uid,input);
 state(r.assessment!==null);
 const operationId=code(input.operationId),originalOperationId=code(input.originalOperationId),reason=name(input.reason),now=date(today);
 if(operationId===originalOperationId)throw new SisError('invalid-argument');
 const ledger=await ledgerFor(tx,input,r.assessment,year,now);
 state(allowAllocated||!ledger.entries.some(e=>'allocations' in e&&e.allocations!==undefined));
 state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
 const original=ledger.entries.find(e=>e.operationId===originalOperationId);
 state(original?.kind==='payment');
 const identity={...feeIdentity(input),operationId,admissionNumber:r.assessment.admissionNumber,currency:'INR'};
 const fingerprint=createHash('sha256').update(JSON.stringify([feeIdentity(input),operationId,'reversal',originalOperationId,reason])).digest('hex');
 const claimPath=feeOperationPath(input,operationId),claim=await tx.get(claimPath);
 const receipt=await tx.get(receiptPath(input.organisationId,original.receiptNumber));
 state(matches(receipt,{schemaVersion:1,...feeIdentity(input),operationId:originalOperationId,admissionNumber:r.assessment.admissionNumber,currency:'INR',receiptNumber:original.receiptNumber,itemId:original.itemId,amountPaise:original.amountPaise,receivedDate:original.entryDate})&&sameFeeAllocations(receipt.allocations,original.allocations));
 const prior=ledger.entries.find(e=>e.operationId===operationId);
 if(claim){
  if(!matches(claim,{schemaVersion:1,...feeIdentity(input),operationId,fingerprint}))throw new SisError('already-exists');
  state(prior?.kind==='reversal'&&prior.originalOperationId===originalOperationId&&prior.reason===reason);
  return {entry:prior,changed:false};
 }
 state(!prior&&ledger.hasControl&&ledger.revision<200);
 if(ledger.entries.some(e=>(e.kind==='reversal'||e.kind==='refund')&&e.originalOperationId===originalOperationId))throw new SisError('already-exists');
 const revision=ledger.revision+1;
 const entry:FeeLedgerEntry={kind:'reversal',operationId,originalOperationId,itemId:original.itemId,amountPaise:original.amountPaise,receiptNumber:original.receiptNumber,entryDate:now,revision,reason,...(original.allocations?{allocations:original.allocations}:{})};
 const fields=audit(tx,actorId);
 tx.create(ledgerPath(input)+'/'+operationId,{...fields,...identity,...entry});
 tx.create(claimPath,{...fields,...identity,fingerprint});
 tx.update(ledgerStatePath(input),{revision,updatedAt:fields.updatedAt,updatedBy:actorId});
 return {entry,changed:true};
}
export async function readSchoolPaymentReceipt(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeStudentScope&{operationId:string},today:string,allowAllocated=true,allowOpening=false,allowRefund=false){
 const r=await readSchoolFeeAssessment(tx,authority,uid,input);
 state(r.assessment!==null);
 const centre=await authority.authorize(tx,authority.keys,uid,input.organisationId);
 const year=await readYear(tx,input.organisationId,input.yearId);
 const ledger=await ledgerFor(tx,input,r.assessment,year,date(today));
 const payment=ledger.entries.find(e=>e.operationId===code(input.operationId));
 if(payment?.kind!=='payment')throw new SisError('not-found');
 state(allowAllocated||!payment.allocations);
 state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
 const receipt=await tx.get(receiptPath(input.organisationId,payment.receiptNumber));
 state(matches(receipt,{schemaVersion:1,...feeIdentity(input),operationId:payment.operationId,receiptNumber:payment.receiptNumber,admissionNumber:r.assessment.admissionNumber,currency:'INR',itemId:payment.itemId,amountPaise:payment.amountPaise,receivedDate:payment.entryDate})&&sameFeeAllocations(receipt.allocations,payment.allocations));
 const reversal=ledger.entries.find(e=>e.kind==='reversal'&&e.originalOperationId===payment.operationId);
 const item=r.assessment.items.find(i=>i.itemId===payment.itemId);state(item!==undefined);
 const refunds=ledger.entries.filter((e):e is FeeRefundEntry=>e.kind==='refund'&&e.originalOperationId===payment.operationId);
 const refundedPaise=refunds.reduce((sum,e)=>sum+e.amountPaise,0);
 return {...feeIdentity(input),centreName:centre.name,yearLabel:year.label,studentName:r.student.displayName,admissionNumber:r.assessment.admissionNumber,itemLabel:payment.allocations?'Multiple fee items':item.label,...(payment.allocations?{allocationItems:payment.allocations.map(a=>({...a,label:r.assessment!.items.find(i=>i.itemId===a.itemId)!.label}))}:{}),currency:'INR',payment,status:reversal?'void':'recorded',reversalDate:reversal?.entryDate??null,asOf:today,...(allowRefund?{refundedPaise,netRetainedPaise:reversal?0:payment.amountPaise-refundedPaise,refunds}: {})};
}

/** SMS-05F1: record a verified external refund, never initiate a money transfer.
 * The original receipt remains valid historical evidence. Refunds restore the
 * assessed balance; any waiver is a separate approved concession.
 */
export async function recordSchoolFeeRefund(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeRefundInput,today:string){
 const actorId=await adminActor(tx,authority,uid,input.organisationId);
 if(input.reviewConfirmed!==true)throw new SisError('invalid-argument');
 const year=await readYear(tx,input.organisationId,input.yearId,true),r=await readSchoolFeeAssessment(tx,authority,uid,input);
 state(r.assessment!==null);
 const assessment=r.assessment,operationId=code(input.operationId),originalOperationId=code(input.originalOperationId),reason=name(input.reason),now=date(today),entryDate=date(input.refundedDate);
 if(operationId===originalOperationId||entryDate<year.startDate||entryDate>year.endDate||entryDate>now)throw new SisError('invalid-argument');
 const allocations=feeAllocations(input.allocations,1),amountPaise=allocations.reduce((sum,a)=>sum+a.amountPaise,0),itemId=allocations[0].itemId;
 const method=input.method,reference=paymentReference(method,input.reference);
 const ledger=await ledgerFor(tx,input,assessment,year,now);
 state(ledger.openingCutoffDate===null||entryDate>ledger.openingCutoffDate);
 const original=ledger.entries.find(e=>e.operationId===originalOperationId);
 state(original?.kind==='payment'&&original.entryDate<=entryDate);
 const receipt=await tx.get(receiptPath(input.organisationId,original.receiptNumber));
 state(matches(receipt,{schemaVersion:1,...feeIdentity(input),operationId:originalOperationId,receiptNumber:original.receiptNumber,admissionNumber:assessment.admissionNumber,currency:'INR',itemId:original.itemId,amountPaise:original.amountPaise,receivedDate:original.entryDate})&&sameFeeAllocations(receipt.allocations,original.allocations));
 const fingerprint=createHash('sha256').update(JSON.stringify([feeIdentity(input),operationId,'refund',originalOperationId,allocations,entryDate,method,reference,reason])).digest('hex');
 const claimPath=feeOperationPath(input,operationId),claim=await tx.get(claimPath),prior=ledger.entries.find(e=>e.operationId===operationId);
 const referencePath=reference===null?null:root(input.organisationId)+'/feePaymentReferences/'+createHash('sha256').update(reference).digest('hex');
 const referenceClaim=referencePath?await tx.get(referencePath):null;
 if(claim){
  if(!matches(claim,{schemaVersion:1,...feeIdentity(input),operationId,fingerprint}))throw new SisError('already-exists');
  state(prior?.kind==='refund'&&prior.originalOperationId===originalOperationId&&prior.receiptNumber===original.receiptNumber&&prior.entryDate===entryDate&&prior.method===method&&prior.reference===reference&&prior.reason===reason&&prior.amountPaise===amountPaise&&JSON.stringify(entryAllocations(prior))===JSON.stringify(allocations));
  if(referencePath)state(matches(referenceClaim,{schemaVersion:1,...feeIdentity(input),operationId,kind:'refund',receiptNumber:original.receiptNumber}));
  return {entry:prior,changed:false};
 }
 state(!prior&&ledger.hasControl&&ledger.revision<200);
 if(referenceClaim||ledger.entries.some(e=>e.kind==='reversal'&&e.originalOperationId===originalOperationId))throw new SisError('already-exists');
 const earlier=ledger.entries.filter((e):e is FeeRefundEntry=>e.kind==='refund'&&e.originalOperationId===originalOperationId);
 for(const a of allocations){
  const source=entryAllocations(original).find(p=>p.itemId===a.itemId);
  const used=earlier.reduce((sum,e)=>sum+(entryAllocations(e).find(p=>p.itemId===a.itemId)?.amountPaise??0),0);
  const item=ledger.items.find(i=>i.itemId===a.itemId);
  state(source!==undefined&&used+a.amountPaise<=source.amountPaise&&item!==undefined&&item.paidPaise>=a.amountPaise);
 }
 const revision=ledger.revision+1,entry:FeeRefundEntry={kind:'refund',operationId,originalOperationId,itemId,amountPaise,entryDate,revision,receiptNumber:original.receiptNumber,method,reference,reason,...(allocations.length>1?{allocations}:{})};
 const fields=audit(tx,actorId),identity={...feeIdentity(input),operationId,admissionNumber:assessment.admissionNumber,currency:'INR'};
 tx.create(ledgerPath(input)+'/'+operationId,{...fields,...identity,...entry});
 tx.create(claimPath,{...fields,...identity,fingerprint});
 tx.update(ledgerStatePath(input),{revision,updatedAt:fields.updatedAt,updatedBy:actorId});
 if(referencePath)tx.create(referencePath,{...fields,...identity,kind:'refund',receiptNumber:original.receiptNumber});
 return {entry,changed:true};
}

/** SMS-05C2: current fee balances for one bounded page of registrations. */
export type FeeReportScope=FeeScope&{afterId:string|null};
export async function readSchoolFeeReport(tx:SisReadTransaction,authority:SisAuthority,uid:string,input:FeeReportScope,today:string,allowOpening=false,allowRefund=false){
 const {organisationId,yearId}=input,asOf=date(today);
 await actor(tx,authority,uid,organisationId);
 const year=await readYear(tx,organisationId,yearId);
 const afterId=input.afterId===null?null:requireId(input.afterId);
 const pageSize=10;
 const registrations=await tx.listOrderedChildren(yearPath(organisationId,yearId)+'/yearRegistrations',afterId,pageSize+1);
 state(registrations.length<=pageSize+1);
 const page=registrations.slice(0,pageSize);
 const students=await Promise.all(page.map(async({id})=>{
  const scope={organisationId,yearId,learnerPersonId:requireId(id)};
  const {student,assessment}=await readSchoolFeeAssessment(tx,authority,uid,scope);
  const summary={learnerPersonId:scope.learnerPersonId,displayName:student.displayName,admissionNumber:student.admissionNumber??null,sectionId:student.sectionId,className:student.className,sectionName:student.sectionName,status:student.status};
  if(!assessment)return {...summary,fees:null};
  const ledger=await ledgerFor(tx,scope,assessment,year,asOf);
  state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
  return {...summary,fees:{totalPaise:assessment.totalPaise,paidPaise:ledger.paidPaise,concessionPaise:ledger.concessionPaise,balancePaise:ledger.balancePaise,overduePaise:ledger.overduePaise,...(allowOpening?{historicalPaidPaise:ledger.historicalPaidPaise,historicalConcessionPaise:ledger.historicalConcessionPaise}:{}),...(allowRefund?{refundedPaise:ledger.refundedPaise,grossValidCollectionsPaise:ledger.grossValidCollectionsPaise}:{})}};
 }));
 return {organisationId,yearId,yearOpen:year.status==='open',currency:'INR' as const,asOf,students,nextCursor:registrations.length>pageSize?page[page.length-1].id:null};
}

/** SMS-05C3: complete current-year totals from a single bounded transaction.
 * Refuse oversized or inconsistent reports rather than returning partial totals.
 */
export async function readSchoolFeeSummary(tx:SisReadTransaction,authority:SisAuthority,uid:string,scope:FeeScope,today:string,allowOpening=false,allowRefund=false){
 const {organisationId,yearId}=scope,asOf=date(today);
 await actor(tx,authority,uid,organisationId);
 const year=await readYear(tx,organisationId,yearId);
 const registrations=await boundedChildren(tx,yearPath(organisationId,yearId)+'/yearRegistrations',100);
 const totals={totalPaise:0,paidPaise:0,concessionPaise:0,balancePaise:0,overduePaise:0,historicalPaidPaise:0,historicalConcessionPaise:0,refundedPaise:0,grossValidCollectionsPaise:0};
 let assessedCount=0,settledCount=0,overdueCount=0,entryCount=0;
 // Limit fan-out and total ledger work; existing per-account integrity checks apply.
 for(let offset=0;offset<registrations.length;offset+=5){
  const accounts=await Promise.all(registrations.slice(offset,offset+5).map(async({id})=>{
   const studentScope={organisationId,yearId,learnerPersonId:requireId(id)};
   const {assessment}=await readSchoolFeeAssessment(tx,authority,uid,studentScope);
   if(!assessment)return null;
   const ledger=await ledgerFor(tx,studentScope,assessment,year,asOf);
   state(allowOpening||ledger.openingCutoffDate===null);
 state(allowRefund||ledger.refundedPaise===0);
   return {totalPaise:assessment.totalPaise,paidPaise:ledger.paidPaise,concessionPaise:ledger.concessionPaise,balancePaise:ledger.balancePaise,overduePaise:ledger.overduePaise,historicalPaidPaise:ledger.historicalPaidPaise,historicalConcessionPaise:ledger.historicalConcessionPaise,refundedPaise:ledger.refundedPaise,grossValidCollectionsPaise:ledger.grossValidCollectionsPaise,revision:ledger.revision};
  }));
  for(const account of accounts){
   if(!account)continue;
   assessedCount++;entryCount+=account.revision;
   state(entryCount<=2000);
   if(account.balancePaise===0)settledCount++;
   if(account.overduePaise>0)overdueCount++;
   totals.totalPaise+=account.totalPaise;
   totals.paidPaise+=account.paidPaise;
   totals.concessionPaise+=account.concessionPaise;
   totals.balancePaise+=account.balancePaise;
   totals.overduePaise+=account.overduePaise;
   totals.historicalPaidPaise+=account.historicalPaidPaise;totals.historicalConcessionPaise+=account.historicalConcessionPaise;
   totals.refundedPaise+=account.refundedPaise;totals.grossValidCollectionsPaise+=account.grossValidCollectionsPaise;
  }
 }
 state(Object.values(totals).every(v=>Number.isSafeInteger(v)&&v>=0)&&totals.totalPaise===totals.paidPaise+totals.concessionPaise+totals.historicalPaidPaise+totals.historicalConcessionPaise+totals.balancePaise&&totals.overduePaise<=totals.balancePaise&&totals.grossValidCollectionsPaise===totals.paidPaise+totals.refundedPaise);
 return {organisationId,yearId,yearOpen:year.status==='open',currency:'INR' as const,asOf,registrationCount:registrations.length,assessedCount,unassessedCount:registrations.length-assessedCount,settledCount,outstandingCount:assessedCount-settledCount,overdueCount,totals:{totalPaise:totals.totalPaise,paidPaise:totals.paidPaise,concessionPaise:totals.concessionPaise,balancePaise:totals.balancePaise,overduePaise:totals.overduePaise,...(allowOpening?{historicalPaidPaise:totals.historicalPaidPaise,historicalConcessionPaise:totals.historicalConcessionPaise}:{}),...(allowRefund?{refundedPaise:totals.refundedPaise,grossValidCollectionsPaise:totals.grossValidCollectionsPaise}:{})}};
}

/** SMS-06A: school-specific guardian access, separate from contact nomination.
 * An active canonical relationship is necessary but not sufficient: a central
 * admin must review the school/year-specific release of the child's records.
 * No callable, route or automatic grant provisioning in this foundation.
 */
export interface SchoolParentAuthority extends SisFamilyAuthority {
 resolveCentre(tx:CentreTransaction,organisationId:string):Promise<OwnedCentreSummary>;
}
export type SchoolParentGrantInput=SchoolProfileScope&{guardianPersonId:string;relationshipType:'parent'|'guardian';active:boolean;reviewConfirmed:true};
function parentGrantDirectory(guardianPersonId:string){return 'ownedSchoolParentAccess/'+requireId(guardianPersonId)+'/grants';}
function parentGrantId(scope:SchoolProfileScope){return createHash('sha256').update(JSON.stringify([requireId(scope.organisationId),code(scope.yearId),requireId(scope.learnerPersonId)])).digest('hex');}
function parentGrantPath(scope:SchoolProfileScope,guardianPersonId:string){return parentGrantDirectory(guardianPersonId)+'/'+parentGrantId(scope);}
function parentRelationshipVersion(raw:unknown):string|null{
 if(!raw||typeof raw!=='object')return null;
 const t=raw as {seconds?:number;nanoseconds?:number};
 if(typeof t.seconds!=='number'||!Number.isSafeInteger(t.seconds)||typeof t.nanoseconds!=='number'||!Number.isInteger(t.nanoseconds)||t.nanoseconds<0||t.nanoseconds>=1000000000)return null;
 return t.seconds+':'+t.nanoseconds;
}
function parentGrantIdentity(scope:SchoolProfileScope,guardianPersonId:string){
 return {schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:scope.learnerPersonId,guardianPersonId};
}
async function currentParentPerson(tx:CentreTransaction,authority:SchoolParentAuthority,uid:string){
 const deny=()=>{throw new SisError('permission-denied');};
 const authId=authority.keys.auth(requireId(uid)),identity=await tx.get('authIdentities/'+authId);
 if(!matches(identity,{schemaVersion:1,authIdentityId:authId,provider:'firebase',providerSubject:uid,status:'active'}))return deny();
 const personId=requireId(identity.personId),user=await tx.get('users/'+uid);
 if(!matches(user,{role:'parent',status:'active'})||(user.canonicalPersonId??uid)!==personId||(user.uid!==undefined&&user.uid!==uid)||(user.userId!==undefined&&user.userId!==uid))return deny();
 if(!matches(await tx.get('people/'+personId),{schemaVersion:1,personId,kind:'adult',status:'active'}))return deny();
 const roleId=authority.parentRoleKey(personId);
 if(!matches(await tx.get('roleAssignments/'+roleId),{schemaVersion:1,roleAssignmentId:roleId,personId,role:'parent',scopeType:'global',scopeId:null,status:'active'}))return deny();
 return personId;
}
async function currentParentStudent(tx:CentreTransaction,scope:SchoolProfileScope,year:SchoolYear,today:string){
 const {organisationId,yearId,learnerPersonId}=scope;
 const raw=await tx.get(registrationPath(organisationId,yearId,learnerPersonId));
 if(!matches(raw,{schemaVersion:1,organisationId,yearId,learnerPersonId,status:'registered'}))throw new SisError('permission-denied');
 const admissionDate=date(raw.admissionDate),day=date(today);
 if(year.status!=='open'||day<year.startDate||day>year.endDate||admissionDate<year.startDate||admissionDate>day)throw new SisError('permission-denied');
 const displayName=await activeLearner(tx,learnerPersonId);
 const section=await readSection(tx,organisationId,yearId,code(raw.sectionId));
 const admissionNumber=await existingStudentNumber(tx,organisationId,learnerPersonId);
 state(admissionNumber!==null&&raw.admissionNumber===admissionNumber);
 return {organisationId,yearId,learnerPersonId,displayName,admissionDate,admissionNumber,sectionId:section.sectionId,className:section.className,sectionName:section.sectionName};
}
export async function setSchoolParentAccess(tx:CentreTransaction,authority:SchoolParentAuthority,uid:string,input:SchoolParentGrantInput,today:string){
 const actorId=await adminActor(tx,authority,uid,input.organisationId);
 if(input.reviewConfirmed!==true||typeof input.active!=='boolean'||(input.relationshipType!=='parent'&&input.relationshipType!=='guardian'))throw new SisError('invalid-argument');
 const guardianPersonId=requireId(input.guardianPersonId),identity=parentGrantIdentity(input,guardianPersonId),path=parentGrantPath(input,guardianPersonId),prior=await tx.get(path);
 if(prior)state(matches(prior,identity)&&(prior.status==='active'||prior.status==='revoked')&&(prior.relationshipType==='parent'||prior.relationshipType==='guardian'));
 // Revocation remains possible after withdrawal, closure or relationship loss.
 if(!input.active){
  if(!prior||prior.status==='revoked')return {changed:false};
  tx.update(path,{status:'revoked',updatedBy:actorId,updatedAt:tx.timestamp()});return {changed:true};
 }
 const centre=await authority.resolveCentre(tx,input.organisationId);
 state(centre.status==='active'&&centre.organisationId===input.organisationId&&centre.operatingModel==='owned');
 const year=await readYear(tx,input.organisationId,input.yearId);
 await currentParentStudent(tx,input,year,today);
 await requireGuardian(tx,authority,input.learnerPersonId,guardianPersonId,input.relationshipType);
 const relationship=await tx.get('guardianRelationships/'+requireId(authority.guardianKey(guardianPersonId,input.learnerPersonId,input.relationshipType)));
 const relationshipVersion=parentRelationshipVersion(relationship?.updatedAt);
 state(relationshipVersion!==null);
 const roleId=authority.parentRoleKey(guardianPersonId);
 state(matches(await tx.get('roleAssignments/'+roleId),{schemaVersion:1,roleAssignmentId:roleId,personId:guardianPersonId,role:'parent',scopeType:'global',scopeId:null,status:'active'}));
 if(prior?.status==='active'&&prior.relationshipType===input.relationshipType&&prior.relationshipVersion===relationshipVersion)return {changed:false};
 const fields={relationshipType:input.relationshipType,relationshipVersion,status:'active',updatedAt:tx.timestamp(),updatedBy:actorId};
 if(prior)tx.update(path,fields);else tx.create(path,{...audit(tx,actorId),...identity,...fields});
 return {changed:true};
}
export async function readSchoolParentChild(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,input:SchoolProfileScope,today:string){
 const personId=await currentParentPerson(tx,authority,uid);
 const grant=await tx.get(parentGrantPath(input,personId));
 if(!matches(grant,{...parentGrantIdentity(input,personId),status:'active'})||(grant.relationshipType!=='parent'&&grant.relationshipType!=='guardian'))throw new SisError('permission-denied');
 const relationshipId=authority.guardianKey(personId,input.learnerPersonId,grant.relationshipType);
 const relationship=await tx.get('guardianRelationships/'+requireId(relationshipId));
 if(!matches(relationship,{schemaVersion:1,guardianRelationshipId:relationshipId,guardianPersonId:personId,learnerPersonId:input.learnerPersonId,relationshipType:grant.relationshipType,status:'active'}))throw new SisError('permission-denied');
 const version=parentRelationshipVersion(relationship.updatedAt);
 if(version===null||grant.relationshipVersion!==version)throw new SisError('permission-denied');
 const centre=await authority.resolveCentre(tx,input.organisationId);
 if(centre.status!=='active'||centre.operatingModel!=='owned'||centre.organisationId!==input.organisationId)throw new SisError('permission-denied');
 const year=await readYear(tx,input.organisationId,input.yearId);
 const child=await currentParentStudent(tx,input,year,today);
 // Only public-to-this-family fields. No staff, contact, emergency, other
 // guardian, other learner, internal audit or private-note data.
 return {child,schoolName:centre.name,academicYearLabel:year.label,asOf:date(today)};
}

/** No centre-wide query: discovery reads only the verified guardian's grant directory. */
export async function listSchoolParentChildren(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,today:string){
 const personId=await currentParentPerson(tx,authority,uid);
 const rows=await boundedChildren(tx,parentGrantDirectory(personId),50);
 const children:Awaited<ReturnType<typeof readSchoolParentChild>>[]=[];
 for(const {id,data} of rows){
  const scope={organisationId:requireId(data.organisationId),yearId:code(data.yearId),learnerPersonId:requireId(data.learnerPersonId)};
  state(id===parentGrantId(scope)&&matches(data,parentGrantIdentity(scope,personId))&&(data.status==='active'||data.status==='revoked'));
  if(data.status==='revoked')continue;
  try{children.push(await readSchoolParentChild(tx,authority,uid,scope,today));}
  catch(error){if(!(error instanceof Error)||!('code' in error)||error.code!=='permission-denied')throw error;}
 }
 children.sort((a,b)=>a.child.displayName.localeCompare(b.child.displayName)||a.child.organisationId.localeCompare(b.child.organisationId)||a.child.learnerPersonId.localeCompare(b.child.learnerPersonId));
 return {children};
}
export async function listSchoolParentApprovals(tx:SchoolProfileTransaction,authority:SchoolParentAuthority,uid:string,scope:SchoolProfileScope){
 await adminActor(tx,authority,uid,scope.organisationId);
 const registration=await tx.get(registrationPath(scope.organisationId,scope.yearId,scope.learnerPersonId));
 state(matches(registration,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,learnerPersonId:scope.learnerPersonId}));
 const links=await tx.listLearnerGuardianLinks(scope.learnerPersonId,51);state(links.length<=50);
 const approvals:Array<{guardianPersonId:string;relationshipType:'parent'|'guardian';displayName:string;eligible:boolean;approved:boolean;requiresReview:boolean}>=[];
 for(const {id,data} of links){
  state(matches(data,{schemaVersion:1,guardianRelationshipId:id,learnerPersonId:scope.learnerPersonId}));
  if(data.relationshipType!=='parent'&&data.relationshipType!=='guardian')continue;
  const guardianPersonId=requireId(data.guardianPersonId),relationshipType=data.relationshipType;
  state(authority.guardianKey(guardianPersonId,scope.learnerPersonId,relationshipType)===id);
  const grant=await tx.get(parentGrantPath(scope,guardianPersonId));
  if(grant)state(matches(grant,parentGrantIdentity(scope,guardianPersonId))&&(grant.status==='active'||grant.status==='revoked'));
  const approved=grant?.status==='active'&&grant.relationshipType===relationshipType;
  const person=await tx.get('people/'+guardianPersonId),roleId=authority.parentRoleKey(guardianPersonId),version=parentRelationshipVersion(data.updatedAt);
  const eligible=data.status==='active'&&version!==null&&matches(person,{schemaVersion:1,personId:guardianPersonId,kind:'adult',status:'active'})&&matches(await tx.get('roleAssignments/'+roleId),{schemaVersion:1,roleAssignmentId:roleId,personId:guardianPersonId,role:'parent',scopeType:'global',scopeId:null,status:'active'});
  if(eligible||approved)approvals.push({guardianPersonId,relationshipType,displayName:person&&typeof person.displayName==='string'?name(person.displayName):'Guardian requires review',eligible,approved,requiresReview:approved&&(!eligible||grant?.relationshipVersion!==version)});
 }
 return {approvals};
}

/** SMS-06C — family-safe monthly attendance, independently authorized per read. */
export async function readSchoolParentAttendance(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,input:SchoolProfileScope&{month:string},today:string){
 const {child,asOf}=await readSchoolParentChild(tx,authority,uid,input,today);
 const year=await readYear(tx,input.organisationId,input.yearId);
 const month=input.month;
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||month<child.admissionDate.slice(0,7)||month>asOf.slice(0,7))throw new SisError('invalid-argument');
 const r=await monthlyAttendanceMarks(tx,input,year,child.admissionDate,asOf);
 return {organisationId:child.organisationId,yearId:child.yearId,learnerPersonId:child.learnerPersonId,month,asOf,present:r.present,absent:r.absent,recordedDays:r.recordedDays,days:r.days.map(d=>({day:d.day,status:d.status}))};
}

/** SMS-06D — financial records projected only after a current guardian grant. */
async function parentFeeContext(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,scope:SchoolProfileScope,today:string){
 const profile=await readSchoolParentChild(tx,authority,uid,scope,today);
 const year=await readYear(tx,scope.organisationId,scope.yearId);
 const assessment=feeAssessmentFrom(await tx.get(feeAccountPath(scope)),scope,year);
 if(assessment)state(assessment.admissionNumber===profile.child.admissionNumber);
 return {profile,assessment,year};
}
function parentPaymentSummary(payment:Extract<FeeLedgerEntry,{kind:'payment'}>,entries:FeeLedgerEntry[]){
 const reversed=entries.find(e=>e.kind==='reversal'&&e.originalOperationId===payment.operationId);
 const refundedPaise=entries.reduce((sum,e)=>sum+(e.kind==='refund'&&e.originalOperationId===payment.operationId?e.amountPaise:0),0);
 return {operationId:payment.operationId,receiptNumber:payment.receiptNumber,receivedDate:payment.entryDate,amountPaise:payment.amountPaise,status:reversed?'void' as const:'recorded' as const,refundedPaise,netRetainedPaise:reversed?0:payment.amountPaise-refundedPaise};
}
export async function readSchoolParentFees(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,scope:SchoolProfileScope,today:string){
 const {profile,assessment,year}=await parentFeeContext(tx,authority,uid,scope,today);
 const identity={...feeIdentity(scope),asOf:profile.asOf,currency:'INR' as const};
 if(!assessment)return {...identity,statement:null};
 const l=await ledgerFor(tx,scope,assessment,year,profile.asOf);
 return {...identity,statement:{
 totalPaise:assessment.totalPaise,historicalPaidPaise:l.historicalPaidPaise,historicalConcessionPaise:l.historicalConcessionPaise,paidPaise:l.paidPaise,concessionPaise:l.concessionPaise,grossValidCollectionsPaise:l.grossValidCollectionsPaise,refundedPaise:l.refundedPaise,balancePaise:l.balancePaise,overduePaise:l.overduePaise,
 items:l.items.map(i=>({itemId:i.itemId,label:i.label,dueDate:i.dueDate,amountPaise:i.amountPaise,historicalPaidPaise:i.historicalPaidPaise,historicalConcessionPaise:i.historicalConcessionPaise,paidPaise:i.paidPaise,concessionPaise:i.concessionPaise,balancePaise:i.balancePaise})),
 payments:l.entries.flatMap(e=>e.kind==='payment'?[parentPaymentSummary(e,l.entries)]:[]).reverse()
 }};
}
export async function readSchoolParentReceipt(tx:SisReadTransaction,authority:SchoolParentAuthority,uid:string,input:SchoolProfileScope&{operationId:string},today:string){
 const {profile,assessment,year}=await parentFeeContext(tx,authority,uid,input,today);
 if(!assessment)throw new SisError('not-found');
 const l=await ledgerFor(tx,input,assessment,year,profile.asOf);
 const payment=l.entries.find(e=>e.operationId===code(input.operationId));
 if(payment?.kind!=='payment')throw new SisError('not-found');
 const receipt=await tx.get(receiptPath(input.organisationId,payment.receiptNumber));
 state(matches(receipt,{schemaVersion:1,...feeIdentity(input),operationId:payment.operationId,receiptNumber:payment.receiptNumber,admissionNumber:assessment.admissionNumber,currency:'INR',itemId:payment.itemId,amountPaise:payment.amountPaise,receivedDate:payment.entryDate})&&sameFeeAllocations(receipt.allocations,payment.allocations));
 const paymentSummary=parentPaymentSummary(payment,l.entries);
 return {...feeIdentity(input),asOf:profile.asOf,currency:'INR' as const,schoolName:profile.schoolName,academicYearLabel:profile.academicYearLabel,studentName:profile.child.displayName,admissionNumber:profile.child.admissionNumber,payment:paymentSummary,method:payment.method,allocations:entryAllocations(payment).map(a=>({label:assessment.items.find(i=>i.itemId===a.itemId)!.label,amountPaise:a.amountPaise}))};
}

