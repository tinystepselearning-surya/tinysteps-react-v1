# LG-02B2B — Acquisition observation lifetime and retention decision gate

Date: 2026-12-03 IST. Base: 8d16bc5e333b958352de2e27fbda175d97be754b. Draft PR #972. No release approval.

## Evidence

- PrivacyPolicyPage.tsx (last updated April 28, 2026) describes referral pages, cookies, analytics, no cross-company targeted advertising, parent/guardian data and purpose-limited retention. No numeric browser attribution lifetime or specific first-party acquisition consent arrangement is stated. Do not construe this as legal approval for persistent acquisition storage.
- analyticsConsent.ts explicitly separates optional analytics grant from enquiry interaction. GA4 consent is not permission for unrelated processing; contact permission is not marketing consent. No change to either preference or contact permission in this increment.
- Legacy localStorage ts_lead_attribution_v1 has no finite age limit. Session ts_public_lead_attribution_v2 lasts with the browser session (restored tabs may survive); the path-only ts_landing_page_v1 compatibility mirror has no timestamp. Blog influence has its own session-scoped store and should not be conflated with source acquisition. Backend enrichment has a separate 20-minute lead freshness boundary; it is not browser retention.
- C0 uses 7-day monitoring and 28-day decision windows; speaking contract uses 28-day cohort maturity. Neither establishes parent discovery-to-enquiry lag or an authorised retention duration.
- Confirmed coherence gap: a missing/invalid full session record could reuse the path-only mirror while taking new campaign/referrer/timestamp from the current location. Both full-record readers accepted any parseable timestamp including future values. No quantified historical impact.

## Implemented

Use shared exact generated UTC timestamp validation, reject future/malformed observations, and keep original valid timestamp unchanged. Do not reconstruct a first-touch snapshot from an orphaned compatibility mirror. Continue writing the mirror for compatibility, but only a valid complete record supplies original acquisition fields. New observation after invalid state uses current eligible location; SPA document referrer provenance remains an explicit limitation. Client clock rollback may invalidate an observation; no guessing or historical rewrites. No deletion of stored records except replacement during normal eligible capture. No new browser storage, route expansion, tracking, consent changes, backend writes, form changes or CI workflow.

12 new cases in existing ARG-1 and SEO Reading/Grammar test suites (legacy five, session seven). Exact-head CI required. Previous candidate had three completed checks successful, ARG-1 still running when inspected.

## Retention/consent decision required before release

Recommend a finite, non-sliding browser first-touch lifetime rather than indefinite persistence. Provisional candidate ceiling 28 days for persistent acquisition evidence, with shorter session-only scope for contextual article influence; **not an approved retention policy and not implemented as runtime expiry**. The ceiling is a proposed upper bound motivated by the existing reporting decision cycle, not a measured conversion-lag distribution. Evaluate shorter retention and session-only capture first; use privacy-safe aggregate lag bands where trustworthy evidence already exists, not child/customer identifiers or new tracking. Establish actual necessity and applicable consent/legal basis with the owner/privacy reviewer, including treatment of explicit analytics denial, restored sessions, mixed audiences, native runtime, paid identifiers and stale/mixed historical snapshots. Update public notice only after the real policy and implementation are agreed.

Future approved expiry must be non-sliding from validated original observation time; on expiry do not relabel old campaign/referrer as new evidence, do not silently join orphan mirror, do not fabricate direct/organic source, and never impede saved lead or requested follow-up. Distinguish fresh document acquisition from long-lived SPA navigation. Browser cleanup is scoped to owned attribution keys, only on eligible access, not a remote or historical CRM deletion. No background cleanup guarantee for inactive browsers. Any resulting change to source coverage must be annotated at cutover and reconciled against canonical cohorts.

LG-02C source parity, server trust boundary and replay/recovery can be prepared in parallel. LG-03 aggregate baseline is independent. Keep this candidate draft until retention/consent decision, prior route/URL residual risks, complete CI and LG-01 release gates are reconciled.


## L1-04 candidate correction
Implement the previously proposed 28-day non-sliding ceiling on both existing acquisition stores. On eligible access after expiry, replace with path-only observation (no old referrer or campaign replay); subsequent calls retain it. This may reduce attributed source coverage; direct/unknown is not organic. No change to Google Analytics preferences, cookies, contact permissions, historic CRM, or public notice. This is a development candidate decision in response to the audit correction request, not a legal approval or an agreed production retention policy. Owner/privacy reviewer must approve before deployment; inactive browser storage cannot be purged remotely. Existing timestamp tests use relative valid fixtures; two new expiry regression cases.