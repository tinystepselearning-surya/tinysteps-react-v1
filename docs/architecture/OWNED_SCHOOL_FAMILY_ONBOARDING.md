# School family onboarding and one-time import

## Implemented in this change

Incomplete student/family records live at `ownedSchoolCentres/{organisationId}/familyIntakes/{intakeId}`. A record is an editable onboarding draft, not a canonical parent, learner, admission or enrolment. Its schema stores student name, optional age and birth date, separate father/mother names, emails and up to three phones each, unassigned source phones, primary contact role and a phone belonging to that selected parent. No primary contact, email, age, section or admission date is guessed.

The create-only Mac uploader uses the signed-in gcloud principal and Firestore REST. Local preview is the default. `--check --project tinysteps-react-v1` reads production without writing. `--apply --project tinysteps-react-v1` creates missing drafts atomically in one read/write transaction, checks the current centre identity and uses `exists:false` write preconditions. Identical source references/fingerprints preserve later edits; a changed source under the same reference stops the whole upload. Never commit private input files, previews containing names/phones or credentials to Git.

Staff editing is through a callable, with current Auth revocation checks and live canonical admin or centre-head authority inside the transaction. Every edit uses a revision precondition. The existing exact-email parent review/account creation workflow is reused; a student can then be created beneath that reviewed parent. Imported name and known age prefill that creation form. Existing online validation is unchanged.

Only a central admin can explicitly share a draft with a live canonical parent account. The selected father/mother email must equal the target Auth email. Each grant is recorded on the draft and in a server-only per-person manifest; both must agree. Revocation removes that role's draft access. Parents see only explicitly shared drafts in `/school/parent` and can complete/edit the family profile; they cannot edit grants, classifications, enrolments, audit fields or source notes. A grant to a draft does not grant attendance/fees or school registration access. Phone matching never creates relationships or account access.

Intake age/DOB/contact changes remain drafts for school review and do not automatically overwrite canonical learner identities. Existing school registration/guardian approval flows remain required. If both parents have accounts, share the same child draft explicitly with each; do not create duplicate child drafts. Siblings remain separate student rows, and shared phones are not deduplication keys.

## One-time operating sequence

1. Deploy the callable and school editor before applying the reviewed private upload bundle.
2. Run the local preview, then production `--check`, then `--apply` on the Mac. No service-account key is needed. Retain the original reviewed input for idempotent reruns.
3. In Owned School, open Student and parent onboarding and review each imported record. Resolve uncertain source details. Select the primary contact and primary phone explicitly. Missing details may remain blank.
4. Review an exact parent email using the existing central parent flow. Create an account only when no existing identity matches. Deliver the existing account setup/reset link through the established process; the importer sends no email or invitation.
5. Share the draft with that reviewed account UID using the matching father/mother role. The parent signs in and opens the school parent portal to complete details. Staff can revoke access at any time.
6. Review the completed draft, create/select the canonical child under the real parent, then complete admission/registration in the configured school year and section. A draft alone is not proof of enrolment.

## Remaining wider roadmap

| Requirement | Status after this change |
| --- | --- |
| Import incomplete records and retain separate father/mother details | Implemented; production upload is an operator action |
| Select primary contact/phone; staff and linked-parent editing | Implemented |
| Parent account first, then student under parent | Reuses existing canonical flow; email and supported student age still required |
| Final canonical contact mapping and a single guided graduation of draft into admission | Follow-up; do not manually invent canonical records |
| Offline and Online enrolment tabs | Follow-up; this change keeps the current enrolment routes intact |
| Global User Management filters for online/school entities | Follow-up; school affiliation must come from canonical membership, not email/phone guesses |
| Play Group children below the existing canonical creation age threshold | Follow-up; current online form/backend age policy is intentionally not widened here |

## Verification

Pure profile/revision tests, create-only uploader tests, UI tests and Firestore emulator authorization/concurrency/revocation tests are included in Owned School Foundation Verification. The focused and emulator jobs use synthetic data only. CI and production rollout status must be checked independently; this document does not claim deployment.

## P1 backend increment — canonical admission reconciliation

The `ownedSchoolFamilyIntake` callable accepts the exact request `{action: 'linkAdmission', organisationId, intakeId, revision, approvalId}`. This is a central-admin-only operation, not an alternative registration endpoint. First use the existing parent-first identity and school admission process. Only a consumed admission approval with a current registration, matching canonical parent relationship, active learner profile, matching reviewed primary guardian grant, student name and immutable admission-number claims can be reconciled. Name equality is an additional guard, never an identity lookup. The admin must explicitly review the selected learner, including siblings.

A successful transaction adds `canonicalAdmission` to the draft and creates the unique server-only claim at `ownedSchoolCentres/{organisationId}/familyIntakeLearnerClaims/{learnerPersonId}`. The claim prevents multiple imports from being linked to one canonical learner in the same centre. A repeated request with the current revision and identical link performs no writes; stale revisions or mismatched claims require review. The initial source fingerprint is retained. Existing draft profile edits remain non-canonical; parent portal projections do not expose the new link. No canonical identity, relationship, admission, registration, online enrolment or access grant is created or modified by reconciliation.

This increment is backend-only: a guided admin UI, canonical contact-field review, wider Play Group age policy and user-management filters remain follow-ups. Do not bulk-link incomplete drafts or deploy before CI and review acceptance.
