import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchoolPreview, getSchoolPreviewDirectory } from '../../src/lib/publicSchoolPreviewModel.js';
import { getSchoolDetailPage, getSchoolDetailPages } from '../../src/lib/publicSchoolDetailPages.js';
import { buildSchoolDetailSeo, createPublishedSchoolSeo, PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../../src/lib/publicSchoolSeo.js';
import { readFileSync } from 'node:fs';

const campus=getSchoolPreview('dundigal');
const paths=['pre-primary','daycare','curriculum','admissions','contact'];
test('finite detail catalogue respects current offering and page availability',()=>{
  assert.deepEqual(getSchoolDetailPages(campus).map(page=>page.segment),paths);
  for(const invalid of ['primary','fees','teachers','campus','unknown','__proto__']) assert.equal(getSchoolDetailPage(campus,invalid),null);
  assert.equal(getSchoolDetailPage({...campus,offerings:campus.offerings.filter(item=>item.key!=='daycare')},'daycare'),null);
  assert.equal(getSchoolDetailPage({...campus,detailSegments:[]},'pre-primary'),null);
});
test('each page has distinct metadata, parent content and campus identity',()=>{
  const pages=getSchoolDetailPages(campus);
  assert.equal(new Set(pages.map(page=>page.title)).size,5);
  assert.equal(new Set(pages.map(page=>page.description)).size,5);
  for(const detail of pages){
    const seo=buildSchoolDetailSeo(campus,detail.segment);
    assert.equal(seo.canonicalPath,campus.path+'/'+detail.segment);
    assert.equal(seo.robots,'noindex, nofollow');
    assert.ok(detail.sections.length>=2 && detail.faq.length>=2);
    const web=seo.jsonLd.find(node=>node['@type']==='WebPage');
    assert.equal(web.about['@id'],'https://tinystepslearning.com/schools/dundigal#school');
    assert.equal(seo.jsonLd.find(node=>node['@type']==='BreadcrumbList').itemListElement.length,4);
    assert.equal(seo.jsonLd.some(node=>node['@type']==='Preschool'||node['@type']==='FAQPage'),false);
    assert.doesNotMatch(JSON.stringify(detail),/₹|9:00 AM|CBSE|IB curriculum|Grade 1|guaranteed/i);
  }
});
test('publication metadata supports known detail pages only when parity is explicitly satisfied',()=>{
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
  const requestedPaths=['/schools',campus.path,...paths.map(segment=>campus.path+'/'+segment)];
  const result=createPublishedSchoolSeo({requestedPaths,renderedPaths:requestedPaths,campuses:getSchoolPreviewDirectory()});
  assert.equal(Object.keys(result).length,7);
  assert.match(result[campus.path+'/daycare'].robots,/^index, follow/);
  assert.throws(()=>createPublishedSchoolSeo({requestedPaths:['/schools',campus.path+'/daycare'],renderedPaths:['/schools',campus.path+'/daycare'],campuses:getSchoolPreviewDirectory()}),/campus homepage/);
});
test('preview routes and inquiry reuse stay behind development gate',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  assert.match(read('src/app/routes.tsx'),/path: 'schools\/:campusSlug\/:section'/);
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  assert.match(page,/getSchoolDetailPage\(campus, section\)/);
  assert.match(page,/useState\(detail.programme\)/);
  assert.match(page,/SchoolAdmissionsActions campus=\{campus\}/);
  assert.match(page,/getSchoolDetailPages\(campus\)/);
});

test('Early Years pathway is shared by education and admissions, not daycare',()=>{
  assert.equal(campus.earlyYears.classes.length,3);
  for(const segment of ['pre-primary','admissions']){
    const detail=getSchoolDetailPage(campus,segment);
    assert.match(detail.faq.find(([q])=>q.includes('Early Years classes'))[1],/Pre-K.*3–4.*K1.*4–5.*K2.*5–6/);
  }
  assert.equal(getSchoolDetailPage(campus,'daycare').faq.some(([q])=>q.includes('Early Years classes')),false);
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.equal((page.match(/<EarlyYearsPathway programme=\{campus.earlyYears\}/g)||[]).length,2);
  assert.match(page,/\['pre-primary', 'curriculum', 'admissions'\]\.includes\(detail.segment\)/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});

test('parent search vocabulary and decision guidance remain on distinct approved pages',()=>{
  const pre=getSchoolDetailPage(campus,'pre-primary');
  assert.match(pre.title,/Play School/);
  assert.ok(pre.faq.some(([q])=>q.includes('Nursery, LKG and UKG')));
  assert.ok(getSchoolDetailPage(campus,'daycare').faq.some(([q])=>q.includes('near my home')));
  assert.ok(getSchoolDetailPage(campus,'admissions').faq.some(([q])=>q.includes('compare before enrolling')));
  assert.match(getSchoolDetailPage(campus,'curriculum').title,/Play-Based Early Learning/);
});
