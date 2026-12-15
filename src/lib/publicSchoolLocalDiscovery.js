import { SCHOOL_SITE_ORIGIN, schoolCampusPath, getSchoolCatchment } from './publicSchoolCampuses.js';
import { getSchoolDetailPage } from './publicSchoolDetailPages.js';
import { buildSchoolCampaignUrl, normalizeSchoolContactNumber } from './publicSchoolAdmissions.js';
import { toSchoolPreview } from './publicSchoolPreviewModel.js';

// Editorial intent ownership, not keyword volumes or measured rankings.
export function getSchoolSearchIntents(campus) {
  const groups = [
    ['brand-and-location', 'home', ['school name', 'preschool in the campus locality', 'play school near me', 'preschool comparison']],
    ['early-education', 'pre-primary', ['preschool', 'play school', 'nursery', 'kindergarten', 'LKG', 'UKG', 'pre-primary', 'class eligibility']],
    ['childcare', 'daycare', ['daycare', 'childcare', 'daycare near me']],
    ['learning-approach', 'curriculum', ['play-based learning', 'early childhood education', 'early learning centre']],
    ['admission-decision', 'admissions', ['admissions', 'eligibility and campus visit enquiries']],
    ['fee-decision', 'fees', ['preschool fees', 'academic fees', 'planned optional transport fees']],
    ['visit-and-directions', 'contact', ['school location', 'campus visit', 'directions']],
  ];
  return groups.flatMap(([intent, target, topics]) => {
    const page = target === 'home' ? null : getSchoolDetailPage(campus, target);
    return target !== 'home' && !page ? [] : [{ intent, path: target === 'home' ? schoolCampusPath(campus) : page.path, topics }];
  });
}

// Search inventory only: rows are not rankings or search volumes.
export function getSchoolSearchBenchmark(campus) {
  const topics = [
    ['best preschool', 'pre-primary'], ['preschool', 'pre-primary'], ['play school', 'pre-primary'],
    ['daycare', 'daycare'], ['childcare centre', 'daycare'], ['early learning centre', 'curriculum'],
    ['nursery school', 'pre-primary'], ['kindergarten', 'pre-primary'], ['Montessori-inspired preschool', 'curriculum'],
    ['preschool admissions', 'admissions'], ['preschool fees', 'fees'], ['play-based preschool', 'curriculum'],
  ];
  return getSchoolCatchment(campus).flatMap(area => topics.flatMap(([term, segment]) => {
    const detail = getSchoolDetailPage(campus, segment);
    return detail ? [{ area, query: term + ' near ' + area + ' Hyderabad', targetPath: detail.path, status: 'not-measured' }] : [];
  }));
}

// Public reference details are limited to approved data; observed listing values
// are never promoted automatically to a confirmed name/address/phone.
export function getSchoolCitationReview(campus, { publishedPaths = [], ownershipVerified = false } = {}) {
  const path = schoolCampusPath(campus);
  const phone = normalizeSchoolContactNumber(campus.location.approvedAdmissionsPhone);
  const address = typeof campus.location.approvedPostalAddress === 'string' && campus.location.approvedPostalAddress.trim() || null;
  const blockers = [];
  if (!ownershipVerified) blockers.push('business-profile-ownership-unverified');
  if (!address) blockers.push('postal-address-unapproved');
  if (!phone) blockers.push('campus-phone-unapproved');
  if (!campus.location.verifiedEntranceCoordinates) blockers.push('entrance-pin-unverified');
  if (!campus.location.verifiedPlaceId) blockers.push('place-id-unverified');
  if (!publishedPaths.includes(path)) blockers.push('website-not-published');
  return {
    campus: campus.slug,
    officialWebsite: SCHOOL_SITE_ORIGIN + path,
    publicBrand: campus.brandName,
    managementName: campus.managementName,
    observedListingName: campus.listedBusinessName,
    locality: campus.locality,
    region: campus.region,
    postalCode: campus.postalCode,
    country: campus.country,
    approvedAddress: address,
    approvedPhone: phone,
    mapsShareUrl: campus.location.mapsShareUrl,
    status: blockers.length ? 'pending-verification' : 'ready-for-owner-review',
    blockers,
  };
}

export function schoolVisitGuidance(campus) {
  return [
    ['Check the journey from your home', 'The campus is in ' + campus.locality + ', ' + campus.region + '. Use the campus directions link to check your own route and travel time during your usual drop-off and pickup hours.'],
    ['Ask about the right programme', 'Discuss the available educational or childcare offerings and which arrangements fit your child’s needs and your family’s schedule.'],
    ['Confirm before you travel', 'Ask the school about admission availability, actual hours, fees and visit arrangements. A directions link does not confirm an appointment.'],
  ];
}

/** Offline editorial handoff only. No profile access, mutation or automated submission. */
export function getSchoolBusinessProfileDraft(campus, { publishedPaths = [], ownershipVerified = false, livePageVerified = false } = {}) {
  const preview = toSchoolPreview(campus);
  if (!preview) return null;
  const citation = getSchoolCitationReview(campus, { publishedPaths, ownershipVerified });
  const offerings = preview.offerings.map(item => item.key);
  const prePrimary = offerings.includes('pre-primary');
  const daycare = offerings.includes('daycare');
  const services = [prePrimary && 'preschool and pre-primary education', daycare && 'daycare'].filter(Boolean);
  const description = preview.brandName + ' is located in ' + preview.locality + ', ' + preview.region +
    ' and is managed by ' + preview.managementName + '. ' +
    (services.length ? 'The campus offers ' + services.join(' and ') + '. ' : '') +
    (prePrimary ? 'Our educational vision is to encourage curiosity, communication, independence and purposeful play in the early years. ' : '') +
    'Families can contact the school to discuss programme eligibility, arrangements and campus visits.';
  const websiteBlockers = [];
  if (ownershipVerified !== true) websiteBlockers.push('business-profile-ownership-unverified');
  if (!publishedPaths.includes(preview.path)) websiteBlockers.push('website-not-published');
  if (livePageVerified !== true) websiteBlockers.push('live-page-not-verified');
  return {
    campus: preview.slug,
    mode: 'manual-owner-review',
    existingListingName: citation.observedListingName,
    mapsShareUrl: preview.mapsShareUrl,
    preserveExistingProfile: true,
    proposedDescription: description,
    categoryCandidates: [prePrimary && 'Preschool', daycare && 'Day care center'].filter(Boolean),
    primaryCategoryCandidate: prePrimary ? 'Preschool' : daycare ? 'Day care center' : null,
    approvedAddress: citation.approvedAddress,
    approvedPhone: citation.approvedPhone,
    businessHours: null,
    canonicalWebsite: citation.officialWebsite,
    campaignWebsite: buildSchoolCampaignUrl(preview, 'google-business-profile'),
    websiteLinkStatus: websiteBlockers.length ? 'blocked' : 'ready-for-owner-review',
    websiteBlockers,
    reviewRequestLink: null,
    approvedCampusPhotos: preview.media,
    identityBlockers: citation.blockers,
  };
}
