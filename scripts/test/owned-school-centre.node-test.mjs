import test from 'node:test';
import assert from 'node:assert/strict';
import { createOwnedCentre, setCentreHead, getOwnedCentre, listOwnedCentres } from '../../functions/src/schoolOS/ownedSchool/centreFoundation.ts';

const keys = {
  auth: uid => `auth_${uid}`,
  role: (person, role, org) => `role_${person}_${role}_${org ?? 'global'}`,
  membership: (person, org) => `member_${person}_${org}`,
};
const oid = 'owned-school-ts01';
const rolePath = person => `roleAssignments/${keys.role(person, 'schoolAdmin', oid)}`;
const memPath = person => `organisationMemberships/${keys.membership(person, oid)}`;
const denied = {code: 'permission-denied'};
function fixture() {
  const data = new Map();
  const person = (uid, pid, status = 'active') => {
    data.set(`authIdentities/${keys.auth(uid)}`, {schemaVersion: 1, authIdentityId: keys.auth(uid), provider: 'firebase', providerSubject: uid, status: 'active', personId: pid});
    data.set(`people/${pid}`, {schemaVersion: 1, personId: pid, kind: 'adult', status});
  };
  person('adminUid', 'adminPerson'); person('headUid', 'headPerson'); person('otherUid', 'otherPerson');
  const adminRole = `roleAssignments/${keys.role('adminPerson', 'admin')}`;
  data.set(adminRole, {schemaVersion: 1, roleAssignmentId: keys.role('adminPerson', 'admin'), personId: 'adminPerson', role: 'admin', scopeType: 'global', scopeId: null, status: 'active'});
  // Transaction double enforces all reads before writes and commits only on success.
  const run = async fn => {
    const draft = new Map(structuredClone([...data]));
    let written = false;
    const tx = {
      get: async path => { assert.equal(written, false, 'read after write'); return draft.get(path) ?? null; },
      listCentreIds: async limit => [...draft.keys()].filter(k=>k.startsWith('ownedSchoolCentres/')).slice(0,limit).map(k=>k.split('/')[1]),
      listPersonMemberships: async (personId,limit) => [...draft].filter(([k,v])=>k.startsWith('organisationMemberships/') && v.personId===personId).slice(0,limit).map(([k,v])=>({id:k.split('/')[1],data:v})),
      create: (path, value) => { written = true; assert(!draft.has(path)); draft.set(path, value); },
      update: (path, value) => { written = true; assert(draft.has(path)); draft.set(path, {...draft.get(path), ...value}); },
      timestamp: () => 'server-time',
    };
    const result = await fn(tx); data.clear(); for (const [k,v] of draft) data.set(k,v); return result;
  };
  const create = (uid = 'adminUid', code = 'TS01') => run(tx => createOwnedCentre(tx, keys, uid, {centreCode: code, name: 'Tiny Steps School'}));
  const grant = (active = true, caller = 'adminUid', targetUid = 'headUid', organisationId = oid) => run(tx => setCentreHead(tx, keys, caller, {organisationId, targetUid, active}));
  const read = (uid = 'headUid', org = oid) => run(tx => getOwnedCentre(tx, keys, uid, org));
  return {data, create, grant, read, adminRole, list: (uid,mode) => run(tx=>listOwnedCentres(tx,keys,uid,mode))};
}
test('creates one canonical organisation and private owned-centre configuration, never a partnership record', async () => {
  const f = fixture(); const centre = await f.create(); assert.equal(centre.organisationId, oid);
  assert.equal(f.data.get(`organisations/${oid}`).type, 'school');
  assert.equal(f.data.get(`ownedSchoolCentres/${oid}`).operatingModel, 'owned');
  assert(!f.data.has(`schools/${oid}`));
  assert.equal((await f.read('adminUid')).name, 'Tiny Steps School');
});
test('duplicate and legacy collisions stop without overwriting records', async () => {
  const f = fixture(); f.data.set(`schools/${oid}`, {name: 'Partner'});
  await assert.rejects(f.create(), {code: 'already-exists'}); assert(!f.data.has(`organisations/${oid}`));
  f.data.delete(`schools/${oid}`); await f.create(); await assert.rejects(f.create(), {code: 'already-exists'});
});
test('non-admin cannot provision or grant; revoked canonical admin cannot rely on stale claims', async () => {
  const f = fixture(); await assert.rejects(f.create('headUid'), denied); await f.create();
  await assert.rejects(f.grant(true, 'headUid'), denied);
  f.data.set(f.adminRole, {...f.data.get(f.adminRole), status: 'inactive'});
  await assert.rejects(f.grant(), denied); await assert.rejects(f.read('adminUid'), denied);
});
test('grant and revoke are idempotent, scoped, and require both role and membership', async () => {
  const f = fixture(); await f.create(); await assert.rejects(f.read(), denied);
  assert.deepEqual(await f.grant(), {changed: true}); assert.deepEqual(await f.grant(), {changed: false});
  assert.equal((await f.read()).organisationId, oid);
  assert.equal(f.data.get(rolePath('headPerson')).scopeType, 'organisation');
  assert(!f.data.has(`roleAssignments/${keys.role('headPerson','schoolAdmin')}`));
  f.data.set(memPath('headPerson'), {...f.data.get(memPath('headPerson')), status: 'inactive'});
  await assert.rejects(f.read(), denied); await f.grant();
  assert.deepEqual(await f.grant(false), {changed: true}); await assert.rejects(f.read(), denied);
  assert.deepEqual(await f.grant(false), {changed: false});
});
test('unassigned actors, other centres and partner aliases are denied', async () => {
  const f = fixture(); await f.create(); await f.create('adminUid','TS02'); await f.grant();
  await assert.rejects(f.read('otherUid'), denied); await assert.rejects(f.read('headUid','owned-school-ts02'), denied);
  f.data.set(`schools/${oid}`, {name:'Partner'}); await assert.rejects(f.read('adminUid'), denied);
});
test('account suspension and disabled identity deny even with previously active role and membership', async () => {
  const f = fixture(); await f.create(); await f.grant();
  f.data.set('people/headPerson', {...f.data.get('people/headPerson'), status:'suspended'}); await assert.rejects(f.read(), denied);
  f.data.set('people/headPerson', {...f.data.get('people/headPerson'), status:'active'});
  f.data.set('authIdentities/auth_headUid', {...f.data.get('authIdentities/auth_headUid'), status:'disabled'}); await assert.rejects(f.read(), denied);
  await assert.rejects(f.grant(), denied); assert.deepEqual(await f.grant(false), {changed:true});
});
test('paused centre denies access and new grants, but permits central revocation', async () => {
  const f = fixture(); await f.create(); await f.grant();
  f.data.set(`organisations/${oid}`, {...f.data.get(`organisations/${oid}`), status:'paused'});
  await assert.rejects(f.read(), denied); await assert.rejects(f.grant(), denied);
  assert.deepEqual(await f.grant(false), {changed:true});
});
test('mismatched canonical grant fields fail closed without overwriting unrelated record', async () => {
  const f = fixture(); await f.create(); await f.grant();
  f.data.set(rolePath('headPerson'), {...f.data.get(rolePath('headPerson')), personId:'otherPerson'});
  await assert.rejects(f.read(), denied); await assert.rejects(f.grant(), {code:'failed-precondition'});
  assert.equal(f.data.get(rolePath('headPerson')).personId,'otherPerson');
});
test('malformed centre codes and slash-containing identifiers do not reach provisioning', async () => {
  const f = fixture(); await assert.rejects(f.create('adminUid','A/B'), {code:'invalid-argument'});
  await assert.rejects(f.read('adminUid','../invalid'), {code:'invalid-argument'});
  await assert.rejects(f.read('bad/uid'), {code:'invalid-argument'});
});


