"""C26 - Marketplace effectuated enrollment: units, the annual person-year identity, refusals.

AI review, unverified by human. This is not scientific acceptance, not clinical acceptance,
and no patient benefit is claimed or measured here.

Ledger row C26 (claim). Correction C-S1375-1, AI-authored and unverified by human:
an annual person-year effectuated figure equals total member-months divided by 12, which is
the mean of the twelve monthly counts of one coverage year, one scope and one vintage. The
two published products are related by an exact identity, so an annualised figure may be
rendered only from twelve monthly counts that reconcile to any published annual figure
within 2 persons; a single month may never be labelled annual or person-year.

What this module does and does not do. It executes the rule on caller-supplied records. It
does not read the CMS workbook, so a passing test shows the arithmetic and the refusals, not
that a CMS cell was re-read. The rule's provenance is the ledger row, not this file.

Refusal codes here are local (C26-01 to C26-10). They are not the downstream R48 code named
in correction C-S1301-2, which refuses to render a count when a record lacks a coverage-status
field. Both exist and neither substitutes for the other.
"""

from fractions import Fraction

MONTHS = tuple(range(1, 13))
TOLERANCE_PERSONS = Fraction(2, 1)

CODE_COUNT_NOT_TWELVE = "C26-01"
CODE_MONTH_SET_INCOMPLETE = "C26-02"
CODE_COUNT_NOT_INTEGER = "C26-03"
CODE_COVERAGE_YEAR_MIXED = "C26-04"
CODE_SCOPE_MIXED = "C26-05"
CODE_VINTAGE_MIXED = "C26-06"
CODE_FIELD_MISSING = "C26-07"
CODE_ANNUAL_FROM_PARTIAL_YEAR = "C26-08"
CODE_PUBLISHED_MISMATCH = "C26-09"
CODE_PUBLISHED_NOT_FINAL = "C26-10"

REQUIRED_FIELDS = ("coverage_year", "scope", "vintage", "retrieval_date")

REFUSAL_TEXT = {
    CODE_COUNT_NOT_TWELVE: "an annual person-year figure needs exactly twelve monthly counts",
    CODE_MONTH_SET_INCOMPLETE: "the twelve records must cover months 1 to 12 exactly once",
    CODE_COUNT_NOT_INTEGER: "a monthly count is a whole number of people and never negative",
    CODE_COVERAGE_YEAR_MIXED: "the twelve monthly counts must share one coverage year",
    CODE_SCOPE_MIXED: "the twelve monthly counts must share one scope",
    CODE_VINTAGE_MIXED: "the twelve monthly counts must share one retrieval vintage",
    CODE_FIELD_MISSING: "a record lacks a field the rule needs",
    CODE_ANNUAL_FROM_PARTIAL_YEAR: "a single month, or any partial year, may not be labelled annual or person-year",
    CODE_PUBLISHED_MISMATCH: "the twelve-month mean does not reconcile to the published annual figure within tolerance",
    CODE_PUBLISHED_NOT_FINAL: "a published annual figure is final only from March 15 of the following coverage year",
}


class Refused(ValueError):
    """Raised with a stable refusal code when the rule refuses to render a figure."""

    def __init__(self, code, detail=""):
        self.code = code
        self.detail = detail
        text = code + ": " + REFUSAL_TEXT.get(code, "refused")
        if detail:
            text = text + " (" + detail + ")"
        ValueError.__init__(self, text)


def _require(condition, code, detail=""):
    if not condition:
        raise Refused(code, detail)


