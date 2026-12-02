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

function main() {
  const { values } = parseArgs({ options: {
    input: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' },
    'observed-at': { type: 'string' },
  }, strict: true, allowPositionals: false });
  if (!values.input || !values.start || !values.end || !values['observed-at']) {
    throw new Error('Provide --input, --start, --end and --observed-at');
  }
  const stat = statSync(values.input);
  if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error('Invalid aggregate input file');
  const input = JSON.parse(readFileSync(values.input, 'utf8'));
  const report = buildLeadGrowthBaseline(input, {
    start: values.start, end: values.end, observedAt: values['observed-at'],
  });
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
