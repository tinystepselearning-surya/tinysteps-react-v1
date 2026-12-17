import tempfile
import json
import subprocess
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from zipfile import ZipFile
from lead_growth_guard import DAYS, ORIGIN, PROTECTED, C4_OWNERS, COMMERCIAL_REVIEW_OWNERS, commercial_opportunities, evaluate, read_export, build_growth_review

START = date(2026, 9, 1)
NEXT = START + timedelta(days=DAYS)


def fixture(path, start, *, clicks=3, impressions=20, days=DAYS,
            missing=None, filter_extra='', kind='web', duplicate=False):
    position = ',Position' if kind == 'web' else ''
    suffix = ',8.2' if kind == 'web' else ''
    chart = 'Date,Clicks,Impressions,CTR' + position + '\n'
    chart += ''.join(f'{start + timedelta(days=i)},{clicks},{impressions},0%{suffix}\n' for i in range(days))
    if duplicate:
        chart += f'{start},{clicks},{impressions},0%{suffix}\n'
    pages = 'Top pages,Clicks,Impressions,CTR' + position + '\n'
    pages += ''.join(f'{ORIGIN}{p},{clicks},{impressions},0%{suffix}\n' for p in PROTECTED if p != missing)
    pages += 'https://academy.tinystepslearning.com/,99,100,99%' + suffix + '\n'
    with ZipFile(path, 'w') as z:
        z.writestr('Chart.csv', chart)
        z.writestr('Pages.csv', pages)
        z.writestr('Filters.csv', 'Filter,Value\nSearch type,Web (text-based)\nDate,Custom\n' + filter_extra)


class GuardTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.a = Path(self.tmp.name) / 'a.zip'
        self.b = Path(self.tmp.name) / 'b.zip'
        fixture(self.a, START)

    def tearDown(self):
        self.tmp.cleanup()

    def compare(self, *, kind='web', candidate_start=NEXT):
        return evaluate(read_export(self.a, kind), read_export(self.b, kind), START, candidate_start,
                        kind=kind, property_scope='domain-property')

    def test_improvement_is_not_release_approval(self):
        fixture(self.b, NEXT, clicks=4)
        r = self.compare()
        self.assertEqual(r['status'], 'NO_OBSERVED_DECLINE')
        self.assertFalse(r['release_approval'])
        self.assertEqual(r['chart']['delta'], (28, 0))
        self.assertEqual(len(r['protected_pages']), len(PROTECTED))

    def test_decline_requires_review(self):
        fixture(self.b, NEXT, clicks=2)
        self.assertEqual(self.compare()['status'], 'REVIEW_REQUIRED')

    def test_missing_page_is_not_zero(self):
        fixture(self.b, NEXT, missing='/phonics')
        r = self.compare()
        self.assertEqual(r['status'], 'INCOMPLETE')
        self.assertIsNone(r['protected_pages']['/phonics']['candidate'])

    def test_long_chart_does_not_supply_window_page_counts(self):
        fixture(self.a, START, days=56)
        fixture(self.b, NEXT)
        self.assertFalse(self.compare()['page_windows_exact'])
        self.assertEqual(self.compare()['status'], 'INCOMPLETE')

    def test_filter_mismatch_is_invalid(self):
        fixture(self.b, NEXT, filter_extra='Country,India\n')
        with self.assertRaisesRegex(ValueError, 'filters differ'):
            self.compare()

    def test_missing_day_is_invalid(self):
        fixture(self.b, NEXT, days=27)
        with self.assertRaisesRegex(ValueError, 'Missing daily'):
            self.compare()

    def test_overlapping_windows_are_invalid(self):
        fixture(self.b, NEXT)
        with self.assertRaisesRegex(ValueError, 'non-overlapping'):
            self.compare(candidate_start=START)

    def test_duplicate_day_is_invalid(self):
        fixture(self.b, NEXT, duplicate=True)
        with self.assertRaisesRegex(ValueError, 'duplicate Date'):
            self.compare()

    def test_report_kind_is_separate(self):
        fixture(self.b, NEXT, kind='generative-ai')
        with self.assertRaisesRegex(ValueError, 'report kind'):
            self.compare()
        fixture(self.a, START, kind='generative-ai')
        self.assertEqual(self.compare(kind='generative-ai')['status'], 'NO_OBSERVED_DECLINE')


