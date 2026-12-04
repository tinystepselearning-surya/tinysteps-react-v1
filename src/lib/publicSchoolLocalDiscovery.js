import { SCHOOL_SITE_ORIGIN, schoolCampusPath } from './publicSchoolCampuses.js';
import { getSchoolDetailPage } from './publicSchoolDetailPages.js';
import { normalizeSchoolContactNumber } from './publicSchoolAdmissions.js';

// Editorial intent ownership, not keyword volumes or measured rankings.
export function getSchoolSearchIntents(campus) {
  const groups = [
    ['brand-and-location', 'home', ['school name', 'preschool in the campus locality']],
    ['early-education', 'pre-primary', ['preschool', 'pre-primary', 'class eligibility']],
    ['childcare', 'daycare', ['daycare', 'childcare']],
    ['learning-approach', 'curriculum', ['play-based learning', 'early childhood education']],
    ['admission-decision', 'admissions', ['admissions', 'fees and eligibility enquiries']],
    ['visit-and-directions', 'contact', ['school location', 'campus visit', 'directions']],
  ];
  return groups.flatMap(([intent, target, topics]) => {
    const page = target === 'home' ? null : getSchoolDetailPage(campus, target);
    return target !== 'home' && !page ? [] : [{ intent, path: target === 'home' ? schoolCampusPath(campus) : page.path, topics }];
  });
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
