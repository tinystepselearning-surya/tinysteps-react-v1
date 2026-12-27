"""Offline comparison of Search Console exports; never a release approval.

Property/export identity and finalisation are operator attestations. No network,
production writes, credentials, query exports, or personal data are needed.
"""
import argparse
import csv
import io
import json
import math
import subprocess
from pathlib import Path
from datetime import date, timedelta
from zipfile import ZipFile

ORIGIN = 'https://tinystepslearning.com'
PROTECTED = ('/', '/free-letter-tracing-game-for-kids', '/phonics', '/speaking',
             '/grammar', '/reading-classes-for-kids',
             '/spoken-english-classes-for-kids-online', '/online-english-classes-for-kids',
             '/pricing', '/best-online-phonics-classes-for-kids-in-india', '/phonics-fees-india')
DAYS = 28
# Existing C4 observation set, not a new keyword ownership registry.
C4_OWNERS = ('/phonics', '/best-online-phonics-classes-for-kids-in-india',
             '/online-english-classes-hyderabad', '/pricing', '/speaking', '/grammar')
# Additional reviewed C2 canonical owners; no new keyword ownership.
COMMERCIAL_REVIEW_OWNERS = C4_OWNERS + (
    '/reading-classes-for-kids', '/spoken-english-classes-for-kids-online',
    '/online-english-classes-for-kids', '/phonics-fees-india')
C4_MIN_IMPRESSIONS = 200
C4_CTR_REFERENCE = 0.04  # Existing internal triage heuristic, not a forecast.


