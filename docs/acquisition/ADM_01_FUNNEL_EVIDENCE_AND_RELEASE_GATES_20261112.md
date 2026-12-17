# ADM-01 — Admissions funnel evidence and safe-release contract
Date: 12 November 2026 (Asia/Kolkata)  
Scope: Tiny Steps **online** parent acquisition and admission reporting.  
Status: first scoped implementation; production baseline **not yet verified**.

## Decision
Preserve current Firebase leads, canonical website parent-phone + child-name identity, inquiry history, existing demo lifecycle, permissions, and payment ledger. Extend the existing Admin Analytics V3 and Leads & Enquiries workflows only when a verified gap justifies the change. Do not build a second CRM.

**Acquisition KPI:** first-observed canonical website parent-child opportunities from 2026-11-01 00:00 IST. Same parent + second child counts separately; repeat for the same child does not count as new. The current callable's scope is **website leads**, not all phone/WhatsApp/referral enquiries. Preserve the forward-only cutover; no July–October backfill/reconciliation.

## Explicit future-only policy (owner direction, 12 November 2026)

**From the release of the relevant feature onward, focus measurement and improvements on newly received leads and newly recorded interactions.** Do not modify, repair, migrate, rescore, reclassify, deduplicate afresh, or backfill historic leads, demo outcomes, communications or payment records. Do not reconstruct historical conversion rates or contact-response times from incomplete records.

The existing 2026-11-01 website acquisition cutover remains intact as an already-approved metric contract; **do not move its start date or recompute older records**. New operational KPIs introduced by this roadmap must have their own first-live-event timestamp and exclude earlier history. Older records stay intact and can be viewed for day-to-day support of still-active parents; displaying them is not authorization to mutate them or include them in new-KPI baselines.

Use isolated forward-looking test records, mocks, and read-only verification of current code/security/deployment when needed. No bulk historical Firestore scans, exports or remediation as a prerequisite to the next development step.

## Source-inspected facts (not a current production-runtime assertion)
- `functions/src/getProspectiveAcquisitionSummary.ts`: admin/founder-restricted, aggregate-only, bounded read, with `repeatsAvailable: false`. Recently received identity records can await canonicalization.
- `functions/src/websiteLeadDeduplication.ts`: canonical phone+child identity, inquiry history and collision safeguards. Do not replace.
- `src/components/forms/PublicAssessmentForm.tsx`: awaits Firestore save before `generate_lead`, emits `demo_request_received` for eligible 1:1 requests, and offers WhatsApp handoff. WhatsApp opening is not proof of a received message.
- `functions/src/leadDemoAutoWorkflow.ts`: creates **open** demo requests for eligible 1:1 leads; those can lack confirmed date/time and teacher assignment.
- `src/pages/admin/LeadSourceAnalysis.tsx`: its demo-stage count uses linked `demoSessionId` or lifecycle statuses including `demo_pending_schedule`. The display must never imply that all of those leads have a confirmed or attended appointment.
- `src/pages/admin/leadFunnelAnalytics.ts`: calendar activity and lead-cohort summaries differ in grain. Never use calendar completion events as if they were same-period lead-cohort conversions.
- `src/pages/admin/LeadsInquiriesWorkspaceV2.tsx`: direct WhatsApp button opens a URL; the existing `LeadAdminToolsMenu` has a separate manual communication log through `leadCommunicationsService.ts`.
- `src/lib/publicLeadForm.ts`: `Not sure where to start` currently routes operationally to Reading. Marketing intent analysis should preserve the original undecided concern.
- `src/pages/admin/ParentPaymentsV2.tsx` and ledger services have independent payment truth; `admitted_confirmed` alone is **not** payment evidence.

## Stage definitions and evidence gates

| Stage | Required authority | Must not count as |
| --- | --- | --- |
| New website enquiry | Canonical first-observed parent+child, cutover >= 2026-11-01 IST | Repeat submission, source-only GA4 event, WhatsApp click |
| Demo workflow present | Linked demo record or lead demo lifecycle status, including pending | Confirmed booking or delivered demo |
| Confirmed appointment | Linked demo with valid agreed date, time and status/ownership evidence | Auto-created open request or teacher assignment alone |
| Attended assessment | Completed and delivered demo, excluding parent/teacher no-show or reschedule | Booked, attempted or cancelled demo |
| Confirmed enrolment | Authoritative enrolled status and linked child/programme | Paid customer |
| Payment-backed enrolment | Reconciled ledger receipts/allocations for proper enrolment | Advance, fee discussion or recorded admission alone |
| Parent contacted | Explicit real communication evidence | Opening `wa.me` or a prepared message |
| Known source | Proven first-touch source with retained evidence | Landing-page URL alone or guessed AI referrer |

