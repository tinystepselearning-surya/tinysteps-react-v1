# Student health details and existing-school onboarding

## Implemented scope

Blood group is optional (eight ABO/Rh choices or not recorded). Allergies distinguish unknown, none reported by a parent/guardian, and reported with a required single-line description capped at 500 characters. Clearing a report removes its details. These are parent-reported school-year details, not clinical verification or a treatment plan.

Health uses the existing registration's `schoolDetails/current` document, shared optimistic revision, actor and timestamp. A separate `update-health` action independently validates the payload and current authority in the transaction. Existing contact/guardian operations preserve health. Old records read as unknown without a backfill. No child health details are added to teacher rosters, parent projections, CSV intake, public enquiries, analytics or logs. Only the existing central-admin/assigned-head student profile returns them. Closed years, withdrawn registrations and inactive learners suppress these details and reject changes.

Deploy the profile callable before the frontend; an older callable rejects the new action. No automatic provisioning, data import or production writes are part of this change. Local pure tests do not establish live browser or Firestore acceptance.

## Next: onboard existing Little Champs students

1. Confirm existing canonical centre `owned-school-c01`, its stored immutable centre code, the current academic year and actual sections. Use those records; do not create a second centre or renumber students from a proposed format.
2. Prepare the existing CSV template from the school workspace: source_reference, student_name, guardian_name, guardian_email, section_code, admission_date. Use one stable source reference per existing child. The staging workflow requires guardian email; reconcile missing emails individually rather than inventing addresses.
3. Preview first. Resolve rejected rows and potential duplicate families before staging. Initial pilot: one reviewed student, then a small batch. Staging creates intake records only; it does not create student or parent accounts.
4. Review each family against existing canonical identities and guardian relationships. Create accounts only through the established reviewed onboarding flow where needed; share activation/reset instructions privately.
5. Complete admission/registration and verify the assigned section and permanent centre-specific admission number. Returning learners retain their existing number. Review old issued numbers manually; no automatic backfill.
6. Enter emergency contact, communication language and parent-reported health details through the profile. Unknown health data stays unknown. Verify any nominated guardian and parent-access grant separately.
7. Assign teachers to the actual sections. Configure approved fee plans and preview verified opening balances from takeover records before posting. Previously received amounts remain historical credits, not new cash receipts.
8. Reconcile registered-student counts, source references, admission numbers, class placement and financial totals against the source register before expanding the import. Keep a list of unresolved records; never manufacture missing facts.

No real student register has been supplied or imported in this implementation.
