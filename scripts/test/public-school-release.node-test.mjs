import { EXPECTED_SCHOOL_PATHS, EXPECTED_ALL_SCHOOL_PUBLIC_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPublishedSchoolDirectory, getSchoolPreviewDirectory } from '../../src/lib/publicSchoolPreviewModel.js';
import { resolveSchoolProductionPaths, SCHOOL_PRODUCTION_RENDERED_PATHS, PUBLIC_SCHOOL_INDEXABLE_PATHS, PUBLIC_SCHOOL_SEO } from '../../src/lib/publicSchoolSeo.js';
import { getPublishedSchoolPaths } from '../../src/lib/publicSchoolCampuses.js';
import { PUBLIC_ROUTE_MANIFEST } from '../../src/lib/publicRouteManifest.js';
import { SITEMAP_STATIC_ROUTES, PRERENDER_STATIC_ROUTES } from '../seo-route-inventory.mjs';

const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const campuses=getSchoolPreviewDirectory();
const root=campuses[0].path;
test('current release keeps approved campus pages and recruitment URLs distinct from draft routes',()=>{
  assert.deepEqual(getPublishedSchoolPaths(),EXPECTED_SCHOOL_PATHS);
  assert.deepEqual(SCHOOL_PRODUCTION_RENDERED_PATHS,EXPECTED_SCHOOL_PATHS);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
  const published=getPublishedSchoolDirectory(SCHOOL_PRODUCTION_RENDERED_PATHS);
  assert.equal(published.length,1);
  assert.deepEqual(published[0].detailSegments,['pre-primary','daycare','curriculum','admissions','fees','contact']);
  assert.equal(published[0].admissionsPhone,'+91 96183 98383');
  assert.equal(published[0].admissionsWhatsApp,'+91 96183 98383');
  assert.equal(published[0].address,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India');
  assert.deepEqual(Object.keys(PUBLIC_SCHOOL_SEO),EXPECTED_SCHOOL_PATHS);
  for(const routes of [PUBLIC_ROUTE_MANIFEST.map(entry=>entry.path),SITEMAP_STATIC_ROUTES,PRERENDER_STATIC_ROUTES]) assert.deepEqual(routes.filter(path=>path==='/schools'||path.startsWith('/schools/')).sort(),[...EXPECTED_ALL_SCHOOL_PUBLIC_PATHS].sort());
});
test('exact production routes are limited to implemented approved pages',()=>{
  const approved=['/schools',root,root+'/pre-primary'];
  assert.deepEqual(resolveSchoolProductionPaths(approved,campuses),approved);
  const projected=getPublishedSchoolDirectory(approved);
  assert.equal(projected.length,1);
  assert.deepEqual(projected[0].detailSegments,['pre-primary']);
  for(const path of [root+'/primary',root+'/teachers','/school','/schools/unknown']) assert.throws(()=>resolveSchoolProductionPaths([...approved,path],campuses),/publication mismatch/);
});
test('production uses exact registry paths and draft-only preview routes',()=>{
  const routes=read('src/app/routes.tsx');
  assert.match(routes,/SCHOOL_PRODUCTION_RENDERED_PATHS\.map\(path =>/);
  assert.match(routes,/publishedPath=\{path\}/);
  assert.match(routes,/import\.meta\.env\.DEV \? \[/);
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  assert.match(page,/getPublishedSchoolDirectory\(SCHOOL_PRODUCTION_RENDERED_PATHS\)/);
  assert.match(page,/\{preview && <div role="status"/);
  assert.match(page,/buildSchoolCampusSeo\(campus, \{ preview \}\)/);
  for(const path of ['src/components/common/Header.tsx','src/components/common/Footer.tsx']) assert.match(read(path),/getPublishedSchoolPaths\(\)\.includes\('\/schools'\)/);
});