Unknown, unresolved, archived, synthetic, legacy and source-unattributed categories must remain visible where they can affect interpretation. Avoid changing underlying historical records just to improve a dashboard percentage.

## First PR scope
- Change the existing **Reached demo** display to **Demo workflow** / **Demo stage** without changing the underlying count.
- Explain prominently that pending/automatically created requests are not bookings or delivered assessments.
- Add a regression test covering pending, linked, admitted, and new records.
- **Do not** change public page URLs, content, redirects, robots, sitemap, schema, GA4 event definitions, forms, leads, demos, Functions, rules, or financial logic.
- A real **confirmed-demo conversion** metric is deferred until the existing demo-state contract is verified on code, safe tests, and new events; there is no retrospective correction of older demos.

## Forward-only verification before the next package
1. Verify exact current main and Hosting/Functions deployment versions independently; a green workflow alone is not proof of live deployment.
2. Verify current schema, Firestore authorization, and event writers from code/emulator tests and, where authorized, minimal read-only checks of new events. Keep raw parent/child information out of issues, PRs and reports.
3. Preserve the existing 2026-11-01 acquisition metric without replaying historical records. For newly introduced operational metrics, record a separate first-live timestamp after deployment, and validate using only subsequently created events.
4. Review the demo-state contract and tests for future requests, including confirmation, completion, no-shows and reschedules. Validate only prospectively captured examples; do not correct previous demo attempts.
5. Measure contact response-time and overdue follow-up only from newly captured communications after the feature release; missing historical logs are **unknown**, not proof no contact occurred.
6. Validate distinct lead, demo attempt, event and payment relationships in code/test fixtures before any future-only reporting joins. Confirm staff and Admin/Founder permissions.
7. Validate future-event metrics against safe controlled records and run existing CI, typecheck, build and focused regression tests; no historical reconciliation or production data repair.

## Next independent, gated packages
- **ADM-02:** authoritative confirmed/delivered demo metrics only after verified demo fields and cohort grain.
- **ADM-03:** contact evidence, ownership and follow-up visibility using existing communication records; no auto-send or fabricated contact.
- **ADM-04:** attribution confidence, raw undecided intent and optional dated repeat enquiry reporting.
- **ADM-05:** consistent cohort-based conversion dashboard, fail-closed on insufficient evidence.
- **ADM-06:** read-only payment-backed outcomes and channel economics after finance joins are validated.

## SEO/AEO/GEO non-regression gate
All admissions-only PRs must have **zero intentional public SEO changes**: no edits to public page content, canonicals, titles, schema, URL routing, sitemap, robots, internal links or prerender configuration. Verify PR file list, changed build outputs and existing SEO smoke checks. Public CRO or discoverability improvements belong in a separate separately approved branch/PR.

## Release sequence
1. Confirm branch diff is limited to the documented scope.
2. Run focused tests, TypeScript checks, required CI and prerender/SEO smoke on exact PR head.
3. Review security and UI regressions; **no automatic merge to main**.
4. After review and explicit approval, merge, verify Hosting deployment and Admin/Founder view; annotate true deployment time and monitor the numbers for regression.
5. If the exact-head CI or deployment status is unknown, mark work **pending verification**, never deployed.

This is a planning/semantics artifact backed by repository source inspection, not an audit of live production counts.


## LG-06A — Due-first operational review ordering (3 December 2026 IST)

