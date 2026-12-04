import { SCHOOL_SITE_ORIGIN, schoolCampusPath } from './publicSchoolCampuses.js';
import { getSchoolDetailPage } from './publicSchoolDetailPages.js';

const INTENTS = Object.freeze(['admissions', 'campus-visit']);
const CHANNELS = Object.freeze(['phone', 'whatsapp', 'directions']);
const CAMPAIGNS = Object.freeze({
  'google-business-profile': Object.freeze({ source: 'google', medium: 'organic', campaign: 'local_school_gbp' }),
  'google-search-ads': Object.freeze({ source: 'google', medium: 'cpc', campaign: 'local_school_search' }),
  'facebook-ads': Object.freeze({ source: 'facebook', medium: 'paid_social', campaign: 'local_school_social' }),
  'instagram-ads': Object.freeze({ source: 'instagram', medium: 'paid_social', campaign: 'local_school_social' }),
  'community-qr': Object.freeze({ source: 'community', medium: 'qr', campaign: 'local_school_community' }),
  'parent-referral': Object.freeze({ source: 'parent_referral', medium: 'referral', campaign: 'local_school_referral' }),
});

const CAMPAIGN_TARGETS = Object.freeze({
  'google-business-profile': Object.freeze(['home']),
  'google-search-ads': Object.freeze(['home', 'pre-primary', 'daycare', 'admissions']),
  'facebook-ads': Object.freeze(['home', 'pre-primary', 'daycare', 'admissions']),
  'instagram-ads': Object.freeze(['home', 'pre-primary', 'daycare', 'admissions']),
  'community-qr': Object.freeze(['home', 'admissions']),
  'parent-referral': Object.freeze(['home', 'admissions']),
});
const PAID_CAMPAIGNS = new Set(['google-search-ads', 'facebook-ads', 'instagram-ads']);

export function getSchoolEnquiryOptions(campus) {
  return [{ key: 'not-sure', label: 'Help me choose' }, ...campus.offerings.map(({ key, label }) => ({ key, label }))];
}

function validSelection(campus, programme, intent) {
  if (!INTENTS.includes(intent) || !getSchoolEnquiryOptions(campus).some(option => option.key === programme)) {
    throw new TypeError('Invalid school enquiry selection');
  }
}

export function normalizeSchoolContactNumber(value) {
  // Require explicit international country code; never infer WhatsApp availability from a phone listing.
  if (typeof value !== 'string' || !/^\+[\d ()-]+$/.test(value.trim())) return null;
  const number = value.trim().replace(/[ ()-]/g, '');
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function buildSchoolContactActions(campus, programme = 'not-sure', intent = 'admissions') {
  validSelection(campus, programme, intent);
  const option = getSchoolEnquiryOptions(campus).find(item => item.key === programme);
  const phone = normalizeSchoolContactNumber(campus.admissionsPhone);
  const whatsapp = normalizeSchoolContactNumber(campus.admissionsWhatsApp);
  const message = 'Hello ' + campus.brandName + ', ' + campus.locality + '. I would like to ' +
    (intent === 'campus-visit' ? 'ask about arranging a campus visit' : 'enquire about admissions') +
    '. Programme: ' + option.label + '. Please share the next steps. Thank you.';
  return {
    phoneHref: phone ? 'tel:' + phone : null,
    whatsappHref: whatsapp ? 'https://wa.me/' + whatsapp.slice(1) + '?text=' + encodeURIComponent(message) : null,
    directionsHref: campus.mapsShareUrl || null,
  };
}

export function buildSchoolContactEvent(campus, programme, intent, channel, placement) {
  validSelection(campus, programme, intent);
  if (!CHANNELS.includes(channel) || !['admissions', 'visit'].includes(placement)) throw new TypeError('Invalid school contact action');
  const actions = buildSchoolContactActions(campus, programme, intent);
  if (!actions[channel === 'directions' ? 'directionsHref' : channel + 'Href']) return null;
  return {
    name: 'school_contact_click',
    params: { category: 'owned_school', item_id: campus.slug, program: programme, intent, interaction_type: channel, placement },
  };
}

// Static UTM values are generated only from reviewed channel and page keys.
// Existing home URLs remain unchanged. A draft URL is not a live ad destination.
export function buildSchoolCampaignUrl(campus, campaignKey, target = 'home') {
  if (!Object.hasOwn(CAMPAIGNS, campaignKey)) throw new TypeError('Unknown school campaign');
  if (!CAMPAIGN_TARGETS[campaignKey].includes(target)) throw new TypeError('Unsupported school campaign target');
  const campusPath = schoolCampusPath(campus);
  const detail = target === 'home' ? null : getSchoolDetailPage(campus, target);
  if (target !== 'home' && !detail) throw new TypeError('School campaign target is unavailable');
  const campaign = CAMPAIGNS[campaignKey];
  const url = new URL(SCHOOL_SITE_ORIGIN + (detail ? campusPath + '/' + detail.segment : campusPath));
  url.search = new URLSearchParams({
    utm_source: campaign.source, utm_medium: campaign.medium,
    utm_campaign: campus.slug + '_' + campaign.campaign + (target === 'home' ? '' : '_' + target.replaceAll('-', '_')),
  }).toString();
  return url.href;
}

// Offline release review only. No advertising account, analytics or GBP writes.
// Evidence flags are deliberately not inferred from source code or a live link.
export function getSchoolCampaignReadiness(campus, {
  publishedPaths = [], livePageVerified = false, contactDeliveryVerified = false,
  measurementVerified = false, businessProfileOwnershipVerified = false,
} = {}) {
  const actions = buildSchoolContactActions(campus);
  const hasContact = Boolean(actions.phoneHref || actions.whatsappHref);
  const active = new Set(publishedPaths);
  const results = [];
  for (const campaignKey of Object.keys(CAMPAIGNS)) {
    for (const target of CAMPAIGN_TARGETS[campaignKey]) {
      if (target !== 'home' && !getSchoolDetailPage(campus, target)) continue;
      const preparedUrl = buildSchoolCampaignUrl(campus, campaignKey, target);
      const path = new URL(preparedUrl).pathname;
      const blockers = [];
      if (!active.has(path)) blockers.push('destination-not-published');
      if (!livePageVerified) blockers.push('live-page-not-verified');
      if (campaignKey === 'google-business-profile') {
        if (!businessProfileOwnershipVerified) blockers.push('business-profile-ownership-not-verified');
      } else {
        if (!hasContact) blockers.push('admissions-contact-not-approved');
        if (!contactDeliveryVerified) blockers.push('contact-delivery-not-verified');
        if (PAID_CAMPAIGNS.has(campaignKey) && !measurementVerified) blockers.push('measurement-not-verified');
      }
      results.push({ campaignKey, target, path, preparedUrl, status: blockers.length ? 'blocked' : 'ready-for-review', blockers });
    }
  }
  return results;
}
export const SCHOOL_CAMPAIGN_KEYS = Object.freeze(Object.keys(CAMPAIGNS));