test('admin directory is bounded, authoritative and includes inactive centres', async () => {
  const f = fixture(); await f.create(); await f.create('adminUid','TS02');
  f.data.set(`organisations/${oid}`, {...f.data.get(`organisations/${oid}`),status:'paused'});
  const rows=await f.list('adminUid','admin'); assert.equal(rows.length,2); assert.equal(rows.find(r=>r.organisationId===oid).status,'paused');
  await assert.rejects(f.list('headUid','admin'),denied);
  f.data.set(f.adminRole,{...f.data.get(f.adminRole),status:'inactive'});
  await assert.rejects(f.list('adminUid','admin'),denied);
});
test('head directory uses only current matching membership and role; excludes partner and other centres', async()=>{
  const f=fixture(); await f.create(); await f.create('adminUid','TS02'); await f.grant();
  const partner='partner-id'; const mid=keys.membership('headPerson',partner);
  f.data.set(`organisationMemberships/${mid}`,{schemaVersion:1,organisationMembershipId:mid,personId:'headPerson',organisationId:partner,role:'schoolAdmin',status:'active'});
  assert.deepEqual((await f.list('headUid','head')).map(r=>r.organisationId),[oid]);
  assert.deepEqual(await f.list('otherUid','head'),[]);
  f.data.set(rolePath('headPerson'),{...f.data.get(rolePath('headPerson')),status:'inactive'});
  assert.deepEqual(await f.list('headUid','head'),[]);
  await f.grant(); f.data.set(`organisations/${oid}`,{...f.data.get(`organisations/${oid}`),status:'archived'});
  assert.deepEqual(await f.list('headUid','head'),[]);
});
test('head directory denies inactive canonical account, malformed grant, and excessive membership scope', async()=>{
  const f=fixture(); await f.create(); await f.grant();
  f.data.set(memPath('headPerson'),{...f.data.get(memPath('headPerson')),organisationMembershipId:'wrong'});
  assert.deepEqual(await f.list('headUid','head'),[]);
  for(let i=0;i<51;i++) f.data.set(`organisationMemberships/fake${i}`,{personId:'headPerson'});
  await assert.rejects(f.list('headUid','head'),{code:'failed-precondition'});
  f.data.set('people/headPerson',{...f.data.get('people/headPerson'),status:'suspended'});
  await assert.rejects(f.list('headUid','head'),denied);
});
test('admin directory fails closed on invalid classification and over-limit records',async()=>{
  const f=fixture(); await f.create(); f.data.set(`schools/${oid}`,{name:'collision'});
  await assert.rejects(f.list('adminUid','admin'),denied); f.data.delete(`schools/${oid}`);
  for(let i=0;i<51;i++) f.data.set(`ownedSchoolCentres/fake${i}`,{});
  await assert.rejects(f.list('adminUid','admin'),{code:'failed-precondition'});
});
