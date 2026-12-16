import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPublicSchoolCampus } from '../../src/lib/publicSchoolCampuses.js';
import { getSchoolPreview } from '../../src/lib/publicSchoolPreviewModel.js';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS, schoolCampusFaq } from '../../src/lib/publicSchoolSeo.js';
import { getSchoolCitationReview, getSchoolSearchIntents, schoolVisitGuidance, getSchoolBusinessProfileDraft, getSchoolSearchBenchmark } from '../../src/lib/publicSchoolLocalDiscovery.js';
import { readFileSync } from 'node:fs';

const campus=getPublicSchoolCampus('dundigal');
const preview=getSchoolPreview('dundigal');
test('local discovery assigns each intent to a genuine existing campus page',()=>{
  const intents=getSchoolSearchIntents(preview);
  assert.equal(intents.length,7);
  assert.equal(new Set(intents.map(item=>item.path)).size,7);
  assert.ok(intents.every(item=>item.path===preview.path||item.path.startsWith(preview.path+'/')));
  assert.equal(getSchoolSearchIntents({...preview,offerings:preview.offerings.filter(item=>item.key!=='daycare')}).some(item=>item.intent==='childcare'),false);
  assert.doesNotMatch(JSON.stringify(intents),/bowrampet|gandimaisamma|primary school|best preschool/i);
});
test('citation review does not mistake observed listing data for approved contact details',()=>{
  const review=getSchoolCitationReview(campus,{publishedPaths:PUBLIC_SCHOOL_INDEXABLE_PATHS});
  assert.equal(review.approvedAddress,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India');
  assert.ok(!review.blockers.includes('postal-address-unapproved'));
  assert.equal(review.approvedPhone,'+919618398383');
  assert.ok(!review.blockers.includes('campus-phone-unapproved'));
  const unapproved=getSchoolCitationReview({...campus,location:{...campus.location,approvedAdmissionsPhone:null}});
  assert.equal(unapproved.approvedPhone,null);
  assert.ok(unapproved.blockers.includes('campus-phone-unapproved'));
  assert.equal(review.status,'pending-verification');
  assert.equal(review.officialWebsite,'https://tinystepslearning.com/schools/dundigal');
  assert.ok(review.blockers.includes('business-profile-ownership-unverified'));
  assert.ok(!review.blockers.includes('website-not-published'));
  assert.ok(review.blockers.includes('entrance-pin-unverified'));
  assert.doesNotMatch(JSON.stringify(review),/88866|JC36/);
});
test('approved citation evidence removes only its own blocker',()=>{
  const updated={...campus,location:{...campus.location,approvedPostalAddress:'Approved example address',approvedAdmissionsPhone:'+91 12345 67890'}};
  const result=getSchoolCitationReview(updated,{ownershipVerified:true});
  assert.equal(result.approvedAddress,'Approved example address');
  assert.equal(result.approvedPhone,'+911234567890');
  assert.ok(!result.blockers.includes('postal-address-unapproved'));
  assert.ok(!result.blockers.includes('campus-phone-unapproved'));
  assert.ok(result.blockers.includes('website-not-published'));
  assert.ok(result.blockers.includes('place-id-unverified'));
});
test('parent visit guidance is factual without inventing catchment or travel time',()=>{
  const text=JSON.stringify(schoolVisitGuidance(preview));
  assert.match(text,/Dundigal/);
  assert.match(text,/your own route and travel time/);
  assert.doesNotMatch(text,/\d+\s*(minutes|km)|best school|school transport/i);
  const faq=schoolCampusFaq(preview);
  assert.ok(faq.some(([question])=>question.includes('commute')));
  const page=readFileSync(new URL('../../src/pages/public/schools/SchoolWebsitePreviewPage.tsx',import.meta.url),'utf8');
  assert.match(page,/schoolVisitGuidance\(campus\)/);
  assert.match(page,/getSchoolDetailPage\(campus, 'contact'\)/);
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,EXPECTED_SCHOOL_PATHS);
});

test('Business Profile handoff preserves the existing identity and uses only current offerings',()=>{
  const draft=getSchoolBusinessProfileDraft(campus);
  assert.equal(draft.existingListingName,campus.listedBusinessName);
  assert.equal(draft.preserveExistingProfile,true);
  assert.equal(draft.primaryCategoryCandidate,'Preschool');
  assert.deepEqual(draft.categoryCandidates,['Preschool','Day care center']);
  assert.ok(draft.proposedDescription.length<=750);
  assert.match(draft.proposedDescription,/Little Champs.*Dundigal.*Tiny Steps.*preschool and pre-primary education and daycare/);
  assert.doesNotMatch(draft.proposedDescription,/https?:|₹|best preschool|primary school|guarantee/i);
  assert.equal(draft.businessHours,null);
  assert.equal(draft.reviewRequestLink,null);
  assert.equal(draft.approvedPhone,'+919618398383');
  assert.deepEqual(draft.approvedCampusPhotos,preview.media);
  assert.ok(draft.approvedCampusPhotos.some(photo=>photo.placement==='leadership'&&photo.src.endsWith('/priya-office.webp')));
  assert.deepEqual(getSchoolBusinessProfileDraft({...campus,media:[]}).approvedCampusPhotos,[]);
  assert.deepEqual(getSchoolBusinessProfileDraft({...campus,media:campus.media.map(photo=>({...photo,publicationRightsConfirmed:false}))}).approvedCampusPhotos,[]);
  assert.equal(getSchoolBusinessProfileDraft({...campus,offerings:campus.offerings.filter(item=>item.key!=='daycare')}).categoryCandidates.includes('Day care center'),false);
});
test('profile website handoff cannot infer ownership or live verification',()=>{
  const draft=getSchoolBusinessProfileDraft(campus,{publishedPaths:PUBLIC_SCHOOL_INDEXABLE_PATHS});
  assert.equal(draft.websiteLinkStatus,'blocked');
  assert.deepEqual(draft.websiteBlockers,['business-profile-ownership-unverified','live-page-not-verified']);
  assert.equal(draft.canonicalWebsite,'https://tinystepslearning.com/schools/dundigal');
  const url=new URL(draft.campaignWebsite);
  assert.equal(url.pathname,preview.path);
  assert.equal(url.searchParams.get('utm_source'),'google');
  assert.equal(getSchoolBusinessProfileDraft(campus,{publishedPaths:[preview.path],ownershipVerified:true}).websiteLinkStatus,'blocked');
  const reviewed=getSchoolBusinessProfileDraft(campus,{publishedPaths:[preview.path],ownershipVerified:true,livePageVerified:true});
  assert.equal(reviewed.websiteLinkStatus,'ready-for-owner-review');
  assert.ok(!reviewed.identityBlockers.includes('postal-address-unapproved'));
});

test('owner catchment benchmark includes 72 distinct unmeasured local queries and real target URLs',()=>{
  const rows=getSchoolSearchBenchmark(preview);
  assert.equal(rows.length,72);
  assert.equal(new Set(rows.map(row=>row.query)).size,72);
  assert.deepEqual([...new Set(rows.map(row=>row.area))],['Dundigal','Gagillapur','Chetlapotharam','Gaddapotharam','Sambhupur','Air Force Academy, Dundigal']);
  assert.ok(rows.every(row=>row.status==='not-measured'&&PUBLIC_SCHOOL_INDEXABLE_PATHS.includes(row.targetPath)));
  assert.equal(getSchoolSearchBenchmark({...preview,slug:'other'}).length,0);
  assert.equal(getSchoolSearchBenchmark({...preview,detailSegments:preview.detailSegments.filter(s=>s!=='fees')}).length,66);
});
