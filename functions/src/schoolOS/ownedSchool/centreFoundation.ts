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
export function resolvePublicOwnedCentre(tx:CentreTransaction,organisationId:string){return readCentre(tx,organisationId);}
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

export interface StaffKeys extends IdentityKeys {
 teacherRole(personId:string,organisationId:string):string;
 teacherMembership(personId:string,organisationId:string):string;
}
export interface StaffTransaction extends CentreTransaction {
 listChildren(path:string,limit:number):Promise<Array<{id:string;data:RecordData}>>;
}
function staffId(v:unknown):string{
 if(typeof v!=='string'||!v||v.length>128||v!==v.trim()||v==='.'||v==='..'||/[\/\u0000-\u001f\u007f]/.test(v))throw new CentreError('invalid-argument');
 return v;
}
function code(v:unknown):string{
 if(typeof v!=='string'||!/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(v))throw new CentreError('invalid-argument');
 return v;
}
function staffValid(d:RecordData|null,fields:RecordData):d is RecordData{return d!==null&&Object.entries(fields).every(([k,v])=>d[k]===v);}
function state(ok:boolean):asserts ok{if(!ok)throw new CentreError('failed-precondition');}
function root(o:string){return 'ownedSchoolCentres/'+staffId(o);}
function markerPath(o:string,p:string){return root(o)+'/teacherAccess/'+staffId(p);}
function rolePaths(keys:StaffKeys,o:string,p:string){
 const roleAssignmentId=staffId(keys.teacherRole(p,o)),organisationMembershipId=staffId(keys.teacherMembership(p,o));
 return {rolePath:'roleAssignments/'+roleAssignmentId,memberPath:'organisationMemberships/'+organisationMembershipId,
 roleFields:{schemaVersion:1,roleAssignmentId,personId:p,role:'teacher',scopeType:'organisation',scopeId:o},
 memberFields:{schemaVersion:1,organisationMembershipId,personId:p,organisationId:o,role:'teacher'}};
}
async function readStaff(tx:CentreTransaction,keys:StaffKeys,o:string,p:string){
 const paths=rolePaths(keys,o,p);
 const [marker,role,member]=await Promise.all([tx.get(markerPath(o,p)),tx.get(paths.rolePath),tx.get(paths.memberPath)]);
 if(!marker){state(role===null&&member===null);return null;}
 state(staffValid(marker,{schemaVersion:1,organisationId:o,personId:p}));
 const generation=marker.generation;
 state(typeof generation==='number'&&Number.isSafeInteger(generation)&&generation>=1&&generation<Number.MAX_SAFE_INTEGER);
 state(staffValid(role,paths.roleFields)&&staffValid(member,paths.memberFields));
 state((role.status==='active'||role.status==='inactive')&&member.status===role.status);
 return {paths,role,member,generation:generation as number,active:role.status==='active'};
}
async function activeStaff(tx:CentreTransaction,keys:StaffKeys,o:string,p:string){
 const staff=await readStaff(tx,keys,o,p);
 if(!staff?.active)throw new CentreError('permission-denied');
 const person=await tx.get('people/'+staffId(p));
 if(!staffValid(person,{schemaVersion:1,personId:p,kind:'adult',status:'active'}))throw new CentreError('permission-denied');
 return staff;
}
export async function setSchoolTeacher(tx:CentreTransaction,keys:StaffKeys,uid:string,input:{organisationId:string;targetUid:string;active:boolean}){
 const actor=await requireAdmin(tx,keys,uid);
 const {organisationId:o,targetUid}=input;
 if(typeof input.active!=='boolean')throw new CentreError('invalid-argument');
 await readCentre(tx,o,!input.active);
 const authId=keys.auth(staffId(targetUid));
 const auth=await tx.get('authIdentities/'+staffId(authId));
 state(staffValid(auth,{schemaVersion:1,authIdentityId:authId,provider:'firebase',providerSubject:targetUid}));
 const p=staffId(auth.personId);
 if(input.active)state(await activePerson(tx,keys,targetUid)===p);
 const old=await readStaff(tx,keys,o,p);
 if(!old&&!input.active)return {changed:false};
 if(old?.active===input.active)return {changed:false};
 const paths=rolePaths(keys,o,p),fields=audit(tx,actor),status=input.active?'active':'inactive';
 const generation=old?old.generation+(input.active?1:0):1;
 state(Number.isSafeInteger(generation)&&generation<Number.MAX_SAFE_INTEGER);
 if(!old){
  tx.create(paths.rolePath,{...fields,...paths.roleFields,status});
  tx.create(paths.memberPath,{...fields,...paths.memberFields,status,isPrimary:false});
  tx.create(markerPath(o,p),{...fields,organisationId:o,personId:p,generation});
 }else{
  const update={status,updatedAt:fields.updatedAt,updatedBy:actor};
  tx.update(paths.rolePath,update);tx.update(paths.memberPath,update);
  tx.update(markerPath(o,p),{generation,updatedAt:fields.updatedAt,updatedBy:actor});
 }
 return {changed:true};
}
function classroomPath(o:string,y:string,s:string){return root(o)+'/academicYears/'+code(y)+'/sections/'+code(s);}
async function readClassroom(tx:CentreTransaction,o:string,y:string,s:string,writable:boolean){
 const year=await tx.get(root(o)+'/academicYears/'+code(y));
 state(staffValid(year,{schemaVersion:1,organisationId:o,yearId:y})&&(year.status==='open'||year.status==='closed'));
 if(writable)state(year.status==='open');
 const section=await tx.get(classroomPath(o,y,s));
 state(staffValid(section,{schemaVersion:1,organisationId:o,yearId:y,sectionId:s,status:'active'}));
 return {year,section};
}
export type ClassroomScope={organisationId:string;yearId:string;sectionId:string};
function classroomAssignmentPath(scope:ClassroomScope,p:string){return classroomPath(scope.organisationId,scope.yearId,scope.sectionId)+'/classroomTeachers/'+staffId(p);}
export async function setClassroomTeacher(tx:CentreTransaction,keys:StaffKeys,uid:string,input:ClassroomScope&{teacherPersonId:string;active:boolean}){
 const {organisationId:o,yearId:y,sectionId:s,teacherPersonId:p}=input;
 await getOwnedCentre(tx,keys,uid,o);
 const actor=await activePerson(tx,keys,uid);
 if(typeof input.active!=='boolean')throw new CentreError('invalid-argument');
 await readClassroom(tx,o,y,s,true);
 const staff=input.active?await activeStaff(tx,keys,o,staffId(p)):await readStaff(tx,keys,o,staffId(p));
 state(staff!==null);
 const path=classroomAssignmentPath(input,p),old=await tx.get(path);
 const expected={schemaVersion:1,organisationId:o,yearId:y,sectionId:s,teacherPersonId:p};
 state(old===null||(staffValid(old,expected)&&(old.status==='active'||old.status==='inactive')&&typeof old.generation==='number'&&Number.isSafeInteger(old.generation)&&old.generation>=1&&old.generation<=staff.generation));
 if(!old&&!input.active)return {changed:false};
 const status=input.active?'active':'inactive';
 if(old?.status===status&&(!input.active||old.generation===staff.generation))return {changed:false};
 const fields=audit(tx,actor);
 if(old)tx.update(path,{status,generation:staff.generation,updatedAt:fields.updatedAt,updatedBy:actor});
 else tx.create(path,{...fields,...expected,status,generation:staff.generation});
 return {changed:true};
}
/** Administrative directory: only school-specific staff markers, never global user enumeration. */
export async function listSchoolTeachers(tx:StaffTransaction,keys:StaffKeys,uid:string,scope:ClassroomScope){
 const {organisationId:o,yearId:y,sectionId:s}=scope;
 await getOwnedCentre(tx,keys,uid,o);
 const {year}=await readClassroom(tx,o,y,s,false);
 const [markers,assignments]=await Promise.all([tx.listChildren(root(o)+'/teacherAccess',101),tx.listChildren(classroomPath(o,y,s)+'/classroomTeachers',101)]);
 state(markers.length<=100&&assignments.length<=100);
 const assigned=new Map(assignments.map(row=>[row.id,row.data]));
 const teachers=await Promise.all(markers.map(async({id:p,data:marker})=>{
  staffId(p);state(staffValid(marker,{schemaVersion:1,organisationId:o,personId:p}));
  const staff=await readStaff(tx,keys,o,p);state(staff!==null);
  const person=await tx.get('people/'+p);
  state(staffValid(person,{schemaVersion:1,personId:p,kind:'adult'}));
  state(typeof person.displayName==='string'&&person.displayName.trim().length>0&&person.displayName.length<=160);
  const row=assigned.get(p);
  state(!row||(staffValid(row,{schemaVersion:1,organisationId:o,yearId:y,sectionId:s,teacherPersonId:p})&&(row.status==='active'||row.status==='inactive')&&typeof row.generation==='number'&&Number.isSafeInteger(row.generation)&&row.generation>=1&&row.generation<=staff.generation));
  const active=staff.active&&person.status==='active';
  return {personId:p,displayName:person.displayName.trim(),active,assigned:active&&row?.status==='active'&&row.generation===staff.generation};
 }));
 state(assignments.every(row=>teachers.some(t=>t.personId===row.id)));
 return {organisationId:o,yearId:y,sectionId:s,yearOpen:year.status==='open',teachers:teachers.sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.personId.localeCompare(b.personId))};
}
/** Future teacher roster/attendance handlers must call this within the resource transaction. */
export async function requireClassroomTeacher(tx:CentreTransaction,keys:StaffKeys,uid:string,scope:ClassroomScope){
 const p=await activePerson(tx,keys,uid);
 await readCentre(tx,scope.organisationId);
 const staff=await activeStaff(tx,keys,scope.organisationId,p);
 await readClassroom(tx,scope.organisationId,scope.yearId,scope.sectionId,true);
 const assignment=await tx.get(classroomAssignmentPath(scope,p));
 if(!staffValid(assignment,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,sectionId:scope.sectionId,teacherPersonId:p,status:'active',generation:staff.generation}))throw new CentreError('permission-denied');
 return p;
}

