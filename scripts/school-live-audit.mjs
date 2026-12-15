#!/usr/bin/env node
// Read-only campus production audit. No form submissions, cookies, credentials or writes to Firebase.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../src/lib/publicSchoolSeo.js';
import { getSchoolPreview } from '../src/lib/publicSchoolPreviewModel.js';
import { PRESCHOOL_JOB_PATH } from '../src/lib/preschoolRecruitment.js';
import { evaluateRoute, ORIGIN } from './gsc-live-spotcheck.mjs';
import { normalizeSchoolContactNumber } from '../src/lib/publicSchoolAdmissions.js';

const locations = xml => [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>m[1].trim());
const schemaNodes = html => [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m=>{
  try { const value=JSON.parse(m[1]); return Array.isArray(value)?value:value['@graph']||[value]; } catch { return []; }
});
const types = (node,type) => [node?.['@type']].flat().includes(type);
const hasLink = (html,prefix) => [...html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].some(m=>m[1].startsWith(prefix));
export async function auditSchoolLive(fetchImpl=fetch) {
  const campus=getSchoolPreview('dundigal');
  const paths=[...PUBLIC_SCHOOL_INDEXABLE_PATHS,PRESCHOOL_JOB_PATH];
  const rows=[];
  async function request(route) {
    try {
      const res=await fetchImpl(ORIGIN+route,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'TinySteps-School-Live-Audit/1.0'}});
      return {status:res.status,html:await res.text(),headers:res.headers};
    } catch { return null; }
  }
  const record=(check,route,status,detail)=>rows.push({check,route,status,detail});
  for(const route of paths) {
    const result=await request(route);
    if(!result){record('initial-html',route,'unavailable','Network or timeout; not evidence of a site failure');continue;}
    const {status,html,headers}=result;
    const row=evaluateRoute({route,html,status,contentType:headers.get('content-type')||'',robotsHeader:headers.get('x-robots-tag')||'',location:headers.get('location')||''});
    record('initial-html',route,row.pass?'pass':'review',row.reasons);
    if(!row.pass)continue;
    const nodes=schemaNodes(html);
    if(route===campus.path||route===PRESCHOOL_JOB_PATH){
      const node=nodes.find(n=>types(n,route===PRESCHOOL_JOB_PATH?'JobPosting':'Preschool'));
      const addr=route===PRESCHOOL_JOB_PATH?node?.jobLocation?.address:node?.address;
      const correct=addr?.streetAddress===campus.streetAddress&&addr?.postalCode===campus.postalCode;
      record('postal-schema',route,correct?'pass':'review',correct?'Matches approved street and postal code':'Missing or different postal schema');
      if(route===campus.path&&campus.admissionsPhone){
        const same=normalizeSchoolContactNumber(node?.telephone)===normalizeSchoolContactNumber(campus.admissionsPhone);
        record('telephone-schema',route,same?'pass':'review',same?'Matches approved number':'Missing or different telephone');
      }
    }
    if([campus.path,campus.path+'/contact',PRESCHOOL_JOB_PATH].includes(route)){
      record('map-link',route,hasLink(html,campus.mapsShareUrl)?'pass':'review','Approved directions link in initial HTML');
    }
    if([campus.path,campus.path+'/contact',campus.path+'/admissions'].includes(route)){
      for(const [channel,value,prefix] of [['phone',campus.admissionsPhone,'tel:'],['whatsapp',campus.admissionsWhatsApp,'https://wa.me/']]){
        const n=normalizeSchoolContactNumber(value);
        if(!n){record(channel+'-link',route,'not-applicable','No approved destination');continue;}
        const dest=prefix+(channel==='whatsapp'?n.slice(1):n);
        record(channel+'-link',route,hasLink(html,dest)?'pass':'review','Approved contact link in initial HTML; delivery not tested');
      }
    }
  }
  const index=await request('/sitemap.xml'), staticMap=await request('/sitemap-static.xml');
  const indexOk=index?.status===200&&locations(index.html).includes(ORIGIN+'/sitemap-static.xml');
  record('sitemap-index','/sitemap.xml',!index?'unavailable':indexOk?'pass':'review','Static sitemap reference');
  for(const route of paths){
    const count=staticMap?.status===200?locations(staticMap.html).filter(url=>url===ORIGIN+route).length:null;
    record('sitemap-membership',route,!staticMap?'unavailable':count===1?'pass':'review',count);
  }
  return {generatedAt:new Date().toISOString(),mode:'read-only HTTP initial HTML',limitations:['Does not establish Google indexing or crawler behavior','Does not test hydration, physical entrance, WhatsApp/call delivery or enquiry persistence'],rows};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await auditSchoolLive();
  console.log(JSON.stringify(result,null,2));
  if(result.rows.some(row=>['review','unavailable'].includes(row.status)))process.exitCode=1;
}
