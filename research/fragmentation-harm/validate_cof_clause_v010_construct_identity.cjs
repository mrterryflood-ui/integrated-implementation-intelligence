#!/usr/bin/env node
/*
 * validate_cof_clause_v010_construct_identity.cjs
 *
 * AI review, authored by the DIS-RPLICE campaign loop (sprint S1349, ledger item BB05).
 * NOT qualified human scientific acceptance. NOT clinical acceptance. No patient benefit is
 * claimed, implied or measured. No human has read this gate or adopted the v0.10 proposal.
 *
 * PURPOSE. Test whether cof-measure-clause.v0.10.json is an additive, non-regressive extension of
 * cof-measure-clause.v0.9.json and whether it refuses a retrospective analogue that v0.9 accepts
 * under the national COF-E identity. Closes the named limb (E) of the BB05 closure test and
 * exercises the defect recorded as C-S1331-3.
 *
 * SELF-REPAIR, RECORDED. The first execution of this gate failed 7 of 14 controls and 7 of 7 mutants,
 * and both failures were defects in the artifacts and not in the thesis: (1) the v0.10 proposal
 * declared its five new fields under a key the v0.9 clause does not use, which control C04 caught;
 * (2) the evaluator emitted refusal codes without checking that the clause declares them, which
 * made the clause mutant M07 vacuous. Both were repaired and the gate re-run; the first-run report
 * is retained in the sprint receipt.
 *
 * SCOPE AND HONESTY OF THE EVALUATOR. evalV09() implements 19 of the 26 record-level rules of
 * v0.9: R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R27, R30, R31, R32, R33, R37, R38, R39,
 * R41. It does NOT implement R26, R28, R29, R34, R35, R36 or R40, all of which are cross-record
 * pair, partition or transport rules that a single-record fixture cannot exercise. No claim is made
 * that the real validate_cof_measure_v08.cjs, which was NOT read or run by this sprint, would reach
 * the same verdict on any fixture. evalV10() adds R42 to R47.
 *
 * WHAT THIS GATE DOES NOT DO. It does not run the repository validator, any repository suite, any
 * lint, typecheck, build or CI leg. It does not read the licensed MY 2027 Volume 2 specification.
 * It does not touch a county extract. It is dependency-free and offline.
 *
 * RUN: node validate_cof_clause_v010_construct_identity.cjs [dir]
 * Prints one JSON report to stdout and exits 1 if any control or mutant fails.
 */
'use strict';

var fs = require('fs');
var path = require('path');

var V09_NAME = 'cof-measure-clause.v0.9.json';
var V10_NAME = 'cof-measure-clause.v0.10.json';