def _is_whole_count(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def _validated(records):
    """Validate twelve monthly records and return (member_months, mean_person_year)."""
    _require(isinstance(records, (list, tuple)), CODE_COUNT_NOT_TWELVE, "records is not a sequence")
    _require(len(records) == 12, CODE_COUNT_NOT_TWELVE, "got %d records" % len(records))
    months = [record.get("month") for record in records]
    _require(sorted(months) == list(MONTHS), CODE_MONTH_SET_INCOMPLETE, "months %r" % (months,))
    for record in records:
        _require(_is_whole_count(record.get("count")), CODE_COUNT_NOT_INTEGER,
                 "month %r count %r" % (record.get("month"), record.get("count")))
    for record in records:
        for field in REQUIRED_FIELDS:
            value = record.get(field)
            _require(value is not None and value != "", CODE_FIELD_MISSING,
                     "month %r lacks %s" % (record.get("month"), field))
    for field, code in (("coverage_year", CODE_COVERAGE_YEAR_MIXED),
                        ("scope", CODE_SCOPE_MIXED),
                        ("vintage", CODE_VINTAGE_MIXED)):
        distinct = set(record.get(field) for record in records)
        _require(len(distinct) == 1, code, "%s values %r" % (field, sorted(str(v) for v in distinct)))
    member_months = sum(int(record["count"]) for record in records)
    return member_months, Fraction(member_months, 12)


def annual_person_year(records, published_annual=None, tolerance=TOLERANCE_PERSONS):
    """Render the annual person-year figure for twelve monthly counts, or refuse.

    Returns a dict carrying the member-months total, the mean as an exact Fraction, the
    residual against any published annual figure, and the identifying fields of the set.
    """
    member_months, mean = _validated(records)
    result = {
        "member_months": member_months,
        "mean_person_year": mean,
        "mean_person_year_float": float(mean),
        "coverage_year": records[0]["coverage_year"],
        "scope": records[0]["scope"],
        "vintage": records[0]["vintage"],
        "months": len(records),
        "published_annual": None,
        "residual": None,
        "tolerance": tolerance,
    }
    if published_annual is not None:
        _require(_is_whole_count(published_annual), CODE_PUBLISHED_MISMATCH,
                 "published_annual %r is not a whole non-negative count" % (published_annual,))
        residual = mean - Fraction(published_annual, 1)
        result["published_annual"] = published_annual
        result["residual"] = residual
        _require(abs(residual) <= tolerance, CODE_PUBLISHED_MISMATCH,
                 "residual %s persons exceeds tolerance %s" % (residual, tolerance))
    return result


def month_choice_error(records):
    """Return the error incurred by reporting one month as if it were the annual figure."""
    member_months, mean = _validated(records)
    by_month = {}
    for record in records:
        by_month[int(record["month"])] = (Fraction(int(record["count"]), 1) - mean) / mean * 100
    counts = [int(record["count"]) for record in records]
    lowest = min(counts)
    highest = max(counts)
    return {
        "mean_person_year": mean,
        "by_month_percent": by_month,
        "max_abs_percent": max(abs(value) for value in by_month.values()),
        "peak_to_trough_percent": Fraction(highest - lowest, lowest) * 100,
        "lowest_month_count": lowest,
        "highest_month_count": highest,
    }


def label_count(value, label, months_covered):
    """Attach a unit label to a count, refusing an annual label on a partial year."""
    _require(label in ("monthly", "annual", "person_year"), CODE_ANNUAL_FROM_PARTIAL_YEAR,
             "unknown label %r" % (label,))
    _require(_is_whole_count(value), CODE_COUNT_NOT_INTEGER, "value %r" % (value,))
    _require(isinstance(months_covered, int) and not isinstance(months_covered, bool),
             CODE_ANNUAL_FROM_PARTIAL_YEAR, "months_covered %r" % (months_covered,))
    if label in ("annual", "person_year"):
        _require(months_covered == 12, CODE_ANNUAL_FROM_PARTIAL_YEAR,
                 "label %s on %d months" % (label, months_covered))
    return {"value": value, "label": label, "months_covered": months_covered}


def published_annual_is_final(published_as_of, coverage_year):
    """A published annual figure is final only from March 15 of the following coverage year."""
    _require(isinstance(published_as_of, str) and len(published_as_of) >= 10,
             CODE_PUBLISHED_NOT_FINAL, "published_as_of %r is not an ISO date" % (published_as_of,))
    _require(isinstance(coverage_year, int) and not isinstance(coverage_year, bool),
             CODE_PUBLISHED_NOT_FINAL, "coverage_year %r" % (coverage_year,))
    cutoff = "%04d-03-15" % (coverage_year + 1)
    _require(published_as_of[:10] >= cutoff, CODE_PUBLISHED_NOT_FINAL,
             "as of %s, final only from %s" % (published_as_of[:10], cutoff))
    return True
