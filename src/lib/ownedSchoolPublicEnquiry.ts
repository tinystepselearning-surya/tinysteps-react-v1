import {httpsCallable} from 'firebase/functions';
import {getRegionalFunctions} from './firebaseConfig';
import {trackEvent} from './analytics';

// Structural match for SubmitSchoolEnquiry in public frontend PR #982.
// No school form or public route is introduced on this branch.
export type SchoolPublicSubmission={requestId:string;campusSlug:string;parentName:string;childName:string;phone:string;programmeInterest:string;intent:'admissions'|'campus-visit';contactPermission:true;sourcePath:string};
type Channel='google-search'|'google-business-profile'|'google-ads'|'social-media'|'ai-search'|'referral'|'direct'|'other';
type Attribution={channel:Channel;campaign:string|null};
const campaignDefinitions=[
 ['google','organic','local_school_gbp','google-business-profile','google-business-profile'],
 ['google','cpc','local_school_search','google-ads','google-search-ads'],
 ['facebook','paid_social','local_school_social','social-media','facebook-ads'],
 ['instagram','paid_social','local_school_social','social-media','instagram-ads'],
 ['community','qr','local_school_community','referral','community-qr'],
 ['parent_referral','referral','local_school_referral','referral','parent-referral'],
] as const;
export function classifySchoolEnquiryAttribution(search:string,referrer:string):Attribution{
 const p=new URLSearchParams(search);
 const source=p.get('utm_source'),medium=p.get('utm_medium'),campaign=p.get('utm_campaign');
 for(const [s,m,c,channel,key] of campaignDefinitions){
  const suffixes=key==='google-business-profile'?['']:key==='community-qr'||key==='parent-referral'?['','_admissions']:['','_pre_primary','_daycare','_admissions'];
  if(source===s&&medium===m&&suffixes.some(suffix=>campaign==='dundigal_'+c+suffix))return {channel,campaign:key};
 }
 if(!referrer)return {channel:'direct',campaign:null};
 try{
  const host=new URL(referrer).hostname.toLowerCase();
  const matches=(d:string)=>host===d||host.endsWith('.'+d);
  if(matches('tinystepslearning.com'))return {channel:'direct',campaign:null};
  if(['google.com','google.co.in','google.co.uk'].some(matches))return {channel:'google-search',campaign:null};
  if(['facebook.com','instagram.com','linkedin.com','t.co','youtube.com','whatsapp.com'].some(matches))return {channel:'social-media',campaign:null};
  if(['chatgpt.com','openai.com','perplexity.ai','claude.ai','copilot.microsoft.com','gemini.google.com'].some(matches))return {channel:'ai-search',campaign:null};
  return {channel:'referral',campaign:null};
 }catch{return {channel:'other',campaign:null};}
}
// Coarse allowlisted attribution only. No names, numbers, request IDs, raw
// referrers, click IDs, or query strings in browser persistence or analytics.
let firstAttribution:Attribution|undefined;
const tracked=new Set<string>();
export function getSchoolEnquirySubmitter(campusSlug:string){
 if(campusSlug!=='dundigal'||import.meta.env.VITE_OWNED_SCHOOL_ENQUIRY_ENABLED!=='true')return undefined;
 if(typeof window!=='undefined')firstAttribution??=classifySchoolEnquiryAttribution(window.location.search,document.referrer);
 return submitSchoolEnquiry;
}
async function submitSchoolEnquiry(payload:SchoolPublicSubmission):Promise<{enquiryId:string}>{
 if(import.meta.env.VITE_OWNED_SCHOOL_ENQUIRY_ENABLED!=='true'||payload.campusSlug!=='dundigal')throw new Error('School enquiry unavailable');
 const attribution=firstAttribution??classifySchoolEnquiryAttribution(window.location.search,document.referrer);
 const fn=httpsCallable<SchoolPublicSubmission&{attribution:Attribution},{enquiryId:string}>(getRegionalFunctions('asia-south1'),'ownedSchoolSubmitPublicEnquiry');
 const response=await fn({...payload,attribution});
 const enquiryId=response.data?.enquiryId;
 if(typeof enquiryId!=='string'||!/^\d{13}-[a-f0-9]{32}$/.test(enquiryId))throw new Error('Enquiry persistence could not be confirmed');
 if(!tracked.has(payload.requestId)){
  tracked.add(payload.requestId);
  // No receipt identifier or personal data in conversion event.
  trackEvent('school_enquiry_submitted',{category:'owned_school',item_id:'dundigal',program:payload.programmeInterest,intent:payload.intent});
 }
 return {enquiryId};
}
