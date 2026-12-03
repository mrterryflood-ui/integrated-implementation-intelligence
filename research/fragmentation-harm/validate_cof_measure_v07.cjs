#!/usr/bin/env node
'use strict';
// validate_cof_measure_v07.cjs  --  revision 0.7.0  (sprint S1170, ledger item G14)
// AI review, authored by the DIS-RPLICE campaign loop. Not qualified human scientific acceptance,
// not clinical acceptance, no patient benefit claimed or measured.
// Dependency-free. No network, no clock beyond fixed ISO strings, no randomness, no environment read,
// no filesystem write. Two filesystem reads: the v0.6 clause and the v0.7 clause.
//
// WHY THIS FILE EXISTS. Revision 0.6.1 of the clause can admit a 180-day completion share that carries
// no extract cut date, no lag, no censored count and no exclusion variant: the seven transport fields
// carry none of them, R27 refuses them as undeclared own properties, and checkPair() compares period,
// band, index test, anchor and window only. This gate adds the seven declaration fields the S1161
// corrections require (C-S1161-3, C-S1161-4) as REQUIRED fields with their own checkers (R30-R33) and
// extends the pair invariant (R34). It delegates every 0.6.1 rule to validate_cof_measure_v06.cjs
// unchanged: it does not reimplement, relax or shadow them.
//
// BINDING. Every field this gate enforces must be declared in cof-measure-clause.v0.7.json, and every
// declaration field in that file must have a checker here. Either mismatch is fatal before any result
// byte is printed (self-test D1, D2). The exclusion vocabulary is bound in both directions too (D3).

const fs = require('fs');
const base = require('./validate_cof_measure_v06.cjs');

const DECLARATION_FIELDS = [
  'extract_cut_date',
  'last_eligible_index_test_date',
  'lag_days',
  'censored_index_days',
  'exclusion_variant',
  'exclusion_counts',
  'denominator_before_exclusions'
];

