# LG-01 — Incremental lead growth and preservation contract

**Date:** 2026-12-03 IST  
**Status:** branch foundation; not production acceptance or release authorisation.  
**Baseline:** main `692115e39e5ce415d45b79e66417405eac773f39`; ci/hosting-production marker matched when inspected. Marker is historical release provenance, not a fresh origin test.

## Owner direction and scope

Preserve existing Google Search, AEO/GEO, website performance, academic utility and working admissions functionality. Improve qualified parent enquiries and paid enrolments incrementally. No promise of monotonic rankings: search engines, seasonality and demand are external. Prevent introduced technical regressions, investigate observed declines, pause expansion on unresolved adverse signals, and revert only an evidenced harmful change via existing release process. Never reset the baseline just to conceal a decline.

LG-01 is documentation plus offline aggregate measurement code only. No public pages, metadata, routes, pricing, schema, Firebase, analytics, business data, CI workflows, schedules, or production configuration changes. No production access or test leads. Raw Search Console and GA4 exports, private business outcomes and generated reports remain local; do not commit them.

## Existing authorities (reuse, do not duplicate)

- Commercial C0: qualified organic search leads/day, distinct canonical lead and qualifying lifecycle status. Organic AI separately; preserve original C0 declared planning baseline and target as **unverified planning assumptions**, not observed counts. Use latest event/attribution contracts for changed semantics (including submission attempt versus saved lead, and fbclid alone not proof of paid advertising).
- Commercial C2/C5/C7, India Acquisition Brick 10, semantic facts and public route registries: existing owners, decision and knowledge conversion, prices and release checks.
- #844 closed technical reading triage, PR #865 deployed; six core owners inspected on 1 November (historical evidence). #853 remains the commercial discovery/outcome investigation. Reinspect only on changed or adverse evidence.
- Existing rolling public SEO health and TSSA-7/B7 checks: reuse coverage, staleness, origin, canonicals, robots, sitemap, schema, provider and deployment provenance; no new scheduled workflow.
- Existing GA4 consent/privacy, ARG1/ARG2, prospective acquisition summary and lead funnel read model: preserve all existing data boundaries. New-parent-child opportunities since 1 November are first-observed canonical opportunities; repeats unavailable unless dated inquiry evidence exists. Distinguish qualified, scheduled, completed, admitted and actually paid.

## Reconciliation register

| Finding | Disposition | Work package |
|---|---|---|
| A01, A02 | Verified search exposure/click divergence; diagnose fixed intent/device/country cohorts; not causal | LG-04 |
| A03, A24 | Growing Google generative AI clicks; separate report and query-group availability | LG-07 |
| A04, A09 | Use same-scope denominators; protect tracing and homepage; separate subdomains | LG-01 |
| A05 | Reading low commercial reach; #844 closed, continue #853 | LG-04 |
| A06, A07 | Grammar and spoken-English reach comparatively weak; demand and outcome evidence needed | LG-04 |
| A08 | Low-CTR cohort is screening, not confirmed defects | LG-04 |
| A10, A11 | Legacy diagnostic triggers and route policies differ; trace consumers before changing | LG-02 |
| A12, N03, N04 | First-party stores, retention, child surfaces and cross-visit source mixing require privacy/accuracy review; not proven incident | LG-02 |
| A13 | Annotate analytics policy cutover; verify release, no direct historical view comparison | LG-02 |
| A14 | Verified internal SEO language on pricing; focused copy fix after separate review | LG-07 |
| A15, A16 | Check active price consumers and current vs stale snapshots, protect historic family pricing | LG-07 |
| A17, A18 | CRM baseline absent from exports; enrichment recovery unverified | LG-02/03 |
| A19, A20 | Historical release/index evidence exists; targeted delta acceptance only | LG-01/04 |
| A21 | Repeat historical native benchmark before extending prompts | LG-07 |
| A22, A28 | External authority and backlink gaps not quantified | LG-07 |
| A23 | Reuse existing browser gates; verify actual conversion friction | LG-05 |
| A25 | Country traffic does not establish paid demand | LG-03/04 |
| A26 | Original academic evidence; preserve existing frameworks, verify claims/consent | LG-07 |
| A27 | Reconcile existing programme overlap; no new parallel architecture | LG-01 |

## Existing open draft work: reconcile before touching overlapping files

| PR | Existing scope | Decision |
|---|---|---|
| #926 | Two parent-problem article exits | Review for LG-05, no duplicate patch |
| #887 | Claude evidence discovery and phonics evidence links | Review for LG-07 |
| #882 | Homepage CWV diagnostic baseline | Reuse for performance comparisons |
| #821 | GSC URL registry/read-only index inspection | Evaluate existing candidate before introducing new collector |
| #814 | Identity, group fees and teacher trust | Reconcile against current main, verify owner facts; no blanket merge |
| #867 | Grammar no-spend demand pilot and paid-attribution tests | Reuse evidence; no paid spend authorised |

