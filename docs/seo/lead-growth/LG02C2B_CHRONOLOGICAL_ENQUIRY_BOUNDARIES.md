# LG-02C2B — Chronological enquiry boundaries

Date: 2026-12-03 IST. Base: 808b24a2ad0d6a856d94be0c46ab59f96cf2de98. Draft PR #972.

## Verified source issue and correction

The dedupe merge used canonical root event time rather than accumulated firstInquiryAt/lastInquiryAt, so a third enquiry between the original and a later merged enquiry could regress the latest date, programme or requested contact preference. A merge redirect's promoteFirstTouch flag was also a historical decision, not necessarily current. Late distinct enrichments always updated last-inquiry acquisition fields.

Compare accumulated bounds of both merge participants, retaining root timestamp fallback. Preserve immutable receivedAt and existing identity, demo/enrolment conflict, history migration and lifecycle guards. Only the currently latest merge participant supplies latest fields; an aggregated participant supplies its last-inquiry attribution summaries, not root first-touch fields. At redirected enrichment, persist the specific receipt but update latest projection only if its recorded event timestamp matches current lastInquiryAt; apply first-touch promotion only if the historical flag is true and receipt timestamp matches current firstInquiryAt. No new collections or fields, no rule or form changes, no historical repair.

Three additional real-handler emulator cases cover distinct-time middle and earlier enquiries, stale first-touch promotion, reverse enrichment order and preservation of latest contact/programme, original receivedAt, all programme interests and independent inquiry evidence.

## Acceptance and remaining issues

Existing SEO Reading/Grammar emulator gate runs these tests on demo Firestore; no new CI workflow. Prior candidate had three passing jobs and ARG-1 in progress at review. Exact-head CI required. Additional full existing dedupe emulator suite should be run before release; the dedicated SEO gate does not run that entire suite.

This is distinct-time ordering protection, not complete source provenance for all historical data. Equal timestamps retain existing merge tie behaviour; no unique source-ID tie policy added. Existing invalid/inconsistent historical ranges, firstTouchPatch's field-by-field fallback, original canonical direct enrichment after prior merges (root marker ambiguity), nested redirect chains, pending/failed enrichment recovery, server trust and expiry/consent remain separate review items. No production writes or deploy. Do not claim old data corrected or all attribution integrity accepted.
