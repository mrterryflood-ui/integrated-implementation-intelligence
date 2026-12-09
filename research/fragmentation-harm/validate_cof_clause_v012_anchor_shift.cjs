#!/usr/bin/env node
/*
 * validate_cof_clause_v012_anchor_shift.cjs
 *
 * AI review, authored by the DIS-RPLICE campaign loop (sprint S1440, ledger item BB05).
 * NOT qualified human scientific acceptance. NOT clinical acceptance. No patient benefit is
 * claimed, implied or measured. No human has read this gate or adopted the v0.12 proposal.
 *
 * PURPOSE. Close the last unguarded degree of freedom left by v0.11. v0.11 refuses an
 * order-date or specimen-collection-date anchor on a record that declares itself the national
 * measure (R48). R46 sends every pre-2027 record to retrospective_analogue, and R48 binds only
 * on national_measure, so an analogue or bespoke record may still open its 180-day window on an
 * order or a specimen collection and print a follow-up rate. That window is displaced from the
 * national IESD (the earliest positive stool-based test result date) by the order-to-result or
 * specimen-to-result interval, which the record does not otherwise carry. v0.12 adds one field,
 * anchor_shift_sensitivity_days, and one refusal code, R49, requiring that interval in whole
 * days before a rate is printed, and requiring it to be zero when the anchor is the result date.
 *
 * SOURCES USED. The two clause files beside this file (v0.11 and v0.12), read from disk, and the
 * sibling evaluator validate_cof_clause_v011_anchor_identity.cjs, required rather than retyped,
 * so that R16-R48 are judged by the same code in both revisions. No network, no repository
 * suite, no licensed MY 2027 Volume 2 text, no county extract.
 *
 * RUN.  node validate_cof_clause_v012_anchor_shift.cjs [dir]
 */

var fs = require('fs');
var path = require('path');

var V11_NAME = 'cof-measure-clause.v0.11.json';
var V12_NAME = 'cof-measure-clause.v0.12.json';

var sib = require('./validate_cof_clause_v011_anchor_identity.cjs');
var evalV11 = sib.evalV11;
var fnv1a32 = sib.fnv1a32;

