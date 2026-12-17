# Commercial parent-intent routing pilot — 16 November 2026

**Release state:** Separate branch / review only. No change to production until reviewed, tested and merged. This is a **navigation and buyer-intent clarity pilot**, not a ranking recovery claim.

## Why this limited change

The November 15 Search Console/GA4/Bing/CRM review found that broad educational search reach is stronger than direct discovery of paid programme pages. The follow-up excludes free games and focuses on parents looking for classes and reading/speaking support.

The existing public Phonics, Reading, Grammar, Speaking, Pricing, group-class, and assessment pages already contain substantial owner-specific guidance, trust evidence and CTAs. We will not rewrite their successful titles, H1s, meta descriptions or canonical targets without a page- and query-scoped India baseline.

Two article conversion exits were mismatched to their **specific** parent question:
- `/blog/how-to-improve-reading-fluency-in-children`: when decoding is mostly accurate but connected reading is effortful, send the **programme comparison** exit to `/reading-classes-for-kids`, whose owner page explicitly separates Phonics from connected-text fluency/comprehension support.
- `/blog/child-gives-one-word-answers`: for short everyday spoken responses, send the **programme comparison** exit to `/spoken-english-classes-for-kids-online`, not the audience-facing Public Speaking owner.

The prominent **Book a free assessment** CTA remains unchanged for both articles. Other reading/phonics and Speaking/communication pages retain their existing choices and ownership.

## Hard no-change boundaries

No changes to: existing URLs, redirects, canonical tags, robots, sitemaps, structured data, page titles/H1s, live programme promises, class fees, demo form, group format, WhatsApp handoff, Firestore lead writes or deduplication, analytics event names, attribution context, Firebase rules, and production.
No game-page SEO changes. Grammar PR #867 remains independent.

## Review and release gates

1. Run `src/tests/seo/blogB11LeadAttribution.spec.ts` and the relevant blog SEO build/route regressions; confirm that all previously protected parent and schools CTA families keep their behaviour.
2. Confirm both destination routes exist and their parent-facing programmes accurately match the article problem.
3. Check a phone and desktop render: the existing one end-of-article CTA card should show the assessment action and corrected programme comparison, with no added overlays or competing CTAs.
4. Inspect the deployed response/canonical and link destination, if later approved. No genuine lead should be submitted as a test.

## Measurement — compare like with like

Report separately for these two article URLs (exclude all games), with source and India filters where available:
- GSC: query/page impressions, clicks, CTR and position for the same weekday-aligned 28-day periods. Do not interpret general GSC growth as a direct result of these two links.
- GA4: article views, `blog_cta_impression`, `blog_program_click` grouped by `destination_path`, and `book_assessment_click` as *intent*, not unique parent leads.
- CRM: canonical new parent–child enquiries and returning episodes, blog attribution where preserved, confirmed/completed demo and enrolled status; do not infer paid admissions from GA4 clicks.

An internal link change may improve parent navigation without changing SEO rankings. Do not conclude success from impressions alone, and do not aggregate repeat clicks as unique parent enquiries.

## Pricing and Reading evidence pass — 16 November 2026

The following figures were recalculated directly from the user's 15 November uploaded exports:
- **Google Search Console, 14 Aug–13 Nov 2026, page totals:** `/pricing`: **37 clicks, 4,643 impressions, 0.80% CTR, 2.55 average position**; `/reading-classes-for-kids`: **4 clicks, 159 impressions, 2.52% CTR, 19.48 average position**.
- **GA4-linked GSC landing-page report, 18 Oct–14 Nov 2026:** Pricing **7/1,183 clicks/impressions**; Reading **2/63**. These metrics are Google organic Search Console data embedded in a GA4 export, not an independent GA4 session count.
- **Google generative-AI feature impressions, 14 Aug–13 Nov:** Pricing **201**; Reading **30**. AI impressions are **not visits, distinct referrals, recommendations or leads**.
- **Unfiltered *site-wide* Queries.csv:** `online phonics classes fees` 74 impressions / 4 clicks / avg position 16.55; `phonics classes fees` 74 / 1 / 14.97; `reading classes for kids near me` 46 / 0 / 8.70; `online reading classes for kids` 23 / 1 / 23.39. These are **NOT Pricing-page or Reading-page query observations**, and none of these exports provides a page-by-query-by-India cross-tabulation. Search Console omits many query rows; aggregate query totals cannot be equated with page totals.

### Interpretation and risk decision

- Pricing is being **shown often without many clicks**, even though its aggregated average position is relatively high. We cannot tell from this dataset whether that represents branded navigational impressions, irrelevant queries, rich-result presentation, or low-intent searches. **No metadata or snippet experiment** is justified yet.
- Reading has an **exposure/discovery** limitation, not established evidence of a poor search snippet. Low-volume query rows and the weaker page-level position do not prove a particular keyword opportunity, but support checking the existing internal pathways.
- The Pricing page already links to the correct Reading programme, but its question grouped *decoding* with Reading even though Reading explicitly sends unstable decoding to Phonics. We made **one parent-fit wording clarification in `src/pages/PricingPage.tsx`**; the pricing table, CTA, metadata and links remain unchanged.
- The two article-programme links earlier in this branch remain the other bounded edits. Do not create a new Reading page, Pricing fee page or query-variant URL.

