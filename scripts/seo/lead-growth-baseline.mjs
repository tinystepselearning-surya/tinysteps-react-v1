// Offline, aggregate-only LG-02D handoff. No Firebase credentials or requests.
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { reconcileProspectiveReport } from '../../src/lib/acquisitionReportingContract.ts';

export function buildLeadGrowthBaseline(input, { start, end, observedAt }) {
  const report = reconcileProspectiveReport(input, start, end);
  if (!report) throw new Error('Invalid or incompatible aggregate acquisition report');
  const observedMs = typeof observedAt === 'string' ? Date.parse(observedAt) : NaN;
  if (!Number.isFinite(observedMs) || new Date(observedMs).toISOString() !== observedAt ||
      observedMs < Date.parse(end + 'T00:00:00+05:30') + 86400000 || observedMs > Date.now()) {
    throw new Error('Observation must be a valid past UTC instant after the final IST cohort day');
  }
  const { summary, groups } = report;
  const total = summary.newParentChildEnquiries;
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  return {
    basis: summary.basis,
    measurementVersion: summary.measurementVersion ?? 'legacy_v1',
    startDateKey: start,
    endDateKey: end,
    timezone: 'Asia/Kolkata',
    observationTimeAttested: observedAt,
    calendarDays: days,
    newWebsiteEnquiries: total,
    newWebsiteEnquiriesPerDay: total / days,
    unresolvedCandidateRecords: summary.unresolvedCandidateRecords,
    recordedSourceGroups: groups,
    recordedChannels: summary.channels,
    repeatsAvailable: false,
    qualifiedOrganicEnquiries: null,
    confirmedAppointments: null,
    deliveredAssessments: null,
    confirmedEnrolments: null,
    paymentBackedEnrolments: null,
    programmeBreakdown: null,
    acceptance: 'ACQUISITION_BASELINE_ONLY',
    releaseApproval: false,
    limitations: [
      'Operator must verify this is the authorized callable response and attest when it was observed.',
      'Current recorded channels are attribution evidence, not verified causal or historical source truth.',
      'Unresolved candidates are excluded; direct/unknown is not organic and social paid/organic is unresolved.',
      'A closed calendar range does not imply cohort maturity or completed canonicalization.',
      'Null outcomes are unavailable, not zero; this report is not a complete funnel or a conversion rate.',
    ],
  };
}

