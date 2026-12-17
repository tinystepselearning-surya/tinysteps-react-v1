# LG-08A — Continuous growth intelligence: comparable acquisition periods
Date: 3 December 2026 IST. Draft PR #972; parent aff724d45e59d5753e7a97b0f8fd89d6465fe363. Reuses LG-02D offline utility and LG-03 aggregate exports (separate PR #974). No runtime or production changes.

## Implementation
Optional --compare-to accepts the previous authorized LG-03 raw aggregate JSON export. Current input remains the raw aggregate with explicit start, end and actual UTC observed-at. Both inputs are reconciled by the existing validator. Compare adjacent, equal-length, completed IST cohorts, reject reverse observation chronology; disclose both observation lags and unresolved candidate changes. Differences and relative changes (fractions, null for zero denominator) are descriptive only. No channel names beyond existing reviewed groups. No persistence, new query, dependency, workflow, raw records or automatic action.

## Operational review
Start with two consecutive seven-day or 28-day cohorts wholly after the approved cutover; choose equal lengths, retain actual receipt times, keep private aggregate files outside git. Prefer similar observation lag; unequal maturity is a limitation, not a correction. Do not claim organic uplift from source mix alone. Review GSC impressions/clicks/CTR at stable canonical owners and country/device filters separately; GA4 diagnostic events do not equal enquiries. Use existing ADM-01 forward-only cohort truth for outcomes only after activation and validated linkage. Do not calculate a cross-cohort conversion rate from unrelated activities, or backfill qualification/payment outcomes.

Example once exports are authorized and both periods complete: node --experimental-strip-types scripts/seo/lead-growth-baseline.mjs --input /local/private/current.json --start CURRENT_START --end CURRENT_END --observed-at ACTUAL_UTC_ISO --compare-to /local/private/previous.json

Four synthetic comparison tests added to the existing six. Execute existing Node test command before release; no actual business counts, CI acceptance, merge or deployment claimed. Prior export must be operator-attested; not signed or authenticated by this offline utility.
