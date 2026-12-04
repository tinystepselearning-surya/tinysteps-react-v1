import { SCHOOL_SITE_ORIGIN, schoolCampusPath } from './publicSchoolCampuses.js';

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

// Static campaign URLs contain campaign identifiers only, never personal data.
// Use the canonical campus landing page for now; dedicated pages come after content approval.
export function buildSchoolCampaignUrl(campus, campaignKey) {
  if (!Object.hasOwn(CAMPAIGNS, campaignKey)) throw new TypeError('Unknown school campaign');
  const campaign = CAMPAIGNS[campaignKey];
  const url = new URL(SCHOOL_SITE_ORIGIN + schoolCampusPath(campus));
  url.search = new URLSearchParams({
    utm_source: campaign.source, utm_medium: campaign.medium,
    utm_campaign: campus.slug + '_' + campaign.campaign,
  }).toString();
  return url.href;
}
export const SCHOOL_CAMPAIGN_KEYS = Object.freeze(Object.keys(CAMPAIGNS));
