# LG-02A — First-touch observation coherence

Date: 2026-12-03 IST. Parent: LG-01. Candidate base: `b4aa2688b9c778374499149160643b670cc85961`.
Scope: narrow correction to the legacy persistent attribution helper and existing test files. No public copy/SEO metadata, routing, pricing, form submission, Firebase, consent policy, analytics transport, event names, workflow or deployment changes.

## Evidence and consumer trace

- `src/lib/conversionTracking.ts` used independent fallback for each field: existing landingPage/firstSeenAt with missing UTMs, referrer and click identifiers filled from later page observations. A Google organic entry followed by a tagged paid visit could yield an internally inconsistent first-touch record. This is a reproducible source-level mechanism; actual historical misclassification volume is unverified.
- `buildLeadAttributionPayload` is used by TrialForm and AdvisorContactForm (legacy submission paths); generic conversion events, Commercial C5 and blog diagnostics also consume the legacy capture. Not all of those events necessarily transmit attribution after the current analytics privacy filter.
- `PublicAssessmentForm` instead obtains `getPublicLeadAttribution` from publicLeadForm, backed by `src/lib/leadAttribution.ts` and sessionStorage. That implementation preserves absence of first-touch fields once a session record exists. Do not describe the legacy defect as corruption of all current assessment leads.
- Main form persists the anonymous lead before best-effort server-side enrichment; the callable has a 20-minute freshness window, transaction-based canonical merge redirect handling and existing-enrichment check for direct leads. Redirect replay/order and failed client enrichment recovery still require review. Do not alter the anonymous Firestore schema, dedupe or operational lifecycle.
- Client CRM classifier, backend classifier and coarse consented analytics classifier are distinct contracts. Explicit gclid/msclkid precedence and Meta attribution need parity review without changing historical category meaning. Google AI feature clicks cannot be identified individually from ordinary Google referrers.
- Existing route gate is broad and excludes /parents by prefix while allowing child-play and other routes for first-party capture. Optional GA transport has separate allowlist/play exclusions. Both stores and their caller side effects need a dedicated policy review. No expansion or reduction of collection surfaces in LG-02A.
- Both stores trim/truncate fields; raw referrer/URL/campaign payloads and persistent retention require data minimisation review. Do not introduce an arbitrary retention period, delete historic records, migrate existing stores or infer source when evidence is absent.

## Correction

Read a structurally usable existing legacy record and return it unchanged. Only collect a new complete observation when no usable snapshot exists. Validate the mandatory landing path and timestamp on read; malformed/incomplete storage falls back to a new observation. Keep existing key, payload keys, event names, path normalization, first-touch semantics and conversionPage. No historical repair, no backfilling missing fields with later evidence. Existing valid-looking historical mixed snapshots cannot be distinguished safely; leave unchanged pending migration decision.

## Acceptance

Existing ARG-1 CI includes ConversionTrackerConsent.spec.tsx and blogB11LeadAttribution.spec.ts, plus privacy, form, TypeScript, full prerender and isolated browser acceptance. Added cases cover organic-to-paid, AI-to-paid, direct-to-social, paid-to-AI, exact persistent record stability, conversion payload and malformed storage. Replace B11's outdated source-substring requirements with the immutable observation contract and runtime test reference; preserve other assertions. No new CI workflow.

CI and production acceptance pending; no release approval. Before merge, check exact head, main sync, all relevant existing gates, explicit owner approval and LG-01 preservation policy. No synthetic production leads.

## Remaining LG-02 work

LG-02B: trace route eligibility, child-facing capture and consent/data-minimisation policy across both stores, direct consumers, legacy landing key and backend; propose retention and migration without sacrificing legitimate adult attribution. LG-02C: compare source classifiers and validate transaction/enrichment retry/replay behavior with existing isolated emulator tests. LG-02D: reconcile aggregate outcomes and post-cutover analytics coverage, then release review. LG-03 can proceed read-only in parallel. These are open, not completed by LG-02A.
