/** Server-only transactional commands. Caller authority comes from canonical identity records. */
export type RecordData = Record<string, unknown>;
export interface CentreTransaction {
  get(path: string): Promise<RecordData | null>;
  create(path: string, data: RecordData): void;
  update(path: string, data: RecordData): void;
  timestamp(): unknown;
}
export interface IdentityKeys {
  auth(uid: string): string;
  role(personId: string, role: 'admin' | 'schoolAdmin', organisationId?: string): string;
  membership(personId: string, organisationId: string): string;
}
export class CentreError extends Error {
  readonly code: 'invalid-argument' | 'permission-denied' | 'failed-precondition' | 'already-exists';
  constructor(code: CentreError['code']) {
    super(code);
    this.code = code;
    this.name = 'CentreError';
  }
}
function id(value: unknown): string {
  if (typeof value !== 'string' || !value.length || value.length > 128 || value !== value.trim() || value.includes('/') || value === '.' || value === '..') throw new CentreError('invalid-argument');
  return value;
}
function valid(data: RecordData | null, expected: RecordData): boolean {
  return data !== null && Object.entries(expected).every(([key, value]) => data[key] === value);
}
function deny(): never { throw new CentreError('permission-denied'); }
function requireState(condition: boolean): asserts condition {
  if (!condition) throw new CentreError('failed-precondition');
}
async function activePerson(tx: CentreTransaction, keys: IdentityKeys, uid: string): Promise<string> {
  const authId = keys.auth(id(uid));
  const auth = await tx.get(`authIdentities/${authId}`);
  if (!auth || !valid(auth, {schemaVersion: 1, authIdentityId: authId, provider: 'firebase', providerSubject: uid, status: 'active'})) return deny();
  const personId = id(auth.personId);
  const person = await tx.get(`people/${personId}`);
  if (!valid(person, {schemaVersion: 1, personId, kind: 'adult', status: 'active'})) return deny();
  return personId;
}
async function isAdmin(tx: CentreTransaction, keys: IdentityKeys, personId: string): Promise<boolean> {
  const roleId = keys.role(personId, 'admin');
  return valid(await tx.get(`roleAssignments/${roleId}`), {schemaVersion: 1, roleAssignmentId: roleId, personId, role: 'admin', scopeType: 'global', scopeId: null, status: 'active'});
}
export async function requireAdmin(tx: CentreTransaction, keys: IdentityKeys, uid: string): Promise<string> {
  const actor = await activePerson(tx, keys, uid);
  if (!await isAdmin(tx, keys, actor)) return deny();
  return actor;
}
function centreId(code: unknown): string {
  if (typeof code !== 'string' || !/^[A-Z0-9][A-Z0-9-]{1,31}$/.test(code)) throw new CentreError('invalid-argument');
  return `owned-school-${code.toLowerCase()}`;
}
function audit(tx: CentreTransaction, actor: string): RecordData {
  const now = tx.timestamp();
  return {schemaVersion: 1, createdAt: now, updatedAt: now, createdBy: actor, updatedBy: actor};
}
export interface OwnedCentreSummary { organisationId: string; name: string; centreCode: string; status: 'active' | 'paused' | 'archived'; operatingModel: 'owned' }
async function readCentre(tx: CentreTransaction, organisationId: string, allowInactive = false): Promise<OwnedCentreSummary> {
  id(organisationId);
  const config = await tx.get(`ownedSchoolCentres/${organisationId}`);
  const organisation = await tx.get(`organisations/${organisationId}`);
  const legacy = await tx.get(`schools/${organisationId}`);
  if (!config || !organisation || legacy !== null ||
      !valid(config, {schemaVersion: 1, organisationId, operatingModel: 'owned'}) ||
      !valid(organisation, {schemaVersion: 1, organisationId, type: 'school'}) ||
      (organisation.status !== 'active' && (!allowInactive || (organisation.status !== 'paused' && organisation.status !== 'archived'))) ||
      typeof organisation.name !== 'string' || !organisation.name.trim() ||
      typeof config.centreCode !== 'string' || centreId(config.centreCode) !== organisationId) return deny();
  return {organisationId, name: organisation.name, centreCode: config.centreCode, status: organisation.status as OwnedCentreSummary['status'], operatingModel: 'owned'};
}
function headPaths(keys: IdentityKeys, personId: string, organisationId: string) {
  const roleAssignmentId = keys.role(personId, 'schoolAdmin', organisationId);
  const organisationMembershipId = keys.membership(personId, organisationId);
  return {
    rolePath: `roleAssignments/${roleAssignmentId}`,
    membershipPath: `organisationMemberships/${organisationMembershipId}`,
    roleFields: {schemaVersion: 1, roleAssignmentId, personId, role: 'schoolAdmin', scopeType: 'organisation', scopeId: organisationId},
    membershipFields: {schemaVersion: 1, organisationMembershipId, personId, organisationId, role: 'schoolAdmin'},
  };
}
/** Create only a new organisation; never convert or link a partner-school record. */
export async function createOwnedCentre(tx: CentreTransaction, keys: IdentityKeys, callerUid: string, input: {centreCode: unknown; name: unknown}): Promise<OwnedCentreSummary> {
  const actor = await requireAdmin(tx, keys, callerUid);
  const organisationId = centreId(input.centreCode);
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 160) throw new CentreError('invalid-argument');
  const name = input.name.trim();
  const code = input.centreCode as string;
  const orgPath = `organisations/${organisationId}`;
  const configPath = `ownedSchoolCentres/${organisationId}`;
  const existing = await Promise.all([tx.get(orgPath), tx.get(configPath), tx.get(`schools/${organisationId}`)]);
  if (existing.some(item => item !== null)) throw new CentreError('already-exists');
  const fields = audit(tx, actor);
  tx.create(orgPath, {...fields, organisationId, type: 'school', name, status: 'active', countryCode: 'IN'});
  tx.create(configPath, {...fields, organisationId, centreCode: code, operatingModel: 'owned', timeZone: 'Asia/Kolkata'});
  return {organisationId, name, centreCode: code, status: 'active', operatingModel: 'owned'};
}
/** Grant or revoke a school-scoped role AND membership; never change global roles or create auth accounts. */
export async function setCentreHead(tx: CentreTransaction, keys: IdentityKeys, callerUid: string, input: {organisationId: string; targetUid: string; active: boolean}): Promise<{changed: boolean}> {
  const actor = await requireAdmin(tx, keys, callerUid);
  if (typeof input.active !== 'boolean') throw new CentreError('invalid-argument');
  await readCentre(tx, input.organisationId, !input.active);
  // Grant requires an active existing adult identity. Revocation may target a disabled account.
  const targetUid = id(input.targetUid);
  const targetAuthId = keys.auth(targetUid);
  const targetAuth = await tx.get(`authIdentities/${targetAuthId}`);
  requireState(targetAuth !== null && valid(targetAuth, {schemaVersion: 1, authIdentityId: targetAuthId, provider: 'firebase', providerSubject: targetUid}));
  const personId = id(targetAuth.personId);
  if (input.active) requireState(await activePerson(tx, keys, targetUid) === personId);
  const paths = headPaths(keys, personId, input.organisationId);
  const role = await tx.get(paths.rolePath);
  const membership = await tx.get(paths.membershipPath);
  requireState(role === null || valid(role, paths.roleFields));
  requireState(membership === null || valid(membership, paths.membershipFields));
  const status = input.active ? 'active' : 'inactive';
  if (!input.active && role === null && membership === null) return {changed: false};
  if (role?.status === status && membership?.status === status) return {changed: false};
  const fields = audit(tx, actor);
  const update = {status, updatedAt: fields.updatedAt, updatedBy: actor};
  if (role) tx.update(paths.rolePath, update);
  else tx.create(paths.rolePath, {...fields, ...paths.roleFields, status});
  if (membership) tx.update(paths.membershipPath, update);
  else tx.create(paths.membershipPath, {...fields, ...paths.membershipFields, status, isPrimary: false});
  return {changed: true};
}
/** Read current role and membership in the same transaction as the protected resource. */
export async function getOwnedCentre(tx: CentreTransaction, keys: IdentityKeys, callerUid: string, organisationId: string): Promise<OwnedCentreSummary> {
  const actor = await activePerson(tx, keys, callerUid);
  const centre = await readCentre(tx, organisationId);
  if (await isAdmin(tx, keys, actor)) return centre;
  const paths = headPaths(keys, actor, organisationId);
  const role = await tx.get(paths.rolePath);
  const membership = await tx.get(paths.membershipPath);
  if (!valid(role, {...paths.roleFields, status: 'active'}) || !valid(membership, {...paths.membershipFields, status: 'active'})) return deny();
  return centre;
}