class CommercialOpportunityTest(unittest.TestCase):
    setUp = GuardTest.setUp
    tearDown = GuardTest.tearDown

    def opportunity(self, *, kind='web'):
        return commercial_opportunities(read_export(self.a, kind), read_export(self.b, kind),
                                        START, NEXT, kind=kind, property_scope='domain-property')

    def test_ctr_review_uses_counts_and_never_grants_release(self):
        fixture(self.a, START, clicks=6, impressions=300)
        fixture(self.b, NEXT, clicks=3, impressions=300)
        r = self.opportunity()
        row = next(row for row in r['commercial_pages'] if row['path'] == '/phonics')
        self.assertEqual(row['candidate']['ctr'], .01)
        self.assertEqual(row['heuristic_click_gap'], 9)
        self.assertIn('CTR_REVIEW', row['signals'])
        self.assertIn('VISIBILITY_DECLINE_REVIEW', row['signals'])
        self.assertEqual(set(row['path'] for row in r['commercial_pages']), set(COMMERCIAL_REVIEW_OWNERS))
        self.assertIsNone(r['keyword_opportunities'])
        self.assertFalse(r['release_approval'])

    def test_missing_and_long_window_do_not_become_zero(self):
        fixture(self.b, NEXT, missing='/phonics')
        r = self.opportunity()
        row = next(row for row in r['commercial_pages'] if row['path'] == '/phonics')
        self.assertIsNone(row['candidate'])
        self.assertEqual(row['signals'], ['UNOBSERVED'])
        fixture(self.a, START, days=56)
        self.assertTrue(all(row['signals'] == ['UNOBSERVED'] for row in self.opportunity()['commercial_pages']))

    def test_low_volume_and_ai_report_are_not_ctr_candidates(self):
        fixture(self.b, NEXT)
        row = next(row for row in self.opportunity()['commercial_pages'] if row['path'] == '/phonics')
        self.assertIn('INSUFFICIENT_PAGE_IMPRESSIONS', row['signals'])
        self.assertIsNone(row['heuristic_click_gap'])
        fixture(self.a, START, kind='generative-ai')
        fixture(self.b, NEXT, kind='generative-ai')
        with self.assertRaisesRegex(ValueError, 'requires Web'):
            self.opportunity(kind='generative-ai')

    def test_page_position_signals_and_invalid_position(self):
        fixture(self.b, NEXT, clicks=3, impressions=300)
        before, after = read_export(self.a, 'web'), read_export(self.b, 'web')
        url = ORIGIN + '/phonics'
        after['page_positions'][url] = '12'
        r = commercial_opportunities(before, after, START, NEXT, kind='web', property_scope='domain-property')
        row = next(row for row in r['commercial_pages'] if row['path'] == '/phonics')
        self.assertIn('STRIKING_DISTANCE_PAGE_REVIEW', row['signals'])
        self.assertIn('POSITION_DETERIORATION_REVIEW', row['signals'])
        self.assertIsNone(row['heuristic_click_gap'])
        for bad in ('nan', '0', 'inf'):
            after['page_positions'][url] = bad
            with self.assertRaises(ValueError):
                commercial_opportunities(before, after, START, NEXT, kind='web', property_scope='domain-property')


    def test_commercial_priority_distinguishes_reach_and_position_without_keyword_claim(self):
        fixture(self.a, START, clicks=5, impressions=500)
        fixture(self.b, NEXT, clicks=5, impressions=500)
        before, after = read_export(self.a, 'web'), read_export(self.b, 'web')
        for export in (before, after):
            export['pages'][ORIGIN + '/pricing'] = (10, 1000)
            export['page_positions'][ORIGIN + '/pricing'] = '2.3'
            export['pages'][ORIGIN + '/reading-classes-for-kids'] = (5, 500)
            export['page_positions'][ORIGIN + '/reading-classes-for-kids'] = '19.1'
        r = commercial_opportunities(before, after, START, NEXT, kind='web', property_scope='domain-property')
        rows = {row['path']: row for row in r['commercial_pages']}
        self.assertEqual(rows['/pricing']['position_band'], 'top_3')
        self.assertLess(rows['/pricing']['review_priority'], rows['/reading-classes-for-kids']['review_priority'])
        self.assertFalse(rows['/pricing']['query_intent_verified'])
        self.assertIn('STRIKING_DISTANCE_PAGE_REVIEW', rows['/reading-classes-for-kids']['signals'])
        self.assertTrue(set(C4_OWNERS) < set(COMMERCIAL_REVIEW_OWNERS))


