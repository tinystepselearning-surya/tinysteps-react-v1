import { SCHOOL_DIRECTORY_PATH, SCHOOL_FRAMEWORK_PATHS, SCHOOL_SITE_ORIGIN, schoolCampusEntityId, getPublishedSchoolPaths } from './publicSchoolCampuses.js';
import { getSchoolPreviewDirectory } from './publicSchoolPreviewModel.js';
import { getSchoolDetailPage, getSchoolDetailPages } from './publicSchoolDetailPages.js';

const SITE = SCHOOL_SITE_ORIGIN;
const ORG_ID = SITE + '/#educational-organization';
const WEBSITE_ID = SITE + '/#website';
const PREVIEW_ROBOTS = 'noindex, nofollow';
const INDEX_ROBOTS = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
const context = 'https://schema.org';
const href = path => SITE + path;
const ref = id => ({ '@id': id });
const hasOffering = (campus, key) => campus.offerings.some(item => item.key === key);
const currentLabels = campus => campus.offerings.map(item => item.key === 'pre-primary' ? 'Preschool & Pre-primary' : item.label);
const locationText = campus => [campus.locality, campus.region, campus.country].filter(Boolean).join(', ');
const earlyYearsClasses = campus => hasOffering(campus, 'pre-primary') ? campus.earlyYears?.classes ?? [] : [];
const earlyYearsAnswer = campus => earlyYearsClasses(campus).map(level => level.name + ' (' + level.familiarName + ', ages ' + level.minAge + '–' + level.maxAge + ')').join('; ');

export function schoolCampusSummary(campus) {
  const labels = currentLabels(campus).join(' and ');
  return campus.brandName + ' is a school in ' + locationText(campus) + ', managed by ' + campus.managementName + (labels ? ', offering ' + labels.toLowerCase() : '') + '.';
}

export function schoolCampusFaq(campus) {
  return [
    ['Where is ' + campus.brandName + ' located?', campus.brandName + ' is located at ' + (campus.address || locationText(campus)) + '. Use the Google Maps link in the campus location section for directions.'],
    ['Who manages ' + campus.brandName + '?', campus.brandName + ' is managed by ' + campus.managementName + '.'],
    ['What does the school offer?', currentLabels(campus).join(' and ') + '.'],
    ...(hasOffering(campus, 'pre-primary') ? [['Are preschool and pre-primary separate offerings?', 'At this campus, preschool and pre-primary describe the early childhood education offering. Confirm age eligibility and class placement with the school.']] : []),
    ...(earlyYearsClasses(campus).length ? [['What classes are available in the Early Years Programme?', earlyYearsAnswer(campus) + '. Confirm the appropriate class and admission age cut-off with the school.']] : []),
    ...(hasOffering(campus, 'daycare') ? [['Is daycare available?', 'Daycare is a current service at ' + campus.brandName + '. Confirm care hours, age eligibility and availability with the school.']] : []),
    ['How can I find out about eligibility and fees?', 'Confirm the admission age cut-off, class placement, fees and admission availability with the school.'],
    ...(campus.admissionsPhone ? [['How can I contact the school for admissions?', 'Call ' + campus.admissionsPhone + (campus.admissionsWhatsApp === campus.admissionsPhone ? ' or use WhatsApp on the same number' : '') + ' to discuss admissions and campus visits.']] : []),
    ['Can I visit the campus?', 'Use the location section to find the campus and confirm visit arrangements with the school.'],
    ['How can I check my commute to the school?', 'Use the Google Maps directions link to check the route from your home to the ' + campus.locality + ' campus at your usual travel times. Confirm school timings separately.'],
  ];
}

function breadcrumbs(path, name) {
  const entries = [{ name: 'Tiny Steps Learning', path: '/' }, { name: 'Our Schools', path: SCHOOL_DIRECTORY_PATH }];
  if (path !== SCHOOL_DIRECTORY_PATH) entries.push({ name, path });
  return {
    '@context': context, '@type': 'BreadcrumbList', '@id': href(path) + '#breadcrumb',
    itemListElement: entries.map((entry, index) => ({
      '@type': 'ListItem', position: index + 1, name: entry.name, item: href(entry.path),
    })),
  };
}

function pageSchema(meta, mainEntityId) {
  return {
    '@context': context, '@type': 'WebPage', '@id': meta.canonical + '#webpage',
    name: meta.title, description: meta.description, url: meta.canonical,
    isPartOf: ref(WEBSITE_ID), publisher: ref(ORG_ID),
    ...(mainEntityId ? { mainEntity: ref(mainEntityId) } : {}),
    inLanguage: 'en-IN',
  };
}

