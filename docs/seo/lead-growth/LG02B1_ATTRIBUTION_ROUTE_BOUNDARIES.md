# LG-02B1 — First-party acquisition collection boundaries

Date: 2026-12-03 IST. Base: 30882b92a6a6dd62bca13800daaff3cfc6818f7b. Scope: route eligibility and existing tests only; draft PR #972. LG-02A exact-head ARG-1 was in progress before this batch, not accepted.

## Reproduced source concern

ConversionTracker's prefix gate excluded legitimate /parents guidance and included unreviewed routes and direct child-play pages. Both capture helpers could also be called directly by conversion diagnostics or forms, bypassing that effect. The public analytics route allowlist and direct-play exclusion already existed for optional GA; it did not govern first-party browser storage. This does not establish an actual privacy incident.

## Correction and preservation

- Use existing public route allowlist plus explicit reviewed direct-play exclusions for first-party acquisition storage; no change to optional GA eligibility, consent or collection. The policy excludes the 13 current GA play paths and English Excellence alias. Public information hubs remain eligible. This separate first-party policy must remain aligned with future play-route changes.
- Gate tracker initialization on the new policy and both helpers on actual browser location; the legacy helper also checks supplied route. Reject malformed path inputs. Restore eligible /parents information paths, not /parents/payments.
- No read or write of first-party capture storage on excluded locations. Preserve valid existing adult observation across excluded surfaces; old excluded-origin observations are not reused when eligible capture resumes. No deletion, migration, historical backfill or remote data change.
- If a parent initiates an actual enquiry on a public play surface, session helper returns only the operational source path, not referrer, campaign tags, timestamp or browser storage. Private/unreviewed surfaces return no attribution. Existing lead-save and schema remain intact. Do not classify unknown origin as organic.
- Keep valid first-touch data, existing keys, source payloads, GA filters and lead lifecycle. No SEO, robots, metadata, public content, game or Firebase changes.
- Dynamic allowlist prefixes are existing reviewed families, not exhaustive proof of valid slugs or absence of mixed audiences. A browser referrer can remain from the original document across SPA navigation; this patch does not establish the original landing on a blocked surface. Measurement coverage may change; annotate the eventual cutover and reconcile source distribution, never compare it blindly to historical counts.

## Tests and release boundary

Extend existing ARG-1 consent test file and existing SEO Reading/Grammar first-touch suite with synthetic route, direct invocation, legacy stored evidence and parent continuity cases. No new workflow. Exact-head CI, typecheck, existing browser/prerender and emulator acceptance required before merge. No production writes, live submissions, deployment or release approval.

## Remaining LG-02B2 policy work

Retention expiry, consent/legal basis for first-party capture, minimising raw submitted query/referrer and UTM fields, native runtime, legacy migration and backend validation are not resolved by this patch. Need consumer/policy review and explicit retention decision; do not impose a guessed expiry or delete historical records. LG-02C source parity and enrichment replay/retry follow separately. 
