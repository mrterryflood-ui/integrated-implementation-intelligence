"""Regression tests for the C26 effectuated-enrollment unit rule.

AI review, unverified by human. Not scientific acceptance, not clinical acceptance, and no
patient benefit is claimed or measured.

The twelve 2024 monthly national counts and the published annual figure below are the values
carried in ledger row C26 from the CMS full-year effectuated enrollment workbook read on
2026-12-07T21:09Z. This test does not re-read CMS: it executes the rule on those carried
inputs. A pass shows the arithmetic and the refusals, not that a CMS cell was re-verified.
"""

import importlib.util
import pathlib
import unittest
from fractions import Fraction

ROOT = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("c26_effectuated_units", ROOT / "c26_effectuated_units.py")
c26 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(c26)

NATIONAL_2024 = {
    1: 19373555, 2: 19879697, 3: 20274391, 4: 20513568,
    5: 20820957, 6: 21149843, 7: 21352570, 8: 21572263,
    9: 21730712, 10: 21818401, 11: 21759508, 12: 21380709,
}
PUBLISHED_ANNUAL_2024 = 20968847

ASSERTIONS = {"count": 0}


class CountingTestCase(unittest.TestCase):
    """Counts executed assertions so the file can assert its own floor."""

    def _count(self):
        ASSERTIONS["count"] += 1

    def assertEqual(self, first, second, msg=None):
        self._count()
        return unittest.TestCase.assertEqual(self, first, second, msg)

    def assertNotEqual(self, first, second, msg=None):
        self._count()
        return unittest.TestCase.assertNotEqual(self, first, second, msg)

    def assertTrue(self, expr, msg=None):
        self._count()
        return unittest.TestCase.assertTrue(self, expr, msg)

    def assertFalse(self, expr, msg=None):
        self._count()
        return unittest.TestCase.assertFalse(self, expr, msg)

    def assertAlmostEqual(self, first, second, places=7, msg=None, delta=None):
        self._count()
        return unittest.TestCase.assertAlmostEqual(self, first, second, places, msg, delta)

    def assertRaises(self, expected_exception, *args, **kwargs):
        self._count()
        return unittest.TestCase.assertRaises(self, expected_exception, *args, **kwargs)


def monthly(series=None):
    series = dict(NATIONAL_2024 if series is None else series)
    records = []
    for month in sorted(series):
        records.append({
            "month": month,
            "count": series[month],
            "coverage_year": 2024,
            "scope": "national:total:all",
            "vintage": "EPS-2026-12-07",
            "retrieval_date": "2026-12-07",
        })
    return records


class IdentityTests(CountingTestCase):
    def test_member_months_total(self):
        result = c26.annual_person_year(monthly())
        self.assertEqual(result["member_months"], 251626174)

    def test_mean_is_an_exact_twelfth(self):
        result = c26.annual_person_year(monthly())
        self.assertEqual(result["mean_person_year"], Fraction(251626174, 12))

    def test_mean_float(self):
        result = c26.annual_person_year(monthly())
        self.assertAlmostEqual(result["mean_person_year_float"], 20968847.833333, places=5)

    def test_residual_against_published_annual(self):
        result = c26.annual_person_year(monthly(), published_annual=PUBLISHED_ANNUAL_2024)
        self.assertEqual(result["residual"], Fraction(5, 6))

    def test_residual_is_inside_the_two_person_tolerance(self):
        result = c26.annual_person_year(monthly(), published_annual=PUBLISHED_ANNUAL_2024)
        self.assertTrue(abs(result["residual"]) < 2)

    def test_every_record_is_required_for_the_figure(self):
        result = c26.annual_person_year(monthly())
        self.assertEqual(result["months"], 12)


class MonthChoiceTests(CountingTestCase):
    def setUp(self):
        self.errors = c26.month_choice_error(monthly())

    def test_january_error(self):
        self.assertAlmostEqual(float(self.errors["by_month_percent"][1]), -7.607918, places=4)

    def test_october_error(self):
        self.assertAlmostEqual(float(self.errors["by_month_percent"][10]), 4.051501, places=4)

    def test_peak_to_trough(self):
        self.assertAlmostEqual(float(self.errors["peak_to_trough_percent"]), 12.619501, places=4)

    def test_largest_single_month_error(self):
        self.assertAlmostEqual(float(self.errors["max_abs_percent"]), 7.607918, places=4)

    def test_lowest_month_is_january(self):
        self.assertEqual(self.errors["lowest_month_count"], 19373555)

    def test_highest_month_is_october(self):
        self.assertEqual(self.errors["highest_month_count"], 21818401)

    def test_twelve_months_are_scored(self):
        self.assertEqual(len(self.errors["by_month_percent"]), 12)