function metadata(path, title, description, preview) {
  return {
    title: title + (preview ? ' — Preview' : ''),
    description, canonicalPath: path, canonical: href(path), ogType: 'website',
    robots: preview ? PREVIEW_ROBOTS : INDEX_ROBOTS,
  };
}

export function buildSchoolDirectorySeo({ preview = true, campuses = getSchoolPreviewDirectory() } = {}) {
  const meta = metadata(SCHOOL_DIRECTORY_PATH, 'Our Schools | Tiny Steps Learning',
    'Explore Tiny Steps physical schools, our NCF Foundational Stage curriculum, play-based approach and campus locations.', preview);
  const listId = meta.canonical + '#campuses';
  return { ...meta, jsonLd: [
    pageSchema(meta, listId),
    breadcrumbs(SCHOOL_DIRECTORY_PATH, 'Our Schools'),
    { '@context': context, '@type': 'ItemList', '@id': listId, name: 'Tiny Steps school campuses',
      itemListElement: campuses.map((campus, index) => ({
        '@type': 'ListItem', position: index + 1, name: campus.brandName + ' — ' + campus.locality, url: href(campus.path),
      })),
    },
  ] };
}

export function buildSchoolFrameworkSeo(path, { preview = true } = {}) {
  const pages = {
    '/schools/our-approach': ['Our Educational Approach | Tiny Steps Schools', 'Discover our child-centred, play-based approach, guided by NCF-FS 2022, and our commitments to teaching, inclusion and assessment.', 'Our approach'],
    '/schools/curriculum': ['NCF Foundational Stage Curriculum | Tiny Steps Schools', 'Explore our early years curriculum, all 13 NCF-FS curricular goals, developmental domains and the Pre-K, K1 and Balvatika pathway.', 'Curriculum'],
  };
  if (!Object.hasOwn(pages, path)) throw new TypeError('Unknown school framework page');
  const [title, description, label] = pages[path];
  const meta = metadata(path, title, description, preview);
  return { ...meta, jsonLd: [pageSchema(meta), breadcrumbs(path, label)] };
}

export function buildSchoolCampusSeo(campus, { preview = true } = {}) {
  if (!campus || !campus.offerings.length) throw new TypeError('Campus with current offerings required');
  const title = campus.brandName + ' | ' + currentLabels(campus).join(' & ') + ' in ' + campus.locality;
  const meta = metadata(campus.path, title, schoolCampusSummary(campus), preview);
  const hero = campus.media?.find(asset => asset.placement === 'hero');
  if (hero) meta.ogImage = href(hero.src);
  const schoolId = schoolCampusEntityId(campus);
  const placeId = meta.canonical + '#campus-location';
  // The broad internal campus model is independent of its current schema type.
  // Do not use a generic Organization type here: the shared Meta wrapper adds
  // Tiny Steps social profiles to Organization/EducationalOrganization nodes.
  const postalAddress = {
    '@type': 'PostalAddress', addressLocality: campus.locality,
    addressRegion: campus.region, postalCode: campus.postalCode, addressCountry: 'IN',
    ...(campus.streetAddress ? { streetAddress: campus.streetAddress } : {}),
  };
  const address = campus.address && !campus.streetAddress ? campus.address : postalAddress;
  const school = {
    '@context': context,
    '@type': hasOffering(campus, 'primary') ? 'School' : hasOffering(campus, 'pre-primary') ? 'Preschool' : 'School',
    '@id': schoolId, name: campus.brandName, url: meta.canonical,
    description: meta.description, parentOrganization: ref(ORG_ID),
    mainEntityOfPage: ref(meta.canonical + '#webpage'), location: ref(placeId),
    ...(campus.address ? { address } : {}),
    ...(campus.admissionsPhone ? { telephone: campus.admissionsPhone } : {}),
    ...(hero ? { image: { '@type': 'ImageObject', contentUrl: href(hero.src), width: hero.width, height: hero.height, caption: hero.alt } } : {}),
  };
  const place = {
    '@context': context, '@type': 'Place', '@id': placeId,
    name: campus.brandName + ' — ' + campus.locality,
    address,
    ...(campus.mapsShareUrl ? { hasMap: campus.mapsShareUrl } : {}),
  };
  return { ...meta, jsonLd: [pageSchema(meta, schoolId), breadcrumbs(campus.path, campus.brandName), school, place] };
}

