import { EXPECTED_SCHOOL_PATHS } from './fixtures/school-publication-paths.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUBLIC_SCHOOL_CAMPUSES, SCHOOL_DIRECTORY_PATH, getPublicSchoolCampus, schoolCampusPath, schoolCampusEntityId, getPublishedSchoolPaths } from '../../src/lib/publicSchoolCampuses.js';
const campus = getPublicSchoolCampus('dundigal');
test('campus identity is independent of brand and stage', () => {
  assert.equal(SCHOOL_DIRECTORY_PATH, '/schools');
  assert.equal(schoolCampusPath(campus), '/schools/dundigal');
  assert.equal(schoolCampusEntityId(campus), 'https://tinystepslearning.com/schools/dundigal#school');
  assert.equal(schoolCampusEntityId({...campus, brandName: 'Tiny Steps School', offerings: []}), schoolCampusEntityId(campus));
  assert.throws(() => schoolCampusPath({slug:'../school'}), TypeError);
  assert.throws(() => schoolCampusPath({}), TypeError);
  assert.equal(getPublicSchoolCampus('unknown'), undefined);
});
test('current offerings do not include primary', () => {
  assert.deepEqual(campus.offerings.filter(item => item.availability === 'current').map(item => item.key), ['pre-primary','daycare']);
  assert.equal(campus.pages.find(page => page.segment === 'primary').publication, 'planned');
});
test('published identity is immutable and incomplete pages are excluded from public paths', () => {
  assert.deepEqual(getPublishedSchoolPaths(), EXPECTED_SCHOOL_PATHS);
  assert.equal(new Set(PUBLIC_SCHOOL_CAMPUSES.map(item => item.slug)).size, PUBLIC_SCHOOL_CAMPUSES.length);
  assert.equal(new Set(campus.pages.map(page => page.segment)).size, campus.pages.length);
  assert.throws(() => { campus.publication = 'draft'; }, TypeError);
});
test('map inputs are distinct from approved contact and coordinate facts', () => {
  assert.equal(campus.location.mapsShareUrl, 'https://maps.app.goo.gl/fzqGiFbbZjFFZs1Z7');
  assert.equal(new URL(campus.location.mapsEmbedUrl).origin,'https://www.google.com');
  assert.equal(campus.location.approvedPostalAddress,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram, Dundigal, Telangana 500043, India');
  assert.equal(campus.location.approvedStreetAddress,'Dundigal - Naguloor Rd, beside Sundara Chaitanya Ashram');
  for (const key of ['verifiedPlaceId','verifiedEntranceCoordinates']) assert.equal(campus.location[key],null);
  assert.equal(campus.location.approvedAdmissionsPhone,'+91 96183 98383');
  assert.equal(campus.location.approvedAdmissionsWhatsApp,'+91 96183 98383');
});

test('owner-approved Early Years classes have exact age bands and themes', () => {
  assert.equal(campus.earlyYears.title,'Early Years Programme');
  assert.deepEqual(campus.earlyYears.classes.map(level => [level.key,level.name,level.familiarName,level.minAge,level.maxAge,level.theme]),[
    ['pre-k','Pre-K','Nursery',3,4,'Discover & Explore'],
    ['k1','K1','Kindergarten 1',4,5,'Think & Create'],
    ['k2','K2','Kindergarten 2',5,6,'Apply & Grow'],
  ]);
  assert.equal(Object.isFrozen(campus.earlyYears.classes[0]),true);
});