/** Bounded discovery. Queries are server-constructed, never accepted from the browser. */
export interface CentreDirectoryTransaction extends CentreTransaction {
  listCentreIds(limit: number): Promise<string[]>;
  listPersonMemberships(personId: string, limit: number): Promise<Array<{id: string; data: RecordData}>>;
}
export type CentreDirectoryMode = 'admin' | 'head';
const DIRECTORY_LIMIT = 50;
export async function listOwnedCentres(tx: CentreDirectoryTransaction, keys: IdentityKeys, callerUid: string, mode: CentreDirectoryMode): Promise<OwnedCentreSummary[]> {
  const actor = await activePerson(tx, keys, callerUid);
  if (mode === 'admin') {
    if (!await isAdmin(tx, keys, actor)) return deny();
    const ids = await tx.listCentreIds(DIRECTORY_LIMIT + 1);
    requireState(ids.length <= DIRECTORY_LIMIT);
    // Central admin can inspect paused/archived centres. Any corrupt designation fails closed.
    return Promise.all(ids.map(organisationId => readCentre(tx, organisationId, true)));
  }
  if (mode !== 'head') throw new CentreError('invalid-argument');
  const memberships = await tx.listPersonMemberships(actor, DIRECTORY_LIMIT + 1);
  requireState(memberships.length <= DIRECTORY_LIMIT);
  const results: OwnedCentreSummary[] = [];
  for (const entry of memberships) {
    const m = entry.data;
    if (m.personId !== actor || m.role !== 'schoolAdmin' || m.status !== 'active') continue;
    const organisationId = id(m.organisationId);
    const paths = headPaths(keys, actor, organisationId);
    if (entry.id !== paths.membershipFields.organisationMembershipId || !valid(m, {...paths.membershipFields, status: 'active'})) continue;
    // Partnership memberships never create or imply owned-centre access.
    if (!await tx.get(`ownedSchoolCentres/${organisationId}`)) continue;
    const role = await tx.get(paths.rolePath);
    if (!valid(role, {...paths.roleFields, status: 'active'})) continue;
    try {
      results.push(await readCentre(tx, organisationId));
    } catch (error) {
      if (!(error instanceof CentreError) || error.code !== 'permission-denied') throw error;
    }
  }
  return results;
}
