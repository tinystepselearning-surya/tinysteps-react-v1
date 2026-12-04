# SMS-01B — Owned centre and scoped centre-head authority

Status: internal transaction service, no callable exports or frontend activation. Base: `e23bfeb3346d56fde1eae25ee649cd4139c8884e` (SMS-01A).

## Implemented boundary
- `organisations/{organisationId}` remains the canonical school identity, name and lifecycle owner. `ownedSchoolCentres/{organisationId}` contains explicit operating-model designation and centre configuration, not a second identity or duplicate status.
- Create-only provisioning uses a deterministic `owned-school-<lowercase centre code>` ID. It rejects existing canonical, config and legacy `schools` records at that ID, including concurrent duplicate creation. There is deliberately no conversion of an existing partnership school, no automatic matching by name and no real-school data in this change. Before provisioning, reconcile the takeover school's actual identity against the live inventory, including alternate IDs and names.
- Existing people, Firebase auth identities, role assignments and organisation memberships are reused. Central admin may grant or revoke the scoped `schoolAdmin` role and matching membership in one transaction. No new user account, global role, `schoolUsers` record or legacy `schools` record is created. Scope is isolated to the owned centre. Multiple centre heads are allowed; primary designation and last-head policy are deferred.
- Current canonical identity, adult person status, global admin role or scoped head role + membership, school classification and organisation lifecycle are checked inside the same transaction. Stale projected scope or client claims cannot authorize this service. Paused/archived centres deny reads/new grants; central admins can still revoke a head for such centres. Revocation requires the target's existing auth identity mapping; a separate person-ID repair workflow is needed if that mapping was deleted.
- `centreFirestore.ts` wires the transaction abstraction to Admin SDK and existing canonical ID builders. `centreFoundation.ts` is intentionally pure and independently testable. This service does not provide learner-level access, attendance, fees or messaging; SMS-01A's learner access policy is not yet connected.
- Existing partner portal, auth role routing, Firestore rules, online attendance, financial operations and Cloud Functions exports are untouched. No dependency or package module changes. The new root collection has no matching client grant in inspected rules; verify with the Firestore rules emulator before exposure.

## Verification
Node 22 fast tests (transaction double, no cloud):

```sh
node --experimental-strip-types --test scripts/test/owned-school-access.node-test.mjs scripts/test/owned-school-centre.node-test.mjs
```

Full Functions compilation and emulator-only integration (run from repo root with dependencies installed):

```sh
npm --prefix functions ci
npm --prefix functions run build
npx firebase-tools emulators:exec --project demo-tinysteps-owned-school --only firestore 'node --test scripts/test/owned-school-centre.emulator.mjs'
```

The emulator test uses a fixed demo project, refuses a non-local emulator host and creates only synthetic records. It checks real transaction contention, role/membership revocation and centre isolation. It does not test browser rules or live Firebase Auth.

## Before exposing endpoints / SMS-01C
1. Complete full compilation and emulator tests on the exact commit. Verify direct browser denial and real callable identity handling, including revoked Firebase tokens and disabled/deleted Auth users. Authenticate caller from verified request context only; never accept caller UID in payload. Map errors without exposing internal IDs. Require current canonical data and consider any approved auth-read-model parity controls.
2. Reconcile current canonical/legacy identity lifecycle writers, especially archive and role changes, `schoolUsers` legacy sync and auth-access projection refresh. New scoped canonical grants do not automatically update legacy login routing or projections; do not rely on them until integration is explicit and tested. Add audit events and a bounded, admin-only centre directory. Keep actual provisioning held until data inventory and explicit release acceptance.
3. Register minimal authorized callables and their region overrides. Build Owned School workspace under `/surya` and an owned-centre entry under existing protected `/school` routes; preserve partnership principal access and existing teacher/parent role redirects. Reuse existing authentication, and support a teacher/parent with multiple contexts rather than adding a new account. No public analytics, child-data logging or indexable content for the private workspace.
4. Establish enrolment and group/teacher/guardian mappings, then integrate the learner policy with current authoritative relationships and verified resource scope. Do not grant teacher or guardian access to centre-wide data.
