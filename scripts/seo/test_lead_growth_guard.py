import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from zipfile import ZipFile
from lead_growth_guard import DAYS, ORIGIN, PROTECTED, evaluate, read_export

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


if __name__ == '__main__':
    unittest.main()