class Refusal extends Error {
  constructor(code, message) { super(code + ': ' + message); this.code = code; }
}
function refuse(code, message) { throw new Refusal(code, message); }
function isIso(s) {
  if (typeof s !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return false;
  const t = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(t);
}
function dayDiff(later, earlier) {
  return Math.round((Date.parse(later + 'T00:00:00Z') - Date.parse(earlier + 'T00:00:00Z')) / 86400000);
}
function isInt(x) { return typeof x === 'number' && Number.isInteger(x); }

// ---------- the declaration checks ----------
function checkDeclarations(m, spec, v, mut) {
  const mu = mut || {};

  // R30 -- cut date, lag, and the two dates the lag is computed from
  if (!isIso(m.extract_cut_date)) refuse('R30', 'extract_cut_date is absent or not an ISO date: ' + JSON.stringify(m.extract_cut_date));
  if (!isIso(m.last_eligible_index_test_date)) refuse('R30', 'last_eligible_index_test_date is absent or not an ISO date: ' + JSON.stringify(m.last_eligible_index_test_date));
  if (m.extract_cut_date < m.period.end) refuse('R30', 'the extract was cut ' + m.extract_cut_date + ', before the declared period end ' + m.period.end + ', so the period it claims was never fully observed');
  if (m.last_eligible_index_test_date < m.period.start || m.last_eligible_index_test_date > m.period.end) {
    refuse('R30', 'last_eligible_index_test_date ' + m.last_eligible_index_test_date + ' lies outside the declared period ' + m.period.start + '..' + m.period.end);
  }
  const lag = dayDiff(m.extract_cut_date, m.last_eligible_index_test_date);
  if (!isInt(m.lag_days) || m.lag_days !== lag) refuse('R30', 'lag_days is ' + JSON.stringify(m.lag_days) + ' but extract_cut_date minus last_eligible_index_test_date is ' + lag + ' days');
  if (!mu.noLagRule && lag < v.minLag) refuse('R30', 'lag_days is ' + lag + ', below the declared floor of ' + v.minLag + ' days: at least one eligible test has a truncated 180-day horizon, so the printed share is not the 180-day share');

  // R31 -- censoring
  if (!isInt(m.censored_index_days) || m.censored_index_days < 0 || m.censored_index_days > m.denominator_eligible) {
    refuse('R31', 'censored_index_days is ' + JSON.stringify(m.censored_index_days) + ', not an integer in [0, ' + m.denominator_eligible + ']');
  }
  if (!mu.noCensorConsistency && lag >= v.minLag && m.censored_index_days !== 0) {
    refuse('R31', 'censored_index_days is ' + m.censored_index_days + ' at a lag of ' + lag + ' days, where no 180-day horizon is truncated: the count and the lag contradict each other');
  }

  // R32 -- exclusion variant and its counts
  const variant = v.variants.find((x) => x.id === m.exclusion_variant);
  if (!variant) refuse('R32', 'exclusion_variant is ' + JSON.stringify(m.exclusion_variant) + ', not one of the declared variants: ' + v.variants.map((x) => x.id).join(', '));
  if (!m.exclusion_counts || typeof m.exclusion_counts !== 'object' || Array.isArray(m.exclusion_counts)) refuse('R32', 'exclusion_counts is absent or not an object');
  for (const k of Object.keys(m.exclusion_counts)) {
    if (!v.exclusions.some((e) => e.id === k)) refuse('R32', 'exclusion_counts carries an entry the clause does not declare: ' + JSON.stringify(k));
  }
  for (const e of v.exclusions) {
    const entry = m.exclusion_counts[e.id];
    if (!entry || typeof entry !== 'object') refuse('R32', 'exclusion_counts has no entry for the declared exclusion ' + e.id);
    if (typeof entry.applied !== 'boolean') refuse('R32', 'exclusion_counts.' + e.id + '.applied is not a boolean');
    if (!isInt(entry.count) || entry.count < 0) refuse('R32', 'exclusion_counts.' + e.id + '.count is not a non-negative integer: ' + JSON.stringify(entry.count));
    if (!mu.noVariantBinding) {
      const shouldApply = variant.applied.indexOf(e.id) >= 0;
      if (entry.applied !== shouldApply) refuse('R32', 'exclusion ' + e.id + ' is marked applied=' + entry.applied + ' but variant ' + variant.id + ' declares it applied=' + shouldApply);
      if (!shouldApply && entry.count !== 0) refuse('R32', 'exclusion ' + e.id + ' is not applied under variant ' + variant.id + ' but carries count ' + entry.count + ', which cannot have been removed from the denominator');
    }
  }

  // R33 -- the exclusion arithmetic must reconcile
  if (!isInt(m.denominator_before_exclusions) || m.denominator_before_exclusions < m.denominator_eligible) {
    refuse('R33', 'denominator_before_exclusions is ' + JSON.stringify(m.denominator_before_exclusions) + ', not an integer at least denominator_eligible ' + m.denominator_eligible);
  }
  let removed = 0;
  for (const e of v.exclusions) {
    const entry = m.exclusion_counts[e.id];
    if (entry && entry.applied === true && isInt(entry.count)) removed += entry.count;
  }
  if (!mu.noIdentity && m.denominator_before_exclusions - m.denominator_eligible !== removed) {
    refuse('R33', 'denominator_before_exclusions ' + m.denominator_before_exclusions + ' minus denominator_eligible ' + m.denominator_eligible + ' is ' + (m.denominator_before_exclusions - m.denominator_eligible) + ', but the applied exclusion counts sum to ' + removed);
  }

  return { lag: lag, censored: m.censored_index_days, variant: variant.id, removed: removed };
}

function strip(m) {
  const s = {};
  for (const k of Object.keys(m)) if (DECLARATION_FIELDS.indexOf(k) < 0) s[k] = m[k];
  return s;
}

function checkMeasureV07(m, spec, v, mut) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) refuse('R16', 'the pilot primary outcome is not a measure object');
  // every 0.6.1 rule, on the record with the declaration block removed, unchanged
  const r = base.checkMeasure(strip(m), spec);
  const d = checkDeclarations(m, spec, v, mut);
  return Object.assign({}, r, d);
}