function isInt(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function uniqSorted(a) { var s = {}; a.forEach(function (x) { s[x] = 1; }); return Object.keys(s).sort(); }

function declaredNames(clause) {
  var names = {};
  clause.required_fields.forEach(function (f) { names[f.name || f.field] = 1; });
  if (clause.transport_fields && clause.transport_fields.fields) {
    clause.transport_fields.fields.forEach(function (f) { names[f.name] = 1; });
  }
  return names;
}

function clauseWithCodes(clause, codes) {
  var c = clone(clause);
  c.refusal_codes = codes;
  return c;
}

/* ------------------------------------------------------------------ v0.12 evaluator */
/* R16-R48 are evaluated by the shipped v0.11 evaluator, called with the v0.12 clause object.
 * That is only sound because v0.12 retains every R16-R48 code string verbatim; control C02
 * asserts the retention and C25 asserts that the two clause objects give identical R16-R48
 * results on every fixture. R49 is added here. The options object exists so that the mutants
 * below can disable one limb of R49 at a time. */
function evalV12(rec, clause, opts) {
  opts = opts || {};
  var codes = opts.codes || clause.refusal_codes;
  var base = clauseWithCodes(clause, codes);
  var bad = evalV11(rec, base).slice();

  if (has(codes, 'R49')) {
    var max = (opts.maxShift !== undefined) ? opts.maxShift : clause.vocabularies.max_anchor_shift_days;
    var asd = rec.anchor_shift_sensitivity_days;
    var isAnalogue = rec.construct_relation === 'retrospective_analogue';
    var isBespoke = rec.construct_relation === 'bespoke_cascade';
    var inScope = (opts.scopeNationalOnly === true) ? false : (isAnalogue || isBespoke);
    var shifted = rec.index_event_anchor !== 'result_date';
    var prints = (opts.requirePrint === false) ? true : (rec.numerator_state === 'VALUED');
    var declared = !(asd === undefined || asd === null);
    var validInt = isInt(asd) && asd >= 0 && asd <= max;
    var requireInt = (opts.requireInteger === false) ? false : true;

    if (inScope && shifted && prints) {
      if (!declared) bad.push('R49');
      else if (requireInt && !validInt) bad.push('R49');
    }
    if (opts.checkResultDate !== false && rec.index_event_anchor === 'result_date' && declared && asd !== 0) {
      bad.push('R49');
    }
  }
  return uniqSorted(bad).filter(function (c) { return has(codes, c); });
}

/* ------------------------------------------------------------------ fixtures */
/* Authored for this gate. Every field the clause declares is present and conforming in the base
 * record, so an unexpected refusal is a gate defect rather than a fixture defect; control C05
 * proves that by expecting an empty refusal list. The numbers are synthetic and are not a county
 * measurement at Hinds 28049 or Harris 48201. */

function axes(clause, locator) {
  return clause.cof_axes.map(function (a) {
    return {
      axis: a.id,
      state: 'VALUED',
      reason: 'observed for this synthetic fixture record, not a county measurement',
      evidence_locator: locator + '/' + a.id
    };
  });
}

function exclusionCounts(clause) {
  return clause.vocabularies.exclusions.map(function (ex) { return { id: ex.id, applied: false, count: 0 }; });
}

function nationalFixture(clause) {
  return {
    measure_id: clause.vocabularies.measure_id,
    county_fips: '48201',
    period: { start: '2027-01-01', end: '2027-12-31' },
    age_band: '45-75',
    index_test: 'fit',
    index_event_anchor: 'result_date',
    follow_up_window_days: 180,
    numerator_completed: 200,
    numerator_state: 'VALUED',
    denominator_eligible: 500,
    denominator_state: 'VALUED',
    completion_definition: 'a colonoscopy completed within 180 days of the result date',
    instrument: 'synthetic fixture for this gate, not a real extract',
    instrument_locator: 'fixture-48201-2027',
    ordered_not_completed_clause: 'An abnormal FIT ordered is not a completed action until follow-up is observed.',
    axis_resolution: axes(clause, 'fixture-48201-2027'),
    non_valued_axis_count: 0,
    print_mode: 'RESOLVED',
    extract_cut_date: '2028-07-31',
    last_eligible_index_test_date: '2027-12-31',
    lag_days: 213,
    censored_index_days: 0,
    exclusion_variant: 'none',
    exclusion_counts: exclusionCounts(clause),
    denominator_before_exclusions: 500,
    construct_relation: 'national_measure',
    measure_year_first_specified: 2027,
    index_test_invasiveness: 'stool_based',
    completion_evidence: 'colonoscopy_completed',
    ordered_not_completed_count: 12
  };
}

function analogueFixture(clause) {
  return {
    measure_id: clause.vocabularies.measure_id,
    county_fips: '28049',
    period: { start: '2019-01-01', end: '2023-12-31' },
    age_band: '45-75',
    index_test: 'fit',
    index_event_anchor: 'order_date',
    follow_up_window_days: 180,
    numerator_completed: 114,
    numerator_state: 'VALUED',
    denominator_eligible: 400,
    denominator_state: 'VALUED',
    completion_definition: 'a colorectal diagnosis recorded within 180 days of the result',
    instrument: 'synthetic fixture for this gate, not a real extract',
    instrument_locator: 'fixture-28049-2019-2023',
    ordered_not_completed_clause: 'An abnormal FIT ordered is not a completed action until follow-up is observed.',
    axis_resolution: axes(clause, 'fixture-28049-2019-2023'),
    non_valued_axis_count: 0,
    print_mode: 'RESOLVED',
    extract_cut_date: '2024-06-30',
    last_eligible_index_test_date: '2023-12-31',
    lag_days: 182,
    censored_index_days: 0,
    exclusion_variant: 'none',
    exclusion_counts: exclusionCounts(clause),
    denominator_before_exclusions: 400,
    construct_relation: 'retrospective_analogue',
    measure_year_first_specified: 2027,
    index_test_invasiveness: 'stool_based',
    completion_evidence: 'colorectal_diagnosis_recorded',
    ordered_not_completed_count: 0
  };
}

/* ------------------------------------------------------------------ gate */
function runGate(v11, v12) {
  var controls = [];
  function C(id, desc, expected, actual) {
    var ok = JSON.stringify(expected) === JSON.stringify(actual);
    controls.push({ id: id, description: desc, expected: expected, actual: actual, pass: ok });
  }

  var k12 = Object.keys(v12.refusal_codes).map(function (k) { return +k.slice(1); }).sort(function (a, b) { return a - b; });
  C('C01', 'v0.12 refusal codes are exactly R16..R49 with no gap and no duplicate',
    { count: 34, first: 16, last: 49, contiguous: true },
    { count: k12.length, first: k12[0], last: k12[k12.length - 1], contiguous: k12.every(function (n, i) { return n === 16 + i; }) });

  var diffs = [];
  Object.keys(v11.refusal_codes).forEach(function (k) { if (v12.refusal_codes[k] !== v11.refusal_codes[k]) diffs.push(k); });
  C('C02', 'every v0.11 refusal code text R16..R48 is retained verbatim in v0.12', [], diffs);

  var n11 = v11.required_fields.map(function (f) { return f.name; });
  var n12 = v12.required_fields.map(function (f) { return f.name; });
  C('C03', 'v0.12 required fields are the v0.11 thirty unchanged in name and order, plus anchor_shift_sensitivity_days as the thirty-first',
    { count: 31, prefixSame: true, appended: 'anchor_shift_sensitivity_days' },
    { count: n12.length, prefixSame: JSON.stringify(n12.slice(0, 30)) === JSON.stringify(n11), appended: n12[30] });

  var declaredTop = ['clause_id', 'schema_version', 'authorship', 'supersedes_proposal_only', 'why', 'falsification', 'smallest_test', 'revision', 'revision_note', 'revision_history', 'refusal_codes', 'required_fields', 'vocabularies'];
  var changed = Object.keys(v12).filter(function (k) { return JSON.stringify(v11[k]) !== JSON.stringify(v12[k]); }).sort();
  C('C04a', 'the only top-level keys that differ from v0.11 are the declared ones', declaredTop.slice().sort(), changed);
  var vocabAltered = [];
  Object.keys(v11.vocabularies).forEach(function (k) { if (JSON.stringify(v12.vocabularies[k]) !== JSON.stringify(v11.vocabularies[k])) vocabAltered.push(k); });
  var vocabNew = Object.keys(v12.vocabularies).filter(function (k) { return !has(v11.vocabularies, k); }).sort();
  C('C04b', 'every v0.11 vocabulary entry is retained identically and the only new entries are the two bounding the shift',
    { altered: [], added: ['max_anchor_shift_days', 'max_anchor_shift_days_note'] },
    { altered: vocabAltered, added: vocabNew });

  var NAT = nationalFixture(v12);
  var ANA = analogueFixture(v12);

  var NAT_ORDER = clone(NAT); NAT_ORDER.index_event_anchor = 'order_date';
  var NAT_SPEC = clone(NAT); NAT_SPEC.index_event_anchor = 'specimen_collection_date';
  var NAT_OOV = clone(NAT); NAT_OOV.index_event_anchor = 'claim_paid_date';
  var NAT_ASD0 = clone(NAT); NAT_ASD0.anchor_shift_sensitivity_days = 0;
  var NAT_ASD7 = clone(NAT); NAT_ASD7.anchor_shift_sensitivity_days = 7;

  var ANA_NONE = clone(ANA);
  var ANA_0 = clone(ANA); ANA_0.anchor_shift_sensitivity_days = 0;
  var ANA_14 = clone(ANA); ANA_14.anchor_shift_sensitivity_days = 14;
  var ANA_3650 = clone(ANA); ANA_3650.anchor_shift_sensitivity_days = 3650;
  var ANA_3651 = clone(ANA); ANA_3651.anchor_shift_sensitivity_days = 3651;
  var ANA_FRAC = clone(ANA); ANA_FRAC.anchor_shift_sensitivity_days = 1.5;
  var ANA_NEG = clone(ANA); ANA_NEG.anchor_shift_sensitivity_days = -1;
  var ANA_SPEC_NONE = clone(ANA); ANA_SPEC_NONE.index_event_anchor = 'specimen_collection_date';
  var ANA_SPEC_21 = clone(ANA_SPEC_NONE); ANA_SPEC_21.anchor_shift_sensitivity_days = 21;
  var BES_NONE = clone(ANA); BES_NONE.construct_relation = 'bespoke_cascade';
  var ANA_UNKNOWN = clone(ANA);
  ANA_UNKNOWN.numerator_state = 'UNKNOWN';
  ANA_UNKNOWN.numerator_completed = null;
  ANA_UNKNOWN.print_mode = 'RESOLUTION_LIMITED';
  var ANA_RES = clone(ANA); ANA_RES.index_event_anchor = 'result_date';

  C('C05', 'a conforming national record on its own year with a result-date anchor is accepted', [], evalV12(NAT, v12));
  C('C06', 'the same record with an order-date anchor is still refused at exactly R48', ['R48'], evalV12(NAT_ORDER, v12));
  C('C07', 'the same record with a specimen-collection anchor is still refused at exactly R48', ['R48'], evalV12(NAT_SPEC, v12));
  C('C08', 'an anchor outside the vocabulary is still refused at R19 and R48', ['R19', 'R48'], evalV12(NAT_OOV, v12));
  C('C09', 'an order-date analogue that declares a zero interval is accepted', [], evalV12(ANA_0, v12));
  C('C10', 'an order-date analogue that prints a rate and declares no interval is refused at exactly R49', ['R49'], evalV12(ANA_NONE, v12));
  C('C11', 'a specimen-collection analogue that prints a rate and declares no interval is refused at exactly R49', ['R49'], evalV12(ANA_SPEC_NONE, v12));
  C('C12', 'the same specimen-collection analogue with a declared twenty-one day interval is accepted', [], evalV12(ANA_SPEC_21, v12));
  C('C13', 'the order-date analogue with a declared fourteen day interval is accepted', [], evalV12(ANA_14, v12));
  C('C14', 'a non-integer declared interval is refused at exactly R49', ['R49'], evalV12(ANA_FRAC, v12));
  C('C15', 'a negative declared interval is refused at exactly R49', ['R49'], evalV12(ANA_NEG, v12));
  C('C16', 'a declared interval one day above the bound is refused at exactly R49', ['R49'], evalV12(ANA_3651, v12));
  C('C17', 'a declared interval exactly at the bound is accepted', [], evalV12(ANA_3650, v12));
  C('C18', 'a national result-date record may declare a zero interval and is accepted', [], evalV12(NAT_ASD0, v12));
  C('C19', 'a national result-date record declaring a non-zero interval is refused at exactly R49, because no shift exists to measure', ['R49'], evalV12(NAT_ASD7, v12));
  var names = declaredNames(v12);
  C('C20', 'the new field is declared, so a record carrying it is not refused at R27',
    { declared: 1, refused: [] },
    { declared: names.anchor_shift_sensitivity_days === 1 ? 1 : 0, refused: evalV12(ANA_0, v12) });

  var r49 = v12.refusal_codes.R49 || '';
  C('C21', 'R49 names both non-national constructs, both shifted anchors, the field and the printing consequence',
    { analogue: true, bespoke: true, orderDate: true, specimen: true, field: true, prints: true },
    {
      analogue: /retrospective_analogue/.test(r49),
      bespoke: /bespoke_cascade/.test(r49),
      orderDate: /order_date/.test(r49),
      specimen: /specimen_collection_date/.test(r49),
      field: /anchor_shift_sensitivity_days/.test(r49),
      prints: /print/.test(r49)
    });

  C('C22', 'the v0.11 evaluator accepts the undeclared order-date analogue, so the defect is live in v0.11', [], evalV11(ANA_NONE, v11));

  C('C23', 'a bespoke-cascade record that prints a rate on an order-date anchor and declares no interval is refused at exactly R49', ['R49'], evalV12(BES_NONE, v12));
  C('C24', 'an analogue that prints no rate on an order-date anchor is accepted, because R49 binds printing and not the record', [], evalV12(ANA_UNKNOWN, v12));
  C('C25', 'a result-date analogue with no declared interval is accepted, because the window is not displaced', [], evalV12(ANA_RES, v12));

  var allFixtures = {
    NAT: NAT, NAT_ORDER: NAT_ORDER, NAT_SPEC: NAT_SPEC, NAT_OOV: NAT_OOV, NAT_ASD0: NAT_ASD0, NAT_ASD7: NAT_ASD7,
    ANA_NONE: ANA_NONE, ANA_0: ANA_0, ANA_14: ANA_14, ANA_3650: ANA_3650, ANA_3651: ANA_3651, ANA_FRAC: ANA_FRAC,
    ANA_NEG: ANA_NEG, ANA_SPEC_NONE: ANA_SPEC_NONE, ANA_SPEC_21: ANA_SPEC_21, BES_NONE: BES_NONE,
    ANA_UNKNOWN: ANA_UNKNOWN, ANA_RES: ANA_RES
  };
  var drift = [];
  var declaredOnlyDiff = [];
  Object.keys(allFixtures).forEach(function (k) {
    var rec = allFixtures[k];
    var carries = has(rec, 'anchor_shift_sensitivity_days');
    var a = evalV11(rec, v11);
    var b = evalV11(rec, v12);
    if (!carries) {
      if (JSON.stringify(a) !== JSON.stringify(b)) drift.push(k + ':' + JSON.stringify(a) + '->' + JSON.stringify(b));
    } else {
      var extra = a.filter(function (c) { return b.indexOf(c) < 0; });
      var missing = b.filter(function (c) { return a.indexOf(c) < 0; });
      if (JSON.stringify(extra) !== JSON.stringify(['R27']) || missing.length) declaredOnlyDiff.push(k + ': extra=' + JSON.stringify(extra) + ' missing=' + JSON.stringify(missing));
    }
  });
  C('C26a', 'on every fixture that does not carry the new field, R16-R48 results are identical under the v0.11 and the v0.12 clause objects', [], drift);
  C('C26b', 'on every fixture that carries the new field, the only difference is R27 on the v0.11 side, because v0.11 does not declare it and v0.12 does', [], declaredOnlyDiff);

  C('C27', 'neither clause carries clause_version, so the revision-to-evaluator map is keyed by revision and not by a field the clause does not have',
    { v11: false, v12: false },
    { v11: has(v11, 'clause_version'), v12: has(v12, 'clause_version') });

  C('C28', 'R49 is absent from v0.11 and present in v0.12', { v11: false, v12: true }, { v11: has(v11.refusal_codes, 'R49'), v12: has(v12.refusal_codes, 'R49') });

  /* ------------------------------------------------------------------ mutants */
  var mutants = [];
  function M(id, desc, expected, actual) {
    var ok = JSON.stringify(expected) === JSON.stringify(actual);
    mutants.push({ id: id, description: desc, expected: expected, actual: actual, pass: ok });
  }

  var codesNoR49 = clone(v12.refusal_codes); delete codesNoR49.R49;
  M('M01', 'clause mutant: R49 deleted from the code list, so C10 is not vacuous', [], evalV12(ANA_NONE, v12, { codes: codesNoR49 }));
  M('M02', 'rule mutant: R49 scoped to national_measure only, which would leave the analogue route unguarded', [], evalV12(ANA_NONE, v12, { scopeNationalOnly: true }));
  M('M03', 'rule mutant: the valued-numerator condition dropped, so a record printing no rate is refused', ['R49'], evalV12(ANA_UNKNOWN, v12, { requirePrint: false }));
  var fieldsNoAsd = clone(v12); fieldsNoAsd.required_fields = fieldsNoAsd.required_fields.filter(function (f) { return f.name !== 'anchor_shift_sensitivity_days'; });
  M('M04', 'clause mutant: the field left undeclared while R49 is retained, so a declared interval is refused at R27', ['R27'], evalV12(ANA_0, fieldsNoAsd));
  M('M05', 'rule mutant: the result-date consistency limb dropped, so a non-zero shift on a result-date anchor is accepted', [], evalV12(NAT_ASD7, v12, { checkResultDate: false }));
  var codesNoR48 = clone(v12.refusal_codes); delete codesNoR48.R48;
  M('M06', 'clause mutant: R48 deleted, so the v0.11 gain is lost and the order-date national record is accepted', [], evalV12(NAT_ORDER, v12, { codes: codesNoR48 }));
  M('M07', 'rule mutant: the bound raised by one day, so the bound is load-bearing rather than decorative', [], evalV12(ANA_3651, v12, { maxShift: 3651 }));
  M('M08', 'rule mutant: presence checked but integrality dropped, so a fractional interval is accepted', [], evalV12(ANA_FRAC, v12, { requireInteger: false }));

  var controlsPass = controls.filter(function (c) { return c.pass; }).length;
  var mutantsPass = mutants.filter(function (m) { return m.pass; }).length;
  var verdict = (controlsPass === controls.length && mutantsPass === mutants.length) ? 'PASS' : 'FAIL';

  return {
    gate: 'cof-clause-v012-anchor-shift',
    gate_version: '1.0.0',
    sprint: 'S1440',
    ledger_item: 'BB05',
    authored: 'AI review, unverified by human - not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured',
    clauses: { v11: V11_NAME, v12: V12_NAME },
    controls: controls,
    mutants: mutants,
    summary: { controls_pass: controlsPass, controls_total: controls.length, mutants_pass: mutantsPass, mutants_total: mutants.length, verdict: verdict },
    not_run: [
      'the licensed HEDIS MY 2027 Volume 2 technical specification',
      'any repository suite, lint, typecheck, build, CI leg or deployment',
      'any county extract at Hinds 28049 or Harris 48201',
      'the order-to-result interval at either county, which is the quantity R49 requires and which this gate can only require, not measure',
      'any human read of R49, of the new field rule, or of the v0.12 proposal'
    ],
    digest: { fnv1a32_controls_mutants: fnv1a32(JSON.stringify(controls) + JSON.stringify(mutants)) }
  };
}

function main(dir) {
  var base = dir || __dirname;
  var v11 = JSON.parse(fs.readFileSync(path.join(base, V11_NAME), 'utf8'));
  var v12 = JSON.parse(fs.readFileSync(path.join(base, V12_NAME), 'utf8'));
  var out = runGate(v11, v12);
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  process.exit(out.summary.verdict === 'PASS' ? 0 : 1);
}

module.exports = { runGate: runGate, evalV12: evalV12, main: main };

if (require.main === module) { main(process.argv[2]); }
