#!/usr/bin/env node
// Read-only campus production audit. No form submissions, cookies, credentials or writes to Firebase.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS } from '../src/lib/publicSchoolSeo.js';
import { getSchoolPreview } from '../src/lib/publicSchoolPreviewModel.js';
import { PRESCHOOL_JOB_PATH, SCHOOL_CAREERS_PATH, PRESCHOOL_RECRUITMENT, buildPreschoolJobSchema } from '../src/lib/preschoolRecruitment.js';
import { evaluateRoute, ORIGIN } from './gsc-live-spotcheck.mjs';
import { normalizeSchoolContactNumber } from '../src/lib/publicSchoolAdmissions.js';

const locations = xml => [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>m[1].trim());
const schemaNodes = html => [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(m=>{
  try { const value=JSON.parse(m[1]); return Array.isArray(value)?value:value['@graph']||[value]; } catch { return []; }
});
const types = (node,type) => [node?.['@type']].flat().includes(type);
const LEGACY_JOB_PATHS = ['/careers/preschool-teacher-dundigal','/careers/preschool-teacher-dundigal/'];
const recruitmentListings = ['/careers', SCHOOL_CAREERS_PATH];
const hasExactLink = (html, route) => [...html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].some(m=>{
  try { return new URL(m[1], ORIGIN).href === ORIGIN+route; } catch { return false; }
});
const visibleText = html => html.replace(/<(?:script|style|svg|noscript)\b[^>]*>[\s\S]*?<\/(?:script|style|svg|noscript)>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ').trim();
const hasLink = (html,prefix) => [...html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].some(m=>m[1].startsWith(prefix));
export async function auditSchoolLive(fetchImpl=fetch) {
  const campus=getSchoolPreview('dundigal');
  const paths=[...new Set([...PUBLIC_SCHOOL_INDEXABLE_PATHS,...recruitmentListings,PRESCHOOL_JOB_PATH])];
  const expectedJob=buildPreschoolJobSchema();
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
    const jobNodes=nodes.filter(n=>types(n,'JobPosting'));
    if([...recruitmentListings,campus.path].includes(route)){
      record('no-listing-job-schema',route,jobNodes.length===0?'pass':'review',jobNodes.length);
      if(expectedJob)record('vacancy-link',route,hasExactLink(html,PRESCHOOL_JOB_PATH)?'pass':'review','Direct link to the canonical vacancy');
    }
    if(route===PRESCHOOL_JOB_PATH&&expectedJob){
      const node=jobNodes[0];
      record('single-job-schema',route,jobNodes.length===1?'pass':'review',jobNodes.length);
      const approved=jobNodes.length===1&&node?.title===expectedJob.title&&node?.url===expectedJob.url&&node?.datePosted===expectedJob.datePosted&&node?.identifier?.value===expectedJob.identifier.value&&node?.hiringOrganization?.name===expectedJob.hiringOrganization.name&&node?.employmentType===expectedJob.employmentType&&node?.totalJobOpenings===expectedJob.totalJobOpenings&&node?.directApply===true&&node?.baseSalary?.currency==='INR'&&node?.baseSalary?.value?.value===PRESCHOOL_RECRUITMENT.monthlySalaryINR&&node?.baseSalary?.value?.unitText==='MONTH'&&!Array.isArray(node?.jobLocation)&&node?.jobLocation?.address?.addressLocality===expectedJob.jobLocation.address.addressLocality&&node?.jobLocation?.address?.addressRegion===expectedJob.jobLocation.address.addressRegion&&node?.jobLocation?.address?.addressCountry==='IN'&&!('jobLocationType' in node)&&!('applicantLocationRequirements' in node)&&!('validThrough' in node);
      record('approved-job-terms',route,approved?'pass':'review','Role, organization, original date, identifier, worksite, pay, openings and on-site/direct-apply contract');
      const copy=visibleText(html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1]||'');
      const salary='₹'+PRESCHOOL_RECRUITMENT.monthlySalaryINR.toLocaleString('en-IN');
      const bodyTerms=[PRESCHOOL_RECRUITMENT.role,salary,PRESCHOOL_RECRUITMENT.workingHours,PRESCHOOL_RECRUITMENT.workingDays].every(term=>copy.includes(term));
      record('visible-job-terms',route,bodyTerms?'pass':'review','Approved role, salary, hours and working days in initial HTML');
      const form=/<form\b/i.test(html)&&/\bid=["']preschool-apply["']/i.test(html)&&/\bhref=["']#preschool-apply["']/i.test(html)&&['Full name','Mobile number','Submit application'].every(label=>copy.includes(label));
      record('application-controls',route,form?'pass':'review','Initial HTML has application anchor and fields; no submission made');
    }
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
  for(const route of LEGACY_JOB_PATHS){
    const response=await request(route);
    let correct=false;
    if(response?.status===301){try{correct=new URL(response.headers.get('location')||'',ORIGIN).href===ORIGIN+PRESCHOOL_JOB_PATH;}catch{ /* malformed redirect */ }}
    record('legacy-job-redirect',route,!response?'unavailable':correct?'pass':'review','Permanent redirect to the single canonical vacancy');
  }
  const index=await request('/sitemap.xml'), staticMap=await request('/sitemap-static.xml');
  const indexOk=index?.status===200&&locations(index.html).includes(ORIGIN+'/sitemap-static.xml');
  record('sitemap-index','/sitemap.xml',!index?'unavailable':indexOk?'pass':'review','Static sitemap reference');
  for(const route of paths){
    const count=staticMap?.status===200?locations(staticMap.html).filter(url=>url===ORIGIN+route).length:null;
    record('sitemap-membership',route,!staticMap?'unavailable':count===1?'pass':'review',count);
  }
  for(const route of LEGACY_JOB_PATHS){
    const count=staticMap?.status===200?locations(staticMap.html).filter(url=>url===ORIGIN+route).length:null;
    record('legacy-sitemap-exclusion',route,!staticMap?'unavailable':count===0?'pass':'review',count);
  }
  return {generatedAt:new Date().toISOString(),mode:'read-only HTTP initial HTML',externalVerification:{googleIndexing:'not-measured',googleJobsEligibility:'not-measured',searchRankings:'not-measured',ga4EventReceipt:'not-measured'},limitations:['Does not establish Google indexing or crawler behavior','Does not test hydration, physical entrance, WhatsApp/call delivery or enquiry persistence'],rows};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await auditSchoolLive();
  console.log(JSON.stringify(result,null,2));
  if(result.rows.some(row=>['review','unavailable'].includes(row.status)))process.exitCode=1;
}