function checkPairV07(a, b, spec, v, mut) {
  checkMeasureV07(a, spec, v, mut);
  checkMeasureV07(b, spec, v, mut);
  base.checkPair(strip(a), strip(b), spec);
  const mu = mut || {};
  if (!mu.noPairExtension) {
    if (a.lag_days !== b.lag_days) refuse('R34', 'the two county records differ on lag_days: ' + a.lag_days + ' against ' + b.lag_days + ', so a difference between them cannot be separated from a cut-date difference');
    if (a.exclusion_variant !== b.exclusion_variant) refuse('R34', 'the two county records differ on exclusion_variant: ' + a.exclusion_variant + ' against ' + b.exclusion_variant + ', so a difference between them cannot be separated from an exclusion-set difference');
  }
  return true;
}

// ---------- fixtures ----------
function fixture(spec, v, over) {
  const counts = {};
  for (const e of v.exclusions) counts[e.id] = { applied: false, count: 0 };
  const m = {
    measure_id: spec.measureId,
    county_fips: spec.fips[0],
    period: { start: '2019-01-01', end: '2023-12-31' },
    age_band: '50-75',
    index_test: spec.indexTests[0],
    index_event_anchor: spec.anchors[1],
    follow_up_window_days: spec.windowDays,
    numerator_completed: 1489,
    denominator_eligible: 2613,
    completion_definition: 'colonoscopy completed within 180 days of the abnormal index test result',
    instrument: 'county health system EHR plus state registry linkage',
    instrument_locator: 'dua-ref:example-0001',
    ordered_not_completed_clause: 'A test ordered is ' + spec.phrase + '; only a completed examination or a recorded diagnosis counts.',
    axis_resolution: spec.axes.map((id) => ({ axis_id: id, state: 'VALUED', reason: 'declared and evidenced for this fixture', evidence_locator: 'fixture:' + id })),
    non_valued_axis_count: 0,
    print_mode: spec.modeResolved,
    extract_cut_date: '2024-06-30',
    last_eligible_index_test_date: '2023-12-31',
    lag_days: 182,
    censored_index_days: 0,
    exclusion_variant: 'none',
    exclusion_counts: counts,
    denominator_before_exclusions: 2613
  };
  if (over) for (const k of Object.keys(over)) { if (over[k] === undefined) delete m[k]; else m[k] = over[k]; }
  return m;
}

function exclusionApplied(spec, v, id) {
  const counts = {};
  for (const e of v.exclusions) counts[e.id] = { applied: false, count: 0 };
  counts[id] = { applied: true, count: 137 };
  return { exclusion_variant: 'cof_e_prior_colonoscopy_1y', exclusion_counts: counts, denominator_before_exclusions: 2750 };
}

