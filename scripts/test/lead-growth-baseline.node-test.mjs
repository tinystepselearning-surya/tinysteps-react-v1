import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeadGrowthBaseline, compareLeadGrowthBaselines } from '../seo/lead-growth-baseline.mjs';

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

const earlier = { ...valid, endDateKey: '2026-11-07' };
const earlierOptions = { start, end: '2026-11-07', observedAt: '2026-11-08T12:00:00.000Z' };
const laterOptions = { start: '2026-11-08', end: '2026-11-14', observedAt: '2026-11-15T12:00:00.000Z' };
const samePolicy = { sourcePolicyCutover: '2026-11-20T00:00:00.000Z' };
const later = { ...valid, startDateKey: laterOptions.start, endDateKey: laterOptions.end,
  newParentChildEnquiries: 12, unresolvedCandidateRecords: 1, channels: { google_organic: 8, claude: 4 } };

test('LG-08 compares adjacent equal closed cohorts using recorded source groups', () => {
  const r = compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions, samePolicy);
  assert.deepEqual(r.newWebsiteEnquiriesChange, { previous: 10, current: 12, difference: 2, relativeChange: 0.2 });
  assert.equal(r.calendarDaysPerPeriod, 7);
  assert.equal(r.unresolvedCandidateRecordsChange.difference, -1);
  assert.equal(r.recordedSourceGroupChanges.find(g => g.label === 'Organic search').difference, 4);
  assert.equal(r.recordedSourceGroupChanges.find(g => g.label === 'Recorded search advertising').current, 0);
  assert.equal(r.observationLagHours.previous, r.observationLagHours.current);
  assert.equal(r.current.confirmedEnrolments, null);
  assert.equal(r.releaseApproval, false);
});

test('LG-08 represents a zero denominator without invented growth percentages', () => {
  const r = compareLeadGrowthBaselines({ ...earlier, newParentChildEnquiries: 0, channels: {} },
    earlierOptions, later, laterOptions, samePolicy);
  assert.equal(r.newWebsiteEnquiriesChange.relativeChange, null);
  assert.equal(r.recordedSourceGroupChanges.find(g => g.label === 'Organic search').relativeChange, null);
});

test('LG-08 rejects overlapping, gapped, unequal and reverse-ordered observations', () => {
  for (const options of [
    { ...laterOptions, start: '2026-11-07', end: '2026-11-13' },
    { ...laterOptions, start: '2026-11-09', end: '2026-11-15' },
    { ...laterOptions, end: '2026-11-15' },
  ]) {
    assert.throws(() => compareLeadGrowthBaselines(earlier, earlierOptions,
      { ...later, startDateKey: options.start, endDateKey: options.end }, options));
  }
  assert.throws(() => compareLeadGrowthBaselines(earlier,
    { ...earlierOptions, observedAt: '2026-11-16T12:00:00.000Z' }, later, laterOptions));
});

test('LG-08 rejects unreconciled input and does not expose extra fields', () => {
  assert.throws(() => compareLeadGrowthBaselines({ ...earlier, channels: { google_organic: 11 } },
    earlierOptions, later, laterOptions));
  const r = compareLeadGrowthBaselines({ ...earlier, name: 'PRIVATE-NAME' }, earlierOptions,
    { ...later, rows: [{ childName: 'PRIVATE-CHILD' }] }, laterOptions);
  assert.doesNotMatch(JSON.stringify(r), /PRIVATE-/);
});

test('CR-03 rejects mixed metric versions and withholds source changes across unknown or crossing policy', () => {
  assert.throws(() => compareLeadGrowthBaselines(earlier, earlierOptions,
    {...later, measurementVersion:'conflict_exclusion_v2'}, laterOptions));
  const unknown = compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions);
  assert.equal(unknown.measurementPolicyComparable, false);
  assert.equal(unknown.recordedSourceGroupChanges, null);
  const mixed = compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions,
    {sourcePolicyCutover:'2026-11-10T00:00:00.000Z'});
  assert.equal(mixed.recordedSourceGroupChanges, null);
  assert.equal(mixed.measurementPolicyComparable, false);
});

test('L3-08 every attested material transition must be non-crossing', () => {
  const same = compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions,
    {sourcePolicyCutovers:['2026-10-31T00:00:00.000Z','2026-11-20T00:00:00.000Z']});
  assert.equal(same.measurementPolicyComparable,true);
  const mixed = compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions,
    {sourcePolicyCutovers:['2026-10-31T00:00:00.000Z','2026-11-10T00:00:00.000Z','2026-11-20T00:00:00.000Z']});
  assert.equal(mixed.recordedSourceGroupChanges,null);
  assert.throws(() => compareLeadGrowthBaselines(earlier, earlierOptions, later, laterOptions,
    {sourcePolicyCutovers:['2026-11-20T00:00:00.000Z','2026-11-20T00:00:00.000Z']}));
});
