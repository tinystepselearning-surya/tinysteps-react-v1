import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from zipfile import ZipFile
from lead_growth_guard import DAYS, ORIGIN, PROTECTED, C4_OWNERS, commercial_opportunities, evaluate, read_export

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
        self.assertEqual(set(row['path'] for row in r['commercial_pages']), set(C4_OWNERS))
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


if __name__ == '__main__':
    unittest.main()
