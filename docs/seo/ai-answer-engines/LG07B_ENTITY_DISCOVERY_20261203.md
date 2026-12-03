# LG-07B — Canonical founder discovery handoff

Date: 3 December 2026 IST. PR #926, parent `1cea73d9b0378bdd770e89e8fdb9554a545e119b`.

## Source reconciliation
- `semanticFacts.ts` owns the organisation name, canonical origin, founder full name, profile path and approved public profile sets. `officialProfiles.ts` and `founderProfiles.ts` consume it separately; Pinterest remains outside organisation sameAs by policy. `schemas.ts` already projects founder Person sameAs separately from organisation sameAs; do not repeat prior schema work.
- Both tracked LLM directories named the founder but omitted the canonical founder URL. Add the same direct first-party profile link near the introduction of each, outside the generated editorial/phonics/vocabulary/answer sections. Existing RSS generator retains introductory material and injects generated AI answer directory links; do not duplicate generated indexes.
- Extend the existing public-facts parity check for the two exact directory entries. No new framework, workflow, dependencies, profile URLs or external claims. Existing identity, source article references and machine-readable corpus unchanged. No title, H1, canonical, robots, schema, sitemap, publication date, CTA, pricing or tracking changes.

## Acceptance and evidence boundaries
- Confirm both directory links survive the real generator and hosting build; verify canonical founder HTML, existing team and founder links, Person/organisation identity separation, and generated resource index endpoints. Run applicable exact-head CI and rendered-link checks; do not treat source-only assertions as release acceptance.
- External platform ownership/accessibility, founder credential and founding-date evidence, learner reach, teacher consent, and fresh native AI citations are not independently verified here. Do not add profiles or modify material claims without evidence. Existing profile identity URLs are unchanged. No claim of ranking or lead uplift. Main and production untouched.
