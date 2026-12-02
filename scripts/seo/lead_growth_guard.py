"""Offline comparison of Search Console exports; never a release approval.

Property/export identity and finalisation are operator attestations. No network,
production writes, credentials, query exports, or personal data are needed.
"""
import argparse
import csv
import io
import json
import math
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
    for path in C4_OWNERS:
        before = _page_metrics(baseline, path) if guard['page_windows_exact'] else None
        after = _page_metrics(candidate, path) if guard['page_windows_exact'] else None
        signals = []
        gap = None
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
                if after['ctr'] < C4_CTR_REFERENCE and after['average_position'] <= 10:
                    signals.append('CTR_REVIEW')
                    gap = after['impressions'] * C4_CTR_REFERENCE - after['clicks']
                if 10 < after['average_position'] <= 20:
                    signals.append('STRIKING_DISTANCE_PAGE_REVIEW')
            if before['average_position'] is not None and after['average_position'] is not None:
                if after['average_position'] > before['average_position']:
                    signals.append('POSITION_DETERIORATION_REVIEW')
        rows.append({'path': path, 'baseline': before, 'candidate': after,
                     'signals': signals, 'heuristic_click_gap': gap})
    rows.sort(key=lambda row: (row['heuristic_click_gap'] is None,
                               -(row['heuristic_click_gap'] or 0), row['path']))
    return {'status': 'DESCRIPTIVE_PAGE_TRIAGE_ONLY', 'preservation_guard': guard,
            'commercial_pages': rows, 'ctr_reference': C4_CTR_REFERENCE,
            'minimum_page_impressions': C4_MIN_IMPRESSIONS,
            'keyword_opportunities': None, 'commercial_engagement': None,
            'qualified_lead_outcomes': None, 'release_approval': False,
            'limitations': [
                'The 4% reference is the existing C4 triage heuristic, not an expected CTR or incremental click forecast.',
                'Average page position is not a keyword rank; confirm query families against C2 ownership.',
                'Review signals do not establish C4 READY, causality, or a reason to change metadata.',
                'Require fresh post-release evidence, query-family coverage, SERP review and qualified lead evidence under C4.',
                'Search Console clicks do not establish commercial engagement or enquiries.',
            ]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline', required=True)
    p.add_argument('--candidate', required=True)
    p.add_argument('--baseline-start', type=date.fromisoformat, required=True)
    p.add_argument('--candidate-start', type=date.fromisoformat, required=True)
    p.add_argument('--kind', choices=('web', 'generative-ai'), required=True)
    p.add_argument('--scope', choices=('domain-property', 'main-host-filtered'), required=True)
    p.add_argument('--commercial-opportunities', action='store_true')
    args = p.parse_args()
    evaluator = commercial_opportunities if args.commercial_opportunities else evaluate
    report = evaluator(read_export(args.baseline, args.kind), read_export(args.candidate, args.kind),
                      args.baseline_start, args.candidate_start, kind=args.kind, property_scope=args.scope)
    print(json.dumps(report, indent=2))
    status = report['preservation_guard']['status'] if args.commercial_opportunities else report['status']
    return 0 if status == 'NO_OBSERVED_DECLINE' else 2


if __name__ == '__main__':
    raise SystemExit(main())
