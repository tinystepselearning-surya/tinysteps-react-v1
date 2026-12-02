import { describe, expect, it } from 'vitest';
import { reconcileProspectiveReport } from '../../lib/acquisitionReportingContract';

const start = '2026-11-01', end = '2026-11-28';
const valid = {
  startDateKey: start, endDateKey: end, cutoverDateKey: start,
  newParentChildEnquiries: 10, unresolvedCandidateRecords: 2,
  channels: { google_organic: 3, bing_organic: 1, chatgpt: 2, google_gemini: 1, facebook: 1, google_ads: 1, unknown: 1 },
  basis: 'first_observed_canonical_parent_child', repeatsAvailable: false,
};
describe('canonical aggregate acquisition reporting', () => {
  it('groups canonical stored channels without treating unresolved candidates as enquiries', () => {
    const report = reconcileProspectiveReport(valid, start, end);
    expect(report?.summary.newParentChildEnquiries).toBe(10);
    expect(report?.summary.unresolvedCandidateRecords).toBe(2);
    expect(report?.groups).toEqual(expect.arrayContaining([
      { label: 'Organic search', count: 4, share: 0.4 },
      { label: 'Identified AI sources', count: 3, share: 0.3 },
      { label: 'Social (paid/organic unresolved)', count: 1, share: 0.1 },
      { label: 'Recorded search advertising', count: 1, share: 0.1 },
      { label: 'Direct / unknown', count: 1, share: 0.1 },
    ]));
    expect(report?.groups.reduce((n, group) => n + group.count, 0)).toBe(10);
  });
  it('rejects incompatible periods and bases', () => {
    expect(reconcileProspectiveReport(valid, start, '2026-11-29')).toBeNull();
    expect(reconcileProspectiveReport({ ...valid, basis: 'ga4_event_count' }, start, end)).toBeNull();
    expect(reconcileProspectiveReport({ ...valid, repeatsAvailable: true }, start, end)).toBeNull();
    expect(reconcileProspectiveReport({ ...valid, startDateKey: '2026-10-31' }, '2026-10-31', end)).toBeNull();
    expect(reconcileProspectiveReport({ ...valid, endDateKey: '2027-02-02' }, start, '2027-02-02')).toBeNull();
    expect(reconcileProspectiveReport({ ...valid, endDateKey: '2026-11-31' }, start, '2026-11-31')).toBeNull();
  });
  it('rejects negative, fractional, nonnumeric, unknown, incomplete or overlapping counts', () => {
    for (const channels of [{ google_organic: -1 }, { google_organic: 10.5 }, { google_organic: '10' },
      { private_name: 10 }, { google_organic: 9 }, { google_organic: 11 }, { google_organic: NaN },
      { google_organic: 10, chatgpt: 1 }, { constructor: 10 }]) {
      expect(reconcileProspectiveReport({ ...valid, channels }, start, end)).toBeNull();
    }
    expect(reconcileProspectiveReport({ ...valid, unresolvedCandidateRecords: -1 }, start, end)).toBeNull();
  });
  it('represents verified zero separately from invalid or unavailable data', () => {
    expect(reconcileProspectiveReport({ ...valid, newParentChildEnquiries: 0, channels: {} }, start, end)?.groups).toEqual([]);
    expect(reconcileProspectiveReport({ ...valid, newParentChildEnquiries: 0, channels: { unknown: 0 } }, start, end)?.groups).toEqual([
      { label: 'Direct / unknown', count: 0, share: null },
    ]);
    expect(reconcileProspectiveReport(null, start, end)).toBeNull();
  });
  it('projects only reviewed aggregate fields and never passes through identity or row data', () => {
    const report = reconcileProspectiveReport({ ...valid, rows: [{ parentName: 'Synthetic Private Name' }], leadId: 'private-id' }, start, end);
    expect(JSON.stringify(report)).not.toMatch(/private-id|Synthetic Private Name|parentName/);
  });
});
