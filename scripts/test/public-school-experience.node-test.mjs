import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { getPublicSchoolCampus } from '../../src/lib/publicSchoolCampuses.js';
import { getSchoolPreview, toSchoolPreview } from '../../src/lib/publicSchoolPreviewModel.js';
import { getApprovedSchoolMedia } from '../../src/lib/publicSchoolMedia.js';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../../src/lib/publicSchoolSeo.js';

const campus=getPublicSchoolCampus('dundigal');
const sample={src:'/images/schools/dundigal/test.webp',alt:'Example campus photograph for validation only',width:1200,height:900,placement:'hero',publication:'approved',kind:'campus-photo',publicationRightsConfirmed:true,depictsActualCampus:true};
test('only approved genuine campus media with rights and local paths reach the preview',()=>{
  assert.deepEqual(getSchoolPreview('dundigal').media,[]);
  const invalid=[
    {...sample,publication:'draft'},
    {...sample,publicationRightsConfirmed:false},
    {...sample,depictsActualCampus:false},
    {...sample,kind:'illustration'},
    {...sample,src:'https://example.com/image.webp'},
    {...sample,src:'/images/schools/another-campus/test.webp'},
    {...sample,src:'/images/schools/dundigal/../test.webp'},
    {...sample,src:'/images/schools/dundigal/test.webp?tracking=1'},
    {...sample,alt:' '},
    {...sample,width:0},
  ];
  assert.deepEqual(getApprovedSchoolMedia({...campus,media:invalid}),[]);
  const projection=toSchoolPreview({...campus,media:[sample,sample]});
  assert.deepEqual(projection.media,[{src:sample.src,alt:sample.alt,width:1200,height:900,placement:'hero'}]);
  for(const asset of getSchoolPreview('dundigal').media) assert.ok(existsSync(new URL('../../public'+asset.src,import.meta.url)),'Approved asset must exist locally');
});
test('visual shell supports responsive disclosure, skip navigation and current-page links',()=>{
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.match(page,/aria-expanded=\{menuOpen\}/);
  assert.match(page,/aria-controls=\{navId\}/);
  assert.match(page,/key === 'Escape'/);
  assert.match(page,/Skip to school content/);
  assert.match(page,/id="school-main" tabIndex=\{-1\}/);
  assert.match(page,/<NavLink end/);
  assert.match(page,/ScrollToTop/);
  assert.match(page,/SchoolHeroVisual campus=\{campus\}/);
  assert.match(page,/SchoolCampusGallery campus=\{campus\}/);
});
test('photo-free layout never displays a fake or placeholder campus photograph',()=>{
  const visuals=readFileSync(new URL('../../src/pages/public/schools/SchoolVisuals.tsx',import.meta.url),'utf8');
  assert.match(visuals,/if \(!assets.length\) return null/);
  assert.match(visuals,/hero \? /);
  assert.match(visuals,/width=\{asset.width\} height=\{asset.height\}/);
  assert.match(visuals,/loading="lazy"/);
  assert.doesNotMatch(visuals,/https?:\/\/|placeholder\.jpg|unsplash/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,[]);
});

test('premium refinement gives each page a specific editorial treatment without changing transport',()=>{
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  const visuals=readFileSync(new URL('../../src/pages/public/schools/SchoolVisuals.tsx',import.meta.url),'utf8');
  const actions=readFileSync(new URL('../../src/pages/public/schools/SchoolAdmissionsActions.tsx',import.meta.url),'utf8');
  assert.match(page,/SchoolDetailVisual segment=\{detail.segment\}/);
  assert.match(page,/SchoolDetailContent detail=\{detail\}/);
  assert.match(page,/initialIntent=\{detail.segment === 'contact' \? 'campus-visit' : 'admissions'\}/);
  assert.match(visuals,/isCurriculum \?/);
  assert.match(visuals,/isJourney \?/);
  assert.match(actions,/useState<SchoolEnquiryIntent>\(initialIntent\)/);
  assert.match(actions,/if \(event\) trackEvent\(event.name, event.params\)/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,[]);
});
