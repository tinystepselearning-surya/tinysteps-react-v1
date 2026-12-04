// Explicit emulator-only integration test. Requires functions build output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const projectId = 'demo-tinysteps-owned-school';
const host = process.env.FIRESTORE_EMULATOR_HOST ?? '';
if (!/^(127\.0\.0\.1|localhost):[0-9]+$/.test(host)) {
  throw new Error('An explicit local Firestore emulator is required; production access is forbidden.');
}
const require = createRequire(new URL('../../functions/package.json', import.meta.url));
const admin = require('firebase-admin');
const { ownedCentreService } = require('./lib/schoolOS/ownedSchool/centreFirestore.js');
const { refreshAuthAccessReadModelStrict } = require('./lib/schoolOS/identity/authAccessReadModelMaintenance.js');
const { buildAuthIdentityId, buildRoleAssignmentId, buildOrganisationMembershipId } = require('./lib/schoolOS/identity/idStrategy.js');

test('real Firestore transaction: create, grant, revoke, and deny cross-centre reads', async () => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const app = admin.initializeApp({projectId}, `sms-${suffix}`);
  const db = app.firestore();
  const service = ownedCentreService(db);
  const adminUid = `admin-${suffix}`, headUid = `head-${suffix}`;
  const adminId = `person-admin-${suffix}`, headId = `person-head-${suffix}`;
  try {
    const batch = db.batch();
    const audit = {schemaVersion: 1, createdAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp(), createdBy: 'emulator', updatedBy: 'emulator'};
    for (const [uid, personId] of [[adminUid, adminId], [headUid, headId]]) {
      const authIdentityId = buildAuthIdentityId('firebase', uid);
      batch.create(db.doc(`authIdentities/${authIdentityId}`), {...audit, authIdentityId, personId, provider:'firebase', providerSubject:uid, status:'active'});
      batch.create(db.doc(`people/${personId}`), {...audit, personId, kind:'adult', status:'active', displayName:'Synthetic test account'});
    }
    const roleAssignmentId = buildRoleAssignmentId({personId:adminId, role:'admin', scopeType:'global', scopeId:null});
    batch.create(db.doc(`roleAssignments/${roleAssignmentId}`), {...audit, roleAssignmentId, personId:adminId, role:'admin', scopeType:'global', scopeId:null, status:'active'});
    await batch.commit();
    const input = {centreCode:`TS-${suffix.toUpperCase()}`, name:'Synthetic owned school'};
    const attempts = await Promise.allSettled([service.create(adminUid,input), service.create(adminUid,input)]);
    assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
    assert.equal(attempts.find(a=>a.status==='rejected').reason.code,'already-exists');
    const {organisationId} = attempts.find(a=>a.status==='fulfilled').value;
    const other = await service.create(adminUid,{centreCode:`OTHER-${suffix.toUpperCase()}`,name:'Other synthetic centre'});
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    assert.deepEqual(await service.list(headUid,'head'),[]);
    await assert.rejects(service.list(headUid,'admin'),{code:'permission-denied'});
    assert.deepEqual(await service.setHead(adminUid,{organisationId,targetUid:headUid,active:true}),{changed:true});
    assert.equal((await service.get(headUid,organisationId)).organisationId,organisationId);
    await refreshAuthAccessReadModelStrict({db,firebaseUid:headUid,context:'ownedSchoolHeadAssignment'});
    const projected=await db.doc('authAccessReadModels/'+headUid).get();
    assert.deepEqual(projected.data().schoolAdminOrganisationIds,[organisationId]);
    assert.deepEqual(projected.data().globalRoles,[]);
    assert.deepEqual((await service.list(headUid,'head')).map(row=>row.organisationId),[organisationId]);
    assert((await service.list(adminUid,'admin')).some(row=>row.organisationId===other.organisationId));
    await assert.rejects(service.get(headUid,other.organisationId),{code:'permission-denied'});
    const membershipId = buildOrganisationMembershipId({personId:headId, organisationId, role:'schoolAdmin'});
    await db.doc(`organisationMemberships/${membershipId}`).update({status:'inactive'});
    assert.deepEqual(await service.list(headUid,'head'),[]);
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    await service.setHead(adminUid,{organisationId,targetUid:headUid,active:true});
    await service.setHead(adminUid,{organisationId,targetUid:headUid,active:false});
    await refreshAuthAccessReadModelStrict({db,firebaseUid:headUid,context:'ownedSchoolHeadAssignment'});
    const revoked=await db.doc('authAccessReadModels/'+headUid).get();
    assert.deepEqual(revoked.data().schoolAdminOrganisationIds,[]);
    assert.deepEqual(revoked.data().globalRoles,[]);
    await assert.rejects(service.get(headUid,organisationId),{code:'permission-denied'});
    assert.equal((await db.doc(`schools/${organisationId}`).get()).exists,false);
  } finally {
    await app.delete();
  }
});