### Evidence still required before considering any title/meta/canonical alteration

From **Google Search Console → Performance → Search results**, export two independently filtered **Queries** views for the same date range:
1. Page filter **Exact URL** `https://tinystepslearning.com/pricing` plus Country = **India**.
2. Page filter **Exact URL** `https://tinystepslearning.com/reading-classes-for-kids` plus Country = **India**.

Include device and the prior matched comparison period if available; evaluate branded vs nonbranded parent-buying queries, position, snippet accuracy and month-over-month direction. These results are currently **unavailable**. Preserve existing metadata until this evidence is reviewed.

### Post-approval measurement (not yet live)

For the revised Pricing question, watch use of the existing Reading programme link and subsequent assessment clicks, with canonical CRM enquiries and admissions counted separately. For Reading, compare true **India page-level impressions and clicks**, new enquiry episodes, completed assessments, and admissions. Do not interpret historical GA4 aggregate key events as submitted leads or attribute causality without comparable observation windows. The release decision must include mobile and desktop inspection and no-regression confirmation.

## LG-04A — Reconciliation and controlled release candidate, 3 December 2026 IST

Reused PR #926 rather than duplicating the commercial navigation work. Previous head `b12395945d2fbc754fda4720a9f1440ba00f6e3e`: four successful CI checks; 138 commits behind main at review. Main `692115e39e5ce415d45b79e66417405eac773f39`: all three existing pilot paths (conversionFamilies, PricingPage, B11 tests) are byte-identical to their common ancestor, and the three added paths are absent. The merge tree retains current main and only these six intended pilot paths. Both secondary labels now describe the actual learning need in natural parent-facing English. Existing pricing wording clarification retained. Tests assert the exact labels and preserve assessment, decoding and general speaking exits. Reuse the existing pilot workflow unchanged; no additional workflow authored in LG-04A.

Reopened the 3 December supplied Search Console page exports (31 Aug–30 Nov 2026, 92 days, all countries; not page-by-query-by-country evidence):

| Existing owner/article | Web clicks / impressions | Web CTR | Avg position | Generative AI clicks / impressions |
| --- | ---: | ---: | ---: | ---: |
| /phonics | 320 / 12347 | 2.59% | 5.52 | 116 / 3590 |
| /speaking | 164 / 5453 | 3.01% | 8.91 | 74 / 1369 |
| /online-english-classes-for-kids | 98 / 2968 | 3.30% | 6.08 | 39 / 790 |
| /grammar | 20 / 1019 | 1.96% | 9.38 | 8 / 189 |
| /spoken-english-classes-for-kids-online | 15 / 933 | 1.61% | 8.29 | 5 / 98 |
| /reading-classes-for-kids | 5 / 216 | 2.31% | 19.10 | 1 / 39 |
| /pricing | 39 / 4896 | 0.80% | 2.31 | 8 / 226 |
| /blog/child-gives-one-word-answers | 33 / 3168 | 1.04% | 6.87 | 9 / 564 |
| /blog/how-to-improve-reading-fluency-in-children | 1 / 91 | 1.10% | 9.15 | 0 / 3 |

These are page totals, not leads, distinct people, or India-filtered buyer demand. AI report overlaps web; never add them. The reading article has very little traffic; this is a fit correction, not a material near-term traffic forecast. The short-answer article has stronger observed exposure but low click volume. Both destinations' actual owner copy was rechecked on main: reading covers connected text and redirects insecure decoding to Phonics; Spoken English covers fuller everyday answers and separates Public Speaking. No new URL, title, H1, canonical, schema, pricing amount, form or tracking event change. Do not rewrite the five/six programme owners without fresh page-query-country evidence. Use issue #853 for the broader investigation.

Release: retain the draft independently of attribution #972 and reporting #974. Fresh exact-head CI, desktop/mobile checks, baseline evidence (including actual aggregate enquiries where available), and owner approval pending. Post-release compare matched 28-day periods, record actual deployment time and distinguish CTA actions from qualified new enquiries. No production mutation, guaranteed uplift or historical rewrite.

## LG-04B — Discoverability via existing parent guidance, 3 December 2026 IST

Main advanced to 571744f779e0dc71be1b2ae8c17e00a9e6425b96 after #973 merged; previous pilot head d619944ebd37235f863b0cb1e90ab7475b0808aa. Exact main comparison showed no changes in the six inherited pilot paths or the two parent guidance paths. Preserve current main (including GA4 changes) and apply only the eight scoped pilot files. No changes to measurement or consent.

