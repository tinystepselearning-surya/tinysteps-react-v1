# SMS-01A — Owned-school operations foundation

Status: proposed isolated policy and tests; no routes, callables, Firestore rules, data migrations or production activation.
Baseline inspected: main `275b93fe479ae0f72ad975fcc5a2db71c9aedad1`.

## Scope
Owned Tiny Steps offline school operations belong on `tinystepslearning.com`, in `tinysteps-react-v1`. Proposed main admin entry: separate Owned School workspace in `/surya`; centre head entry under `/school` subject to route and login compatibility review. Teachers and parents reuse existing authentication, with context-specific school workspaces and no duplicate person records. Preserve the existing School Partnership portal and its read-only principal boundary.

## Existing implementation and integration constraints
- `src/pages/school/SchoolPortalFoundationPage.tsx` renders `SchoolProgrammeWorkspace` with `canEdit={false}`; `/school` is already gated by `schoolAdmin` in `src/app/routes.tsx`.
- `src/pages/admin/AdminDashboard.tsx` already has a Schools tab for the partnership programme. Do not repurpose it silently.
- `functions/src/schoolOS/identity/contracts.ts` defines people, auth identities, role assignments, learner profiles, guardian relationships, organisations and memberships. Reuse those records and ID strategies; do not create a second directory.
- `authAccessAuthorization.ts` loads the canonical current principal, including active status and scoped school admin organisation IDs. Reuse it server-side. No UI-only authorization.
- Existing `schools` and `schoolUsers` are compatibility records, not independent new identity authorities. Reconcile mappings before provisioning.

## Access contract
The pure server-side policy is an initial, unconnected building block. A subsequent server adapter must load the current principal and explicit owned-school classification from authoritative records; resolve the requested resource to its actual centre and learner; and derive current teacher evidence from active school membership, teaching assignment and learner group placement/enrolment. Guardian evidence requires an active canonical guardian relationship, current learner enrolment in the centre and any applicable custody/access restrictions. Never accept a client-provided evidence object or centre label as authorization. For list requests, scope queries on the server and enforce row-level access; do not return a centre-wide list for teachers or guardians. Membership and relationship revocation must invalidate access. Mutations must recheck authority in the same transaction or equivalent consistency boundary. Separate financial field-level views and communications recipient checks are required. The policy grants no route or database access by itself. Unknown or unclassified schools and paused/archived centres deny access until a historical-read policy is explicitly designed.

## Next implementation slices
1. Reconcile canonical organisation and existing school mappings; define explicit owned-school provisioning, status, membership lifecycle and rules, with production provisioning held. Add server-only access resolution and emulator tests for revocation, forged inputs and cross-centre reads/writes.
2. Add an isolated, authenticated owned-school workspace to main admin and centre head; keep existing partnership routes and online portal behaviour unchanged. Add protected route/noindex/analytics privacy checks. Test login redirects and users with multiple roles; do not broaden existing global role grants for convenience.
3. Add academic year, classes/sections, enrolment and teacher assignment; link existing learner and guardian identities through reviewed migration/import. No student account needed by default.
4. Daily attendance per learner and local school date, explicit unmarked state, corrections and actor audit; parent access only for linked children.
5. Fee charges, allocations, receipts and verified opening balances; no duplicated billing from imported historical payments.
6. Teacher messages, announcements and parent notification delivery, scoped recipients and audit history; no child or family information in public analytics.

## Verification
Run `node --experimental-strip-types --test scripts/test/owned-school-access.node-test.mjs` (Node 22) and normal repository checks on the exact branch. The pure policy tests are necessary but do not prove Firebase integration, rule isolation, field-level access, or portal readiness. Keep production and existing partner-school permissions unchanged until emulator and integration acceptance.
