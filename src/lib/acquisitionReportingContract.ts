// Aggregate-only boundary: the existing callable owns identity and deduplication.
export const PROSPECTIVE_CUTOVER = '2026-11-01';
const GROUPS = Object.freeze({
  google_organic: 'Organic search', bing_organic: 'Organic search',
  google_ads: 'Recorded search advertising', microsoft_ads: 'Recorded search advertising',
  chatgpt: 'Identified AI sources', google_gemini: 'Identified AI sources', perplexity: 'Identified AI sources',
  microsoft_copilot: 'Identified AI sources', claude: 'Identified AI sources',
  instagram: 'Social (paid/organic unresolved)', facebook: 'Social (paid/organic unresolved)',
  linkedin: 'Social (paid/organic unresolved)', youtube: 'Social (paid/organic unresolved)',
  referral: 'Referral', direct: 'Direct / unknown', unknown: 'Direct / unknown', other: 'Other campaign',
} as const);
export type ProspectiveSummary = {
  startDateKey: string; endDateKey: string; cutoverDateKey: string;
  newParentChildEnquiries: number; unresolvedCandidateRecords: number;
  channels: Record<string, number>;
  basis: 'first_observed_canonical_parent_child'; repeatsAvailable: false;
  measurementVersion?: 'conflict_exclusion_v2';
};
export type ProspectiveReport = {
  summary: ProspectiveSummary;
  groups: { label: string; count: number; share: number | null }[];
};
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function reconcileProspectiveReport(input: unknown, start: string, end: string): ProspectiveReport | null {
  if (!isDate(start) || !isDate(end) || start < PROSPECTIVE_CUTOVER || end < start ||
      (Date.parse(end) - Date.parse(start)) / 86400000 >= 93) return null;
  if (!record(input) || input.startDateKey !== start || input.endDateKey !== end ||
      input.cutoverDateKey !== PROSPECTIVE_CUTOVER ||
      input.basis !== 'first_observed_canonical_parent_child' || input.repeatsAvailable !== false ||
      !isCount(input.newParentChildEnquiries) || !isCount(input.unresolvedCandidateRecords) ||
      !record(input.channels) || (input.measurementVersion !== undefined && input.measurementVersion !== 'conflict_exclusion_v2')) return null;
  const total = input.newParentChildEnquiries;
  let sum = 0;
  const groups = new Map<string, number>();
  const channels: Record<string, number> = {};
  for (const [channel, count] of Object.entries(input.channels)) {
    if (!Object.prototype.hasOwnProperty.call(GROUPS, channel) || !isCount(count)) return null;
    sum += count;
    if (!Number.isSafeInteger(sum) || sum > total) return null;
    channels[channel] = count;
    const group = GROUPS[channel as keyof typeof GROUPS];
    groups.set(group, (groups.get(group) || 0) + count);
  }
  if (sum !== total) return null;
  return {
    summary: {
      startDateKey: start, endDateKey: end, cutoverDateKey: PROSPECTIVE_CUTOVER,
      newParentChildEnquiries: total, unresolvedCandidateRecords: input.unresolvedCandidateRecords,
      channels, basis: 'first_observed_canonical_parent_child', repeatsAvailable: false,
      ...(input.measurementVersion === 'conflict_exclusion_v2' ? { measurementVersion: input.measurementVersion } : {}),
    },
    groups: [...groups.entries()].map(([label, count]) => ({
      label, count, share: total > 0 ? count / total : null,
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  };
}

// The export is a convenience for the already-authorized aggregate response.
// Revalidate the projection at export time and never serialize the raw response.
// Observation time is the browser receipt time, not a server-signed timestamp.
export function buildProspectiveBaselineExport(input: unknown, start: string, end: string, observedAt: string): (ProspectiveSummary & { observedAt: string }) | null {
  const report = reconcileProspectiveReport(input, start, end);
  const ms = Date.parse(observedAt);
  if (!report || !Number.isFinite(ms) || new Date(ms).toISOString() !== observedAt ||
      ms < Date.parse(end + 'T00:00:00+05:30') + 86400000 || ms > Date.now()) return null;
  return { ...report.summary, observedAt };
}