// Compare adjacent closed equal-length cohorts using the same existing metric.
// Each input is revalidated; a missing channel in a reconciled aggregate is zero.
export function compareLeadGrowthBaselines(previousInput, previousOptions, currentInput, currentOptions, { sourcePolicyCutover, sourcePolicyCutovers } = {}) {
  const previous = buildLeadGrowthBaseline(previousInput, previousOptions);
  const current = buildLeadGrowthBaseline(currentInput, currentOptions);
  if (previous.measurementVersion !== current.measurementVersion) throw new Error('Measurement versions differ');
  if (previous.calendarDays !== current.calendarDays ||
      Date.parse(current.startDateKey) - Date.parse(previous.endDateKey) !== 86400000 ||
      Date.parse(current.observationTimeAttested) < Date.parse(previous.observationTimeAttested)) {
    throw new Error('Comparison requires adjacent equal-length cohorts and ordered observations');
  }
  const boundaries = sourcePolicyCutovers ?? (sourcePolicyCutover === undefined ? [] : [sourcePolicyCutover]);
  if (!Array.isArray(boundaries) || boundaries.length > 32 ||
      (sourcePolicyCutovers !== undefined && sourcePolicyCutover !== undefined)) throw new Error('Invalid policy boundaries');
  const times = boundaries.map(value => {
    const ms = typeof value === 'string' ? Date.parse(value) : NaN;
    if (!Number.isFinite(ms) || new Date(ms).toISOString() !== value || ms > Date.now()) throw new Error('Invalid attested policy cutover');
    return ms;
  });
  if (new Set(times).size !== times.length) throw new Error('Duplicate policy boundary');
  const measurementPolicyComparable = times.length > 0 && times.every(cutover =>
    Date.parse(current.observationTimeAttested) < cutover ||
    Date.parse(previous.startDateKey + 'T00:00:00+05:30') >= cutover);
  const change = (before, after) => ({
    previous: before, current: after, difference: after - before,
    relativeChange: before > 0 ? (after - before) / before : null,
  });
  const beforeGroups = new Map(previous.recordedSourceGroups.map(g => [g.label, g.count]));
  const afterGroups = new Map(current.recordedSourceGroups.map(g => [g.label, g.count]));
  const labels = [...new Set([...beforeGroups.keys(), ...afterGroups.keys()])].sort();
  const lagHours = baseline => (Date.parse(baseline.observationTimeAttested) -
    Date.parse(baseline.endDateKey + 'T00:00:00+05:30') - 86400000) / 3600000;
  return {
    basis: current.basis, measurementVersion: current.measurementVersion,
    measurementPolicyComparable, sourcePolicyCutoverAttested: boundaries.length === 1 ? boundaries[0] : null,
    sourcePolicyCutoversAttested: [...boundaries].sort(),
    timezone: current.timezone, calendarDaysPerPeriod: current.calendarDays,
    previous, current,
    newWebsiteEnquiriesChange: change(previous.newWebsiteEnquiries, current.newWebsiteEnquiries),
    newWebsiteEnquiriesPerDayChange: change(previous.newWebsiteEnquiriesPerDay, current.newWebsiteEnquiriesPerDay),
    unresolvedCandidateRecordsChange: change(previous.unresolvedCandidateRecords, current.unresolvedCandidateRecords),
    recordedSourceGroupChanges: measurementPolicyComparable ? labels.map(label => ({
      label, ...change(beforeGroups.get(label) ?? 0, afterGroups.get(label) ?? 0),
    })) : null,
    observationLagHours: { previous: lagHours(previous), current: lagHours(current) },
    acceptance: 'DESCRIPTIVE_ACQUISITION_COMPARISON_ONLY', releaseApproval: false,
    limitations: [
      'Different observation lags and unresolved records may affect comparability; closed ranges are not proof of maturity.',
      'Relative change is a fraction; null means no nonzero previous denominator.',
      'Source deltas are withheld without an attested non-crossing policy boundary; even comparable source changes do not establish causation.',
      'No programme or outcome rates are available from these aggregates.',
    ],
  };
}

function readAggregate(inputPath) {
  const stat = statSync(inputPath);
  if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error('Invalid aggregate input file');
  return JSON.parse(readFileSync(inputPath, 'utf8'));
}

function main() {
  const { values } = parseArgs({ options: {
    input: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' },
    'observed-at': { type: 'string' }, 'compare-to': { type: 'string' }, 'source-policy-cutover': { type: 'string', multiple: true },
  }, strict: true, allowPositionals: false });
  if (!values.input || !values.start || !values.end || !values['observed-at']) {
    throw new Error('Provide --input, --start, --end and --observed-at');
  }
  const input = readAggregate(values.input);
  const options = { start: values.start, end: values.end, observedAt: values['observed-at'] };
  let report;
  if (values['compare-to']) {
    // The prior file must be the authorized LG-03 export, with its actual receipt time.
    const previous = readAggregate(values['compare-to']);
    report = compareLeadGrowthBaselines(previous, {
      start: previous?.startDateKey, end: previous?.endDateKey, observedAt: previous?.observedAt,
    }, input, options, { sourcePolicyCutovers: values['source-policy-cutover'] });
  } else {
    report = buildLeadGrowthBaseline(input, options);
  }
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); }
  catch {
    // Never echo input paths, raw values, or JSON parser snippets.
    console.error('Lead growth baseline unavailable: check aggregate input, date range and observation time.');
    process.exitCode = 2;
  }
}