export function buildSchoolDetailSeo(campus, segment, { preview = true } = {}) {
  const detail = getSchoolDetailPage(campus, segment);
  if (!detail) throw new TypeError('Unknown school detail page');
  const meta = metadata(detail.path, detail.title, detail.description, preview);
  const crumb = breadcrumbs(campus.path, campus.brandName);
  crumb['@id'] = meta.canonical + '#breadcrumb';
  crumb.itemListElement.push({ '@type': 'ListItem', position: 4, name: detail.label, item: meta.canonical });
  return { ...meta, jsonLd: [
    { ...pageSchema(meta, schoolCampusEntityId(campus)), about: ref(schoolCampusEntityId(campus)) },
    crumb,
  ] };
}

// Only approved paths with a concrete page implementation become exact router
// entries. Parity fails closed for any approved but unimplemented route.
export function resolveSchoolProductionPaths(requestedPaths, campuses) {
  const implemented = new Set([SCHOOL_DIRECTORY_PATH, ...SCHOOL_FRAMEWORK_PATHS, ...campuses.flatMap(campus => [campus.path, ...getSchoolDetailPages(campus).map(detail => detail.path)])]);
  const approved = new Set(getPublishedSchoolPaths());
  const rendered = requestedPaths.filter(path => approved.has(path) && implemented.has(path));
  assertSchoolPublicationParity(requestedPaths, rendered);
  return rendered;
}
export const SCHOOL_PRODUCTION_RENDERED_PATHS = Object.freeze(resolveSchoolProductionPaths(getPublishedSchoolPaths(), getSchoolPreviewDirectory()));

export function assertSchoolPublicationParity(requestedPaths, renderedPaths) {
  const requested = new Set(requestedPaths);
  const rendered = new Set(renderedPaths);
  if (requested.size !== requestedPaths.length || rendered.size !== renderedPaths.length ||
      requested.size !== rendered.size || [...requested].some(path => !rendered.has(path))) {
    throw new Error('School publication mismatch: approved paths must match production-rendered paths.');
  }
}

export function createPublishedSchoolSeo({ requestedPaths, renderedPaths, campuses }) {
  assertSchoolPublicationParity(requestedPaths, renderedPaths);
  const byPath = new Map(campuses.flatMap(campus => [[campus.path, { campus, segment: null }], ...getSchoolDetailPages(campus).map(detail => [detail.path, { campus, segment: detail.segment }])]));
  if (requestedPaths.some(path => path !== SCHOOL_DIRECTORY_PATH && !SCHOOL_FRAMEWORK_PATHS.includes(path) && !byPath.has(path))) {
    throw new Error('School SEO missing a rendered page implementation.');
  }
  if (requestedPaths.length && !requestedPaths.includes(SCHOOL_DIRECTORY_PATH)) {
    throw new Error('School directory missing from published paths.');
  }
  for (const path of requestedPaths) {
    const entry = byPath.get(path);
    if (entry?.segment && !requestedPaths.includes(entry.campus.path)) throw new Error('Published school detail requires its campus homepage.');
  }
  const activeCampuses = campuses.filter(campus => requestedPaths.includes(campus.path));
  if (requestedPaths.length && !activeCampuses.length) throw new Error('Published directory has no active campus.');
  return Object.fromEntries(requestedPaths.map(path => {
    const meta = path === SCHOOL_DIRECTORY_PATH
      ? buildSchoolDirectorySeo({ preview: false, campuses: activeCampuses })
      : SCHOOL_FRAMEWORK_PATHS.includes(path)
        ? buildSchoolFrameworkSeo(path, { preview: false })
        : byPath.get(path).segment
        ? buildSchoolDetailSeo(byPath.get(path).campus, byPath.get(path).segment, { preview: false })
        : buildSchoolCampusSeo(byPath.get(path).campus, { preview: false });
    // Build-time registry is metadata only; JSON-LD is rendered by the page.
    return [path, { title: meta.title, description: meta.description, canonicalPath: meta.canonicalPath, ogType: meta.ogType, robots: meta.robots, ...(meta.ogImage ? { ogImage: meta.ogImage } : {}) }];
  }));
}

export const PUBLIC_SCHOOL_SEO = Object.freeze(createPublishedSchoolSeo({
  requestedPaths: getPublishedSchoolPaths(),
  renderedPaths: SCHOOL_PRODUCTION_RENDERED_PATHS,
  campuses: getSchoolPreviewDirectory(),
}));
export const PUBLIC_SCHOOL_INDEXABLE_PATHS = Object.freeze(Object.keys(PUBLIC_SCHOOL_SEO));
