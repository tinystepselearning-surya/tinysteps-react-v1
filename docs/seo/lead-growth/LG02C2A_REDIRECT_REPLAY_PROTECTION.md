# LG-02C2A — Merge-redirect enrichment replay protection

Date: 2026-12-03 IST. Base: 3d86a468efc6bcc7e252fcf689207e145ea1de8d. Draft PR #972. No release approval.

## Source review

The direct callable path already checks canonical attributionEnrichedAt. The redirect path writes the inquiry and canonical last-inquiry fields on every call, and if promoteFirstTouch is set can rewrite canonical first-touch repeatedly. The existing dedupe transaction creates the inquiry at the source lead ID and migrates original inquiry history, including direct enrichment receipts. Both paths can race. Current PublicAssessmentForm saves the lead before detached best-effort enrichment, and logs failure without blocking requested contact. Do not change lead persistence or add client retries in this increment.

## Correction

Read the source inquiry in the existing transaction before writes. Require a matching sourceLeadId and existing inquiry (fail closed for broken redirects). If already enriched, return successful no-op. This protects direct-then-merge and merge-then-enrich receipts and transaction retries without depending on a canonical marker belonging to another inquiry. Preserve the existing freshness window, source checks, first successful enrichment semantics, promotion rules, and return contract. No change to dedupe writer, identity rules, public form, anonymous create schema, CI workflow or historical data.

Five synthetic emulator cases in the already-triggered SEO Reading/Grammar gate exercise the real dedupe handler: later and earlier redirected retries, direct receipt migration, concurrent enrichment, missing receipt. Scope cleanup to generated synthetic lead, redirect and identity documents in the guarded demo emulator. Fresh exact-head CI required.

## Remaining boundaries

This is per-inquiry idempotency, not proof of correct chronological projection across multiple distinct delayed inquiries. The dedupe writer uses eventMillis of canonical root rather than firstInquiryAt/lastInquiryAt when merging; its firstTouchPatch fills individual fields from later record. Consequently later-first/earlier-first promotion flags can become stale across more than two submissions and last-inquiry projection can regress. Assess these independently with ordered three-inquiry fixtures and protect operational/lifecycle fields; do not change dedupe broadly or replay historical records. Existing redirect freshness uses merge time, caller attribution is untrusted, and direct vs redirect trust boundary remains under review. Failed detached enrichment recovery, server URL minimisation and retention/consent decision are still open. No production access.
