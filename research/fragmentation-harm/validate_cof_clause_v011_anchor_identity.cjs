#!/usr/bin/env node
/*
 * validate_cof_clause_v011_anchor_identity.cjs
 *
 * AI review, authored by the DIS-RPLICE campaign loop (sprint S1367, ledger item BB05).
 * NOT qualified human scientific acceptance. NOT clinical acceptance. No patient benefit is
 * claimed, implied or measured. No human has read this gate or adopted the v0.11 proposal.
 *
 * PURPOSE. Test the one degree of freedom v0.10 left open: the clock anchor of the 180-day
 * follow-up window. The named national construct fixes that anchor. NCQA's COF-E specification
 * defines the IESD as the earliest date in the intake period on which a person has a positive
 * stool-based test result, and measures the numerator as a colonoscopy on the IESD or in the
 * 180-day period after the IESD (HEDIS MY 2027 COF-E proposed measure sheet, Definitions and
 * Numerator). v0.10 accepts the same numbers under construct_relation=national_measure with an
 * order-date or specimen-collection-date anchor, because no code among R42-R47 reads
 * index_event_anchor. v0.11 adds R48 and this gate tests it.
 *
 * SOURCES USED. The two clause files beside this file, read from disk. No network, no
 * repository suite, no licensed MY 2027 Volume 2 text.
 *
 * RUN.  node validate_cof_clause_v011_anchor_identity.cjs [dir]
 */

var fs = require('fs');
var path = require('path');

var V10_NAME = 'cof-measure-clause.v0.10.json';
var V11_NAME = 'cof-measure-clause.v0.11.json';

/* ------------------------------------------------------------------ engine */
/* The evaluator and the four fixtures below are copied verbatim from
 * validate_cof_clause_v010_construct_identity.cjs so that v0.10 and v0.11 are judged by the
 * same code. Nothing in this block was retyped by hand. */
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
/* ------------------------------------------------------------------- v0.11 */

function evalV11(rec, clause) {
  var bad = evalV10(rec, clause).slice();
  if (has(clause.refusal_codes, 'R48') && rec.construct_relation === 'national_measure' && rec.index_event_anchor !== 'result_date') bad.push('R48');
  return uniqSorted(bad);
}

/* ---------------------------------------------------------------- controls */