Also keep concurrent admin read-optimisation, OS, analytics and admissions work isolated. Inspect actual diffs and latest main before any future integration; draft existence is not acceptance.

## Release policy (manual gate; not CI or deployment authorisation)

1. For every candidate declare intended parent/business benefit, scope, exact main/production lineage, affected URLs and one testable hypothesis. Compare against current main, preserve route owners, redirects, sitemap coverage, initial rendered content, schema/entity identity, crawl rules, child safety, business facts and live enquiry functionality. Protect all existing index-intended routes; initial eleven high-value page cohorts below are an observation subset, not an exhaustive inventory.
2. Reuse relevant existing Brick 10, sitemap/prerender, browser, analytics consent, Firestore/emulator and build identity gates. Use risk-based scope; document tests and gaps. A source pass is not a live pass.
3. Require explicit owner release decision and rollback plan, current-main sync, exact candidate CI, production-style acceptance and a compatible last-known-good release. For public changes, record release timestamp and observe affected/untouched control cohorts. Never merge/deploy a draft simply to collect evidence.
4. After an authorised release, immediately investigate confirmed crawl/HTTP/canonical/functionality/privacy regressions. Compare finalised 7-day operational monitoring and equal 28-day discovery cohorts; compare page+query/device/country where available, use contemporaneous control and seasonal context. Any observed loss flags review, not proof of release causation. Do not expand a pilot until adverse material signals are resolved or explicitly adjudicated. Do not reverse privacy safeguards to recover historic event counts.
5. Primary business outcome: paid organic enrolments from verified payment records, with cohort maturity (initial 28-day guide). Primary acquisition KPI: C0 qualified organic search leads; identifiable AI referrals separate. Use canonical opportunity/lead counts, stable cohort definition and verified attribution; do not join individual leads to GSC queries. Compare lead quality, scheduling, attendance and paid conversion; track teacher capacity and parent experience. Missing counts are unknown, not zero.

## Offline discovery comparison (first executable guard)

`scripts/seo/lead_growth_guard.py` reads standard English-language GSC ZIPs (Chart, Pages, Filters). No network, credentials, queries, personal data, new storage or dependencies. Run locally; synthetic tests only in repository. Operator attests property, report kind, finalised dates, matching filters and scope. The archive layout alone cannot authenticate the property or AI source. Compare web and AI separately; AI is a subset, never add them. Chart data is property/filtered-property aggregation; page rows use exact main-origin URLs and are not summed into property totals.

For historical analysis the same longer archive may supply both non-overlapping 28-day chart windows. It cannot supply period-specific page rows: those remain UNOBSERVED. For full page comparison export separate exact 28-day intervals with the same property, report mode and filters. Missing rows are unobserved, never zero; even exact-date exports may be truncated. Protect homepage, tracing, six core owners, pricing, phonics comparison and fees. Remaining URLs use existing technical monitoring and affected-cohort review. The guard compares clicks/impressions only; position, CTR, intent, CWV, CRM and causality require separate reviews.

```bash
python3 -m unittest discover -s scripts/seo -p test_lead_growth_guard.py -v
python3 scripts/seo/lead_growth_guard.py \
  --baseline /local/private/baseline.zip --candidate /local/private/candidate.zip \
  --baseline-start 2026-10-06 --candidate-start 2026-11-03 \
  --kind web --scope domain-property
```

Repeat with `--kind generative-ai` and the corresponding exports. Exit 0 = no observed click/impression decline in reported cohorts, **not release GO**. Exit 2 = REVIEW_REQUIRED or INCOMPLETE; invalid inputs fail with error. All output explicitly denies release approval. Protect actual numeric baselines in private operator reports. No new CI workflow in LG-01: run dependency-free tests locally and during relevant future release acceptance.

## Next packages and decision boundaries

- LG-02: trace attribution stores/call sites, route eligibility, retention, source coherence, sensitive field minimisation, server enrichment and existing consent/ARG gates; reproduce before correcting.
- LG-03: read-only aggregate November prospective CRM cohort, maturity and actual payment truth. Reuse bounded reports; no personal data extraction or production writes.
- LG-04: controlled buyer-intent commercial pilots, initially phonics/speaking subject to baseline; reading under #853. No new URLs or title changes by default.
- LG-05: parent conversion and mobile journeys, reuse #926 first; protected game pilot only after LG-02 privacy review.
- LG-06: admissions bottleneck from actual qualified/attended/paid cohorts and capacity.
- LG-07: fact consistency, academic evidence, native AI benchmark and external authority.
- LG-08: extend existing reporting using validated aggregates; no duplicate data store, tracking or scheduling.

LG-01 completion requires source-only diff, offline unit tests, baseline report limitations and owner review. Later packages require separate evidence and scoped acceptance; no release claim from this branch.