def _rows(z, name, required):
    if z.namelist().count(name) != 1 or z.getinfo(name).file_size > 20_000_000:
        raise ValueError(f'Invalid or oversized {name}')
    with z.open(name) as raw, io.TextIOWrapper(raw, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        headers = reader.fieldnames or []
        if len(headers) != len(set(headers)) or not set(required) <= set(headers):
            raise ValueError(f'Invalid headers in {name}')
        return headers, list(reader)


def _counts(row):
    counts = tuple(int(row[key]) for key in ('Clicks', 'Impressions'))
    if min(counts) < 0 or counts[0] > counts[1]:
        raise ValueError('Invalid click/impression counts')
    return counts


def _index(rows, key, convert):
    result = {}
    for row in rows:
        k = row[key]
        if not k or k in result:
            raise ValueError(f'Missing or duplicate {key}')
        result[k] = convert(row)
    return result


def read_export(path, kind):
    with ZipFile(path) as z:
        headers, daily = _rows(z, 'Chart.csv', ('Date', 'Clicks', 'Impressions'))
        if kind not in ('web', 'generative-ai') or ('Position' in headers) != (kind == 'web'):
            raise ValueError('Chart layout does not match declared report kind')
        _, filters = _rows(z, 'Filters.csv', ('Filter', 'Value'))
        _, pages = _rows(z, 'Pages.csv', ('Top pages', 'Clicks', 'Impressions'))
    f = _index(filters, 'Filter', lambda row: row['Value'])
    if f.get('Search type') != 'Web (text-based)' or not f.get('Date'):
        raise ValueError('Expected English-language Web search export with date filter')
    # Ignore only the date label; all other supplied filters must match.
    del f['Date']
    d = _index(daily, 'Date', _counts)
    d = {date.fromisoformat(key): value for key, value in d.items()}
    if len(d) != len(daily):
        raise ValueError('Duplicate normalised chart dates')
    p = _index(pages, 'Top pages', _counts)
    return {'filters': f, 'daily': d, 'pages': p,
            'page_positions': {row['Top pages']: row.get('Position') for row in pages}}


def _window(export, start):
    dates = {start + timedelta(days=i) for i in range(DAYS)}
    if not dates <= export['daily'].keys():
        raise ValueError('Missing daily observations in requested 28-day window')
    counts = tuple(sum(export['daily'][d][i] for d in dates) for i in range(2))
    return dates, counts


def _compare(before, after):
    if before is None or after is None:
        return {'status': 'UNOBSERVED', 'baseline': before, 'candidate': after}
    return {'status': 'REVIEW_REQUIRED' if any(b > a for b, a in zip(before, after)) else 'NO_OBSERVED_DECLINE',
            'baseline': before, 'candidate': after,
            'delta': tuple(a - b for b, a in zip(before, after))}


def evaluate(baseline, candidate, baseline_start, candidate_start, *, kind, property_scope):
    if property_scope not in ('domain-property', 'main-host-filtered'):
        raise ValueError('Declare domain-property or main-host-filtered scope')
    if candidate_start < baseline_start + timedelta(days=DAYS):
        raise ValueError('Windows must be ordered and non-overlapping')
    if baseline['filters'] != candidate['filters']:
        raise ValueError('Export filters differ; comparison is not valid')
    bd, bc = _window(baseline, baseline_start)
    cd, cc = _window(candidate, candidate_start)
    exact = bd == baseline['daily'].keys() and cd == candidate['daily'].keys()
    # A longer chart may be sliced, but its page table cannot be sliced.
    pages = {}
    for path in PROTECTED:
        url = ORIGIN + path
        pages[path] = _compare(baseline['pages'].get(url) if exact else None,
                               candidate['pages'].get(url) if exact else None)
    chart = _compare(bc, cc)
    states = {chart['status'], *(row['status'] for row in pages.values())}
    status = ('REVIEW_REQUIRED' if 'REVIEW_REQUIRED' in states else
              'INCOMPLETE' if 'UNOBSERVED' in states else 'NO_OBSERVED_DECLINE')
    return {'status': status, 'report_kind': kind, 'property_scope_attested': property_scope,
            'baseline_start': baseline_start.isoformat(), 'candidate_start': candidate_start.isoformat(),
            'window_days': DAYS, 'count_order': ['clicks', 'impressions'],
            'chart_scope': 'export_property_or_filtered_property_not_page_sum',
            'chart': chart, 'protected_page_scope': ORIGIN, 'page_windows_exact': exact,
            'protected_pages': pages,
            'release_approval': False,
            'limitations': ['Operator must verify property, report kind, finalised dates and page filter scope.',
                            'Missing rows are unobserved, not zero; exact chart dates do not prove exhaustive page coverage.',
                            'A decline triggers review, not causal attribution or automatic rollback.',
                            'No observed decline does not establish ranking, technical, privacy, performance or CRM safety.']}


def _page_metrics(export, path):
    url = ORIGIN + path
    counts = export['pages'].get(url)
    if counts is None:
        return None
    clicks, impressions = counts
    raw_position = export.get('page_positions', {}).get(url)
    position = None
    if impressions and raw_position not in (None, '', '-'):
        position = float(raw_position)
        if not math.isfinite(position) or position < 1:
            raise ValueError('Invalid commercial page average position')
    return {'clicks': clicks, 'impressions': impressions,
            'ctr': clicks / impressions if impressions else None,
            'average_position': position}


def commercial_opportunities(baseline, candidate, baseline_start, candidate_start, *, kind, property_scope):
    # Reuse preservation validation; never slice an unsliceable Pages.csv.
    guard = evaluate(baseline, candidate, baseline_start, candidate_start,
                     kind=kind, property_scope=property_scope)
    if kind != 'web':
        raise ValueError('Commercial triage requires Web search, not generative AI')
    rows = []
    for path in COMMERCIAL_REVIEW_OWNERS:
        before = _page_metrics(baseline, path) if guard['page_windows_exact'] else None
        after = _page_metrics(candidate, path) if guard['page_windows_exact'] else None
        signals = []
        gap = None
        position_band = None
        if before is None or after is None:
            signals.append('UNOBSERVED')
        else:
            if after['clicks'] < before['clicks'] or after['impressions'] < before['impressions']:
                signals.append('VISIBILITY_DECLINE_REVIEW')
            if after['impressions'] < C4_MIN_IMPRESSIONS:
                signals.append('INSUFFICIENT_PAGE_IMPRESSIONS')
            elif after['average_position'] is None:
                signals.append('POSITION_UNAVAILABLE')
            else:
                position = after['average_position']
                position_band = ('top_3' if position <= 3 else '4_to_10' if position <= 10
                                 else '11_to_20' if position <= 20 else 'beyond_20')
                if after['ctr'] < C4_CTR_REFERENCE and position <= 10:
                    signals.append('CTR_REVIEW')
                    gap = after['impressions'] * C4_CTR_REFERENCE - after['clicks']
                if 10 < position <= 20:
                    signals.append('STRIKING_DISTANCE_PAGE_REVIEW')
                if position > 20:
                    signals.append('DISCOVERY_REVIEW')
                if (position <= 10 and before['impressions'] >= C4_MIN_IMPRESSIONS and
                        before['average_position'] is not None and abs(before['average_position'] - position) <= 1 and
                        before['ctr'] is not None and after['ctr'] < before['ctr']):
                    signals.append('OWN_CTR_DECLINE_REVIEW')
            if before['average_position'] is not None and after['average_position'] is not None:
                if after['average_position'] > before['average_position']:
                    signals.append('POSITION_DETERIORATION_REVIEW')
        if any(flag in signals for flag in ('VISIBILITY_DECLINE_REVIEW', 'POSITION_DETERIORATION_REVIEW')):
            priority = 0
        elif 'OWN_CTR_DECLINE_REVIEW' in signals or ('CTR_REVIEW' in signals and position_band == 'top_3'):
            priority = 1
        elif 'CTR_REVIEW' in signals:
            priority = 2
        elif any(flag in signals for flag in ('STRIKING_DISTANCE_PAGE_REVIEW', 'DISCOVERY_REVIEW')):
            priority = 3
        else:
            priority = 4
        rows.append({'path': path, 'baseline': before, 'candidate': after,
                     'signals': signals, 'heuristic_click_gap': gap,
                     'position_band': position_band, 'review_priority': priority,
                     'query_intent_verified': False})
    rows.sort(key=lambda row: (row['review_priority'],
                               -(row['candidate']['impressions'] if row['candidate'] else 0), row['path']))
    return {'status': 'DESCRIPTIVE_PAGE_TRIAGE_ONLY', 'preservation_guard': guard,
            'commercial_pages': rows, 'ctr_reference': C4_CTR_REFERENCE,
            'minimum_page_impressions': C4_MIN_IMPRESSIONS,
            'keyword_opportunities': None, 'commercial_engagement': None,
            'qualified_lead_outcomes': None, 'release_approval': False,
            'limitations': [
                'The 4% reference is retained only as a legacy screen, not a position-specific benchmark or incremental click forecast.',
                'Priority is preservation first, then observed own-page CTR decline or top-three low CTR, then other page-one CTR, then discovery; observed impressions order each tier.',
                'Page intent is not verified by these exports; exact query-by-page evidence and intent review are mandatory before changes.',
                'Average page position is not a keyword rank; confirm query families against C2 ownership.',
                'Review signals do not establish C4 READY, causality, or a reason to change metadata.',
                'Require fresh post-release evidence, query-family coverage, SERP review and qualified lead evidence under C4.',
                'Search Console clicks do not establish commercial engagement or enquiries.',
            ]}


def acquisition_comparison(previous_path, current_path, source_policy_cutovers=None):
    """Run the existing Node aggregate validator on the two operator-attested exports."""
    try:
        path = Path(current_path)
        if not path.is_file() or path.stat().st_size > 1024 * 1024:
            raise ValueError('Invalid aggregate')
        current = json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(current, dict):
            raise ValueError('Invalid aggregate')
        options = [current.get(key) for key in ('startDateKey', 'endDateKey', 'observedAt')]
        if not all(isinstance(value, str) and len(value) <= 32 for value in options):
            raise ValueError('Invalid aggregate metadata')
        script = Path(__file__).with_name('lead-growth-baseline.mjs')
        command = ['node', '--experimental-strip-types', str(script),
                   '--input', str(path.resolve()), '--start', options[0], '--end', options[1],
                   '--observed-at', options[2], '--compare-to', str(Path(previous_path).resolve())]
        for cutover in source_policy_cutovers or []:
            command += ['--source-policy-cutover', cutover]
        result = subprocess.run(
            command,
            capture_output=True, text=True, timeout=30, check=True,
        )
        report = json.loads(result.stdout)
        if report.get('acceptance') != 'DESCRIPTIVE_ACQUISITION_COMPARISON_ONLY' or report.get('releaseApproval') is not False:
            raise ValueError('Unexpected acquisition report')
        return report
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        raise ValueError('Acquisition comparison unavailable; verify local authorized exports and Node runtime') from None


def build_growth_review(search, acquisition=None):
    """Compose outputs produced by the existing validators, not arbitrary report files."""
    guard = search['preservation_guard']
    actions = []
    def add(code, reason, paths=None):
        action = {'code': code, 'reason': reason}
        if paths is not None:
            action['paths'] = paths
        actions.append(action)

    declining = [path for path, row in guard['protected_pages'].items()
                 if row['status'] == 'REVIEW_REQUIRED']
    unobserved = [path for path, row in guard['protected_pages'].items()
                  if row['status'] == 'UNOBSERVED']
    if guard['chart']['status'] == 'REVIEW_REQUIRED' or declining:
        add('REVIEW_EXISTING_VISIBILITY', 'Investigate observed declines and release/control context before expanding a pilot.', declining)
    if unobserved or not guard['page_windows_exact']:
        add('COMPLETE_PRESERVATION_EVIDENCE', 'Missing page observations are not zero or proof of safety.', unobserved)
    commercial_declines = [row['path'] for row in search['commercial_pages']
                           if any(flag in row['signals'] for flag in
                                  ('VISIBILITY_DECLINE_REVIEW', 'POSITION_DETERIORATION_REVIEW'))]
    if commercial_declines:
        add('REVIEW_COMMERCIAL_DECLINES', 'Inspect owner-specific query, device and country evidence.', commercial_declines)
    acquisition_decline = acquisition is not None and acquisition['newWebsiteEnquiriesChange']['difference'] < 0
    # Candidate minimum observation lag, not proof of cohort maturity.
    minimum_lag_hours = 24
    acquisition_uncertain = acquisition is None or bool(
        acquisition['previous']['unresolvedCandidateRecords'] or
        acquisition['current']['unresolvedCandidateRecords'] or
        min(acquisition['observationLagHours'].values()) < minimum_lag_hours or
        abs(acquisition['observationLagHours']['previous'] - acquisition['observationLagHours']['current']) > 1 or
        not acquisition.get('measurementPolicyComparable', False))
    if acquisition is None:
        add('COLLECT_ACQUISITION_EVIDENCE', 'Two authorized comparable aggregate exports are not supplied.')
    else:
        if acquisition_decline:
            add('REVIEW_ENQUIRY_DECLINE', 'Check attribution, seasonality and enquiry journey; no cause inferred.')
        if acquisition_uncertain:
            add('REVIEW_ACQUISITION_COMPARABILITY', 'Unresolved records, either observation lag below the candidate 24-hour minimum, lags more than one hour apart, or unknown/mixed policy require review.')
    ctr = [row['path'] for row in search['commercial_pages'] if any(flag in row['signals'] for flag in ('CTR_REVIEW', 'OWN_CTR_DECLINE_REVIEW'))]
    striking = [row['path'] for row in search['commercial_pages'] if any(flag in row['signals'] for flag in ('STRIKING_DISTANCE_PAGE_REVIEW', 'DISCOVERY_REVIEW'))]
    if ctr:
        add('INVESTIGATE_CTR_OPPORTUNITIES', 'Review the ranked page signals under the existing C4 evidence gates; do not publish automatically.', ctr)
    if striking:
        add('INVESTIGATE_QUERY_FAMILIES', 'Confirm actual keyword positions and C2 intent ownership.', striking)
    incomplete = [row['path'] for row in search['commercial_pages']
                  if any(flag in row['signals'] for flag in
                         ('UNOBSERVED', 'POSITION_UNAVAILABLE', 'INSUFFICIENT_PAGE_IMPRESSIONS'))]
    if incomplete:
        add('COLLECT_COMMERCIAL_EVIDENCE', 'Page-level evidence is incomplete or too sparse for triage.', incomplete)
    add('VERIFY_FORWARD_ONLY_ADMISSIONS', 'Review the existing ADM-02 live cutover and loaded milestones separately; parent agreement and ledger linkage require verification.')
    add('VERIFY_PARENT_CONVERSION_AND_AI', 'Review existing GA4 commercial engagement diagnostics and native AI citation evidence separately; neither establishes paid admissions.')
    return {
        'status': 'MANUAL_GROWTH_REVIEW_ONLY',
        'search': search, 'acquisition': acquisition,
        'admissions': None, 'parent_conversion': None, 'native_ai_citations': None,
        'ordered_review_actions': actions,
        'expansion_review_required': bool(declining or unobserved or commercial_declines or
                                          guard['chart']['status'] == 'REVIEW_REQUIRED' or
                                          not guard['page_windows_exact'] or acquisition_decline or
                                          acquisition_uncertain or incomplete),
        'release_approval': False,
        'limitations': [
            'Search and acquisition have independent scopes, dates and timezones; no cross-source conversion rate is calculated.',
            'The review order is a conservative operational heuristic, not a causal model or quantified lead forecast.',
            'Missing admissions, commercial engagement and native citation evidence is unavailable, not zero.',
            'Every change still requires the existing owner review, CI, release and post-release controls.',
        ],
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline', required=True)
    p.add_argument('--candidate', required=True)
    p.add_argument('--baseline-start', type=date.fromisoformat, required=True)
    p.add_argument('--candidate-start', type=date.fromisoformat, required=True)
    p.add_argument('--kind', choices=('web', 'generative-ai'), required=True)
    p.add_argument('--scope', choices=('domain-property', 'main-host-filtered'), required=True)
    p.add_argument('--commercial-opportunities', action='store_true')
    p.add_argument('--growth-review', action='store_true')
    p.add_argument('--acquisition-previous')
    p.add_argument('--acquisition-current')
    p.add_argument('--source-policy-cutover', action='append', help='Actual operator-attested UTC policy changes; repeat for every material boundary')
    args = p.parse_args()
    if bool(args.acquisition_previous) != bool(args.acquisition_current) or (
            args.acquisition_previous and not args.growth_review):
        p.error('Acquisition exports must be supplied as a pair with --growth-review')
    if args.source_policy_cutover and not args.acquisition_previous:
        p.error('Policy cutover requires paired acquisition exports')
    if args.growth_review and args.kind != 'web':
        p.error('Growth review requires Web search; review generative AI separately')
    evaluator = commercial_opportunities if args.commercial_opportunities or args.growth_review else evaluate
    report = evaluator(read_export(args.baseline, args.kind), read_export(args.candidate, args.kind),
                      args.baseline_start, args.candidate_start, kind=args.kind, property_scope=args.scope)
    status = report['preservation_guard']['status'] if args.commercial_opportunities or args.growth_review else report['status']
    if args.growth_review:
        acquisition = (acquisition_comparison(args.acquisition_previous, args.acquisition_current, args.source_policy_cutover)
                       if args.acquisition_previous else None)
        report = build_growth_review(report, acquisition)
        if report['expansion_review_required']:
            status = 'REVIEW_REQUIRED'
    print(json.dumps(report, indent=2))
    return 0 if status == 'NO_OBSERVED_DECLINE' else 2


if __name__ == '__main__':
    raise SystemExit(main())
