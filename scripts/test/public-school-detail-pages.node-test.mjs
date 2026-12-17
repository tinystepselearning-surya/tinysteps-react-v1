import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchoolPreview, getSchoolPreviewDirectory } from '../../src/lib/publicSchoolPreviewModel.js';
import { getSchoolDetailPage, getSchoolDetailPages, getSchoolDecisionLinks } from '../../src/lib/publicSchoolDetailPages.js';
import { buildSchoolDetailSeo, createPublishedSchoolSeo, PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../../src/lib/publicSchoolSeo.js';
import { readFileSync } from 'node:fs';

const campus=getSchoolPreview('dundigal');
const paths=['pre-primary','daycare','curriculum','admissions','contact','fees'];
test('finite detail catalogue respects current offering and page availability',()=>{
  assert.deepEqual(getSchoolDetailPages(campus).map(page=>page.segment),paths);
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
  assert.equal(Object.keys(result).length,8);
  assert.match(result[campus.path+'/daycare'].robots,/^index, follow/);
  assert.throws(()=>createPublishedSchoolSeo({requestedPaths:['/schools',campus.path+'/daycare'],renderedPaths:['/schools',campus.path+'/daycare'],campuses:getSchoolPreviewDirectory()}),/campus homepage/);
});
test('preview routes and inquiry reuse stay behind development gate',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  assert.match(read('src/app/routes.tsx'),/path: 'schools\/:campusSlug\/:section'/);
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  assert.match(page,/getSchoolDetailPage\(campus, section\)/);
  assert.match(page,/useState\(detail\.programme === 'pre-primary' \? 'not-sure' : detail\.programme\)/);
  assert.match(page,/contactOnly=\{detail\.segment === 'fees'\}/);
  const actions=read('src/pages/public/schools/SchoolAdmissionsActions.tsx');
  assert.match(actions,/const showForm = !contactOnly && \(import\.meta\.env\.DEV \|\| Boolean\(submitEnquiry\)\)/);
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

test('approved 2027–28 Dundigal fees are public, conditional, and isolated from billing',()=>{
  const detail=getSchoolDetailPage(campus,'fees');
  assert.equal(detail.heading,'Preschool fees for 2027–28');
  for(const [pattern,monthly,annual] of [[/^Pre-K/,'4,000','40,000'],[/^K1/,'4,500','45,000'],[/^K2/,'5,000','50,000'],[/Up to 2 km/,'1,500','15,000'],[/Over 2 to 4 km/,'2,000','20,000'],[/Over 4 to 6 km/,'2,500','25,000']]){
    const row=detail.sections.find(([name])=>pattern.test(name));
    assert.ok(row);
    assert.ok(row[1].includes('₹'+monthly+' per month; ₹'+annual+' for 10 payable months.'));
  }
  assert.match(detail.introduction,/not yet confirmed operational/);
  assert.match(detail.sections.find(([name])=>name.includes('Over 4 to 6 km'))[1],/Future coverage/);
  assert.match(detail.faq.find(([q])=>q.includes('existing contracts'))[1],/unchanged/);
  assert.equal(getSchoolDetailPage({...campus,slug:'other'},'fees'),null);
  assert.equal(getSchoolDetailPage({...campus,earlyYears:null},'fees'),null);
  assert.ok(PUBLIC_SCHOOL_INDEXABLE_PATHS.includes(campus.path+'/fees'));
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.ok(page.includes("getSchoolDetailPage(campus, 'fees')"));
  assert.ok(page.includes("fees.sections.slice(0, 3)"));
  assert.ok(page.includes("campus.path + '/admissions#school-enquiry'"));
});

test('class learning goals, Montessori-inspired examples and local parent guidance are available without new routes',()=>{
  assert.ok(campus.earlyYears.classes.every(level=>level.learningFocus?.length>30));
  const curriculum=getSchoolDetailPage(campus,'curriculum');
  assert.ok(curriculum.sections.some(([title,copy])=>title.includes('Montessori-inspired')&&copy.includes('do not imply formal Montessori certification')));
  const contact=getSchoolDetailPage(campus,'contact');
  const guidance=contact.sections.find(([title])=>title==='Visiting from nearby areas')[1];
  for(const area of ['Gagillapur','Chetlapotharam','Gaddapotharam','Sambhupur','Air Force Academy']) assert.ok(guidance.includes(area));
  assert.match(guidance,/one campus/);
  assert.ok(contact.faq.some(([q,a])=>q.includes('exact campus address')&&a.includes(campus.address)));
  assert.ok(getSchoolDetailPage(campus,'admissions').sections.some(([q])=>q==='Prepare for your first visit'));
  assert.equal(getSchoolDetailPage({...campus,slug:'other'},'contact').sections.some(([q])=>q==='Visiting from nearby areas'),false);
});

 test('contextual parent decision links respect campus scope and published projection',()=>{
  const links=getSchoolDecisionLinks(campus,'admissions');
  assert.deepEqual(links.map(l=>l.path),['pre-primary','fees','contact'].map(s=>campus.path+'/'+s));
  assert.ok(links.every(l=>PUBLIC_SCHOOL_INDEXABLE_PATHS.includes(l.path)));
  assert.equal(getSchoolDecisionLinks({...campus,detailSegments:campus.detailSegments.filter(s=>s!=='fees')},'admissions').some(l=>l.path.endsWith('/fees')),false);
  assert.deepEqual(getSchoolDecisionLinks(campus,'__proto__'),[]);
  assert.deepEqual(getSchoolDecisionLinks(null,'admissions'),[]);
  assert.ok(getSchoolDetailPage(campus,'admissions').sections.some(([title])=>title==='Observe the learning environment'));
});


test('parent learning guidance adds practical advice without promising campus procedures or adding routes',()=>{
  const pre=getSchoolDetailPage(campus,'pre-primary');
  assert.ok(pre.sections.some(([title,copy])=>title==='Getting ready for preschool at home'&&copy.includes('not entry tests')));
  assert.ok(pre.faq.some(([q])=>q==='Does my child need to read or write before preschool?'));
  const daycare=getSchoolDetailPage(campus,'daycare');
  assert.ok(daycare.sections.some(([q,a])=>q==='Preparing for the transition to daycare'&&a.includes('Ask whether')));
  const curriculum=getSchoolDetailPage(campus,'curriculum');
  assert.ok(curriculum.sections.some(([q,a])=>q==='Try purposeful play at home'&&a.includes('adult supervision')));
  assert.ok(curriculum.faq.some(([q])=>q==='How can parents support early learning without worksheets?'));
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});
