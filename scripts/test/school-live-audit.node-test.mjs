import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditSchoolLive} from '../school-live-audit.mjs';
import {PUBLIC_SCHOOL_INDEXABLE_PATHS,buildSchoolCampusSeo} from '../../src/lib/publicSchoolSeo.js';
import {getSchoolPreview} from '../../src/lib/publicSchoolPreviewModel.js';
import {PRESCHOOL_JOB_PATH,buildPreschoolJobSchema} from '../../src/lib/preschoolRecruitment.js';
const origin='https://tinystepslearning.com';
const campus=getSchoolPreview('dundigal');
const routes=[...PUBLIC_SCHOOL_INDEXABLE_PATHS,PRESCHOOL_JOB_PATH];
const number=value=>value?.replace(/[ ()-]/g,'');
const links='<a href="'+campus.mapsShareUrl+'">Directions</a>'+
  (campus.admissionsPhone?'<a href="tel:'+number(campus.admissionsPhone)+'">Call</a>':'')+
  (campus.admissionsWhatsApp?'<a href="https://wa.me/'+number(campus.admissionsWhatsApp).slice(1)+'?text=Admissions">WhatsApp</a>':'');
function fixture({missing='',noindex='',unavailable='',wrongCanonical='',wrongAddress=false,duplicate=''}={}){
  return async (url,options)=>{
    const route=new URL(url).pathname;
    assert.equal(new URL(url).origin,origin);
    assert.equal(options.redirect,'manual');
    if(route===unavailable)throw Error('network');
    if(route==='/sitemap.xml')return new Response('<sitemapindex><sitemap><loc>'+origin+'/sitemap-static.xml</loc></sitemap></sitemapindex>');
    if(route==='/sitemap-static.xml')return new Response('<urlset>'+[...routes.filter(r=>r!==missing),...(duplicate?[duplicate]:[])].map(r=>'<url><loc>'+origin+r+'</loc></url>').join('')+'</urlset>');
    let nodes=route===campus.path?buildSchoolCampusSeo(campus).jsonLd:route===PRESCHOOL_JOB_PATH?[buildPreschoolJobSchema()]:[];
    if(wrongAddress&&route===campus.path)nodes=nodes.map(n=>n['@type']==='Preschool'?{...n,address:{...n.address,streetAddress:'incorrect'}}:n);
    const html='<html><head><link rel="canonical" href="'+origin+(route===wrongCanonical?'/':route)+'"><meta name="robots" content="'+(route===noindex?'noindex':'index, follow')+'"><script type="application/ld+json">'+JSON.stringify(nodes)+'</script></head><body><h1>Little Champs school</h1><p>'+('School information and parent guidance. '.repeat(15))+'</p>'+links+'</body></html>';
    return new Response(html,{headers:{'content-type':'text/html'}});
  };
}
test('live audit covers all approved school and recruitment routes without writes',async()=>{
  const report=await auditSchoolLive(fixture());
  assert.deepEqual(report.rows.filter(r=>r.check==='initial-html').map(r=>r.route),routes);
  assert.ok(report.rows.every(r=>['pass','not-applicable'].includes(r.status)),JSON.stringify(report.rows.filter(r=>!['pass','not-applicable'].includes(r.status))));
  assert.equal(report.rows.filter(r=>r.check==='postal-schema').length,2);
});
test('live audit distinguishes unreachable routes from observed defects',async()=>{
  const report=await auditSchoolLive(fixture({missing:campus.path+'/fees',noindex:campus.path+'/daycare',unavailable:campus.path+'/contact',wrongCanonical:campus.path+'/admissions',wrongAddress:true,duplicate:PRESCHOOL_JOB_PATH}));
  const find=(check,route)=>report.rows.find(r=>r.check===check&&r.route===route);
  assert.equal(find('initial-html',campus.path+'/contact').status,'unavailable');
  assert.ok(find('initial-html',campus.path+'/daycare').detail.includes('meta_noindex'));
  assert.ok(find('initial-html',campus.path+'/admissions').detail.includes('missing_duplicate_or_wrong_canonical'));
  assert.equal(find('postal-schema',campus.path).status,'review');
  assert.equal(find('sitemap-membership',campus.path+'/fees').detail,0);
  assert.equal(find('sitemap-membership',PRESCHOOL_JOB_PATH).detail,2);
});