/** Teacher discovery uses current canonical membership, not the legacy global role. */
export async function listTeacherCentres(tx:CentreDirectoryTransaction,keys:StaffKeys,uid:string):Promise<OwnedCentreSummary[]>{
 const p=await activePerson(tx,keys,uid);
 const memberships=await tx.listPersonMemberships(p,51);
 state(memberships.length<=50);
 const results:OwnedCentreSummary[]=[];
 for(const {id,data} of memberships){
  if(data.personId!==p||data.role!=='teacher'||data.status!=='active')continue;
  const o=staffId(data.organisationId),paths=rolePaths(keys,o,p);
  if(id!==paths.memberFields.organisationMembershipId||!staffValid(data,{...paths.memberFields,status:'active'}))continue;
  if(!await tx.get(root(o)))continue;
  try{
   const centre=await readCentre(tx,o);
   await activeStaff(tx,keys,o,p);
   results.push(centre);
  }catch(error){if(!(error instanceof CentreError)||error.code!=='permission-denied')throw error;}
 }
 return results.sort((a,b)=>a.name.localeCompare(b.name)||a.organisationId.localeCompare(b.organisationId));
}
export async function requireSchoolTeacher(tx:CentreTransaction,keys:StaffKeys,uid:string,organisationId:string){
 const p=await activePerson(tx,keys,uid);
 await readCentre(tx,organisationId);
 await activeStaff(tx,keys,organisationId,p);
 return p;
}
export async function hasCurrentClassroomAssignment(tx:CentreTransaction,keys:StaffKeys,p:string,scope:ClassroomScope):Promise<boolean>{
 const staff=await activeStaff(tx,keys,scope.organisationId,p);
 const row=await tx.get(classroomAssignmentPath(scope,p));
 if(!row)return false;
 state(staffValid(row,{schemaVersion:1,organisationId:scope.organisationId,yearId:scope.yearId,sectionId:scope.sectionId,teacherPersonId:p}));
 state((row.status==='active'||row.status==='inactive')&&typeof row.generation==='number'&&Number.isSafeInteger(row.generation)&&row.generation>=1&&row.generation<=staff.generation);
 return row.status==='active'&&row.generation===staff.generation;
}
