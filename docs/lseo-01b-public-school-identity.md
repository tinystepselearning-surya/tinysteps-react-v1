# Public school identity and homepage (LSEO-01B–04)

Scope: public marketing only. No school permissions, operational registry, CRM writes, Firestore, production hosting, analytics or existing online course changes.

- Permanent directory /schools and campus /schools/dundigal. Little Champs is the current brand, managed by Tiny Steps.
- One pre-primary offering covers preschool; daycare is a distinct service. Primary is planned only and not publicly offered.
- Stable campus entity ID uses the canonical URL plus #school.
- Owner-supplied Maps link and embed are separate inputs; iframe coordinates are not verified entrance coordinates.
- Listed address/phone are evidence only. Approve complete postal address, admissions phone and WhatsApp, entrance pin, Place ID, ownership, age/class eligibility, fees, timings, facilities, actual teacher/campus photos and admission process before activation.
- Current preview routes exist only in Vite development mode. No indexable route manifest, nav or sitemap entries yet.
- Homepage draft includes education vision, programme cards, visit journey, location, FAQ. No invented facilities, reviews, fees, photos, admissions form or operational writes.
- No custom analytics consent mechanism. Existing analytics remains unchanged.
- Next: review on mobile and desktop, approve copy and real evidence, then add production routing, canonical metadata, school-specific structured data (avoid assigning parent social URLs to school), existing manifest/prerender/sitemap, local attribution and verified contact actions in a dedicated release.
- Use one genuine campus page, not doorway pages. Local keyword intent: brand and locality on campus; pre-primary / nursery / kindergarten on one programme page; daycare on service page; admissions and fees only with approved details. Nearby locality claims require actual travel/catchment evidence. Review counts and rank snapshots are not ranking guarantees.

Focused tests: node --test scripts/test/public-school-campus-identity.node-test.mjs scripts/test/public-school-preview.node-test.mjs
