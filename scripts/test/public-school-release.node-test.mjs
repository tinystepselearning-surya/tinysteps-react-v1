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
test('current release retains zero unapproved published school paths',()=>{
  assert.deepEqual(getPublishedSchoolPaths(),[]);
  assert.deepEqual(SCHOOL_PRODUCTION_RENDERED_PATHS,[]);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,[]);
  assert.deepEqual(getPublishedSchoolDirectory(SCHOOL_PRODUCTION_RENDERED_PATHS),[]);
  for(const routes of [PUBLIC_ROUTE_MANIFEST.map(entry=>entry.path),Object.keys(PUBLIC_SCHOOL_SEO),SITEMAP_STATIC_ROUTES,PRERENDER_STATIC_ROUTES]) assert.equal(routes.some(path=>path==='/schools'||path.startsWith('/schools/')),false);
});
test('exact production routes are limited to implemented approved pages',()=>{
  const approved=['/schools',root,root+'/pre-primary'];
  assert.deepEqual(resolveSchoolProductionPaths(approved,campuses),approved);
  const projected=getPublishedSchoolDirectory(approved);
  assert.equal(projected.length,1);
  assert.deepEqual(projected[0].detailSegments,['pre-primary']);
  for(const path of [root+'/primary',root+'/fees','/school','/schools/unknown']) assert.throws(()=>resolveSchoolProductionPaths([...approved,path],campuses),/publication mismatch/);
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
