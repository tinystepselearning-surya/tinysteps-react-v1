# LSEO-05 — Local SEO, AEO and GEO foundation

## Search entity and route contract
- Campus: https://tinystepslearning.com/schools/dundigal; immutable entity ID adds #school. The current institution schema is Preschool, while the independent campus model can represent future primary education when genuinely available.
- Separate School/Preschool, campus Place, WebPage, BreadcrumbList and directory ItemList identities. Parent organization references the existing Tiny Steps organization ID. Do not attach Tiny Steps' social profiles or self-serving ratings to Little Champs.
- The campus Place uses the confirmed locality, region, postcode and owner-provided Maps link. Full address, telephone, entrance coordinates and Place ID need approval. The iframe viewport is not a verified pin. No guessed hours or reviews.
- Metadata, visible entity summary and parent FAQs are generated from the same current offering projection. Do not add FAQ rich-result markup for a preschool, or claims about AI rankings.
- The shared route manifest drives sitemap and prerender inventory. Shared SEO registry contains only production-approved school pages. Both remain empty for this release: production route parity must be explicitly satisfied. Dev previews are noindex. No production hosting or GBP changes.
- Canonical paths have no trailing slash, following existing site convention.

## Proposed intent ownership (not search-volume evidence)
| Intent | Owner | Condition |
| --- | --- | --- |
| Little Champs, school in Dundigal, current offerings | /schools/dundigal | First campus landing page |
| Preschool / pre-primary / nursery / LKG / UKG | /schools/dundigal/pre-primary | One substantial programme page after class eligibility confirmed; avoid competing separate pages |
| Daycare / childcare in Dundigal | /schools/dundigal/daycare | Confirm hours, ages, daily routine and fee policy |
| Admission / visit / eligibility | /schools/dundigal/admissions | Real contact and enquiry process |
| School fees | /schools/dundigal/fees | Approved fee schedule only |
| Campus address / directions | /schools/dundigal/contact | Verify full postal address, entrance and phone |
| Future primary | /schools/dundigal/primary | Actual offering and necessary approvals; no route/sitemap until ready |

Start with campus homepage as the main local discovery destination. Add supporting pages only when substantial original evidence exists. Nearby locality relevance requires actual catchment and travel evidence; no fake campuses or doorway pages.

## Business Profile handoff (manual, not executed)
Existing listing: Little champs play school and day care. Preserve name and existing profile; verify ownership and management transfer. After production activation set its website to the canonical campus page (optionally a campaign-tagged URL with clean canonical), check entrance pin and official NAP, confirm categories matching the real offerings and update actual hours. Request genuine feedback without incentives. Verify category eligibility in Google before changes. No listing actions in this code change.

## Acceptance
Run npm run test:school-public-seo; existing seo:route-integrity executes the same focused tests. Before release validate real browser DOM including canonical, noindex/index, graph relationships, crawlable parent FAQ content, mobile usability and map controls. Verify rendered HTML, sitemap and hosting HTTP status; review GBP ownership and all claims. No new analytics configuration, operational school roles or backend writes.
