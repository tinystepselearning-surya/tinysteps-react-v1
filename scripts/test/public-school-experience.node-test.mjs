import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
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
  assert.deepEqual(toSchoolPreview({...campus,media:[]}).media,[]);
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
  assert.match(visuals,/loading="eager" fetchPriority="high"/);
  assert.match(visuals,/width=\{hero.width\} height=\{hero.height\}/);
  assert.match(visuals,/motion-reduce:transform-none/);
  assert.match(visuals,/lc-hero-image/);
  assert.match(visuals,/h-auto w-full/);
  assert.match(visuals,/width=\{asset.width\} height=\{asset.height\}/);
  assert.match(visuals,/loading="lazy"/);
  assert.doesNotMatch(visuals,/https?:\/\/|placeholder\.jpg|unsplash/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});

test('premium refinement gives each page a specific editorial treatment without changing transport',()=>{
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  const visuals=readFileSync(new URL('../../src/pages/public/schools/SchoolVisuals.tsx',import.meta.url),'utf8');
  const actions=readFileSync(new URL('../../src/pages/public/schools/SchoolAdmissionsActions.tsx',import.meta.url),'utf8');
  assert.match(page,/SchoolDetailVisual segment=\{detail.segment\}/);
  assert.match(page,/SchoolDetailContent detail=\{detail\}/);
  assert.match(page,/useState<SchoolEnquiryIntent>\(detail.segment === 'contact' \? 'campus-visit' : 'admissions'\)/);
  assert.match(visuals,/isCurriculum \?/);
  assert.match(visuals,/isJourney \?/);
  assert.match(actions,/useState<SchoolEnquiryIntent>\(initialIntent\)/);
  assert.match(actions,/if \(event\) trackEvent\(event.name, event.params\)/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});

test('school pages reuse Tiny Steps public sunrise tokens and motion conventions',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  const visuals=read('src/pages/public/schools/SchoolVisuals.tsx');
  const actions=read('src/pages/public/schools/SchoolAdmissionsActions.tsx');
  const sharedCss=read('src/index.css');
  assert.equal((page.match(/data-ts-surface="public"/g)||[]).length,4);
  assert.match(page,/ts-sunrise-hero/);
  assert.match(page,/logo-header-compact\.webp/);
  assert.match(page,/font-heading font-bold/);
  assert.match(page,/ts-sunrise-dark-band/); // Preserve shared footer treatment.
  assert.match(read('src/pages/public/schools/school-landing.css'),/\.lc-hero-fallback\s*\{/);
  assert.match(visuals,/motion-safe:transition-transform/);
  assert.match(actions,/motion-safe:transition-colors/);
  for(const source of [page,visuals,actions]){
    assert.doesNotMatch(source,/font-serif|#244c40|#24594c|#eaf2e8|#46635a|#203c35/i);
    for(const [,name] of source.matchAll(/var\((--ts-sunrise-[a-z-]+)\)/g)) assert.ok(sharedCss.includes(name+':'),'Missing shared token '+name);
    assert.doesNotMatch(source,/data-animate=|opacity-0|animate-floatUp|animate-pulse/);
  }
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});

test('approved playroom hero is published and remains subject to rights verification',()=>{
  const asset=campus.media.find(asset=>asset.src.endsWith('/indoor-playroom.webp'));
  assert.equal(getSchoolPreview('dundigal').media.find(item=>item.placement==='hero')?.src,asset?.src);
  assert.equal(asset?.publicationRightsConfirmed,true);
  assert.ok(asset);
  assert.deepEqual([asset.width,asset.height],[1672,941]);
  assert.ok(existsSync(new URL('../../public'+asset.src,import.meta.url)));
  assert.deepEqual(getApprovedSchoolMedia({...campus,media:[{...asset,publication:'approved',publicationRightsConfirmed:false}]}),[]);
  assert.equal(getApprovedSchoolMedia({...campus,media:[{...asset,publication:'approved',publicationRightsConfirmed:true}]}).length,1);
});

test('founder section uses only approved leadership media and links to the canonical founder profile',()=>{
  const asset=campus.media.find(asset=>asset.placement==='leadership');
  assert.ok(asset);
  assert.equal(asset.src,'/images/schools/dundigal/priya-office.webp');
  assert.ok(existsSync(new URL('../../public'+asset.src,import.meta.url)));
  assert.equal(getSchoolPreview('dundigal').media.find(item=>item.placement==='leadership')?.src,asset.src);
  assert.deepEqual([asset.width,asset.height],[1672,941]);
  assert.deepEqual(getApprovedSchoolMedia({...campus,media:[{...asset,publication:'draft'}]}),[]);
  assert.deepEqual(getApprovedSchoolMedia({...campus,media:[{...asset,publication:'approved',publicationRightsConfirmed:false}]}),[]);
  assert.equal(getApprovedSchoolMedia({...campus,media:[{...asset,publication:'approved',publicationRightsConfirmed:true}]})[0].placement,'leadership');
  const visuals=readFileSync(new URL('../../src/pages/public/schools/SchoolVisuals.tsx',import.meta.url),'utf8');
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.ok(visuals.includes('if (!isDundigal) return null'));
  assert.ok(visuals.includes('{portrait && <figure'));
  assert.ok(visuals.includes('loading="lazy" decoding="async"'));
  assert.ok(visuals.includes('prefers-reduced-motion: reduce'));
  assert.ok(visuals.includes('observer.disconnect()'));
  assert.ok(visuals.includes('to="/team/vannala-ravali-priya"'));
  assert.ok(page.indexOf('<SchoolFounderSection campus={campus} />')>page.indexOf('<SchoolHeroVisual campus={campus} />'));
  assert.ok(page.indexOf('<SchoolFounderSection campus={campus} />')<page.indexOf('<section id="programmes"'));
});

test('immersive campus hero uses a real image and scoped responsive styling',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  const css=read('src/pages/public/schools/school-landing.css');
  assert.match(page,/lc-hero-photo/);
  assert.match(page,/lc-hero-content/);
  assert.ok(page.indexOf('<SchoolHeroVisual campus={campus} />')<page.indexOf('className="lc-hero-content"'));
  assert.match(css,/object-fit:\s*cover/);
  assert.match(css,/prefers-reduced-motion/);
  assert.match(css,/\.lc-landing/);
  assert.doesNotMatch(css,/background-attachment:\s*fixed|@import\s+url/);
});

test('campus discovery links and founder topics are functional, with no synthetic audio or autoplay',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  const visual=read('src/pages/public/schools/SchoolVisuals.tsx');
  const css=read('src/pages/public/schools/school-landing.css');
  assert.match(page,/aria-label="Explore Little Champs"/);
  assert.match(page,/href="#visit"/);
  assert.match(visual,/<details key=\{title\}/);
  assert.match(css,/\.lc-hero-copy\s*\{[^}]*margin-left:auto/);
  assert.match(css,/aspect-ratio:16\/9/);
  assert.doesNotMatch(visual,/<audio|autoplay/i);
});