function isInt(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function uniqSorted(a) { var s = {}; a.forEach(function (x) { s[x] = 1; }); return Object.keys(s).sort(); }

function daysBetween(a, b) {
  // whole days from a to b, both ISO YYYY-MM-DD, UTC arithmetic only
  function t(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  return Math.round((t(b) - t(a)) / 86400000);
}

function isoOk(s) { return typeof s === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')); }

function declaredFieldNames(clause) {
  var names = {};
  clause.required_fields.forEach(function (f) { names[f.name || f.field] = 1; });
  if (clause.transport_fields && clause.transport_fields.fields) {
    clause.transport_fields.fields.forEach(function (f) { names[f.name] = 1; });
  }
  return names;
}

function periodIn(clause, period) {
  if (!period || !period.start || !period.end) return null;
  var w = clause.vocabularies.period_admissible.windows;
  for (var i = 0; i < w.length; i++) { if (w[i].start === period.start && w[i].end === period.end) return w[i]; }
  return null;
}

/* ---------------------------------------------------------------- v0.9 evaluator */

function evalV09(rec, clause) {
  var v = clause.vocabularies;
  var bad = [];
  var declared = declaredFieldNames(clause);

  // R16 identity
  if (!rec.measure_id || rec.measure_id !== v.measure_id) bad.push('R16');
  // R17 counts
  if (!isInt(rec.denominator_eligible) || rec.denominator_eligible <= 0) bad.push('R17');
  else if (rec.numerator_completed !== null && rec.numerator_completed !== undefined) {
    if (!isInt(rec.numerator_completed) || rec.numerator_completed < 0 || rec.numerator_completed > rec.denominator_eligible) bad.push('R17');
  }
  // R18 window
  if (rec.follow_up_window_days !== v.follow_up_window_days) bad.push('R18');
  // R19 index test and anchor
  if (v.index_tests.indexOf(rec.index_test) < 0 || v.index_event_anchors.indexOf(rec.index_event_anchor) < 0) bad.push('R19');
  // R20 axis resolution
  var axisOk = Array.isArray(rec.axis_resolution) && rec.axis_resolution.length === clause.cof_axes.length;
  var nonValued = 0;
  if (axisOk) {
    for (var i = 0; i < clause.cof_axes.length; i++) {
      var want = clause.cof_axes[i].id;
      var got = rec.axis_resolution[i];
      if (!got || got.axis !== want || v.axis_states.indexOf(got.state) < 0) { axisOk = false; break; }
      if (typeof got.reason !== 'string' || got.reason.trim().length < v.min_reason_chars) { axisOk = false; break; }
      if (typeof got.evidence_locator !== 'string' || got.evidence_locator.length === 0) { axisOk = false; break; }
      if (got.state !== 'VALUED') nonValued++;
    }
  }
  if (!axisOk || rec.non_valued_axis_count !== nonValued) bad.push('R20');
  // R21 ordered-not-completed phrase
  if (typeof rec.ordered_not_completed_clause !== 'string' || rec.ordered_not_completed_clause.indexOf(v.ordered_not_completed_phrase) < 0) bad.push('R21');
  // R22 instrument and locator present
  if (typeof rec.instrument !== 'string' || !rec.instrument.trim() || typeof rec.instrument_locator !== 'string' || !rec.instrument_locator.trim()) bad.push('R22');
  // R23 period membership
  if (!periodIn(clause, rec.period)) bad.push('R23');
  // R24 age band
  if (v.age_bands.indexOf(rec.age_band) < 0) bad.push('R24');
  // R25 locator length
  if (typeof rec.instrument_locator === 'string' && rec.instrument_locator.trim().length < v.min_instrument_locator_chars) bad.push('R25');
  // R27 undeclared own property
  Object.keys(rec).forEach(function (k) { if (!declared[k]) bad.push('R27'); });
  // R30 dates, cut after period end, lag exact and at least 180
  var lagOk = isoOk(rec.extract_cut_date) && isoOk(rec.last_eligible_index_test_date);
  if (lagOk) {
    if (rec.period && isoOk(rec.period.end) && rec.extract_cut_date < rec.period.end) lagOk = false;
    else if (!isInt(rec.lag_days) || rec.lag_days !== daysBetween(rec.last_eligible_index_test_date, rec.extract_cut_date)) lagOk = false;
    else if (rec.lag_days < v.min_lag_days) lagOk = false;
  }
  if (!lagOk) bad.push('R30');
  // R31 censored count
  if (!isInt(rec.censored_index_days) || rec.censored_index_days < 0 || rec.censored_index_days > rec.denominator_eligible) bad.push('R31');
  else if (isInt(rec.lag_days) && rec.lag_days >= v.min_lag_days && rec.censored_index_days !== 0) bad.push('R31');
  // R32 exclusion variant and counts
  var variant = null;
  (v.exclusion_variants || []).forEach(function (x) { if (x.id === rec.exclusion_variant) variant = x; });
  if (!variant || !Array.isArray(rec.exclusion_counts)) bad.push('R32');
  else {
    var appliedSum = 0, complete = true, flagMismatch = false;
    v.exclusions.forEach(function (ex) {
      var hit = null;
      rec.exclusion_counts.forEach(function (c) { if (c.id === ex.id) hit = c; });
      if (!hit || !isInt(hit.count) || hit.count < 0) { complete = false; return; }
      if (hit.applied === true) appliedSum += hit.count;
      var shouldApply = variant.applied.indexOf(ex.id) >= 0;
      if ((hit.applied === true) !== shouldApply) flagMismatch = true;
    });
    if (!complete || flagMismatch) bad.push('R32');
    // R33 denominator before exclusions
    if (!isInt(rec.denominator_before_exclusions) || rec.denominator_before_exclusions < rec.denominator_eligible) bad.push('R33');
    else if (rec.denominator_before_exclusions - rec.denominator_eligible !== appliedSum) bad.push('R33');
  }
  // R37 / R39 / R38 count states
  if (v.count_states.indexOf(rec.numerator_state) < 0) bad.push('R37');
  else if (rec.numerator_state !== 'VALUED' && rec.numerator_completed !== null && rec.numerator_completed !== undefined) bad.push('R37');
  if (v.count_states.indexOf(rec.denominator_state) < 0) bad.push('R39');
  else if (rec.denominator_state !== 'VALUED' && rec.denominator_eligible !== null && rec.denominator_eligible !== undefined) bad.push('R39');
  if (rec.numerator_state === 'VALUED' && (rec.numerator_completed === null || rec.numerator_completed === undefined)) bad.push('R38');
  if (rec.denominator_state === 'VALUED' && (rec.denominator_eligible === null || rec.denominator_eligible === undefined)) bad.push('R38');
  // R41 print mode
  if (rec.print_mode === v.print_mode_when_resolved && (rec.numerator_state !== 'VALUED' || rec.denominator_state !== 'VALUED')) bad.push('R41');
  if (v.print_modes.indexOf(rec.print_mode) < 0) bad.push('R41');

  return uniqSorted(bad).filter(function (c) { return has(clause.refusal_codes, c); });
}

/* ---------------------------------------------------------------- v0.10 evaluator */

function evalV10(rec, clause) {
  var bad = evalV09(rec, clause);
  var v = clause.vocabularies;

  // R42 construct declared
  if (typeof rec.construct_relation !== 'string' || v.construct_relations.indexOf(rec.construct_relation) < 0) bad.push('R42');
  // R43 measure year
  var my = v.measure_year_first_specified ? v.measure_year_first_specified.cof_e_my2027 : null;
  if (!isInt(rec.measure_year_first_specified)) bad.push('R43');
  else if (rec.construct_relation === 'national_measure' && rec.measure_year_first_specified !== my) bad.push('R43');
  // R44 non-invasive index test under the national construct
  if (rec.construct_relation === 'national_measure' && v.index_test_invasiveness[rec.index_test] !== 'stool_based') bad.push('R44');
  // R45 completion evidence under the national construct
  if (rec.construct_relation === 'national_measure' && rec.completion_evidence !== 'colonoscopy_completed') bad.push('R45');
  // R46 analogue printed under the national identity
  if (rec.construct_relation === 'national_measure' && isInt(rec.measure_year_first_specified) && rec.period && isoOk(rec.period.end)) {
    if (Number(rec.period.end.slice(0, 4)) < rec.measure_year_first_specified) bad.push('R46');
  }
  // R47 ordered-not-completed count
  if (rec.numerator_state === 'VALUED') {
    if (!isInt(rec.ordered_not_completed_count) || rec.ordered_not_completed_count < 0 || rec.ordered_not_completed_count > rec.denominator_eligible) bad.push('R47');
  }
  return uniqSorted(bad).filter(function (c) { return has(clause.refusal_codes, c); });
}

/* ---------------------------------------------------------------- fixtures */

function axisResolution(clause, countyLocator) {
  return clause.cof_axes.map(function (a) {
    return { axis: a.id, state: 'VALUED', reason: 'observed for this fixture record, synthetic, not a county measurement', evidence_locator: countyLocator + '/' + a.id };
  });
}

function exclusionCounts(clause) {
  return clause.vocabularies.exclusions.map(function (ex) { return { id: ex.id, applied: false, count: 0 }; });
}

// A0: a retrospective analogue computed on 2019-2023, endpoint a recorded colorectal diagnosis,
// carrying none of the five v0.10 fields. This is the record v0.9 admits and prints as COF-E.
function fixtureA0(clause) {
  return {
    measure_id: 'cof_180d_after_abnormal_crc_test',
    county_fips: '28049',
    period: { start: '2019-01-01', end: '2023-12-31' },
    age_band: '45-49',
    index_test: 'fit',
    index_event_anchor: 'result_date',
    follow_up_window_days: 180,
    numerator_completed: 114,
    numerator_state: 'VALUED',
    denominator_eligible: 400,
    denominator_state: 'VALUED',
    completion_definition: 'a colorectal diagnosis recorded within 180 days of the result',
    instrument: 'State Cancer Profiles county extract (synthetic fixture, not a real extract)',
    instrument_locator: 'fixture-28049-2019-2023',
    ordered_not_completed_clause: 'An abnormal FIT ordered is not a completed action until follow-up is observed.',
    axis_resolution: axisResolution(clause, 'fixture-28049-2019-2023'),
    non_valued_axis_count: 0,
    print_mode: 'RESOLVED',
    extract_cut_date: '2024-06-30',
    last_eligible_index_test_date: '2023-12-31',
    lag_days: 182,
    censored_index_days: 0,
    exclusion_variant: 'none',
    exclusion_counts: exclusionCounts(clause),
    denominator_before_exclusions: 400
  };
}

// A1: the same record relabelled as the national measure, endpoint a completed colonoscopy, on the
// same pre-2027 period. This is the mislabel R46 exists to refuse.
function fixtureA1(clause) {
  var r = fixtureA0(clause);
  r.completion_definition = 'a colonoscopy completed within 180 days of the result';
  r.construct_relation = 'national_measure';
  r.measure_year_first_specified = 2027;
  r.index_test_invasiveness = 'stool_based';
  r.completion_evidence = 'colonoscopy_completed';
  r.ordered_not_completed_count = 0;
  return r;
}

// A2: A1 with the honest label. The same numbers, admitted as an analogue.
function fixtureA2(clause) {
  var r = fixtureA1(clause);
  r.construct_relation = 'retrospective_analogue';
  return r;
}

// B: a conforming national-measure record on the measure's own year.
function fixtureB(clause) {
  var r = fixtureA0(clause);
  r.county_fips = '48201';
  r.period = { start: '2027-01-01', end: '2027-12-31' };
  r.age_band = '45-75';
  r.numerator_completed = 200;
  r.denominator_eligible = 500;
  r.completion_definition = 'a colonoscopy completed within 180 days of the result';
  r.instrument_locator = 'fixture-48201-2027';
  r.axis_resolution = axisResolution(clause, 'fixture-48201-2027');
  r.extract_cut_date = '2028-07-31';
  r.last_eligible_index_test_date = '2027-12-31';
  r.lag_days = 213;
  r.denominator_before_exclusions = 500;
  r.construct_relation = 'national_measure';
  r.measure_year_first_specified = 2027;
  r.index_test_invasiveness = 'stool_based';
  r.completion_evidence = 'colonoscopy_completed';
  r.ordered_not_completed_count = 12;
  return r;
}

/* ---------------------------------------------------------------- controls */

function runGate(v09, v10) {
  var controls = [];
  function C(id, desc, expected, actual) {
    var ok = JSON.stringify(expected) === JSON.stringify(actual);
    controls.push({ id: id, description: desc, expected: expected, actual: actual, pass: ok });
  }

  // C01 v0.9 code set exactly R16..R41
  var k09 = Object.keys(v09.refusal_codes).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; });
  C('C01', 'v0.9 refusal codes are exactly R16..R41 with no gap and no duplicate',
    { count: 26, first: 16, last: 41, contiguous: true },
    { count: k09.length, first: k09[0], last: k09[k09.length - 1], contiguous: k09.every(function (n, i) { return n === 16 + i; }) });

  // C02 v0.10 code set exactly R16..R47
  var k10 = Object.keys(v10.refusal_codes).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; });
  C('C02', 'v0.10 refusal codes are exactly R16..R47 with no gap and no duplicate',
    { count: 32, first: 16, last: 47, contiguous: true },
    { count: k10.length, first: k10[0], last: k10[k10.length - 1], contiguous: k10.every(function (n, i) { return n === 16 + i; }) });

  // C03 v0.9 code texts retained verbatim
  var textDiffs = [];
  Object.keys(v09.refusal_codes).forEach(function (k) { if (v10.refusal_codes[k] !== v09.refusal_codes[k]) textDiffs.push(k); });
  C('C03', 'every v0.9 refusal code text is retained verbatim in v0.10', [], textDiffs);

  // C04 required fields prefix identical and count 30
  var prefixSame = true;
  for (var i = 0; i < v09.required_fields.length; i++) {
    if (JSON.stringify(v09.required_fields[i]) !== JSON.stringify(v10.required_fields[i])) prefixSame = false;
  }
  C('C04', 'v0.10 required fields are v0.9 25 unchanged in order plus 5 new', { prefixSame: true, count09: 25, count10: 30 },
    { prefixSame: prefixSame, count09: v09.required_fields.length, count10: v10.required_fields.length });

  // C05 period windows retained plus one
  var w09 = v09.vocabularies.period_admissible.windows.map(function (w) { return w.id + ':' + w.start + '..' + w.end; });
  var w10 = v10.vocabularies.period_admissible.windows.map(function (w) { return w.id + ':' + w.start + '..' + w.end; });
  var retained = w09.every(function (w) { return w10.indexOf(w) >= 0; });
  C('C05', 'both v0.9 period windows are retained unchanged and one 2027 window is added',
    { retained: true, count09: 2, count10: 3, exactMembership: true },
    { retained: retained, count09: w09.length, count10: w10.length, exactMembership: v10.vocabularies.period_admissible.require_exact_membership === true });

  // C06 no orphan code: each of R42..R47 is referenced by a rule text
  var newCodes = ['R42', 'R43', 'R44', 'R45', 'R46', 'R47'];
  var referenced = {};
  newCodes.forEach(function (code) {
    var hit = v10.required_fields.some(function (f) { return String(f.rule).indexOf(code) >= 0; });
    referenced[code] = hit;
  });
  C('C06', 'every new code R42..R47 is referenced by at least one required field rule', newCodes.map(function () { return true; }),
    newCodes.map(function (c2) { return referenced[c2]; }));

  // C07 v0.9 accepts the analogue A0
  var A0 = fixtureA0(v09);
  C('C07', 'v0.9 subset evaluator ACCEPTS the 2019-2023 analogue A0 (the defect is live)', [], evalV09(A0, v09));

  // C08 v0.9 refuses A1 only because the record carries the field that would reveal the mislabel
  C('C08', 'v0.9 refuses A1 at R27 only, so the analogue is admissible in v0.9 only while it omits construct_relation', ['R27'], evalV09(fixtureA1(v09), v09));

  // C09 v0.10 refuses A0 at R42
  C('C09', 'v0.10 refuses A0 at R42 and also at R43 and R47, so a v0.9 record with no construct field is refused on every absent field', ['R42', 'R43', 'R47'], evalV10(fixtureA0(v10), v10));

  // C10 v0.10 refuses A1 at R46
  C('C10', 'v0.10 refuses A1 at R46 (analogue printed under the national identity)', ['R46'], evalV10(fixtureA1(v10), v10));

  // C11 v0.10 accepts the honestly labelled analogue A2
  C('C11', 'v0.10 ACCEPTS the same numbers relabelled retrospective_analogue (A2)', [], evalV10(fixtureA2(v10), v10));

  // C12 v0.10 accepts the conforming national record B
  C('C12', 'v0.10 ACCEPTS the conforming 2027 national record B', [], evalV10(fixtureB(v10), v10));

  // C13 v0.9 refuses B at R23: the contract refuses the measure own year
  C('C13', 'v0.9 subset evaluator refuses the conforming 2027 record B at R23 for the measure own year and at R27 for the fields it does not declare (C-S1331-3 is live)', ['R23', 'R27'], evalV09(fixtureB(v09), v09));

  // C14 evaluator code coverage is a declared subset and names only codes the clause declares
  var implemented = ['R16', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R23', 'R24', 'R25', 'R27', 'R30', 'R31', 'R32', 'R33', 'R37', 'R38', 'R39', 'R41'];
  var notImplemented = ['R26', 'R28', 'R29', 'R34', 'R35', 'R36', 'R40'];
  var allDeclared = implemented.concat(notImplemented).every(function (c3) { return has(v09.refusal_codes, c3); });
  C('C14', 'the evaluator implements 19 of 26 v0.9 codes, names 7 as not implemented, and invents none',
    { implemented: 19, notImplemented: 7, allDeclared: true },
    { implemented: implemented.length, notImplemented: notImplemented.length, allDeclared: allDeclared });

  /* ---------------------------------------------------------------- mutants */

  var mutants = [];
  function M(id, desc, mutate, expect) {
    var rec = fixtureB(clone(v10));
    mutate(rec);
    var got = evalV10(rec, v10);
    var ok = JSON.stringify(expect) === JSON.stringify(got);
    mutants.push({ id: id, description: desc, expected: expect, actual: got, pass: ok });
  }
  M('M01', 'drop construct_relation', function (r) { delete r.construct_relation; }, ['R42']);
  M('M02', 'measure_year_first_specified 2026', function (r) { r.measure_year_first_specified = 2026; }, ['R43']);
  M('M03', 'index test CT colonography labelled imaging', function (r) { r.index_test = 'ct_colonography'; r.index_test_invasiveness = 'imaging'; }, ['R44']);
  M('M04', 'completion evidence a recorded diagnosis', function (r) { r.completion_evidence = 'colorectal_diagnosis_recorded'; }, ['R45']);
  M('M05', 'national label on a 2019-2023 period', function (r) {
    r.period = { start: '2019-01-01', end: '2023-12-31' };
    r.extract_cut_date = '2024-06-30';
    r.last_eligible_index_test_date = '2023-12-31';
    r.lag_days = 182;
  }, ['R46']);
  M('M06', 'ordered-not-completed count above the denominator', function (r) { r.ordered_not_completed_count = 600; }, ['R47']);

  // M07 is a clause mutant, not a record mutant: remove R46 from the code list and require C02 to fail.
  var brokenClause = clone(v10);
  delete brokenClause.refusal_codes.R46;
  var brokenKeys = Object.keys(brokenClause.refusal_codes).length;
  var m07ok = brokenKeys === 31 && evalV10(fixtureA1(brokenClause), brokenClause).indexOf('R46') < 0;
  mutants.push({
    id: 'M07',
    description: 'clause mutant: R46 deleted from the code list',
    expected: { codeCount: 31, R46Fires: false },
    actual: { codeCount: brokenKeys, R46Fires: evalV10(fixtureA1(brokenClause), brokenClause).indexOf('R46') >= 0 },
    pass: m07ok
  });

  var cp = controls.filter(function (c4) { return c4.pass; }).length;
  var mp = mutants.filter(function (m) { return m.pass; }).length;

  var report = {
    gate: 'validate_cof_clause_v010_construct_identity',
    gate_version: '1.0.0',
    sprint: 'S1349',
    ledger_item: 'BB05',
    authored: '2026-12-07',
    provenance: 'AI review by the DIS-RPLICE campaign loop. Not qualified human scientific acceptance. Not clinical acceptance. No patient benefit claimed, implied or measured.',
    clauses: {
      v09: { clause_id: v09.clause_id, revision: v09.revision, refusal_codes: Object.keys(v09.refusal_codes).length, required_fields: v09.required_fields.length, period_windows: v09.vocabularies.period_admissible.windows.length },
      v10: { clause_id: v10.clause_id, revision: v10.revision, refusal_codes: Object.keys(v10.refusal_codes).length, required_fields: v10.required_fields.length, period_windows: v10.vocabularies.period_admissible.windows.length }
    },
    controls: controls,
    mutants: mutants,
    summary: {
      controls_pass: cp, controls_total: controls.length,
      mutants_pass: mp, mutants_total: mutants.length,
      verdict: (cp === controls.length && mp === mutants.length) ? 'PASS' : 'FAIL'
    },
    not_run: [
      'repository validator validate_cof_measure_v08.cjs and the v0.9 count-state gate',
      'any repository suite, lint, typecheck, build, CI leg or deployment',
      'the licensed NCQA MY 2027 Volume 2 technical specification',
      'any county extract at Hinds 28049 or Harris 48201',
      'any human read of the five field rules or six codes'
    ]
  };
  return report;
}

/* ---------------------------------------------------------------- hashing and cli */

function fnv1a32(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

function main(dir) {
  var base = dir || __dirname;
  var v09 = JSON.parse(fs.readFileSync(path.join(base, V09_NAME), 'utf8'));
  var v10 = JSON.parse(fs.readFileSync(path.join(base, V10_NAME), 'utf8'));
  var report = runGate(v09, v10);
  report.digest = { fnv1a32_controls_mutants: fnv1a32(JSON.stringify(report.controls) + JSON.stringify(report.mutants)) };
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (report.summary.verdict !== 'PASS') process.exitCode = 1;
  return report;
}

module.exports = { runGate: runGate, evalV09: evalV09, evalV10: evalV10, fnv1a32: fnv1a32, main: main };

if (typeof require !== 'undefined' && require.main === module) {
  main(process.argv[2]);
}