Fresh local read of the supplied December GSC page exports (31 Aug–30 Nov, all countries) confirms: /blog/conversation-skills-for-kids 8 web clicks / 282 impressions (2.84% CTR, position 8.31), AI 0/23; /parents/reading-at-home 6/179 (3.35%, position 17.91), AI 1/35; /blog/how-vocabulary-supports-reading-comprehension 0/136 (position 9.61), AI 0/8. /parents/choosing-course and /parents/speech-confidence had no returned page row in either export; missing row is not zero traffic. Grammar tenses 241/16615 and conjunctions 166/19424 already use the Grammar conversion family; the generic grammar knowledge renderer supports existing C7 contextual handoffs. Reading guidance already links Reading and Phonics; vocabulary/comprehension article already links Reading. Homework guidance and chooser already link Grammar. Do not add duplicate links or rewrite those surfaces merely because commercial traffic is low.

Actual gap: the course chooser's comparison and decision ladder identify Public Speaking but lack an explicit everyday Spoken English owner link; speaking-confidence guidance describes fuller answers and everyday speaking while linking Public Speaking and assessment only. Add one contextual text link in each existing section, preserving all primary CTA and original tracking. The conversation-skills article teaches everyday two-way conversation and the semantic pathway excludes programme relations. Use the existing article-end secondary programme exit to point to the correct Spoken English owner. Preserve its family, program analytics vocabulary and assessment action. Source family labels are not programme destination truth; use existing destination_path for this exit. Parent contextual text links have no new event instrumentation; do not promise separate click measurement where unavailable.

Small parent-fit and discoverability pilot, not an established uplift forecast. No title/H1, schema, URL, sitemap, price, free game, lesson body, new page, tracking, CRM, server or Firebase change. Extend existing gate path filters for the two parent pages, add targeted tests to existing pilot/B11 suites. No additional workflow. Verify exact-head CI and desktop/mobile rendering; do not infer release or actual ranking effects. India-specific page-query evidence and actual leads remain unavailable. The previous LG-04A head's acceptance was in progress when inspected, not fully accepted. No deployment.

## LG-05A — Mobile assessment access, 3 December 2026 IST

Reviewed the actual BookDemoPage, shared PublicAssessmentForm, BookAssessmentForm, AssessmentRequestModal and Header. Existing form inputs have 48px minimum heights and mobile text sizing; concern is full width, 13+ option, contact permission and phone-only flow already implemented. Modal already guards visual viewport/keyboard and has existing tests. Shared form save/enrichment is independently being changed by #972; do not create overlapping changes here.

Confirmed source-level gap: ordinary /book-demo has a mobile anchor, but group variants have only a one-to-one exit above the form and no direct form jump; group anchor target lacks sticky-header scroll margin. Both variants reserve generous mobile hero spacing. Add a mobile-only direct group enquiry link after the existing batch caveat, matching form scroll margins and focusable target containers in both variants, compact mobile hero spacing and a full-width existing mobile demo CTA. Preserve desktop breakpoint layout, all text/SEO metadata and class-sample link, format/concern defaults, source/context, callbacks, form instance count, contact methods, save rules, pricing and offer. No new tracking; no claims of measured conversion lift or keyboard behavior until browser testing. Add three existing-suite regressions, run existing group scope and contact/booking intent tests in pilot gate. No new workflow. Main was 571744f779e0dc71be1b2ae8c17e00a9e6425b96, parent 257a4cda944e576b1ca3d58d8376886390421ad0. Previous LG-04C exact-head check status in progress at review; LG-04B final homepage job cancelled, four other checks passed. Fresh CI and real mobile/browser acceptance required. No deploy.

## LG-05B — Existing evidence access beside the assessment form, 3 December 2026 IST

Reviewed BookDemoPage, TeamPage and its TeacherPortraitsSection/TeachingAssuranceSection, TestimonialsPage, ClassSamplesPage, and frozen C8 trust evidence contract. The booking page already contains class sample links, assessment flow, outcomes, caveats, curriculum and pricing; the individual booking form had no nearby direct links to the academic team and parent feedback. Source review establishes this navigation gap, not a measured trust or conversion deficit. Add a compact optional navigation group immediately after the existing individual form: team, curated first-party parent feedback, current fees. Use the existing canonical routes, retain class samples and lower decision support. Keep the feedback limitation visible; no new credential, rating, guarantee, sample claim, external endorsement, video embed or review schema. Preserve the group variant and batch-matching caveat, public assessment offer, form data/consent/save logic, current metadata, schema and all original content. No new data reads, tracking events or new routes. Links may navigate away; unfinished selections are not newly persisted. This is a navigational improvement only, not a reopening of frozen C8 claim architecture. Add two regression cases and include existing C8 tests in the existing commercial gate. Parent 483c216a4dea3fd7ced5bb3b7ffd0fea12d19881; main unchanged at 571744f779e0dc71be1b2ae8c17e00a9e6425b96 at review. Fresh CI and mobile/desktop acceptance pending; no actual parent conversion uplift verified. No merge or deploy.


## CR-07 — Protect the high-intent form journey
Remove the extra LG-05B navigation immediately after the individual form. Retain team and parent-feedback links with the existing lower "Before You Enrol" decision support, where curriculum, samples and pricing already exist; no second pricing link needed. Keep mobile form access, primary CTA, group path and offer unchanged. No draft personal-data persistence, additional event tracking, new pages or claim of improved conversion. Existing regression assertions updated for the placement and the existing pricing link. Exact CI and mobile/desktop parent journey acceptance pending.
