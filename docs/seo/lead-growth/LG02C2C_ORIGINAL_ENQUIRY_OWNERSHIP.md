# LG-02C2C — Original enquiry ownership

Date: 2026-12-03 IST. Base: c886aba1a5565a1c77992171d8801e73e977f55d. Draft PR #972; no release approval.

The direct enrichment path used the canonical root marker as a submission receipt. After deduplication, that marker can belong to a different inquiry (including the existing fieldwise fallback or chronological promotion). An original un-enriched inquiry could therefore be silently skipped. Conversely, without a root marker a later original submission could overwrite the earlier acquisition summary.

The direct path now reads its own inquiry transactionally. Accepted receipts are immutable; unmerged legacy enriched roots remain successful no-ops for compatibility. For aggregated leads require the original receipt and matching sourceLeadId; do not recreate missing history. Keep the existing lead creation freshness gate. Write attribution to the original receipt and project it to canonical first/latest only at the applicable distinct-time boundary; update the attribution map as a single field rather than merging nested keys. No new fields, collections, indexes, workflows, permissions, lead-save or dedupe changes. Missing or ambiguous history is not repaired.

Five synthetic real-handler emulator cases cover a copied later marker, earlier promotion, middle original, missing receipt and legacy no-op. Run existing exact-head gates; previous candidate checks still running at initial review. Full existing dedupe emulator acceptance remains required.

Residual scope: merge-time fieldwise fallback still can temporarily misrepresent missing earliest attribution; equal timestamps, aggregate legacy receipt provenance, nested redirects, detached recovery, server URL minimisation, source trust and retention decision remain open. This patch neither rewrites historical records nor implements a retry queue. No deployment. LG-02D and read-only LG-03 should proceed without waiting for speculative extra architecture.
