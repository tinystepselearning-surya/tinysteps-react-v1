import { EXPECTED_SCHOOL_PATHS, EXPECTED_SCHOOL_RECRUITMENT_PATHS, EXPECTED_ALL_SCHOOL_PUBLIC_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchoolPreview, getSchoolPreviewDirectory } from '../../src/lib/publicSchoolPreviewModel.js';
import { buildSchoolCampusSeo, buildSchoolDirectorySeo, buildSchoolFrameworkSeo, schoolCampusSummary, schoolCampusFaq, PUBLIC_SCHOOL_SEO, PUBLIC_SCHOOL_INDEXABLE_PATHS, SCHOOL_PRODUCTION_RENDERED_PATHS, assertSchoolPublicationParity, createPublishedSchoolSeo } from '../../src/lib/publicSchoolSeo.js';
import { PUBLIC_ROUTE_MANIFEST } from '../../src/lib/publicRouteManifest.js';
import { ROUTE_SEO_REGISTRY } from '../../src/lib/routeSeoRegistry.js';
import { SITEMAP_STATIC_ROUTES, PRERENDER_STATIC_ROUTES } from '../seo-route-inventory.mjs';

const campus = getSchoolPreview('dundigal');
const seo = buildSchoolCampusSeo(campus);
const directory = buildSchoolDirectorySeo();
const path = '/schools/dundigal';
const school = seo.jsonLd.find(node => node['@type'] === 'Preschool');
const location = seo.jsonLd.find(node => node['@type'] === 'Place');
test('local metadata is based on current offerings and campus identity', () => {
  assert.equal(seo.canonical,'https://tinystepslearning.com'+path);
  assert.equal(seo.canonicalPath,path);
  assert.match(seo.title,/Little Champs.*Preschool.*Pre-primary.*Daycare.*Dundigal/);
  assert.equal(seo.description,schoolCampusSummary(campus));
  assert.equal(seo.robots,'noindex, nofollow');
  assert.doesNotMatch(seo.description,/primary school|grade 1|best preschool/i);
  assert.equal(directory.robots,'noindex, nofollow');
  assert.equal(directory.canonicalPath,'/schools');
});
test('distinct school entity, map and page relationships do not invent facts', () => {
  assert.equal(school['@id'],seo.canonical+'#school');
  assert.equal(school.parentOrganization['@id'],'https://tinystepslearning.com/#educational-organization');
  assert.equal(school.location['@id'],location['@id']);
  assert.equal(seo.jsonLd.find(node => node['@type']==='WebPage').mainEntity['@id'],school['@id']);
  assert.equal(location.hasMap,campus.mapsShareUrl);
  assert.equal(location.address.addressLocality,'Dundigal');
  assert.equal(location.address.addressCountry,'IN');
  for(const key of ['sameAs','aggregateRating','review','geo','openingHours']) assert.equal(key in school,false);
  assert.equal(school.telephone,'+91 96183 98383');
  const withoutPhone=buildSchoolCampusSeo({...campus,admissionsPhone:null}).jsonLd.find(node=>node['@type']==='Preschool');
  assert.equal('telephone' in withoutPhone,false);
  for(const key of ['geo','telephone','openingHours']) assert.equal(key in location,false);
  assert.equal(location.address.streetAddress,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram');
  assert.deepEqual(school.address,location.address);
  assert.equal(seo.jsonLd.some(node => node['@type']==='FAQPage'),false);
});
test('school entity stays stable when branding or approved stage changes', () => {
  const renamed=buildSchoolCampusSeo({...campus,brandName:'Tiny Steps School',offerings:[...campus.offerings,{key:'primary',label:'Primary education'}]});
  const institution=renamed.jsonLd.find(node => node['@type']==='School');
  assert.equal(institution['@id'],school['@id']);
  assert.equal(renamed.canonical,seo.canonical);
  assert.match(renamed.title,/Tiny Steps School/);
});
test('approved address and phone are included only from approved projection', () => {
  const updated=buildSchoolCampusSeo({...campus,address:'Approved test postal address',streetAddress:null,admissionsPhone:'+91 12345 67890'});
  const institution=updated.jsonLd.find(node=>node['@type']==='Preschool');
  assert.equal(institution.address,'Approved test postal address');
  assert.equal(institution.telephone,'+91 12345 67890');
});
test('answer content reflects actual offerings, no invented credentials or availability', () => {
  const faq=schoolCampusFaq(campus);
  assert.ok(faq.some(([question])=>question.includes('preschool and pre-primary')));
  assert.ok(faq.some(([question])=>question==='Is daycare available?'));
  assert.ok(faq.some(([,answer])=>answer.includes('Tiny Steps')));
  assert.doesNotMatch(JSON.stringify(faq),/Grade 1|CBSE|IB|Montessori|5\.0|\u20b9/);
});
test('only approved campus and recruitment pages enter SEO, sitemap and prerender inventories', () => {
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
  assert.deepEqual(SCHOOL_PRODUCTION_RENDERED_PATHS,EXPECTED_SCHOOL_PATHS);
  for(const collection of [PUBLIC_ROUTE_MANIFEST.map(entry=>entry.path),Object.keys(ROUTE_SEO_REGISTRY),SITEMAP_STATIC_ROUTES,PRERENDER_STATIC_ROUTES]) {
    assert.deepEqual(collection.filter(item=>item==='/schools'||item.startsWith('/schools/')).sort(),[...EXPECTED_ALL_SCHOOL_PUBLIC_PATHS].sort());
  }
  for(const recruitmentPath of EXPECTED_SCHOOL_RECRUITMENT_PATHS) {
    assert.equal(ROUTE_SEO_REGISTRY[recruitmentPath].canonicalPath,recruitmentPath);
    assert.equal(Object.hasOwn(PUBLIC_SCHOOL_SEO,recruitmentPath),false);
  }
  for(const path of EXPECTED_SCHOOL_PATHS){
    assert.equal(PUBLIC_SCHOOL_SEO[path].canonicalPath,path);
    assert.match(PUBLIC_SCHOOL_SEO[path].robots,/^index, follow/);
    assert.doesNotMatch(PUBLIC_SCHOOL_SEO[path].title,/Preview/);
  }
});
test('publication fails closed until rendering and approval agree', () => {
  assert.throws(()=>assertSchoolPublicationParity(['/schools',path],[]),/publication mismatch/);
  assert.throws(()=>assertSchoolPublicationParity([],['/schools']),/publication mismatch/);
  assert.throws(()=>assertSchoolPublicationParity(['/schools','/schools'],['/schools']),/publication mismatch/);
  const campuses=getSchoolPreviewDirectory();
  assert.throws(()=>createPublishedSchoolSeo({requestedPaths:[path+'/primary'],renderedPaths:[path+'/primary'],campuses}),/missing a rendered page/);
  const metadata=createPublishedSchoolSeo({requestedPaths:['/schools',path],renderedPaths:['/schools',path],campuses});
  assert.match(metadata[path].robots,/^index, follow/);
  assert.doesNotMatch(metadata[path].title,/Preview/);
  assert.equal(metadata[path].canonicalPath,path);
});

test('campus class FAQ reflects confirmed age ranges without inventing eligibility rules', () => {
  const answer=schoolCampusFaq(campus).find(([question])=>question.includes('Early Years Programme'))?.[1];
  assert.match(answer,/Pre-K \(Nursery, ages 3–4\).*K1 \(Kindergarten 1, ages 4–5\).*K2 \(Kindergarten 2, ages 5–6\)/);
  assert.match(answer,/Confirm.*age cut-off/);
  assert.equal(schoolCampusFaq({...campus,offerings:campus.offerings.filter(item=>item.key!=='pre-primary')}).some(([question])=>question.includes('Early Years Programme')),false);
});

test('campus hero is included in social metadata and school schema only from approved media projection',()=>{
  const withoutHero=buildSchoolCampusSeo({...campus,media:[]});
  assert.equal(withoutHero.ogImage,undefined);
  assert.equal('image' in withoutHero.jsonLd.find(node=>node['@type']==='Preschool'),false);
  const hero={src:'/images/schools/dundigal/test.webp',alt:'Test campus image',width:1672,height:941,placement:'hero'};
  const withHero={...campus,media:[hero]};
  const result=buildSchoolCampusSeo(withHero,{preview:false});
  assert.equal(result.ogImage,'https://tinystepslearning.com'+hero.src);
  const image=result.jsonLd.find(node=>node['@type']==='Preschool').image;
  assert.deepEqual(image,{'@type':'ImageObject',contentUrl:result.ogImage,width:1672,height:941,caption:hero.alt});
  const registry=createPublishedSchoolSeo({requestedPaths:['/schools',path],renderedPaths:['/schools',path],campuses:[withHero]});
  assert.equal(registry[path].ogImage,result.ogImage);
  assert.equal(buildSchoolCampusSeo({...campus,media:[{...hero,placement:'gallery'}]}).ogImage,undefined);
});

test('shared framework pages are independently canonical and preview-safe', () => {
  for (const path of ['/schools/our-approach', '/schools/curriculum']) {
    const live = buildSchoolFrameworkSeo(path, { preview: false });
    assert.equal(live.canonicalPath, path);
    assert.match(live.robots, /^index, follow/);
    assert.equal(buildSchoolFrameworkSeo(path).robots, 'noindex, nofollow');
    assert.equal(live.jsonLd.find(node => node['@type'] === 'BreadcrumbList').itemListElement.length, 3);
    assert.equal(PUBLIC_SCHOOL_SEO[path].title, live.title);
  }
  assert.throws(() => buildSchoolFrameworkSeo('/schools/unknown'), /Unknown/);
});
