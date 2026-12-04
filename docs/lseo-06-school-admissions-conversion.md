# LSEO-06 — School admissions and campaign readiness

Development-only preview. Little Champs' confirmed offering categories drive a programme selector and enquiry intent selector. A programme card preselects that programme. Phone and WhatsApp destinations are independently approved; the Google listing phone is evidence, not an automatically approved destination. WhatsApp message includes only campus, programme and enquiry purpose. No personal data collection, lead form, automated booking, CRM or School Management writes. Directions remain available.

## Campaign landing URL templates
Canonical campus: https://tinystepslearning.com/schools/dundigal. Campaign links are for use only after publication.
- Google Business Profile: ?utm_source=google&utm_medium=organic&utm_campaign=dundigal_local_school_gbp
- Google Search Ads: ?utm_source=google&utm_medium=cpc&utm_campaign=dundigal_local_school_search
- Facebook Ads: ?utm_source=facebook&utm_medium=paid_social&utm_campaign=dundigal_local_school_social
- Instagram Ads: ?utm_source=instagram&utm_medium=paid_social&utm_campaign=dundigal_local_school_social
- Community QR: ?utm_source=community&utm_medium=qr&utm_campaign=dundigal_local_school_community
- Parent referral: ?utm_source=parent_referral&utm_medium=referral&utm_campaign=dundigal_local_school_referral

Native campaign parameters, no new storage, cookies or tag configuration. The existing analytics trackEvent entry point receives school_contact_click only on an available contact/directions action, with campus slug, selected programme, intent, channel and placement. No phone, name, raw URL, message or other parent/child information is sent. Existing analytics runtime disables emission on development previews. Production school route eligibility, existing restoration changes, event schema and observed GA4/GTM delivery need reconciliation at release. Clicks are NOT leads, bookings or confirmed admissions. Do not mark this click event as a primary advertising conversion without a deliberate measurement decision. Actual leads and enrolled children require separately verified records.

## Acceptance
Run npm run test:school-public-seo. Verify keyboard and mobile programme/intent selection, independent phone and WhatsApp approval, map directions, programme preselection and actual contact destination. No paid campaigns until verified release. No changes to existing online analytics or operations in this increment.