Current main inspected at 571744f779e0dc71be1b2ae8c17e00a9e6425b96. Existing Leads & Enquiries V2 already has four ownership buckets, a bounded date filter, due-by-today IST predicate, contact preferences and communication evidence. Its normal Admin Review list prioritises action rank before follow-up date, allowing unscheduled demo review to precede a due lead follow-up without a demo. Preserve the action ranks, but compare due Admin Review rows first, earliest scheduled instant first. Non-due work and equal dates retain existing fallback ordering. No changes to Open, With Teacher, Closed, the existing due-only toggle, dates, canonicalization, permissions, messaging, status or payment truth. No new fetch/listener/collection, contact attempt, follow-up scheduling, KPI or historical correction. The selected enquiry range is still bounded and not a complete backlog; staff must verify actual next action. This is presentation-only daily workload improvement, not proof of missed contact, response SLA, or conversion improvement. Add two pure ordering tests and a component test across action types using synthetic loaded rows; reuse existing admissions-follow-up and integrated regression gates. Isolate internal admissions change from public SEO #926 and acquisition/reporting PRs #972/#974. Exact-head CI and admin browser acceptance pending. No merge/deploy.


## LG-06B — Recorded teacher evidence in the existing admission review (3 December 2026 IST)

Inspected the actual teacher completion writer in demoSessionsLegacy.ts, DemoSession types and teacher completed view. All recorded outcomes including no-shows and reschedule_requested share status=completed. Admin Review previously showed the same workflow label and four response fields; the loaded demo already contains seven optional learning observations. Add a read-only recorded disposition to Admin Review and show recorded observations in its existing dialog. Missing/unknown dispositions remain unknown, teacher decisions are separate from final admin decisions, and missing observations are not a score or proof of inadequate teaching. Explain existing course prefill and payment boundary without changing submission payload, selected values, permissions, status transitions, payment or measurement rules. No new query/listener, dashboard, field, message, historical repair or KPI. Use the existing loaded demo only; records may be stale or incomplete. Existing review dialog still opens a snapshot of a row. Source inspection also found that the existing conversion callable writes null for omitted optional recommendedClassType/followUpCallStatus/followUpCallCompletedAt fields; current V2 submit does not send them. Treat preservation of those fields under partial edits/concurrent updates as a separate release-review issue; do not silently change the service contract or invent values here. Seven pure outcome cases (six parameterized plus one) and two synthetic component cases added to existing suites. Parent ad2badb4b829d3e042bdd9fde37bec99c0ac6543; exact-head CI and admin browser acceptance pending. No merge or deploy.


## LG-06C — Preserve omitted admission fields (3 December 2026 IST)

Reviewed the actual callable adminUpdateDemoConversion in functions/src/demoSessionsLegacy.ts, its export through demoSessions.ts/index.ts, service wrapper and all three repository UI consumers (current LeadsInquiriesWorkspaceV2, LegacyDemoSessionsManagement and LeadsInquiriesWorkspaceLegacy). Both legacy full-edit forms send all nine mutable conversion fields with explicit null/empty clearing. Legacy quick enrol/follow-up/lost actions send only conversionStatus. Current V2 sends six fields and omits recommendedClassType, followUpCallStatus, followUpCallCompletedAt. Existing server wrote null for every omitted field, overwriting unrelated recorded evidence. Correct the existing transaction to apply only the nine validated supplied fields, preserving omitted/undefined values, while explicit null or existing valid blank-string clearing behavior remains intact. Reject a request with no mutable fields instead of recording an empty follow-up history event. No caller in reviewed source sends an empty update. Keep admin authorization, validators, explicit update fields, transaction, immediate last-key replay protection, history and existing metadata unchanged. No new callable, collection, role, read, query, event or workflow. A legacy status-only close now preserves other recorded follow-up evidence, including date; closed rows remain closed, and current V2 explicitly clears the date when closing. No historical repair or automatic changes to existing records; applies to future calls only. No implication that recorded enrolment proves payment. Concurrent disjoint patches preserve each other; full-edit stale snapshots and same-field concurrent updates remain existing last-writer-wins limitations; last-key replay is not durable arbitrary-order deduplication. Existing service type comment records intended contract. Five new actual-callable emulator scenarios inside existing isolated demo-retry workflow (status-only, V2 subset, full explicit clear and invalid date, concurrent disjoint and immediate replay, authorization/invalid/empty). No local emulator executed here. Parent 7f6d65f7d808db9e9cb4e1840d3e64295293c7d0; existing exact-parent CI five success, emulator in progress when checked. Fresh exact-head acceptance and function deployment coordination required. No merge/deploy.
