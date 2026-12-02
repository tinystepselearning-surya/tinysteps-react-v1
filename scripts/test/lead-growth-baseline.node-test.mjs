import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeadGrowthBaseline } from '../seo/lead-growth-baseline.mjs';

const start = '2026-11-01', end = '2026-11-28';
const options = { start, end, observedAt: '2026-11-29T12:00:00.000Z' };
const valid = {
  startDateKey: start, endDateKey: end, cutoverDateKey: start,
  newParentChildEnquiries: 10, unresolvedCandidateRecords: 2,
  channels: { google_organic: 4, chatgpt: 2, facebook: 1, microsoft_ads: 1, unknown: 2 },
  basis: 'first_observed_canonical_parent_child', repeatsAvailable: false,
};

test('reuses reviewed groups and keeps unresolved candidates outside the denominator', () => {
  const r = buildLeadGrowthBaseline(valid, options);
  assert.equal(r.calendarDays, 28);
  assert.equal(r.newWebsiteEnquiries, 10);
  assert.equal(r.newWebsiteEnquiriesPerDay, 10 / 28);
  assert.equal(r.unresolvedCandidateRecords, 2);
  assert.equal(r.recordedSourceGroups.reduce((n, g) => n + g.count, 0), 10);
  assert.deepEqual(r.recordedSourceGroups.find(g => g.label === 'Social (paid/organic unresolved)'),
    { label: 'Social (paid/organic unresolved)', count: 1, share: 0.1 });
  assert.equal(r.releaseApproval, false);
});

test('does not infer outcome or programme metrics from acquisition counts', () => {
  const r = buildLeadGrowthBaseline({ ...valid, qualifiedOrganicEnquiries: 99 }, options);
  for (const key of ['qualifiedOrganicEnquiries', 'confirmedAppointments', 'deliveredAssessments',
    'confirmedEnrolments', 'paymentBackedEnrolments', 'programmeBreakdown']) assert.equal(r[key], null);
  assert.equal(r.repeatsAvailable, false);
});

test('distinguishes verified zero acquisition from unavailable outcomes', () => {
  const r = buildLeadGrowthBaseline({ ...valid, newParentChildEnquiries: 0, channels: {} }, options);
  assert.equal(r.newWebsiteEnquiriesPerDay, 0);
  assert.equal(r.qualifiedOrganicEnquiries, null);
});

test('rejects mismatched dates, noncanonical basis, invalid counts and unknown labels', () => {
  for (const input of [{ ...valid, endDateKey: '2026-11-27' }, { ...valid, basis: 'ga4_events' },
    { ...valid, channels: { google_organic: 11 } }, { ...valid, channels: { private_label: 10 } },
    { ...valid, repeatsAvailable: true }]) assert.throws(() => buildLeadGrowthBaseline(input, options));
});

test('rejects observation before the range closes in IST and noncanonical timestamps', () => {
  for (const observedAt of ['2026-11-28T18:29:59.999Z', '2026-11-29', 'invalid', '2099-01-01T00:00:00.000Z']) {
    assert.throws(() => buildLeadGrowthBaseline(valid, { ...options, observedAt }));
  }
});

test('allows the exact closed IST boundary and drops unrelated private fields', () => {
  const r = buildLeadGrowthBaseline({ ...valid, rows: [{ parentName: 'PRIVATE-NAME' }],
    leadId: 'PRIVATE-ID', canonicalizationNote: 'PRIVATE-NOTE' },
    { ...options, observedAt: '2026-11-28T18:30:00.000Z' });
  assert.doesNotMatch(JSON.stringify(r), /PRIVATE-/);
});
