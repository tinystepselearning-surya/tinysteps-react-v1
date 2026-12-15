import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import { isPublicAnalyticsPath } from '../../src/lib/publicAnalyticsPathPolicy.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPublicSchoolCampus, getPublishedSchoolPaths } from '../../src/lib/publicSchoolCampuses.js';
import { getSchoolPreview, getSchoolPreviewDirectory, toSchoolPreview } from '../../src/lib/publicSchoolPreviewModel.js';
const campus = getPublicSchoolCampus('dundigal');
const source = path => readFileSync(new URL('../../' + path, import.meta.url),'utf8');
test('directory and campus share one identity', () => {
  assert.deepEqual(getSchoolPreviewDirectory().map(x => x.path), ['/schools/dundigal']);
  assert.equal(getSchoolPreview('dundigal').brandName, 'Little Champs');
  assert.equal(getSchoolPreview('unknown'), null);
  assert.equal(toSchoolPreview({...campus,publication:'planned'}),null);
  assert.equal(toSchoolPreview({...campus,pages:[]}),null);
});
test('projection excludes planned stages and unapproved contact fields', () => {
  const view = getSchoolPreview('dundigal');
  assert.deepEqual(view.offerings.map(item => item.key),['pre-primary','daycare']);
  assert.equal(view.address,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India');
  assert.equal(view.streetAddress,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram');
  assert.equal(toSchoolPreview({...campus,location:{...campus.location,approvedPostalAddress:null}}).streetAddress,null);
  assert.equal(view.admissionsPhone,'+91 96183 98383');
  assert.equal(view.admissionsWhatsApp,'+91 96183 98383');
  const unapproved = toSchoolPreview({...campus,location:{...campus.location,approvedAdmissionsPhone:null,approvedAdmissionsWhatsApp:null}});
  assert.equal(unapproved.admissionsPhone,null);
  assert.equal(unapproved.admissionsWhatsApp,null);
  assert.equal('listedPhone' in view,false);
  assert.equal('verifiedEntranceCoordinates' in view,false);
  assert.deepEqual(getPublishedSchoolPaths(),EXPECTED_SCHOOL_PATHS);
});
test('maps URLs are validated independently', () => {
  const view = getSchoolPreview('dundigal');
  assert.equal(view.mapsShareUrl,campus.location.mapsShareUrl);
  assert.equal(new URL(view.mapsEmbedUrl).origin,'https://www.google.com');
  const invalid = toSchoolPreview({...campus,location:{...campus.location,mapsShareUrl:'javascript:alert(1)',mapsEmbedUrl:'https://www.google.com.example.org/maps/embed?pb=foo'}});
  assert.equal(invalid.mapsShareUrl,null);
  assert.equal(invalid.mapsEmbedUrl,null);
});
test('router preview is development only and does not replace school routes', () => {
  const routes = source('src/app/routes.tsx');
  const gate = routes.match(/\.\.\.\(import\.meta\.env\.DEV \? \[\s*\{ path: 'schools',[\s\S]*?\] : SCHOOL_PRODUCTION_RENDERED_PATHS\.map/);
  assert.ok(gate);
  assert.match(gate[0], /path: 'schools\/:campusSlug'/);
  assert.doesNotMatch(gate[0], /path: 'school'/);
  assert.match(routes,/path: 'for-schools'/);
});
test('homepage respects preview robots, deferred map and no unapproved admissions transport', () => {
  const page = source('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  assert.equal((page.match(/robots=\{seo\.robots\}/g)||[]).length,3);
  assert.equal((page.match(/robots="noindex, nofollow"/g)||[]).length,1);
  assert.match(page,/buildSchoolCampusSeo\(campus, \{ preview \}\)/);
  assert.match(page,/buildSchoolDirectorySeo\(\{ preview, campuses \}\)/);
  assert.match(page,/schoolCampusFaq\(campus\)/);
  assert.match(page,/showMap && campus\.mapsEmbedUrl/);
  assert.match(page,/loading="lazy"/);
  assert.match(page,/title=\{'Google Maps location/);
  assert.doesNotMatch(page,/listedPhone|listedAddress|<form\b|fetch\(|firebase/);
  for(const id of ['approach','programmes','admissions','visit','faq']) assert.ok(page.includes('id="' + id + '"'));
});
test('school sitemap stays registry-driven and analytics eligibility is limited to approved public school pages', () => {
  assert.doesNotMatch(source('src/lib/publicRouteManifest.js'), /['"]\/schools(?:\/|['"])/);
  const policy = source('src/lib/publicAnalyticsPathPolicy.js');
  const explicitSchoolPaths = [...policy.matchAll(/['"](\/schools(?:\/[a-z0-9_-]+)*)['"]/g)].map(match=>match[1]);
  assert.deepEqual(explicitSchoolPaths,EXPECTED_SCHOOL_PATHS);
  for(const route of EXPECTED_SCHOOL_PATHS) assert.equal(isPublicAnalyticsPath(route),true,route);
  for(const route of ['/schools/unknown','/schools/dundigal/primary','/schools/dundigal/private','/schools/dundigal/contact/private','/school','/school/owned','/school/owned/login','/school-preview/dundigal']) assert.equal(isPublicAnalyticsPath(route),false,route);
});
