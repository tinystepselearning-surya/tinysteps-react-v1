# LSEO-12 — Consolidated production release preparation

All school work and preschool recruitment stay in PR #979. Exact published school paths now drive production router entries and the existing shared manifest, SEO registry, sitemap and prerender queues. Development routes retain noindex; the production page receives its approved path explicitly and omits the development banner. Directory and detail navigation are restricted to approved production pages. Main header/footer expose Our Schools only if the directory is published; existing online homepage positioning, /for-schools and protected /school are unchanged. Unknown or unimplemented requested paths fail parity. No draft publication flags changed.

## Release blockers
- Approve campus postal address, admissions phone/WhatsApp and confirmed programme details. Recruitment contact approval is not admissions contact approval. Confirm actual school hours/fees and daycare arrangements before making those claims. Obtain and review authentic photos if available; no fake campus photos.
- Reconcile actual main and analytics restoration history before merge. No new consent, storage, filters or tag configuration; confirm native GA4/GTM behavior and school click delivery in the eventual candidate. Google Business Profile ownership is independent of web release.
- Activate the approved campus root and only approved implemented detail pages in publicSchoolCampuses.js. Verify exact routes, indexable metadata and navigation via the existing production build and CI, including initial HTML canonical, robots, sitemap uniqueness and genuine 404 for unpublished routes.
- Validate desktop/mobile, contact destination, existing online demo behavior, careers terms and closed online recruitment, existing protected routes and SEO baseline. Do not interpret previous-commit CI as final-head acceptance.
- After single merge and hosting deployment, verify HTTP status, response headers, canonical, sitemap and robots in live hosting; submit sitemap and request indexing of approved pages using the existing Search Console property. Indexability is not guaranteed indexing. Do not link GBP to an unpublished destination.

No deployment, merge, external indexing submission or GBP mutation performed in this phase.
