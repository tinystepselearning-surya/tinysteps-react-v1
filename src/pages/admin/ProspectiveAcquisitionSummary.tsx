import React, { useEffect, useMemo, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { Card } from '@components/ui/card';
import { functions } from '../../lib/firebaseConfig';
import { addDaysToDateKey, todayIstDateKey } from './leadFunnelAnalytics';
import { PROSPECTIVE_CUTOVER, reconcileProspectiveReport, buildProspectiveBaselineExport, type ProspectiveReport } from '../../lib/acquisitionReportingContract';

const CUTOVER_DATE_KEY = PROSPECTIVE_CUTOVER;

type Props = {
  startDateKey?: string;
  endDateKey?: string;
  rangeDays: number;
  refreshKey: number;
};

export default function ProspectiveAcquisitionSummary({
  startDateKey,
  endDateKey,
  rangeDays,
  refreshKey,
}: Props): JSX.Element {
  const endKey = endDateKey || todayIstDateKey();
  const beginning = startDateKey || addDaysToDateKey(endKey, -(rangeDays - 1));
  const effectiveStart = beginning < CUTOVER_DATE_KEY ? CUTOVER_DATE_KEY : beginning;
  const [result, setResult] = useState<{ report: ProspectiveReport; observedAt: string; refreshKey: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const beforeCutover = endKey < CUTOVER_DATE_KEY;

  useEffect(() => {
    if (beforeCutover) {
      setResult(null);
      setLoading(false);
      setError(null);
      return undefined;
    }
    let active = true;
    setResult(null);
    setLoading(true);
    setError(null);
    const callable = httpsCallable<
      { startDateKey: string; endDateKey: string; measurementVersion: 'conflict_exclusion_v2' },
      unknown
    >(functions, 'getProspectiveAcquisitionSummary');
    void callable({ startDateKey: effectiveStart, endDateKey: endKey, measurementVersion: 'conflict_exclusion_v2' })
      .then(({ data }) => {
        if (!active) return;
        const verified = reconcileProspectiveReport(data, effectiveStart, endKey);
        if (!verified || verified.summary.measurementVersion !== 'conflict_exclusion_v2') throw new Error('Unrecognized or unreconciled acquisition report');
        setResult({ report: verified, observedAt: new Date().toISOString(), refreshKey });
      })
      .catch(() => {
        if (active) setError('The verified acquisition summary is unavailable. Existing lead reporting is unaffected.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [beforeCutover, effectiveStart, endKey, refreshKey]);

  const currentResult = result?.report.summary.startDateKey === effectiveStart &&
    result?.report.summary.endDateKey === endKey && result.refreshKey === refreshKey ? result.report : null;
  const baseline = currentResult && result && !loading && !error
    ? buildProspectiveBaselineExport(currentResult.summary, effectiveStart, endKey, result.observedAt)
    : null;

  function downloadBaseline() {
    if (!baseline) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(baseline, null, 2) + '\n'], { type: 'application/json' }));
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tinysteps-acquisition-' + baseline.startDateKey + '-to-' + baseline.endDateKey + '.json';
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); }
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const channelRows = useMemo(
    () => Object.entries(currentResult?.summary.channels || {})
      .sort((a, b) => b[1] - a[1]),
    [currentResult],
  );

  return (
    <Card className="p-4 md:p-5" aria-label="New child-specific enquiries">
      <h3 className="text-base font-semibold text-slate-950">New parent–child enquiries</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Bounded current snapshot, conflict-exclusion v2 · from 1 November 2026 · Asia/Kolkata. Not comparable to legacy v1 exports.
      </p>
      {beforeCutover ? (
        <p className="mt-3 text-sm text-slate-600">
          This new metric starts on 1 November 2026. Earlier months are not recalculated.
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div className="text-xs text-muted-foreground">New child-specific enquiries</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {loading ? '…' : error ? 'Unavailable' : currentResult?.summary.newParentChildEnquiries ?? '—'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div className="text-xs text-muted-foreground">Unresolved candidate records</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {loading ? '…' : error ? 'Unavailable' : currentResult?.summary.unresolvedCandidateRecords ?? '—'}
              </div>
            </div>
          </div>
          {error ? <p role="status" className="mt-3 text-sm text-amber-700">{error}</p> : null}
          {currentResult && !loading ? (
            <div className="mt-3 text-xs text-slate-600">
              <p>
                {effectiveStart} to {endKey}. Each parent enquiring for two children counts as two opportunities; repeat enquiries for the same child do not increase this total.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={downloadBaseline} disabled={!baseline}
                  className="rounded-md border border-slate-300 px-3 py-2 font-medium text-slate-800 disabled:opacity-50">
                  Download aggregate baseline (JSON)
                </button>
                <span className="text-xs text-muted-foreground">
                  {baseline ? 'Counts only; no parent or child records.' : 'Select a completed IST date range to export.'}
                </span>
              </div>
              {currentResult.groups.length ? (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <caption className="p-2 text-left font-medium">Canonical enquiry source groups</caption>
                    <thead><tr className="border-b"><th scope="col" className="p-2">Source group</th><th scope="col" className="p-2 text-right">New enquiries</th><th scope="col" className="p-2 text-right">Share</th></tr></thead>
                    <tbody>{currentResult.groups.map(group => (
                      <tr key={group.label} className="border-b last:border-b-0">
                        <th scope="row" className="p-2 font-normal">{group.label}</th>
                        <td className="p-2 text-right tabular-nums">{group.count}</td>
                        <td className="p-2 text-right tabular-nums">{group.share === null ? '—' : (group.share * 100).toFixed(1) + '%'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : null}
              {channelRows.length ? (
                <p className="mt-1">
                  First-touch channels: {channelRows.map(([channel, count]) => channel.replace(/_/g, ' ') + ' ' + count).join(' · ')}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        Unresolved records may still be processing or have an identity conflict; they are not included in the new-enquiry total. A newly received enquiry may appear after Firebase canonicalization completes.
        Conflict checks cover only the existing loaded timestamp-query results, including earlier claims if loaded. Database-wide uniqueness and full cohort maturity are not established.
        Repeat submission totals need dated inquiry history and are not inferred from lifetime counts.
        The existing lead-reporting cards below remain operational document counts. Google Analytics activity is diagnostic and does not establish these canonical enquiry counts. Social source alone does not establish paid acquisition.
      </p>
    </Card>
  );
}
