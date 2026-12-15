import { PUBLIC_SCHOOL_CAMPUSES, getPublicSchoolCampus, schoolCampusPath } from './publicSchoolCampuses.js';
import { getApprovedSchoolMedia } from './publicSchoolMedia.js';
function permittedMapUrl(value, kind) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (kind === 'embed' && url.origin === 'https://www.google.com' && url.pathname === '/maps/embed' && url.searchParams.has('pb')) return url.href;
    if (kind === 'share' && url.origin === 'https://maps.app.goo.gl' && /^\/[A-Za-z0-9]+$/.test(url.pathname)) return url.href;
  } catch { /* Omit invalid URLs. */ }
  return null;
}
export function toSchoolPreview(campus) {
  if (!campus || !['draft', 'published'].includes(campus.publication)) return null;
  if (!campus.pages.some(page => page.segment === '' && ['draft', 'published'].includes(page.publication))) return null;
  const { slug, brandName, managementName, locality, region, country, postalCode } = campus;
  return {
    slug, path: schoolCampusPath(campus), brandName, managementName, locality, region, country, postalCode,
    offerings: campus.offerings.filter(item => item.availability === 'current').map(({ key, label }) => ({ key, label })),
    earlyYears: campus.offerings.some(item => item.key === 'pre-primary' && item.availability === 'current') && campus.earlyYears?.classes?.length ? campus.earlyYears : null,
    detailSegments: campus.pages.filter(page => page.segment && ['draft', 'published'].includes(page.publication)).map(page => page.segment),
    media: getApprovedSchoolMedia(campus),
    address: campus.location.approvedPostalAddress || null,
    streetAddress: campus.location.approvedPostalAddress ? campus.location.approvedStreetAddress || null : null,
    admissionsPhone: campus.location.approvedAdmissionsPhone || null,
    admissionsWhatsApp: campus.location.approvedAdmissionsWhatsApp || null,
    mapsShareUrl: permittedMapUrl(campus.location.mapsShareUrl, 'share'),
    mapsEmbedUrl: permittedMapUrl(campus.location.mapsEmbedUrl, 'embed'),
  };
}
export function getPublishedSchoolDirectory(publishedPaths) {
  const paths = new Set(publishedPaths);
  if (!paths.has('/schools')) return [];
  return getSchoolPreviewDirectory().filter(campus => paths.has(campus.path)).map(campus => ({
    ...campus,
    detailSegments: campus.detailSegments.filter(segment => paths.has(campus.path + '/' + segment)),
  }));
}
export function getSchoolPreviewDirectory() {
  return PUBLIC_SCHOOL_CAMPUSES.map(toSchoolPreview).filter(Boolean);
}
export function getSchoolPreview(slug) {
  return toSchoolPreview(getPublicSchoolCampus(slug));
}
