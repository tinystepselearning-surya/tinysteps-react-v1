import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSchoolPreview } from '../../src/lib/publicSchoolPreviewModel.js';
import { buildSchoolContactActions, buildSchoolContactEvent, getSchoolEnquiryOptions, normalizeSchoolContactNumber, buildSchoolCampaignUrl, getSchoolCampaignReadiness, SCHOOL_CAMPAIGN_KEYS } from '../../src/lib/publicSchoolAdmissions.js';

const campus = getSchoolPreview('dundigal');
test('admissions options reflect actual offerings only', () => {
  assert.deepEqual(getSchoolEnquiryOptions(campus).map(option => option.key), ['not-sure','pre-primary','daycare']);
  assert.throws(() => buildSchoolContactActions(campus,'primary','admissions'),TypeError);
  assert.throws(() => buildSchoolContactActions(campus,'daycare','confirmed'),TypeError);
});
test('unapproved numbers never generate contact links', () => {
  const unapproved={...campus,admissionsPhone:null,admissionsWhatsApp:null};
  const actions=buildSchoolContactActions(unapproved,'daycare','campus-visit');
  assert.equal(actions.phoneHref,null);
  assert.equal(actions.whatsappHref,null);
  assert.equal(actions.directionsHref,campus.mapsShareUrl);
});
test('approved phone and WhatsApp are independent destinations', () => {
  const phoneOnly=buildSchoolContactActions({...campus,admissionsPhone:'+91 12345 67890',admissionsWhatsApp:null});
  assert.equal(phoneOnly.phoneHref,'tel:+911234567890');
  assert.equal(phoneOnly.whatsappHref,null);
  const whatsappOnly=buildSchoolContactActions({...campus,admissionsPhone:null,admissionsWhatsApp:'+91 12345 67890'},'daycare','campus-visit');
  assert.equal(whatsappOnly.phoneHref,null);
  const url=new URL(whatsappOnly.whatsappHref);
  assert.equal(url.origin,'https://wa.me');
  assert.equal(url.pathname,'/911234567890');
  assert.match(url.searchParams.get('text'),/Little Champs.*Dundigal.*campus visit.*Daycare/);
  for(const value of ['8886637457','javascript:alert(1)','+91 12?text=a','+0 123456789','+123']) assert.equal(normalizeSchoolContactNumber(value),null);
});
test('interaction events do not pretend to be leads, bookings or admissions', () => {
  const unapproved={...campus,admissionsPhone:null,admissionsWhatsApp:null};
  assert.equal(buildSchoolContactEvent(unapproved,'daycare','admissions','phone','admissions'),null);
  assert.equal(buildSchoolContactEvent(unapproved,'daycare','admissions','whatsapp','admissions'),null);
  const event=buildSchoolContactEvent(campus,'daycare','campus-visit','directions','visit');
  assert.deepEqual(event,{name:'school_contact_click',params:{category:'owned_school',item_id:'dundigal',program:'daycare',intent:'campus-visit',interaction_type:'directions',placement:'visit'}});
  assert.throws(()=>buildSchoolContactEvent(campus,'daycare','admissions','generate_lead','visit'),TypeError);
});
test('campaign destinations use clean campus URL with fixed nonpersonal attribution', () => {
  assert.equal(SCHOOL_CAMPAIGN_KEYS.length,6);
  for (const key of SCHOOL_CAMPAIGN_KEYS) {
    const url=new URL(buildSchoolCampaignUrl(campus,key));
    assert.equal(url.origin,'https://tinystepslearning.com');
    assert.equal(url.pathname,'/schools/dundigal');
    assert.deepEqual([...url.searchParams.keys()],['utm_source','utm_medium','utm_campaign']);
    assert.match(url.searchParams.get('utm_campaign'),/^dundigal_local_school_/);
  }
  assert.throws(()=>buildSchoolCampaignUrl(campus,'__proto__'),TypeError);
});
test('preview interactions use native anchors and shared analytics, without collecting parent or child data', () => {
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolAdmissionsActions.tsx',import.meta.url),'utf8');
  assert.match(page,/import \{ trackEvent \} from '\.\.\/\.\.\/\.\.\/lib\/analytics'/);
  assert.match(page,/if \(event\) trackEvent\(event.name, event.params\)/);
  assert.match(page,/actions.whatsappHref &&/);
  assert.match(page,/actions.phoneHref &&/);
  assert.doesNotMatch(page,/<form\b|localStorage|sessionStorage|fetch\(|generate_lead|assessment_booked/);
});

test('paid campaign routes match programme intent and preserve clean canonical paths', () => {
  const base = new URL(buildSchoolCampaignUrl(campus,'google-search-ads'));
  assert.equal(base.searchParams.get('utm_campaign'),'dundigal_local_school_search');
  for (const target of ['pre-primary','daycare','admissions']) {
    const url=new URL(buildSchoolCampaignUrl(campus,'google-search-ads',target));
    assert.equal(url.pathname,campus.path+'/'+target);
    assert.equal(url.searchParams.get('utm_campaign'),'dundigal_local_school_search_'+target.replaceAll('-','_'));
    assert.equal(url.hash,'');
  }
  for(const target of ['primary','fees','../careers','https://example.com']) assert.throws(()=>buildSchoolCampaignUrl(campus,'google-search-ads',target),TypeError);
  assert.throws(()=>buildSchoolCampaignUrl(campus,'google-business-profile','daycare'),TypeError);
  assert.throws(()=>buildSchoolCampaignUrl({...campus,offerings:[]},'google-search-ads','daycare'),TypeError);
});
test('prepared campaign URLs are blocked until their release evidence is supplied', () => {
  const draft=getSchoolCampaignReadiness(campus);
  assert.equal(draft.length,17);
  assert.ok(draft.every(item=>item.status==='blocked' && item.blockers.includes('destination-not-published')));
  const paid=draft.find(item=>item.campaignKey==='google-search-ads'&&item.target==='daycare');
  assert.ok(!paid.blockers.includes('admissions-contact-not-approved'));
  assert.ok(paid.blockers.includes('contact-delivery-not-verified'));
  assert.ok(getSchoolCampaignReadiness({...campus,admissionsPhone:null,admissionsWhatsApp:null}).find(item=>item.campaignKey==='google-search-ads'&&item.target==='daycare').blockers.includes('admissions-contact-not-approved'));
  assert.ok(paid.blockers.includes('measurement-not-verified'));
  const verified=getSchoolCampaignReadiness({...campus,admissionsWhatsApp:'+91 12345 67890'},{
    publishedPaths:[campus.path,campus.path+'/daycare'],livePageVerified:true,contactDeliveryVerified:true,measurementVerified:true,
  });
  assert.equal(verified.find(item=>item.campaignKey==='google-search-ads'&&item.target==='daycare').status,'ready-for-review');
  assert.equal(verified.find(item=>item.campaignKey==='google-search-ads'&&item.target==='pre-primary').status,'blocked');
  assert.equal(verified.find(item=>item.campaignKey==='google-business-profile').status,'blocked');
  assert.equal(verified.find(item=>item.campaignKey==='google-business-profile').blockers.includes('business-profile-ownership-not-verified'),true);
  const withoutDaycare=getSchoolCampaignReadiness({...campus,offerings:campus.offerings.filter(item=>item.key!=='daycare')});
  assert.equal(withoutDaycare.some(item=>item.target==='daycare'),false);
});

import { schoolEnquiryChoices, normalizeSchoolEnquiryPhone } from '../../src/lib/publicSchoolEnquiryForm.js';
test('public enquiry UI choices use current campus classes and omit daycare ages',()=>{
  const choices=schoolEnquiryChoices(campus);
  assert.deepEqual(choices.map(c=>c.key),['pre-k','k1','k2','daycare','not-sure']);
  assert.deepEqual(choices.slice(0,3).map(c=>c.description),['3–4 years','4–5 years','5–6 years']);
  assert.equal(choices.find(c=>c.key==='daycare').description,'');
  assert.deepEqual(schoolEnquiryChoices({...campus,offerings:[]}).map(c=>c.key),['not-sure']);
});
test('phone input accepts Indian mobiles and explicit international numbers',()=>{
  assert.equal(normalizeSchoolEnquiryPhone('98765 43210'),'+919876543210');
  assert.equal(normalizeSchoolEnquiryPhone('+91 98765-43210'),'+919876543210');
  assert.equal(normalizeSchoolEnquiryPhone('+44 7700 900123'),'+447700900123');
  for(const value of ['1234567890','+91 12345','javascript:alert(1)','9876543210x','+0 12345']) assert.equal(normalizeSchoolEnquiryPhone(value),null);
});
test('new public form is adapter-gated and cannot report simulated success',()=>{
  const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
  const form=read('src/pages/public/schools/SchoolEnquiryForm.tsx');
  const actions=read('src/pages/public/schools/SchoolAdmissionsActions.tsx');
  assert.match(actions,/import\.meta\.env\.DEV \|\| Boolean\(submitEnquiry\)/);
  assert.match(form,/if \(!submitEnquiry \|\| inFlight.current \|\| receipt\) return/);
  assert.match(form,/disabled=\{previewOnly \|\| pending\}/);
  assert.match(form,/await submitEnquiry/);
  assert.match(form,/Missing enquiry receipt/);
  assert.match(form,/setReceipt\(result.enquiryId\)/);
  assert.doesNotMatch(form,/localStorage|sessionStorage|fetch\(|trackEvent\(|firebase/);
});

import { schoolEnquiryContactGroup } from '../../src/lib/publicSchoolEnquiryForm.js';
test('class-specific form selection preserves broad existing contact semantics',()=>{
  for(const key of ['pre-k','k1','k2','pre-primary']) assert.equal(schoolEnquiryContactGroup(campus,key),'pre-primary');
  assert.equal(schoolEnquiryContactGroup(campus,'daycare'),'daycare');
  assert.equal(schoolEnquiryContactGroup(campus,'primary'),'not-sure');
  assert.equal(schoolEnquiryContactGroup({...campus,offerings:[]},'k1'),'not-sure');
});

test('owner-approved school number generates both real destinations without claiming delivery',()=>{
  const actions=buildSchoolContactActions(campus,'daycare','campus-visit');
  assert.equal(actions.phoneHref,'tel:+919618398383');
  const url=new URL(actions.whatsappHref);
  assert.equal(url.origin,'https://wa.me');
  assert.equal(url.pathname,'/919618398383');
  assert.match(url.searchParams.get('text'),/Little Champs.*Dundigal.*campus visit.*Daycare/);
  for(const channel of ['phone','whatsapp']){
    const event=buildSchoolContactEvent(campus,'daycare','admissions',channel,'admissions');
    assert.equal(event.name,'school_contact_click');
    assert.doesNotMatch(JSON.stringify(event),/96183|919618398383/);
  }
});
