# LG-02C1 — First-party acquisition classifier precedence

Date: 2026-12-03 IST. Base: 4f5f7c96346cab244356dde3c9995b32447a397a. Draft PR #972. No merge or deployment approval.

## Findings

The browser and enrichment callable maintain separate detailed CRM acquisition classifiers. Two concrete precedence differences were found: (1) server Google paid-medium inference could override an explicit Microsoft click ID, whereas client explicit IDs win; (2) client AI-source checks occurred before paid-medium inference for known search providers, whereas server paid-medium inference came first. The server writes canonical lead and inquiry source fields, so this discrepancy can affect interpretation of conflicts. Actual affected lead volume is unknown.

## Decision

Align both detailed classifiers to explicit gclid, explicit msclkid, known Google/Bing paid-medium evidence, AI, social, organic, referral and direct/unknown in that order, preserving the existing Google-before-Microsoft tie and stored channel/source vocabulary. Preserve explicit UTM source strings even where inconsistent with the winning click-ID provider; those strings are observed campaign labels, not authenticated source proof. Retain historical records unchanged; no reclassification or backfill. Ordinary organic, AI, referral and Meta-only cases retain their existing classifications. A bare fbclid maps to the existing Facebook/Meta category, not a Google/Microsoft paid-search class.

The consented GA4 coarse classifier is intentionally distinct and untouched. The older commercial C0 classifier treats fbclid as paid; reconcile KPI projection separately under LG-02D rather than silently change historical reporting. Broad provider-domain matching, untrusted labels, raw versus supplied referrer-domain normalization, conflicting source strings, attribution trust/unknown semantics, server URL minimisation and retention policy are not resolved in this batch.

## Acceptance

12 shared synthetic expected-outcome fixtures exercise browser and actual callable persistence in the existing demo-project Firestore emulator suite, including canonical lead and inquiry parity. The original client unit suite also consumes all 12 fixtures. No new workflow, dependencies, collection, schema, rule, form, analytics consent, SEO or public route changes. Existing emulator workflow is triggered by the callable/test edits. Exact-head CI must run; no live test leads. Prior candidate showed three completed successful checks with ARG-1 running when inspected.

## Next

LG-02C2: inspect merge redirect writer and inquiry ordering, replay protection and enrichment failure/recovery before altering transaction behaviour. LG-02D: reconcile KPI source projection and measurement coverage, including C0 fbclid semantics. Retention/consent decision gate remains open. No production changes.
