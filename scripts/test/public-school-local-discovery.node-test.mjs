import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPublicSchoolCampus } from '../../src/lib/publicSchoolCampuses.js';
import { getSchoolPreview } from '../../src/lib/publicSchoolPreviewModel.js';
import { PUBLIC_SCHOOL_INDEXABLE_PATHS, schoolCampusFaq } from '../../src/lib/publicSchoolSeo.js';
import { getSchoolCitationReview, getSchoolSearchIntents, schoolVisitGuidance } from '../../src/lib/publicSchoolLocalDiscovery.js';
import { readFileSync } from 'node:fs';

const campus=getPublicSchoolCampus('dundigal');
const preview=getSchoolPreview('dundigal');
test('local discovery assigns each intent to a genuine existing campus page',()=>{
  const intents=getSchoolSearchIntents(preview);
  assert.equal(intents.length,6);
  assert.equal(new Set(intents.map(item=>item.path)).size,6);
  assert.ok(intents.every(item=>item.path===preview.path||item.path.startsWith(preview.path+'/')));
  assert.equal(getSchoolSearchIntents({...preview,offerings:preview.offerings.filter(item=>item.key!=='daycare')}).some(item=>item.intent==='childcare'),false);
  assert.doesNotMatch(JSON.stringify(intents),/bowrampet|gandimaisamma|primary school|best preschool/i);
});
test('citation review does not mistake observed listing data for approved contact details',()=>{
  const review=getSchoolCitationReview(campus,{publishedPaths:PUBLIC_SCHOOL_INDEXABLE_PATHS});
  assert.equal(review.approvedAddress,null);
  assert.equal(review.approvedPhone,null);
  assert.equal(review.status,'pending-verification');
  assert.equal(review.officialWebsite,'https://tinystepslearning.com/schools/dundigal');
  assert.ok(review.blockers.includes('business-profile-ownership-unverified'));
  assert.ok(review.blockers.includes('website-not-published'));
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
  assert.deepEqual(PUBLIC_SCHOOL_INDEXABLE_PATHS,[]);
});