test('school-wide framework covers all 13 NCF goals and links both public pages', () => {
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const content=read('src/pages/public/schools/SchoolFrameworkContent.tsx');
  assert.deepEqual([...content.matchAll(/'CG-(\d+)'/g)].map(match=>Number(match[1])), Array.from({length:13},(_,i)=>i+1));
  assert.match(content,/K2 \(Balvatika\)/);
  assert.match(content,/ages 3–8, through Grade 2/);
  assert.match(content,/home or familiar language/);
  assert.match(content,/not a claim of government affiliation or certification/);
  const page=read('src/pages/public/schools/SchoolWebsitePreviewPage.tsx');
  assert.ok((page.match(/<SchoolFrameworkLinks \/>/g)||[]).length>=3);
  assert.match(page,/buildSchoolFrameworkSeo\(path, \{ preview \}\)/);
});


test('each early years stage gives age-specific pathways across all curricular domains', () => {
  const content=readFileSync(new URL('../../src/pages/public/schools/SchoolFrameworkContent.tsx',import.meta.url),'utf8');
  for (const [id, age] of [['pre-k','3–4 years'],['k1','4–5 years'],['k2','5–6 years']]) {
    assert.ok(content.includes("id: '"+id+"'"));
    assert.ok(content.includes("age: '"+age+"'"));
  }
  for (const area of ['physical','social','explore','math','oral','literacy','arts','habits']) {
    assert.equal((content.match(new RegExp('^      '+area+': \\[','gm'))||[]).length,3);
  }
  assert.match(content,/id=\{stage.id\}/);
  assert.match(content,/href=\{'#' \+ stage.id\}/);
  assert.match(content,/count groups up to 10 with understanding/);
  assert.match(content,/illustrative, progressive and flexible/);
  assert.match(content,/without forcing equal reading fluency in both languages/);
});