class GrowthReviewTest(unittest.TestCase):
    setUp = GuardTest.setUp
    tearDown = GuardTest.tearDown

    def search(self):
        return commercial_opportunities(read_export(self.a, 'web'), read_export(self.b, 'web'),
                                        START, NEXT, kind='web', property_scope='domain-property')

    def test_preservation_review_precedes_ctr_opportunity(self):
        fixture(self.a, START, clicks=6, impressions=300)
        fixture(self.b, NEXT, clicks=3, impressions=300)
        r = build_growth_review(self.search())
        codes = [action['code'] for action in r['ordered_review_actions']]
        self.assertEqual(codes[0], 'REVIEW_EXISTING_VISIBILITY')
        self.assertLess(codes.index('REVIEW_EXISTING_VISIBILITY'), codes.index('INVESTIGATE_CTR_OPPORTUNITIES'))
        self.assertTrue(r['expansion_review_required'])
        self.assertFalse(r['release_approval'])

    def test_missing_inputs_remain_unknown(self):
        fixture(self.b, NEXT, missing='/phonics')
        r = build_growth_review(self.search())
        codes = [action['code'] for action in r['ordered_review_actions']]
        self.assertIn('COMPLETE_PRESERVATION_EVIDENCE', codes)
        self.assertIn('COLLECT_ACQUISITION_EVIDENCE', codes)
        for key in ('acquisition', 'admissions', 'parent_conversion', 'native_ai_citations'):
            self.assertIsNone(r[key])
        self.assertTrue(r['expansion_review_required'])

    def test_enquiry_decline_and_observation_lag_are_independent(self):
        fixture(self.b, NEXT)
        acquisition = {'newWebsiteEnquiriesChange': {'difference': -1},
                       'previous': {'unresolvedCandidateRecords': 0},
                       'current': {'unresolvedCandidateRecords': 1},
                       'observationLagHours': {'previous': 24, 'current': 48}}
        r = build_growth_review(self.search(), acquisition)
        codes = [action['code'] for action in r['ordered_review_actions']]
        self.assertIn('REVIEW_ENQUIRY_DECLINE', codes)
        self.assertIn('REVIEW_ACQUISITION_COMPARABILITY', codes)
        self.assertTrue(r['expansion_review_required'])
        self.assertNotIn('COLLECT_ACQUISITION_EVIDENCE', codes)
        self.assertIsNone(r['admissions'])
        self.assertFalse(r['release_approval'])


    def test_acquisition_review_flag_matches_cli_gate_without_search_decline(self):
        fixture(self.b, NEXT)
        search = self.search()
        self.assertTrue(build_growth_review(search)['expansion_review_required'])
        stable = {'newWebsiteEnquiriesChange': {'difference': 0},
                  'previous': {'unresolvedCandidateRecords': 0},
                  'current': {'unresolvedCandidateRecords': 0},
                  'observationLagHours': {'previous': 24, 'current': 24.5}, 'measurementPolicyComparable': True}
        self.assertTrue(build_growth_review(search, stable)['expansion_review_required']) # sparse/missing commercial evidence
        fixture(self.a, START, clicks=30, impressions=500)
        fixture(self.b, NEXT, clicks=30, impressions=500)
        before, after = read_export(self.a, 'web'), read_export(self.b, 'web')
        for export in (before, after):
            url = ORIGIN + '/online-english-classes-hyderabad'
            export['pages'][url] = (30, 500)
            export['page_positions'][url] = '8.2'
        search = commercial_opportunities(before, after, START, NEXT, kind='web', property_scope='domain-property')
        self.assertFalse(build_growth_review(search, stable)['expansion_review_required'])
        stable['observationLagHours'] = {'previous': 1, 'current': 1.5}
        self.assertTrue(build_growth_review(search, stable)['expansion_review_required'])
        stable['observationLagHours'] = {'previous': 24, 'current': 24.5}
        stable['observationLagHours']['current'] = 25.01
        self.assertTrue(build_growth_review(search, stable)['expansion_review_required'])
        stable['observationLagHours']['current'] = 24.5
        stable['newWebsiteEnquiriesChange']['difference'] = -1
        self.assertTrue(build_growth_review(search, stable)['expansion_review_required'])
        stable['newWebsiteEnquiriesChange']['difference'] = 0
        stable['current']['unresolvedCandidateRecords'] = 1
        self.assertTrue(build_growth_review(search, stable)['expansion_review_required'])


    def test_real_cross_runtime_cli_with_synthetic_aggregate_exports(self):
        fixture(self.b, NEXT)
        previous = Path(self.tmp.name) / 'previous.json'
        current = Path(self.tmp.name) / 'current.json'
        for path, start, end, observed, count in (
                (previous, '2026-11-01', '2026-11-07', '2026-11-08T12:00:00.000Z', 8),
                (current, '2026-11-08', '2026-11-14', '2026-11-15T12:00:00.000Z', 7)):
            path.write_text(json.dumps({
                'startDateKey': start, 'endDateKey': end, 'observedAt': observed,
                'cutoverDateKey': '2026-11-01', 'newParentChildEnquiries': count,
                'unresolvedCandidateRecords': 0, 'channels': {'google_organic': count},
                'basis': 'first_observed_canonical_parent_child', 'repeatsAvailable': False,
            }), encoding='utf-8')
        result = subprocess.run([
            sys.executable, str(Path(__file__).with_name('lead_growth_guard.py')),
            '--baseline', str(self.a), '--candidate', str(self.b),
            '--baseline-start', START.isoformat(), '--candidate-start', NEXT.isoformat(),
            '--kind', 'web', '--scope', 'domain-property', '--growth-review',
            '--acquisition-previous', str(previous), '--acquisition-current', str(current),
        ], capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 2, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report['acquisition']['newWebsiteEnquiriesChange']['difference'], -1)
        self.assertTrue(report['expansion_review_required'])
        self.assertFalse(report['release_approval'])
        self.assertIsNone(report['admissions'])


if __name__ == '__main__':
    unittest.main()
