# SMS-02A — Academic structure and existing-learner registration

Base: `a59e85b86c875a570570076ee22d91653d0092a9`. Internal transaction service; no callable or portal mutation exposure and no production provisioning.

## Data boundaries

- Canonical organisation identity remains `organisations/{organisationId}`; only active, explicitly owned centres with no legacy partnership collision are accepted by the existing transactional centre guard.
- `ownedSchoolCentres/{organisationId}/academicYears/{yearId}`: explicitly assigned year code, label, start and end dates and open/closed lifecycle. No hard-coded calendar or automatically opened academic year. Multiple year records are supported; overlap/current-year governance is deferred. Closing is idempotent, blocks new sections and registrations, and preserves historical lookup; reopening/correction requires a subsequent reviewed workflow. Do not expose closing to live users until that workflow is agreed.
- `.../academicYears/{yearId}/sections/{sectionId}`: explicit unique section code, custom class and section names (Nursery, LKG, UKG are examples, not mandatory values). No inferred deduplication by name; section codes must be agreed before provisioning. No class/section deletion or moves in this slice.
- `.../academicYears/{yearId}/yearRegistrations/{learnerPersonId}`: one school-year registration per existing canonical learner at this centre, pointing to its section. The deterministic document ID and transactional create prevent duplicate registration even when a second section is requested. Admission date must be inside that academic year. This is a school-year administrative registration, **not** the OS canonical course Enrollment, a global learner record or a finance entitlement. A later reviewed bridge must connect school programme/delivery-offering Enrollments and group placements without duplicating canonical truth. No online enrollment, fees, sessions or guardian records are modified.
- `people/{personId}` and `learnerProfiles/{personId}` are read, never created or changed. The registration requires an explicit active canonical guardian relationship (parent/guardian) with matching deterministic ID and active adult guardian. No guardian list or copied relationship is stored on the registration. Guardian validation at admission is not ongoing parent portal authorization. A reviewed custody/consent policy is still required.
- The existing recursive client-deny match on `ownedSchoolCentres` covers all new child documents. No rules expansion, dependency changes, Auth claims or exports.

## Authority

All operations use the existing `getOwnedCentre` guard inside the same transaction as reads and writes, checking canonical active account, global admin or scoped head role + membership and owned centre lifecycle. School heads may create academic structures and retrieve their own registered students. Attaching an existing global learner is **central admin only** until a scoped admission-approval workflow is implemented: the service must not become a global child directory or permit guessing arbitrary learner IDs. All registration selection and verification of the legitimate admission/guardian consent remain explicit operational requirements. No parent or teacher access is granted. Historical lookup returns only learner display name, school-year/section and admission fields; no email, phone, health, private notes or other-centre registrations. Real Firebase Auth revocation check remains required in future callable wrappers; current canonical checks alone do not prove session validity.

## Verification

Fast test command from repo root:

```sh
node --experimental-strip-types --test scripts/test/owned-school-access.node-test.mjs scripts/test/owned-school-centre.node-test.mjs scripts/test/owned-school-directory.node-test.mjs scripts/test/owned-school-sis.node-test.mjs
```

13 new tests run with the real pure centre guard and transactional in-memory double enforcing reads before writes and rollback; 35 focused tests total. Core TypeScript checked with strict ES2017/CommonJS settings. Full repository Functions build, actual Admin SDK adapter integration and emulator/rules/callable verification remain unexecuted. No live data touched. Run the full Functions build and demo emulator suite before exposing the operations.

## Next

SMS-02B: reviewed identity admission workflow for genuinely new children and guardians (no child login required), scoped admission approval for centre heads, bounded school-only listing/search, registration lifecycle including section transfer/withdrawal and year promotion with retained history; integrate the actual school programme and delivery catalogue. Then connect authenticated centre-head and central-admin UI with exact request parsing, current Firebase session checks, minimal result projections and emulator acceptance. Before actual import, reconcile names/IDs and guardian consent, detect duplicates with human review, and avoid historical fee or attendance side effects. No production migration or irreversible actions until release acceptance.
