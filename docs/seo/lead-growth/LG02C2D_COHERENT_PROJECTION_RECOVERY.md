# LG-02C2D — Coherent merge projection and bounded recovery

Date: 2026-12-03 IST. Base: 6843887bf130e024435f059aaf398f23e7c912db. Draft PR #972.

## Findings and correction

The existing merge writer selected each first-touch field independently from the earliest or later lead, even copying the later completion marker. This misrepresented missing earliest acquisition evidence. The new merge projection takes the earliest participant's fields only and explicitly stores null for absent fields. Canonical and redirected map updates replace the top-level attribution field rather than deep-merge unrelated nested evidence. Existing per-inquiry history remains intact. Earlier unknown remains unknown; later enrichment belongs to the corresponding receipt and latest projection, not an invented first touch. No backfill or historical data repair. Existing identity/lifecycle and contact rules remain unchanged.

The form saves the lead before optional detached callable enrichment. Add one immediate retry only for unavailable, deadline-exceeded or aborted callable errors, reusing the exact request and saved ID. No retry on other errors, no second lead write, no second conversion event, no new persisted queue or tracking, no delay to parent confirmation. This improves recovery while the browser remains active; it cannot guarantee recovery after a tab closes, a persistent failure, or expiry. Unknown attribution must remain reportable. Keep the callable freshness gate and existing idempotent receipts.

## Acceptance

Three additional real-handler emulator cases and five additional form test cases. The previous legacy copied-marker test explicitly seeds the old historical shape, preserving its independent coverage rather than requiring the corrected writer to reproduce the defect. Run exact-head CI, including anonymous enquiry safety and existing SEO emulator; run full dedupe emulator suite before release. No new workflow, dependencies, database fields, collections, rules or production changes.

## LG-02 handoff

Move to LG-02D and read-only LG-03 in parallel. The current prospective summary already returns canonical parent-child enquiry counts, recorded source groups and unresolved candidate counts; it does not prove qualified/paid outcomes. Existing C0 freezes planning baseline and target, not measured counts. C0 bare fbclid treatment differs from the newer coarse GA4 and prospective CRM projections; resolve measurement semantics explicitly without retroactive relabeling. Retention/consent policy, server payload trust/minimisation, equal-time ownership and legacy aggregate history ambiguity remain release-review items. No automatic release approval; do not add speculative infrastructure.
