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
test('draft identity is immutable and excluded from public paths', () => {
  assert.deepEqual(getPublishedSchoolPaths(), []);
  assert.equal(new Set(PUBLIC_SCHOOL_CAMPUSES.map(item => item.slug)).size, PUBLIC_SCHOOL_CAMPUSES.length);
  assert.equal(new Set(campus.pages.map(page => page.segment)).size, campus.pages.length);
  assert.throws(() => { campus.publication = 'published'; }, TypeError);
});
test('map inputs are distinct from approved contact and coordinate facts', () => {
  assert.equal(campus.location.mapsShareUrl, 'https://maps.app.goo.gl/ASwb7caAgbYhgJj56');
  assert.equal(new URL(campus.location.mapsEmbedUrl).origin,'https://www.google.com');
  for (const key of ['verifiedPlaceId','verifiedEntranceCoordinates','approvedPostalAddress','approvedAdmissionsPhone']) assert.equal(campus.location[key],null);
});
