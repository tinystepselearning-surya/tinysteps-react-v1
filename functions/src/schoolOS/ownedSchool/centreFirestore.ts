import type * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { buildAuthIdentityId, buildRoleAssignmentId, buildOrganisationMembershipId, buildGuardianRelationshipId } from '../identity/idStrategy';
import { createOwnedCentre, getOwnedCentre, setCentreHead, listOwnedCentres, type CentreDirectoryMode, type CentreDirectoryTransaction, type IdentityKeys } from './centreFoundation';

import { createSchoolYear, closeSchoolYear, createSchoolSection, registerExistingLearner, getRegisteredLearner, type SisAuthority } from './sisFoundation';

const keys: IdentityKeys = {
  auth: uid => buildAuthIdentityId('firebase', uid),
  role: (personId, role, organisationId) => buildRoleAssignmentId({personId, role, scopeType: organisationId ? 'organisation' : 'global', scopeId: organisationId ?? null}),
  membership: (personId, organisationId) => buildOrganisationMembershipId({personId, organisationId, role: 'schoolAdmin'}),
};
function transaction<T>(db: admin.firestore.Firestore, command: (tx: CentreDirectoryTransaction) => Promise<T>): Promise<T> {
  return db.runTransaction(async native => command({
    get: async path => {
      const snap = await native.get(db.doc(path));
      return snap.exists ? snap.data() ?? null : null;
    },
    listCentreIds: async limit => {
      const snap = await native.get(db.collection('ownedSchoolCentres').limit(limit));
      return snap.docs.map(doc => doc.id);
    },
    listPersonMemberships: async (personId, limit) => {
      const snap = await native.get(db.collection('organisationMemberships').where('personId', '==', personId).limit(limit));
      return snap.docs.map(doc => ({id: doc.id, data: doc.data()}));
    },
    create: (path, data) => { native.create(db.doc(path), data); },
    update: (path, data) => { native.update(db.doc(path), data); },
    timestamp: () => FieldValue.serverTimestamp(),
  }));
}
/** Server-only service. Callables must supply callerUid exclusively from verified request.auth.uid. */
export function ownedCentreService(db: admin.firestore.Firestore) {
  return {
    create: (callerUid: string, input: Parameters<typeof createOwnedCentre>[3]) => transaction(db, tx => createOwnedCentre(tx, keys, callerUid, input)),
    setHead: (callerUid: string, input: Parameters<typeof setCentreHead>[3]) => transaction(db, tx => setCentreHead(tx, keys, callerUid, input)),
    list: (callerUid: string, mode: CentreDirectoryMode) => transaction(db, tx => listOwnedCentres(tx, keys, callerUid, mode)),
    get: (callerUid: string, organisationId: string) => transaction(db, tx => getOwnedCentre(tx, keys, callerUid, organisationId)),
  };
}

const sisAuthority: SisAuthority = {
  keys,
  authorize: getOwnedCentre,
  guardianKey: (guardianPersonId, learnerPersonId, relationshipType) => buildGuardianRelationshipId({guardianPersonId, learnerPersonId, relationshipType}),
};
/** Server-only: caller identity must originate from a current verified Firebase session. */
export function ownedSchoolSisService(db: admin.firestore.Firestore) {
  return {
    createYear: (uid: string, input: Parameters<typeof createSchoolYear>[3]) => transaction(db, tx => createSchoolYear(tx, sisAuthority, uid, input)),
    closeYear: (uid: string, input: Parameters<typeof closeSchoolYear>[3]) => transaction(db, tx => closeSchoolYear(tx, sisAuthority, uid, input)),
    createSection: (uid: string, input: Parameters<typeof createSchoolSection>[3]) => transaction(db, tx => createSchoolSection(tx, sisAuthority, uid, input)),
    registerLearner: (uid: string, input: Parameters<typeof registerExistingLearner>[3]) => transaction(db, tx => registerExistingLearner(tx, sisAuthority, uid, input)),
    getLearner: (uid: string, input: Parameters<typeof getRegisteredLearner>[3]) => transaction(db, tx => getRegisteredLearner(tx, sisAuthority, uid, input)),
  };
}
