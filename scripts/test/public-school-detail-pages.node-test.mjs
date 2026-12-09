import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchoolPreview, getSchoolPreviewDirectory, getPublishedSchoolDirectory } from '../../src/lib/publicSchoolPreviewModel.js';
import { getSchoolDetailPage, getSchoolDetailPages } from '../../src/lib/publicSchoolDetailPages.js';
import { buildSchoolDetailSeo, createPublishedSchoolSeo, PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../../src/lib/publicSchoolSeo.js';
import { readFileSync } from 'node:fs';

const campus=getSchoolPreview('dundigal');
const paths=['pre-primary','daycare','curriculum','admissions','contact'];
test('finite detail catalogue respects current offering and page availability',()=>{
  assert.deepEqual(getSchoolDetailPages(campus).map(page=>page.segment),[...paths,'fees']);
  for(const invalid of ['primary','teachers','campus','unknown','__proto__']) assert.equal(getSchoolDetailPage(campus,invalid),null);
  assert.equal(getSchoolDetailPage({...campus,offerings:campus.offerings.filter(item=>item.key!=='daycare')},'daycare'),null);
  assert.equal(getSchoolDetailPage({...campus,detailSegments:[]},'pre-primary'),null);
});
test('each page has distinct metadata, parent content and campus identity',()=>{
  const pages=getSchoolDetailPages(campus);
  assert.equal(new Set(pages.map(page=>page.title)).size,6);
  assert.equal(new Set(pages.map(page=>page.description)).size,6);
  for(const detail of pages){
    const seo=buildSchoolDetailSeo(campus,detail.segment);
    assert.equal(seo.canonicalPath,campus.path+'/'+detail.segment);
    assert.equal(seo.robots,'noindex, nofollow');
    assert.ok(detail.sections.length>=2 && detail.faq.length>=2);
    const web=seo.jsonLd.find(node=>node['@type']==='WebPage');
    assert.equal(web.about['@id'],'https://tinystepslearning.com/schools/dundigal#school');
    assert.equal(seo.jsonLd.find(node=>node['@type']==='BreadcrumbList').itemListElement.length,4);
    assert.equal(seo.jsonLd.some(node=>node['@type']==='Preschool'||node['@type']==='FAQPage'),false);
    assert.doesNotMatch(JSON.stringify(detail),/9:00 AM|CBSE|IB curriculum|Grade 1|guaranteed/i);
    if(detail.segment!=='fees') assert.doesNotMatch(JSON.stringify(detail),/₹/);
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

test('approved Dundigal fee preview derives ten-month totals and preserves publication boundary',()=>{
  const detail=getSchoolDetailPage(campus,'fees');
  assert.equal(detail.heading,'Preschool fees for 2027–28');
  const sections=detail.sections;
  for(const [label,monthly,annual] of [
    [/Pre-K/, '4,000','40,000'], [/^K1/, '4,500','45,000'], [/^K2/, '5,000','50,000'],
    [/Up to 2 km/, '1,500','15,000'], [/Over 2 to 4 km/, '2,000','20,000'], [/Over 4 to 6 km/, '2,500','25,000'],
  ]) {
    const row=sections.find(([name])=>label.test(name));
    assert.ok(row);
    assert.ok(row[1].includes('₹'+monthly+' per month; ₹'+annual+' for 10 payable months.'));
  }
  assert.match(sections.find(([name])=>name.includes('Over 4 to 6 km'))[1],/Future coverage/);
  assert.match(detail.introduction,/not yet confirmed operational/);
  assert.match(sections.find(([name])=>name==='Transport availability')[1],/route, seat availability and commencement confirmation/);
  assert.match(detail.faq.find(([q])=>q.includes('existing contracts'))[1],/unchanged/);
  assert.equal(getSchoolDetailPage({...campus,slug:'other'},'fees'),null);
  assert.equal(getSchoolDetailPage({...campus,earlyYears:null},'fees'),null);
  assert.equal(getSchoolDetailPage({...campus,detailSegments:[]},'fees'),null);
  assert.equal(PUBLIC_SCHOOL_INDEXABLE_PATHS.includes(campus.path+'/fees'),false);
  const published=getPublishedSchoolDirectory(PUBLIC_SCHOOL_INDEXABLE_PATHS).find(item=>item.slug==='dundigal');
  assert.equal(getSchoolDetailPage(published,'fees'),null);
});

test('homepage fee summary reuses approved detail data and excludes unpublished campuses',()=>{
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.match(page,/const fees = getSchoolDetailPage\(campus, 'fees'\)/);
  assert.match(page,/\{fees && <section id="fees" aria-labelledby="school-fees-heading"/);
  assert.match(page,/fees\.sections\.slice\(0, 3\)\.map/);
  assert.match(page,/Link to=\{fees\.path\}/);
  assert.doesNotMatch(page,/₹(?:4,000|4,500|5,000|40,000|45,000|50,000)/);
  const fees=getSchoolDetailPage(campus,'fees');
  assert.deepEqual(fees.sections.slice(0,3).map(([label])=>label.split(' ')[0]),['Pre-K','K1','K2']);
  assert.equal(getSchoolDetailPage({...campus,slug:'other'},'fees'),null);
  const published=getPublishedSchoolDirectory(PUBLIC_SCHOOL_INDEXABLE_PATHS).find(item=>item.slug==='dundigal');
  assert.equal(getSchoolDetailPage(published,'fees'),null);
});