function runGate(v10, v11) {
  var controls = [];
  function C(id, desc, expected, actual) {
    var ok = JSON.stringify(expected) === JSON.stringify(actual);
    controls.push({ id: id, description: desc, expected: expected, actual: actual, pass: ok });
  }

  var k11 = Object.keys(v11.refusal_codes).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; });
  C('C01', 'v0.11 refusal codes are exactly R16..R48 with no gap and no duplicate',
    { count: 33, first: 16, last: 48, contiguous: true },
    { count: k11.length, first: k11[0], last: k11[k11.length - 1], contiguous: k11.every(function (n, i) { return n === 16 + i; }) });

  var diffs = [];
  Object.keys(v10.refusal_codes).forEach(function (k) { if (v11.refusal_codes[k] !== v10.refusal_codes[k]) diffs.push(k); });
  C('C02', 'every v0.10 refusal code text R16..R47 is retained verbatim in v0.11', [], diffs);

  var n10 = v10.required_fields.map(function (f) { return f.name; });
  var n11 = v11.required_fields.map(function (f) { return f.name; });
  C('C03', 'v0.11 required fields are the v0.10 30 unchanged in name and order',
    { count: 30, same: true }, { count: n11.length, same: JSON.stringify(n10) === JSON.stringify(n11) });

  var declared = ['clause_id', 'schema_version', 'authorship', 'supersedes_proposal_only', 'why', 'refusal_codes', 'required_fields', 'falsification', 'smallest_test', 'revision', 'revision_note', 'revision_history'];
  var changed = Object.keys(v11).filter(function (k) { return JSON.stringify(v10[k]) !== JSON.stringify(v11[k]); }).sort();
  C('C04', 'the only top-level keys that differ from v0.10 are the twelve declared ones', declared.slice().sort(), changed);

  var B = fixtureB(v11);
  C('C05', 'a conforming national record on its own year with a result-date anchor is accepted', [], evalV11(B, v11));

  var B1 = clone(B); B1.index_event_anchor = 'order_date';
  C('C06', 'the same record with an order-date anchor is refused at exactly R48', ['R48'], evalV11(B1, v11));

  var B2 = clone(B); B2.index_event_anchor = 'specimen_collection_date';
  C('C07', 'the same record with a specimen-collection anchor is refused at exactly R48', ['R48'], evalV11(B2, v11));

  var B3 = clone(B); B3.index_event_anchor = 'claim_paid_date';
  C('C08', 'an anchor outside the vocabulary is refused at R19 and R48', ['R19', 'R48'], evalV11(B3, v11));

  var B4 = clone(B1); B4.construct_relation = 'retrospective_analogue';
  C('C09', 'the same numbers with an order-date anchor are accepted once relabelled retrospective_analogue', [], evalV11(B4, v11));

  var A1 = fixtureA1(v11);
  C('C10', 'a national label on a 2019-2023 period is still refused at R46 among others', true, evalV11(A1, v11).indexOf('R46') >= 0);

  C('C11', 'the v0.10 evaluator accepts the order-date national record, so the defect is live in v0.10', [], evalV10(B1, v10));

  var B5 = clone(B); B5.follow_up_window_days = 181;
  C('C12', 'a 181-day window is still refused at R18 through the retained v0.9 codes', true, evalV11(B5, v11).indexOf('R18') >= 0);

  var ieaRule = v11.required_fields.filter(function (f) { return f.name === 'index_event_anchor'; })[0].rule;
  C('C13', 'the index_event_anchor field rule names R48', true, /R48/.test(ieaRule));

  C('C14', 'R48 names the national identity, the result date and the analogue route',
    { national: true, resultDate: true, analogue: true },
    { national: /national_measure/.test(v11.refusal_codes.R48), resultDate: /result_date/.test(v11.refusal_codes.R48), analogue: /retrospective_analogue/.test(v11.refusal_codes.R48) });

  /* ---------------------------------------------------------------- mutants */
  var mutants = [];
  function M(id, desc, expected, actual) {
    var ok = JSON.stringify(expected) === JSON.stringify(actual);
    mutants.push({ id: id, description: desc, expected: expected, actual: actual, pass: ok });
  }
  var m1 = clone(B); m1.index_event_anchor = 'order_date';
  M('M01', 'national record anchored on the order date', ['R48'], evalV11(m1, v11));
  var m2 = clone(B); m2.index_event_anchor = 'specimen_collection_date';
  M('M02', 'national record anchored on specimen collection', ['R48'], evalV11(m2, v11));
  var m3 = clone(B); delete m3.construct_relation;
  M('M03', 'record declaring no construct', ['R42'], evalV11(m3, v11));
  var m4 = clone(B); m4.completion_evidence = 'diagnosis_recorded';
  M('M04', 'national record whose completion evidence is a diagnosis', ['R45'], evalV11(m4, v11));
  var m5 = clone(B); m5.index_test = 'flexible_sigmoidoscopy';
  M('M05', 'national record whose index test is structural', ['R44'], evalV11(m5, v11));
  var m6 = clone(B); m6.ordered_not_completed_count = 501;
  M('M06', 'ordered-not-completed count above the denominator', ['R47'], evalV11(m6, v11));
  var v11NoR48 = clone(v11); delete v11NoR48.refusal_codes.R48;
  M('M07', 'clause mutant: R48 deleted from the code list, so the control is not vacuous',
    { codeCount: 32, orderAnchorAccepted: true },
    { codeCount: Object.keys(v11NoR48.refusal_codes).length, orderAnchorAccepted: evalV11(m1, v11NoR48).length === 0 });

  var controlsPass = controls.filter(function (c) { return c.pass; }).length;
  var mutantsPass = mutants.filter(function (m) { return m.pass; }).length;
  var verdict = (controlsPass === controls.length && mutantsPass === mutants.length) ? 'PASS' : 'FAIL';

  return {
    gate: 'cof-clause-v011-anchor-identity',
    gate_version: '1.0.0',
    sprint: 'S1367',
    ledger_item: 'BB05',
    authored: 'AI review, unverified by human - not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured',
    clauses: { v10: V10_NAME, v11: V11_NAME },
    controls: controls,
    mutants: mutants,
    summary: { controls_pass: controlsPass, controls_total: controls.length, mutants_pass: mutantsPass, mutants_total: mutants.length, verdict: verdict },
    not_run: [
      'the licensed HEDIS MY 2027 Volume 2 technical specification',
      'any repository suite, lint, typecheck, build, CI leg or deployment',
      'any county extract at Hinds 28049 or Harris 48201',
      'any human read of R48 or of the appended field-rule sentence',
      'the order-to-result interval that sets the size of the anchor shift, unmeasured at both counties'
    ],
    digest: { fnv1a32_controls_mutants: fnv1a32(JSON.stringify(controls) + JSON.stringify(mutants)) }
  };
}

function fnv1a32(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
  return ('0000000' + h.toString(16)).slice(-8);
}

function main(dir) {
  var base = dir || __dirname;
  var v10 = JSON.parse(fs.readFileSync(path.join(base, V10_NAME), 'utf8'));
  var v11 = JSON.parse(fs.readFileSync(path.join(base, V11_NAME), 'utf8'));
  var out = runGate(v10, v11);
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  process.exit(out.summary.verdict === 'PASS' ? 0 : 1);
}

module.exports = { runGate: runGate, evalV11: evalV11, evalV10: evalV10, fnv1a32: fnv1a32, main: main };

if (require.main === module) { main(process.argv[2]); }
