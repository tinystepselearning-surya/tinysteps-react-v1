# LG-02B2A — URL minimisation and prior build review

Date: 2026-12-03 IST. Base: 19f45c9f8e6ffb43a192fd9183479f74a6b617d0. Draft PR #972, no merge/deploy approval.

## Exact-head review before this batch

Main and recorded Hosting marker both 692115e39e5ce415d45b79e66417405eac773f39. Candidate 3 ahead/0 behind, 12 changed files. No public content, SEO metadata, routes, pricing, Firebase or workflow modifications. SEO Reading and Grammar gate run 46980609897: mocked first-touch/form, TypeScript, Functions build, isolated emulator all success. Sunrise Theme run 46980609904 success. ARG-1 run 46980610067: form integration, source semantics and typecheck passed, full prerender build in progress and browser acceptance pending at review. These are prior-head results only.

## Confirmed data minimisation opportunity

Session helper previously retained raw submitted query string and full external referrer. Legacy persistent helper also retained full referrer. Reviewed acquisition classifier, display and commercial consumers use host/UTM/click evidence, not referrer path/query; submittedFromUrl is captured and forwarded to enrichment, no identified business decision consumer of its arbitrary query string. Contact handler may fall back to raw referrer if host missing; origin remains meaningful. Explicit blog context is carried separately by sourceDetail. Preserve first-touch source and campaign fields.

## Implemented correction

- Browser capture keeps HTTP(S) external origin only; no credentials, path, query, fragment. Same-origin and malformed/non-web referrers ignored.
- Session submittedFromUrl retains existing key but stores only operational path. Explicit UTM fields and click identifiers remain separate and unchanged; this is not complete PII sanitisation of campaign values.
- Eligible reads of valid historical browser snapshots redact old referrer URLs; session helper replaces submitted URL with current path. No changes to Firestore/CRM history, storage expiry or keys, consent, route eligibility, analytics transport, forms, schema, SEO or production.
- Existing provider/channel, paid click precedence, timestamp, landing page and first-touch coherence retained. Old raw backend callers and arbitrary campaign fields remain outside this browser-focused correction. No guarantee that historic or malicious backend payloads are clean.
- Eight additional runtime test cases in existing suites (legacy two, session six), existing session assertions updated to reflect new minimum URL contract. No new workflow. Exact candidate tests/CI not yet run at commit time.

## Residual review and next package

LG-02B2B: explicit retention/consent decision after review of published privacy notice, legal basis and actual business need. No arbitrary expiry, bulk deletion, or historical reclassification. Review duplicated play-path exclusions, SPA referrer provenance, legacy landing key reconstruction, mixed-audience resource routes and native runtime before claiming comprehensive privacy coverage. LG-02C: server trust boundary, source classifier parity and enrichment replay/recovery. Backend URL minimisation to be considered with direct caller validation; do not change unauthenticated lead schema. LG-03 read-only aggregate baseline can proceed separately. 
