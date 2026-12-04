import type * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { buildAuthIdentityId, buildRoleAssignmentId, buildOrganisationMembershipId } from '../identity/idStrategy';
import { createOwnedCentre, getOwnedCentre, setCentreHead, listOwnedCentres, type CentreDirectoryMode, type CentreDirectoryTransaction, type IdentityKeys } from './centreFoundation';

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
