import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canAccessOwnedSchool, OWNED_SCHOOL_ACTIONS } from '../../functions/src/schoolOS/ownedSchool/accessPolicy.ts';

const school = { organisationId: 'centre-a', status: 'active', operatingModel: 'owned' };
const resource = { organisationId: 'centre-a', learnerPersonId: 'child-a' };
const principal = { personId: 'adult-a', accessActive: true, personStatus: 'active', authStatus: 'active', globalRoles: [], schoolAdminOrganisationIds: [] };
const teacher = { organisationId: 'centre-a', personId: 'adult-a', learnerPersonId: 'child-a', kind: 'teacherAssignment', active: true };
const guardian = { ...teacher, kind: 'guardianRelationship' };
const check = (action, changes = {}) => canAccessOwnedSchool({ principal, school, resource, action, ...changes });

test('central admin and assigned centre head can perform known school operations', () => {
  for (const action of OWNED_SCHOOL_ACTIONS) {
    assert.equal(check(action, { principal: { ...principal, globalRoles: ['admin'] } }), true);
    assert.equal(check(action, { principal: { ...principal, schoolAdminOrganisationIds: ['centre-a'] } }), true);
  }
});
test('partner school, paused or archived centre and mismatched resource are denied even to admins', () => {
  const admin = { ...principal, globalRoles: ['admin'] };
  for (const change of [{ school: { ...school, operatingModel: 'partnership' } }, { school: { ...school, status: 'paused' } }, { school: { ...school, status: 'archived' } }, { resource: { ...resource, organisationId: 'centre-b' } }, { school: null }]) {
    assert.equal(check('school.read', { principal: admin, ...change }), false);
  }
});
test('wrong centre head, founder and unrelated global roles have no implicit access', () => {
  for (const p of [{ ...principal, schoolAdminOrganisationIds: ['centre-b'] }, { ...principal, globalRoles: ['founder'] }, { ...principal, globalRoles: ['teacher', 'parent', 'learningPartner'] }]) {
    assert.equal(check('attendance.read', { principal: p }), false);
  }
});
test('teacher can mark assigned attendance and communicate but cannot manage fees, students or corrections', () => {
  for (const action of OWNED_SCHOOL_ACTIONS) assert.equal(check(action, { relationships: [teacher] }), ['attendance.read','attendance.mark','communications.read','communications.send'].includes(action));
});
test('guardian sees only linked learner attendance, fees and communications', () => {
  for (const action of OWNED_SCHOOL_ACTIONS) assert.equal(check(action, { relationships: [guardian] }), ['attendance.read','fees.read','communications.read'].includes(action));
});
test('wrong learner, actor, centre, inactive relationship or centre-wide target are denied', () => {
  for (const e of [{ ...teacher, learnerPersonId: 'child-b' }, { ...teacher, personId: 'adult-b' }, { ...teacher, organisationId: 'centre-b' }, { ...teacher, active: false }]) {
    assert.equal(check('attendance.mark', { relationships: [e] }), false);
  }
  assert.equal(check('attendance.mark', { relationships: [teacher], resource: { organisationId: 'centre-a' } }), false);
});
test('disabled principals, missing records, malformed identifiers and unknown actions fail closed', () => {
  const admin = { ...principal, globalRoles: ['admin'] };
  for (const change of [{ principal: null }, { principal: { ...admin, accessActive: false } }, { principal: { ...admin, authStatus: 'disabled' } }, { principal: { ...admin, personStatus: 'suspended' } }, { principal: { ...admin, personId: '../invalid' } }, { resource: null }, { resource: { ...resource, learnerPersonId: '' } }, { action: 'unknown' }]) {
    assert.equal(check('attendance.read', { principal: admin, ...change }), false);
  }
});
