# SMS-02C2B — Reviewed admissions and school registration forms

The existing transactional SMS-02B operations are now reachable through one exact-shape callable and forms in the owned-school student workspace. The callable checks the current Firebase account/session, derives the caller UID only from verified auth, and delegates to the canonical transactional authority checks. Approval and revocation require central admin; consumption and school registration changes require current centre authority. No browser-side role selector is a grant. Approval completion binds all placement and identity fields to the server record, not user-supplied learner IDs. Results are minimized and errors are sanitized.

The admin approval form takes already verified canonical learner and guardian person IDs (not Firebase login IDs), existing relationship type, school year, section, admission number, admission date and unique approval code. It explicitly requires consent/identity/admission review confirmation; the checkbox is not independent proof of consent. Centre heads can complete approved admissions by code; this is not a global learner search. Revocation is central-admin-only. Registration management offers transfer and withdrawal with effective date, reason, confirmation and expected revision. Closed years cannot be edited. No global identity, Auth account, guardian relationship, online course or billing changes are performed. New identities, scoped identity lookup/review, pending approval queue, custody policy and parent account onboarding remain pending.

Four exact request parser tests are added. Prior tests exercise the underlying transaction operations. Run the focused tests with Node 22:
```sh
node --experimental-strip-types --test scripts/test/owned-school-*.node-test.mjs
```
These tests do not substitute for full Functions compilation, live-auth/emulator and browser acceptance. No production provisioning, merge or deployment is authorized by this change.
