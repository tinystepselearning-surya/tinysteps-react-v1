# LG-02D — Measurement reconciliation and LG-03 baseline handoff

Date: 2026-12-03 IST. Base: 87d6d91ea2d119f6f18d62a2dbe5ae0397bda54b. Draft PR #972.

## Preserve existing owner decision

ADM-01 (12 November) explicitly requires future-only new operational KPIs, no historical reclassification, backfill, exports of raw historic leads, or retrospective conversion reconstruction. Existing ARG-2 acquisition cutover 1 November 2026 IST remains approved and unchanged. Do not turn the 28-day reporting interval into a consent or retention policy.

## Verified authorities and gaps

- Existing getProspectiveAcquisitionSummary is admin/founder-only, aggregate-only, four bounded timestamp slices, maximum 93 days, fail-closed on query overflow. Counts first-observed canonical website parent-child opportunities, not all channels of inbound enquiry, repeats, unique families, or paid customers. Unresolved candidates are outside denominator. Candidate identity duplication currently retains the first encountered eligible record; existing tests do not prove deterministic resolution of conflicting canonical claims. Preserve existing metric and mark this residual quality limitation; do not silently recompute history.
- acquisitionReportingContract.ts validates dates, cutover, count conservation and reviewed channel vocabulary; use it directly. Current ProspectiveAcquisitionSummary UI only performs partial validation. Admin report UI is separately scoped; do not duplicate pending analytics/admin work.
- Frozen commercial C0 uses raw evidence and counts bare fbclid as paid. Speaking attribution consumes C0 first, then detailed diagnostic fallback. ARG-2 groups social as paid/organic unresolved; consented GA4 also does not treat fbclid alone as paid. The existing C0 planning 6–7/day and target 11–12/day are not measured actuals. Preserve legacy C0/Brick13 meanings and dashboards; do not compare them to the new source groups as equivalent. Any future C0 correction needs explicit version/cutover and a separate scoped review.
- leadFunnelAnalytics.ts uses receivedAt cohorts and linked demo records, distinguishes calendar activities and completed/delivered outcomes, and excludes non-delivered outcomes. This is not ARG-2 firstInquiryAt cohort, not confirmed appointment truth or payment truth. A current status is not an as-of historical stage. ADM-01 stage definitions remain authoritative; use existing finance ledger for actual paid outcomes only after validated links.
- GSC query-level results are aggregate visibility, Google AI subset of web; do not join queries to parent identity. GA4 is optional diagnostic evidence, not saved lead or qualified lead authority.

## Implemented offline baseline handoff

Use the existing ARG-2 authorized aggregate response only. No Firebase access, auth credentials, new UI, query, tracking, dependency, collection, workflow or database change. No real response or private report in git. Input is the callable result's data object (not a network envelope). The operator must attest its source and observation time. Existing validator rejects invalid scope/counts; a closed calendar period is not proof of mature cohorts or finished canonicalization. The output reports daily new website enquiry average and source groups, not qualified/paid conversion. Unavailable outcomes and programme breakdown are null, never zero. No release approval.

Initial recommended baseline: 1–28 November 2026 inclusive, using the already approved acquisition metric, observed at actual extraction time. It is a 28-day acquisition baseline, not retrospective new-KPI reporting. No actual counts are available to this branch review. Use the existing authenticated report, obtain only the authorized aggregate response if available, and keep it local. No request to export raw leads.

With the repository's Node 22.22.1:

```bash
node --experimental-strip-types --test scripts/test/lead-growth-baseline.node-test.mjs
node --experimental-strip-types scripts/seo/lead-growth-baseline.mjs \
  --input /local/private/authorized-aggregate.json \
  --start 2026-11-01 --end 2026-11-28 \
  --observed-at ACTUAL_UTC_ISO_INSTANT
```

Replace the observation placeholder with the actual extraction time, canonical UTC ISO including milliseconds. Exit 2 on invalid/unavailable input; never prints raw error snippets. Six synthetic local tests passed on Node 22.16.0 with type stripping; exact script, test and imported contract hashes checked against repository. No new CI workflow. Actual authorized data and exact project Node version acceptance remain outstanding.

## Next major decision

LG-03: establish the approved acquisition baseline from existing aggregate data; separately verify prospective qualification, appointment, delivered assessment and finance truth for future-only outcome measurement. Existing admin and finance architecture only; no duplicate CRM, no raw lead data export or historical KPI reconstruction. LG-04/05: proceed with focused commercial page and parent-intent pilots using existing owners and PR #926 after its actual diff/CI and baseline review; do not hold every independent public improvement for speculative tracking infrastructure.

LG-02 retention approval, server minimisation/trust, equal-time and historical ownership limitations, full dedupe emulator acceptance and current exact-head CI remain release gates. This handoff does not close them or authorize merge/deploy.