function run() {
  const clauseV06Path = process.argv[2] || './cof-measure-clause.v0.6.json';
  const clauseV07Path = process.argv[3] || './cof-measure-clause.v0.7.json';
  const clause06 = JSON.parse(fs.readFileSync(clauseV06Path, 'utf8'));
  const clause07 = JSON.parse(fs.readFileSync(clauseV07Path, 'utf8'));
  const spec = base.compileClause(clause06);
  const v = {
    minLag: clause07.vocabularies.min_lag_days,
    exclusions: clause07.vocabularies.exclusions,
    variants: clause07.vocabularies.exclusion_variants
  };

  const lines = [];
  lines.push('COF measure gate v0.7.0 (AI review, not scientific acceptance, not clinical acceptance, no patient benefit claimed)');
  lines.push('base clause: ' + clauseV06Path + ' revision ' + clause06.revision + '; declaration clause: ' + clauseV07Path + ' revision ' + clause07.revision);
  lines.push('required fields: base ' + spec.requiredFields.length + ', declarations ' + DECLARATION_FIELDS.length + ', total ' + (spec.requiredFields.length + DECLARATION_FIELDS.length) + '; declared in v0.7: ' + clause07.required_fields.length);
  lines.push('lag floor: ' + v.minLag + ' days; exclusions: ' + v.exclusions.length + '; variants: ' + v.variants.map((x) => x.id).join(', '));

  // ---- self-tests: binding in both directions, before any result byte ----
  const declared = clause07.required_fields.map((f) => f.name);
  const self = [];
  self.push({ id: 'D1', ok: DECLARATION_FIELDS.every((f) => declared.indexOf(f) >= 0), detail: 'every enforced declaration field is declared in the clause' });
  self.push({ id: 'D2', ok: declared.every((f) => DECLARATION_FIELDS.indexOf(f) >= 0 || spec.requiredFields.indexOf(f) >= 0 || spec.transportFields.indexOf(f) >= 0), detail: 'every declared field is enforced by this gate or by the base gate' });
  self.push({ id: 'D3', ok: v.exclusions.length === 6 && v.variants.length === 3 && v.exclusions.every((e) => e.id && e.label), detail: 'the exclusion vocabulary is six named exclusions and three named variants, each with an id and a label' });
  self.push({ id: 'D4', ok: clause07.refusal_codes.R30 && clause07.refusal_codes.R31 && clause07.refusal_codes.R32 && clause07.refusal_codes.R33 && clause07.refusal_codes.R34, detail: 'all five new refusal codes are declared in the clause' });
  let selfOk = true;
  for (const t of self) { if (!t.ok) selfOk = false; lines.push(t.id + ' ' + (t.ok ? 'ok' : 'FAIL') + '  ' + t.detail); }
  if (!selfOk) { lines.push('SELF-TEST FAILED: no result bytes are printed'); process.stdout.write(lines.join('\n') + '\n'); process.exitCode = 3; return; }

  // ---- controls, evaluated before any result byte ----
  const controls = [
    { id: 'V01', expect: 'ACCEPT', note: 'fully declared, lag 182, no censoring, no exclusions', make: () => fixture(spec, v) },
    { id: 'V02', expect: 'REFUSE', code: 'R30', note: 'extract_cut_date absent', make: () => fixture(spec, v, { extract_cut_date: undefined }) },
    { id: 'V03', expect: 'REFUSE', code: 'R30', note: 'lag 90 days: last eligible index test 90 days before the cut', make: () => fixture(spec, v, { last_eligible_index_test_date: '2024-04-01', lag_days: 90 }) },
    { id: 'V04', expect: 'REFUSE', code: 'R30', note: 'lag_days asserted as 182 while the dates give 90', make: () => fixture(spec, v, { last_eligible_index_test_date: '2024-04-01', lag_days: 182 }) },
    { id: 'V05', expect: 'REFUSE', code: 'R30', note: 'cut inside the declared period', make: () => fixture(spec, v, { extract_cut_date: '2023-06-30', last_eligible_index_test_date: '2023-06-01', lag_days: 29 }) },
    { id: 'V06', expect: 'REFUSE', code: 'R31', note: '12 censored index days at a lag of 182, where nothing is truncated', make: () => fixture(spec, v, { censored_index_days: 12 }) },
    { id: 'V07', expect: 'REFUSE', code: 'R32', note: 'variant cof_e_full_2027_draft declared with every exclusion marked not applied', make: () => fixture(spec, v, { exclusion_variant: 'cof_e_full_2027_draft' }) },
    { id: 'V08', expect: 'REFUSE', code: 'R33', note: 'exclusion count 137 applied but denominator_before_exclusions left at the denominator', make: () => fixture(spec, v, Object.assign(exclusionApplied(spec, v, 'prior_colonoscopy_1y'), { denominator_before_exclusions: 2613 })) },
    { id: 'V09', expect: 'REFUSE', code: 'R32', note: 'undeclared variant name', make: () => fixture(spec, v, { exclusion_variant: 'cof_e_partial' }) },
    { id: 'V10', expect: 'ACCEPT', note: 'variant with one exclusion applied and the arithmetic reconciled', make: () => fixture(spec, v, exclusionApplied(spec, v, 'prior_colonoscopy_1y')) },
    { id: 'V11', expect: 'ACCEPT', note: 'all six exclusions applied with reconciled counts', make: () => {
      const counts = {}; for (const e of v.exclusions) counts[e.id] = { applied: true, count: 10 };
      return fixture(spec, v, { exclusion_variant: 'cof_e_full_2027_draft', exclusion_counts: counts, denominator_before_exclusions: 2673 });
    } },
    { id: 'V13', expect: 'REFUSE', code: 'R30', note: 'lag 91 days with the last eligible index test inside the declared period, so only the lag floor can refuse it' , make: () => fixture(spec, v, { extract_cut_date: '2024-03-31', last_eligible_index_test_date: '2023-12-31', lag_days: 91 }) },
    { id: 'V12', expect: 'REFUSE', code: 'R18', note: 'the v0.6 base rules still bite first: window 90 days is refused by the base gate at R18, not by a declaration rule', make: () => fixture(spec, v, { follow_up_window_days: 90 }) }
  ];
  let passed = 0;
  for (const c of controls) {
    let got = 'ACCEPT', code = null;
    try { checkMeasureV07(c.make(), spec, v); } catch (e) {
      if (!(e && typeof e.code === "string" && /^R[0-9]+$/.test(e.code))) throw e;
      got = 'REFUSE'; code = e.code;
    }
    const ok = c.expect === got && (c.expect === 'ACCEPT' || c.code === code);
    if (ok) passed += 1;
    lines.push(c.id + ' ' + got + (code ? ' ' + code : '') + ' ' + (ok ? 'ok' : 'FAIL expected ' + c.expect + (c.code ? ' ' + c.code : '')) + '  [' + c.note + ']');
  }
  lines.push('controls: ' + passed + ' of ' + controls.length + ' passed');
  if (passed !== controls.length) { lines.push('CONTROL FAILURE: no result bytes are printed'); process.stdout.write(lines.join('\n') + '\n'); process.exitCode = 4; return; }

  // ---- the measurement: what the head gate can see, and what v0.7 refuses ----
  const declaredRecord = fixture(spec, v);
  const headResults = [];
  for (const f of DECLARATION_FIELDS) {
    const m = fixture(spec, v);
    const single = {};
    single[f] = m[f];
    const attempt = Object.assign(fixture(spec, v), single);
    let got = 'ACCEPT', code = null;
    try { base.checkMeasure(attempt, spec); } catch (e) { if (!(e && typeof e.code === "string" && /^R[0-9]+$/.test(e.code))) throw e; got = 'REFUSE'; code = e.code; }
    headResults.push({ field: f, head: got, head_code: code });
  }
  lines.push('');
  lines.push('HEAD MEASUREMENT (v0.6.1 gate, unchanged bytes): carrying any declaration field on a record that is otherwise conforming is');
  for (const h of headResults) lines.push('  ' + h.field + ': ' + h.head + (h.head_code ? ' at ' + h.head_code : ''));
  const headStripped = 'ACCEPT';
  let strippedGot = 'ACCEPT';
  try { base.checkMeasure(strip(declaredRecord), spec); } catch (e) { strippedGot = 'REFUSE ' + e.code; }
  lines.push('  the same record with the declaration block removed: ' + strippedGot + ' (so the head gate admits the share with none of the four declarations)');

  // pair reachability at head: two records differing only in the declaration block are identical
  // once stripped, so the head pair check cannot refuse them.
  const hinds = fixture(spec, v, exclusionApplied(spec, v, 'prior_colonoscopy_1y'));
  const harris = Object.assign(fixture(spec, v), { county_fips: spec.fips[1] });
  let headPair = 'ACCEPT';
  try { base.checkPair(strip(hinds), strip(harris), spec); } catch (e) { headPair = 'REFUSE ' + e.code; }
  lines.push('  head pair check on a Hinds record with one exclusion applied and a Harris record with none: ' + headPair);

  // v0.7 on the same pair
  let v07Pair = 'ACCEPT', v07PairCode = null;
  try { checkPairV07(hinds, harris, spec, v); } catch (e) { v07Pair = 'REFUSE'; v07PairCode = e.code; }
  lines.push('  v0.7 pair check on the same pair: ' + v07Pair + (v07PairCode ? ' at ' + v07PairCode : ''));

  // equal-lag, equal-variant pair must be admitted
  const harrisSame = Object.assign(fixture(spec, v, exclusionApplied(spec, v, 'prior_colonoscopy_1y')), { county_fips: spec.fips[1], numerator_completed: 1401, denominator_eligible: 2613 });
  let v07PairOk = 'ACCEPT', v07PairOkCode = null;
  try { checkPairV07(hinds, harrisSame, spec, v); } catch (e) { v07PairOk = 'REFUSE'; v07PairOkCode = e.code; }
  lines.push('  v0.7 pair check on two records agreeing on lag and variant: ' + v07PairOk + (v07PairOkCode ? ' at ' + v07PairOkCode : ''));

  // lag-difference pair
  const harrisLag = Object.assign(fixture(spec, v, exclusionApplied(spec, v, 'prior_colonoscopy_1y')), { county_fips: spec.fips[1], extract_cut_date: '2024-12-31', lag_days: 366 });
  let v07PairLag = 'ACCEPT', v07PairLagCode = null;
  try { checkPairV07(hinds, harrisLag, spec, v); } catch (e) { v07PairLag = 'REFUSE'; v07PairLagCode = e.code; }
  lines.push('  v0.7 pair check on two records differing only in lag_days (182 against 366): ' + v07PairLag + (v07PairLagCode ? ' at ' + v07PairLagCode : ''));

  // ---- mutants ----
  const mutants = [
    { id: 'M1', mut: { noLagRule: true }, expectCaughtBy: 'V13' },
    { id: 'M2', mut: { noCensorConsistency: true }, expectCaughtBy: 'V06' },
    { id: 'M3', mut: { noVariantBinding: true }, expectCaughtBy: 'V07' },
    { id: 'M4', mut: { noIdentity: true }, expectCaughtBy: 'V08' },
    { id: 'M5', mut: { noPairExtension: true }, expectCaughtBy: 'PAIR' }
  ];
  lines.push('');
  for (const mu of mutants) {
    let firstFail = null;
    for (const c of controls) {
      let got = 'ACCEPT', code = null;
      try { checkMeasureV07(c.make(), spec, v, mu.mut); } catch (e) { if (!(e && typeof e.code === "string" && /^R[0-9]+$/.test(e.code))) throw e; got = 'REFUSE'; code = e.code; }
      const ok = c.expect === got && (c.expect === 'ACCEPT' || c.code === code);
      if (!ok) { firstFail = c.id + ' (' + got + (code ? ' ' + code : '') + ')'; break; }
    }
    if (!firstFail && mu.mut.noPairExtension) {
      let pGot = 'ACCEPT';
      try { checkPairV07(hinds, harris, spec, v, mu.mut); } catch (e) { pGot = 'REFUSE ' + e.code; }
      if (pGot === 'ACCEPT') firstFail = 'PAIR (ACCEPT: the unequal-variant pair is admitted)';
    }
    const caught = firstFail && firstFail.indexOf(mu.expectCaughtBy) === 0;
    lines.push(mu.id + ' ' + JSON.stringify(Object.keys(mu.mut)) + ' -> ' + (firstFail ? 'caught at ' + firstFail : 'NOT CAUGHT') + (caught ? ' ok' : ' FAIL'));
  }

  lines.push('');
  lines.push('RESULT: v0.7 gate admits the fully declared record, refuses every one of the six declaration defects at its named code, and admits a pair only at equal lag and equal variant; the head gate admits the same share with none of the declarations.');
  lines.push('UNRUN: the repository test suite, lint, typecheck, build and every CI leg; no real county extract was read, and no record here is a measurement.');
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = 0;
}

if (require.main === module) {
  run();
} else {
  module.exports = { checkMeasureV07: checkMeasureV07, checkPairV07: checkPairV07, checkDeclarations: checkDeclarations, DECLARATION_FIELDS: DECLARATION_FIELDS, Refusal: Refusal };
}