class RefusalTests(CountingTestCase):
    def _code(self, records, **kwargs):
        with self.assertRaises(c26.Refused) as ctx:
            c26.annual_person_year(records, **kwargs)
        return ctx.exception.code

    def test_eleven_records_refused(self):
        records = monthly()
        self.assertEqual(self._code(records[:11]), c26.CODE_COUNT_NOT_TWELVE)

    def test_duplicate_month_refused(self):
        records = monthly()
        records[11] = dict(records[0])
        self.assertEqual(self._code(records), c26.CODE_MONTH_SET_INCOMPLETE)

    def test_float_count_refused(self):
        records = monthly()
        records[0]["count"] = 19373555.0
        self.assertEqual(self._code(records), c26.CODE_COUNT_NOT_INTEGER)

    def test_boolean_count_refused(self):
        records = monthly()
        records[0]["count"] = True
        self.assertEqual(self._code(records), c26.CODE_COUNT_NOT_INTEGER)

    def test_missing_retrieval_date_refused(self):
        records = monthly()
        records[3]["retrieval_date"] = ""
        self.assertEqual(self._code(records), c26.CODE_FIELD_MISSING)

    def test_mixed_coverage_year_refused(self):
        records = monthly()
        records[5]["coverage_year"] = 2025
        self.assertEqual(self._code(records), c26.CODE_COVERAGE_YEAR_MIXED)

    def test_mixed_scope_refused(self):
        records = monthly()
        records[7]["scope"] = "sbe:total:all"
        self.assertEqual(self._code(records), c26.CODE_SCOPE_MIXED)

    def test_mixed_vintage_refused(self):
        records = monthly()
        records[9]["vintage"] = "EPS-2026-11-15"
        self.assertEqual(self._code(records), c26.CODE_VINTAGE_MIXED)

    def test_published_mismatch_refused(self):
        self.assertEqual(self._code(monthly(), published_annual=20968000), c26.CODE_PUBLISHED_MISMATCH)

    def test_tolerance_boundary(self):
        flat = {month: 100 for month in range(1, 13)}
        self.assertEqual(c26.annual_person_year(monthly(flat), published_annual=102)["residual"], Fraction(-2, 1))
        self.assertEqual(self._code(monthly(flat), published_annual=103), c26.CODE_PUBLISHED_MISMATCH)


class LabelTests(CountingTestCase):
    def test_single_month_cannot_be_annual(self):
        with self.assertRaises(c26.Refused) as ctx:
            c26.label_count(19373555, "annual", 1)
        self.assertEqual(ctx.exception.code, c26.CODE_ANNUAL_FROM_PARTIAL_YEAR)

    def test_partial_year_cannot_be_person_year(self):
        with self.assertRaises(c26.Refused) as ctx:
            c26.label_count(251626174, "person_year", 11)
        self.assertEqual(ctx.exception.code, c26.CODE_ANNUAL_FROM_PARTIAL_YEAR)

    def test_monthly_label_on_one_month_accepted(self):
        labelled = c26.label_count(19373555, "monthly", 1)
        self.assertEqual(labelled["label"], "monthly")

    def test_twelve_months_may_be_annual(self):
        labelled = c26.label_count(20968847, "annual", 12)
        self.assertEqual(labelled["months_covered"], 12)

    def test_unknown_label_refused(self):
        with self.assertRaises(c26.Refused) as ctx:
            c26.label_count(20968847, "annualised", 12)
        self.assertEqual(ctx.exception.code, c26.CODE_ANNUAL_FROM_PARTIAL_YEAR)


class VintageTests(CountingTestCase):
    def test_annual_is_final_from_march_15(self):
        self.assertTrue(c26.published_annual_is_final("2025-03-15", 2024))

    def test_annual_before_march_15_refused(self):
        with self.assertRaises(c26.Refused) as ctx:
            c26.published_annual_is_final("2025-03-14", 2024)
        self.assertEqual(ctx.exception.code, c26.CODE_PUBLISHED_NOT_FINAL)

    def test_restated_month_moves_the_mean(self):
        records = monthly()
        records[11]["count"] = records[11]["count"] + 1000
        restated = c26.annual_person_year(records)
        original = c26.annual_person_year(monthly())
        self.assertNotEqual(restated["mean_person_year"], original["mean_person_year"])
        self.assertEqual(restated["mean_person_year"] - original["mean_person_year"], Fraction(1000, 12))


def tearDownModule():
    total = ASSERTIONS["count"]
    print("C26 assertions executed: %d" % total)
    if total < 28:
        raise AssertionError("expected at least 28 assertions, executed %d" % total)


if __name__ == "__main__":
    unittest.main(verbosity=2)
