#!/usr/bin/env node
'use strict';
/*
  S1314 / M02  measure-record conformance gate v2   AI REVIEW ARTEFACT
  Not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.
  Deterministic: no clock, no randomness, no environment read, no filesystem write, no network.
  Reads one JSON file. Controls run before any result byte.
  Exit 0 = controls passed, records judged, mutants refused where expected, summary printed,
  and NO record other than the positively identified v0.1 migration specimen was refused.
  The specimen is identified by carrying NONE of the 13 v0.2 administrative fields, not by
  the absence of print_mode: absence of print_mode is also the signature of the most
  malformed v0.2 record, and S1369 showed that keying the exclusion on it silently removed
  such a refusal from the count that fails the build (C-S1369-1). Before
  S1360 the gate exited 0 even when every v0.2 record was refused, so a green run was not
  evidence that the shipped document conformed (C-S1360-1).
  Exit 3 = a control failed, a mutant survived, or a mutant was refused at the wrong code.
  Exit 7 = unreadable file or wrong schema version.
  Carried from validate_measure_record_v01.mjs: rules V01-V11 and 13 mutants, so a revision that
  silently drops a v0.1 rule fails this gate rather than passing it.
*/
const fs = require('node:fs');
const ARGS = process.argv.slice(2);
const SELF_TEST = ARGS.indexOf('--self-test') !== -1;
const POS = ARGS.filter(function (a) { return a.indexOf('--') !== 0; });
const FILE = POS[0] || 'research/fragmentation-harm/measure-record.v0.2.json';

const REQUIRED = ['construct','population','numerator','denominator','unit','clock','adjustment','missingness','convention','source_capability'];
const REQUIRED_V2 = ['county_fips','period','age_band','instrument_locator','axis_resolution','non_valued_axis_count','print_mode','extract_cut_date','last_eligible_index_test_date','lag_days','censored_index_days','exclusion_counts','denominator_before_exclusions'];
const COUNT_STATES = ['numerator_completed','numerator_ordered','ascertainment_source'];
const AXES = ['period','age_band','index_test','clock_anchor','follow_up_window','exclusion_variant'];
const EXCL = ['PRIOR_POSITIVE','PRIOR_COLONOSCOPY','SETTING','CRC_HISTORY_COLECTOMY_HOSPICE','DEATH_IN_WINDOW'];
const MODES = ['VALUE','BOUND','UNMEASURED'];
const ASC = ['CLAIMS','REGISTRY','EHR','ABSTRACTION','ABSENT'];
const ENUM_CONV = ['HEDIS_FINAL','ECQM'];
const PLACEHOLDER = ['unknown','tbd','n/a','na','none','pending','source','unsourced','to be determined','provenance','unhashed'];
const SPEC = { windowDays: 180, ageMin: 45, ageMax: 75 };

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function str(v) { return typeof v === 'string' && v.trim().length > 0; }
function isInt(v) { return typeof v === 'number' && Number.isInteger(v); }
function isDate(s) { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) { return false; } const t = Date.parse(s + 'T00:00:00Z'); return !isNaN(t) && new Date(t).toISOString().slice(0,10) === s; }
function days(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0,10); }
function placeholder(v) { return !str(v) || PLACEHOLDER.indexOf(String(v).trim().toLowerCase()) !== -1; }
function clone(v) { return JSON.parse(JSON.stringify(v)); }
function has(e, code) { for (let i = 0; i < e.length; i++) { if (e[i].indexOf(code + ' ') === 0 || e[i] === code) { return true; } } return false; }

function checkRecord(rec) {
  const e = [];
  if (!isObj(rec)) { return ['V00 record is not an object']; }
  if (rec.state === 'UNKNOWN') { e.push('V08 record is an UNKNOWN placeholder, not a typed measure'); }
  for (let i = 0; i < REQUIRED.length; i++) { if (!(REQUIRED[i] in rec)) { e.push('V01 missing required field ' + REQUIRED[i]); } }
  if (has(e, 'V01')) { return e; }

  const c = rec.construct;
  if (!isObj(c)) { e.push('V02 construct must be an object'); }
  else {
    if (c.action_state !== 'completed') { e.push('V02 construct.action_state must be completed, a test ordered is not a completed action'); }
    if (c.ordered_is_not_completed !== true) { e.push('V02 construct.ordered_is_not_completed must be true'); }
  }
  const d = rec.denominator;
  if (!isObj(d)) { e.push('V03 denominator must be an object'); }
  else if (d.exclusion_precedence !== 'AFTER_NUMERATOR') { e.push('V03 denominator.exclusion_precedence must be AFTER_NUMERATOR'); }
  const cl = rec.clock, n = rec.numerator, p = rec.population;
  if (!isObj(cl) || !isInt(cl.window_days) || cl.window_days <= 0) { e.push('V04 clock.window_days must be a positive integer'); }
  if (isObj(cl) && isObj(n) && n.window_days !== cl.window_days) { e.push('V04 numerator.window_days must equal clock.window_days'); }
  if (isObj(cl) && typeof cl.day_at_window_counted !== 'boolean') { e.push('V04 clock.day_at_window_counted must be boolean'); }
  if (!isObj(p)) { e.push('V05 population must be an object'); }
  else {
    if (!isInt(p.age_min) || !isInt(p.age_max) || !(p.age_min < p.age_max)) { e.push('V05 population age bounds must be integers with age_min below age_max'); }
    if (p.age_boundary !== 'inclusive') { e.push('V05 population.age_boundary must be inclusive'); }
    if (!str(p.index_test) || !str(p.index_select)) { e.push('V05 population must name the index test and which qualifying test is the index'); }
  }
  const cv = rec.convention;
  if (!isObj(cv)) { e.push('V06 convention must be an object'); }
  else {
    if (cv.required !== true) { e.push('V06 convention.required must be true'); }
    if (cv.mixing !== 'PROHIBITED') { e.push('V06 convention.mixing must be PROHIBITED'); }
    if (cv.declared !== null && ENUM_CONV.indexOf(cv.declared) === -1) { e.push('V06 convention.declared must be null or one of ' + ENUM_CONV.join('/')); }
    if (!Array.isArray(cv.divergences) || cv.divergences.length === 0) { e.push('V06 convention.divergences must be a non-empty array'); }
    else { for (let i = 0; i < cv.divergences.length; i++) { const dv = cv.divergences[i]; if (!isObj(dv) || !str(dv.field) || !isObj(dv.HEDIS_FINAL) || !isObj(dv.ECQM)) { e.push('V06 divergence ' + i + ' must name its field and declare both conventions'); } } }
  }
  if (!isObj(n)) { e.push('V07 numerator must be an object'); }
  else if (!Array.isArray(n.criteria) || n.criteria.length === 0) { e.push('V07 numerator.criteria must be a non-empty array'); }
  else { for (let i = 0; i < n.criteria.length; i++) { const k = n.criteria[i]; if (!isObj(k) || !str(k.text) || placeholder(k.provenance)) { e.push('V07 numerator criterion ' + i + ' has no provenance, or its provenance is a placeholder'); } } }
  const sc = rec.source_capability, CAP = ['yes','conditional','no'];
  if (!isObj(sc) || !isObj(sc.sources)) { e.push('V09 source_capability.sources must be an object'); }
  else {
    const keys = Object.keys(sc.sources);
    if (keys.length === 0) { e.push('V09 source_capability.sources is empty'); }
    for (let i = 0; i < keys.length; i++) { const s = sc.sources[keys[i]]; if (!isObj(s) || CAP.indexOf(s.index_test) === -1 || CAP.indexOf(s.completion) === -1) { e.push('V09 source ' + keys[i] + ' must declare index_test and completion capability'); } }
    if (Array.isArray(sc.ascertainment_sources_named)) { for (let i = 0; i < sc.ascertainment_sources_named.length; i++) { const nm = sc.ascertainment_sources_named[i]; if (!isObj(sc.sources[nm]) || sc.sources[nm].index_test === 'no' || sc.sources[nm].completion === 'no') { e.push('V09 source ' + nm + ' is named as an ascertainment source but cannot observe a required side'); } } }
  }
  if ('rate' in rec) { if (!isObj(rec.rate) || !(rec.rate.denominator > 0) || !str(rec.rate.unit)) { e.push('V10 a printed rate needs a denominator above zero and a unit'); } }
  if ('stage' in rec) { if (!isObj(rec.stage) || !str(rec.stage.definition)) { e.push('V11 any stage field must carry its stage definition'); } }

  // ---- v0.2 record side ----
  const mode = rec.print_mode;
  const unmeasured = mode === 'UNMEASURED';
  if (MODES.indexOf(mode) === -1) { e.push('V18 print_mode must be VALUE, BOUND or UNMEASURED'); }
  if (!Array.isArray(rec.county_fips)) { e.push('V12 county_fips must be an array of five-digit FIPS strings'); }
  else if (rec.geography_level === 'COUNTY') {
    if (rec.county_fips.length === 0) { e.push('V12 a COUNTY record must name at least one county'); }
    for (let i = 0; i < rec.county_fips.length; i++) { if (!/^\d{5}$/.test(String(rec.county_fips[i]))) { e.push('V12 county_fips element ' + i + ' is not five digits'); } }
  } else if (rec.county_fips.length !== 0) { e.push('V12 a non-COUNTY aggregate must carry an empty county_fips and a geography_note'); }
  const pd = rec.period;
  if (!isObj(pd) || !isDate(pd.start) || !isDate(pd.end) || !(pd.start <= pd.end)) { e.push('V13 period needs ISO start and end with start not after end'); }
  else if (['INDEX_TEST_DATE','RESULT_DATE','DIAGNOSIS_DATE'].indexOf(pd.basis) === -1) { e.push('V13 period.basis must be INDEX_TEST_DATE, RESULT_DATE or DIAGNOSIS_DATE'); }
  const ab = rec.age_band;
  if (!isObj(ab) || !isInt(ab.min) || !isInt(ab.max) || !(ab.min < ab.max)) { e.push('V14 age_band needs integer min below max'); }
  else {
    if (isObj(p) && (ab.min < p.age_min || ab.max > p.age_max)) { e.push('V14 age_band must sit inside population.age_min and population.age_max'); }
    if (['inclusive','exclusive'].indexOf(ab.boundary) === -1) { e.push('V14 age_band.boundary must be inclusive or exclusive'); }
  }
  const il = rec.instrument_locator;
  if (!isObj(il)) { e.push('V15 instrument_locator must be an object'); }
  else {
    const parts = ['source_id','table_or_file','page_or_row','retrieved_at','extract_hash'];
    for (let i = 0; i < parts.length; i++) {
      const v = il[parts[i]];
      if (v === null || v === undefined) { if (!unmeasured) { e.push('V15 instrument_locator.' + parts[i] + ' is null on a printed record'); } }
      else if (placeholder(v)) { e.push('V15 instrument_locator.' + parts[i] + ' is a placeholder, not a locator'); }
    }
    if (str(il.retrieved_at) && !isDate(il.retrieved_at)) { e.push('V15 instrument_locator.retrieved_at must be an ISO date'); }
    if (str(il.extract_hash) && String(il.extract_hash).trim().length < 8) { e.push('V15 instrument_locator.extract_hash is too short to identify an extract'); }
  }
  const ax = rec.axis_resolution;
  let unresolved = -1;
  if (!isObj(ax)) { e.push('V16 axis_resolution must be an object'); }
  else {
    const keys = Object.keys(ax);
    if (keys.length !== 6) { e.push('V16 axis_resolution must carry exactly six axes, found ' + keys.length); }
    let count = 0;
    for (let i = 0; i < AXES.length; i++) {
      const a = ax[AXES[i]];
      if (!isObj(a)) { e.push('V16 axis ' + AXES[i] + ' is absent'); continue; }
      if (a.state === 'RESOLVED') { if (placeholder(a.evidence_locator)) { e.push('V16 axis ' + AXES[i] + ' is RESOLVED with no evidence locator'); } }
      else if (a.state === 'UNRESOLVED') { count++; if (!str(a.reason)) { e.push('V16 axis ' + AXES[i] + ' is UNRESOLVED with no reason'); } }
      else { e.push('V16 axis ' + AXES[i] + '.state must be RESOLVED or UNRESOLVED'); }
    }
    unresolved = count;
  }
  if (!isInt(rec.non_valued_axis_count)) { e.push('V17 non_valued_axis_count must be an integer'); }
  else if (unresolved >= 0 && rec.non_valued_axis_count !== unresolved) { e.push('V17 non_valued_axis_count is ' + rec.non_valued_axis_count + ' but ' + unresolved + ' axes are UNRESOLVED'); }
  const cut = rec.extract_cut_date;
  if (cut === 'UNKNOWN') {
    if (!unmeasured) { e.push('V19 an UNKNOWN extract_cut_date forces print_mode UNMEASURED'); }
    if (rec.lag_days !== null) { e.push('V19 lag_days must be null when the cut date is UNKNOWN'); }
    if (rec.last_eligible_index_test_date !== 'UNKNOWN') { e.push('V20 last_eligible_index_test_date must be UNKNOWN when the cut date is UNKNOWN'); }
  } else if (!isDate(cut)) { e.push('V19 extract_cut_date must be an ISO date or UNKNOWN'); }
  else {
    if (isObj(pd) && isDate(pd.end) && cut < pd.end) { e.push('V19 extract_cut_date is earlier than period.end'); }
    if (!isInt(rec.lag_days) || rec.lag_days < 0) { e.push('V19 lag_days must be a non-negative integer when the cut date is known'); }
    else if (isObj(pd) && isDate(pd.end) && rec.lag_days !== days(pd.end, cut)) { e.push('V19 lag_days is ' + rec.lag_days + ' but the whole-day difference is ' + days(pd.end, cut)); }
    if (isObj(cl) && isInt(cl.window_days)) {
      const want = addDays(cut, -cl.window_days);
      if (rec.last_eligible_index_test_date !== want) { e.push('V20 last_eligible_index_test_date must be ' + want + ', found ' + rec.last_eligible_index_test_date); }
    }
  }
  if (rec.censored_index_days === null) { if (!unmeasured) { e.push('V21 censored_index_days may be null only when print_mode is UNMEASURED'); } }
  else if (!isInt(rec.censored_index_days) || rec.censored_index_days < 0) { e.push('V21 censored_index_days must be a non-negative integer or null'); }
  else if (rec.censored_index_days > 0 && mode === 'VALUE') { e.push('V21 censored_index_days is above zero, so the share is a lower bound and print_mode may not be VALUE'); }
  const dn = rec.denominator_count;
  const dbx = rec.denominator_before_exclusions;
  if (dbx === null) { if (!unmeasured) { e.push('V23 denominator_before_exclusions may be null only when print_mode is UNMEASURED'); } }
  else if (!isInt(dbx) || dbx <= 0) { e.push('V23 denominator_before_exclusions must be a positive integer or null'); }
  else if (isInt(dn) && dbx < dn) { e.push('V23 denominator_before_exclusions is below the denominator'); }
  const ec = rec.exclusion_counts;
  if (!isObj(ec)) { e.push('V22 exclusion_counts must be an object carrying the five exclusion codes'); }
  else {
    const allNull = EXCL.every(function (k) { return ec[k] === null; });
    if (allNull) { if (!unmeasured) { e.push('V22 exclusion_counts may be all null only when print_mode is UNMEASURED'); } }
    else {
      let sum = 0, bad = false;
      for (let i = 0; i < EXCL.length; i++) { const v = ec[EXCL[i]]; if (!isInt(v) || v < 0) { e.push('V22 exclusion_counts.' + EXCL[i] + ' must be a non-negative integer'); bad = true; } else { sum += v; } }
      if (!bad && isInt(dbx) && isInt(dn) && sum !== dbx - dn) { e.push('V22 exclusion_counts sum to ' + sum + ' but denominator_before_exclusions minus denominator is ' + (dbx - dn)); }
    }
  }
  const nc = rec.numerator_completed, no = rec.numerator_ordered;
  if (nc === null || no === null) { if (!unmeasured) { e.push('V24 numerator counts may be null only when print_mode is UNMEASURED'); } }
  else {
    if (!isInt(nc) || nc < 0 || !isInt(no) || no < 0) { e.push('V24 numerator_completed and numerator_ordered must be non-negative integers or null'); }
    else {
      if (isInt(dn) && nc > dn) { e.push('V24 numerator_completed exceeds the denominator'); }
      if (no > 0 && nc === 0 && mode === 'VALUE') { e.push('V24 a VALUE share of zero completions beside ' + no + ' orders: an order is not a completion'); }
    }
  }
  const asc = rec.ascertainment_source;
  if (ASC.indexOf(asc) === -1) { e.push('V25 ascertainment_source must be one of ' + ASC.join('/')); }
  else if (asc === 'ABSENT' && mode === 'VALUE') { e.push('V25 an ABSENT ascertainment source cannot print a VALUE: a zero from an absent source is a non-observation'); }
  if (mode === 'VALUE') {
    if (isInt(rec.non_valued_axis_count) && rec.non_valued_axis_count !== 0) { e.push('V26 print_mode VALUE with ' + rec.non_valued_axis_count + ' unresolved axes'); }
    if (!isInt(dn) || dn <= 0) { e.push('V26 print_mode VALUE needs a denominator above zero'); }
    if (Array.isArray(rec.unobservable_reasons) && rec.unobservable_reasons.length > 0) { e.push('V26 print_mode VALUE while unobservable_reasons is non-empty'); }
  }
  if (unmeasured && !Array.isArray(rec.unobservable_reasons)) { e.push('V26 an UNMEASURED record must list why in unobservable_reasons'); }
  return e;
}

function checkSchema(doc) {
  const e = [];
  if (!isObj(doc)) { return ['S00 document is not an object']; }
  if (doc.schema_version !== '0.2') { e.push('S01 schema_version must be 0.2'); }
  if (!Array.isArray(doc.record_required_fields_added) || doc.record_required_fields_added.length !== 13) { e.push('S02 record_required_fields_added must carry thirteen fields'); }
  if (!isObj(doc.refusal_codes_v02) || Object.keys(doc.refusal_codes_v02).length !== 15) { e.push('S03 refusal_codes_v02 must carry fifteen codes'); }
  if (!str(doc.migration_rule_M2)) { e.push('S04 migration_rule_M2 must be stated'); }
  if (!Array.isArray(doc.records) || doc.records.length === 0) { e.push('S05 records must be a non-empty array'); }
  return e;
}

function goodRecord(template) {
  const r = clone(template);
  r.record_id = 'FIX-P01';
  r.instrument_locator = { source_id: 'fixture-extract-A', table_or_file: 'fixture/table-1.csv', page_or_row: 'row 2', retrieved_at: '2026-12-06', extract_hash: 'fixturehash0001' };
  r.axis_resolution = {};
  for (let i = 0; i < AXES.length; i++) { r.axis_resolution[AXES[i]] = { state: 'RESOLVED', reason: null, evidence_locator: 'fixture:row2/' + AXES[i] }; }
  r.non_valued_axis_count = 0;
  r.print_mode = 'VALUE';
  r.extract_cut_date = '2025-06-30';
  r.period = { start: '2023-01-01', end: '2023-12-31', basis: 'INDEX_TEST_DATE' };
  r.lag_days = days(r.period.end, r.extract_cut_date);
  r.last_eligible_index_test_date = addDays(r.extract_cut_date, -180);
  r.censored_index_days = 0;
  r.denominator_before_exclusions = 1060;
  r.denominator_count = 1000;
  r.exclusion_counts = { PRIOR_POSITIVE: 20, PRIOR_COLONOSCOPY: 15, SETTING: 10, CRC_HISTORY_COLECTOMY_HOSPICE: 10, DEATH_IN_WINDOW: 5 };
  r.numerator_completed = 640;
  r.numerator_ordered = 120;
  r.ascertainment_source = 'CLAIMS';
  delete r.unobservable_reasons;
  return r;
}

// The v0.1 migration specimen is identified POSITIVELY: it carries none of the 13 v0.2
// administrative fields. Keying the exemption on print_mode being absent was the defect
// corrected at C-S1369-1, because a malformed v0.2 record lacks print_mode in exactly the
// same way and its refusal was then excluded from the count that fails the build.
function isV01MigrationSpecimen(rec) {
  if (!isObj(rec)) { return false; }
  for (let i = 0; i < REQUIRED_V2.length; i++) { if (REQUIRED_V2[i] in rec) { return false; } }
  return true;
}

function refusedV02(judged) {
  let n = 0;
  for (let i = 0; i < judged.length; i++) { if (!judged[i].v01_specimen && judged[i].refused) { n++; } }
  return n;
}

function main() {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (err) { console.log('UNREADABLE ' + FILE + ' :: ' + err.message); process.exit(7); }
  const schemaErr = checkSchema(doc);
  const template = doc.records.filter(function (r) { return r.print_mode === 'UNMEASURED'; })[0];
  const v01rec = doc.records.filter(function (r) { return !('print_mode' in r); })[0];
  if (!template || !v01rec) { console.log('UNREADABLE no unmeasured template or no v0.1 record to test migration'); process.exit(7); }
  const P01 = goodRecord(template);
  const TRUE_ZERO = clone(P01);
  TRUE_ZERO.numerator_completed = 0;
  TRUE_ZERO.numerator_ordered = 0;
  TRUE_ZERO.record_id = 'FIX-F1-true-zero';

  // ---- controls run before any result byte ----
  const CTRL = [
    ['C01', REQUIRED.length === 10],
    ['C02', REQUIRED_V2.length === 13],
    ['C03', COUNT_STATES.length === 3],
    ['C04', Object.keys(doc.refusal_codes_v02).length === 15],
    ['C05', SPEC.windowDays === 180],
    ['C06', days('2023-12-31', '2025-06-30') === 547],
    ['C07', addDays('2025-06-30', -180) === '2025-01-01'],
    ['C08', isDate('2024-02-29') && !isDate('2023-02-29')],
    ['C09', schemaErr.length === 0],
    ['C10', checkRecord(P01).length === 0],
    ['C11', checkRecord(template).length === 0],
    ['C12', has(checkRecord(v01rec), 'V12')],
    ['C13', checkRecord(TRUE_ZERO).length === 0],
    ['C14', refusedV02([{ v01_specimen: false, refused: true }]) === 1 && refusedV02([{ v01_specimen: true, refused: true }]) === 0 && refusedV02([{ v01_specimen: false, refused: false }]) === 0],
    ['C15', (function () { const r = clone(v01rec); r.print_mode = ''; return isV01MigrationSpecimen(v01rec) === true && isV01MigrationSpecimen(r) === false && refusedV02([{ v01_specimen: isV01MigrationSpecimen(r), refused: true }]) === 1; })()],
    ['C16', (function () { const a = clone(v01rec); const b = clone(v01rec); b.denominator_before_exclusions = 1000; const j = [{ v01_specimen: isV01MigrationSpecimen(a), refused: true }, { v01_specimen: isV01MigrationSpecimen(b), refused: true }]; return isV01MigrationSpecimen(a) === true && isV01MigrationSpecimen(b) === false && refusedV02(j) === 1; })()]
  ];
  let ctrlFail = 0;
  for (let i = 0; i < CTRL.length; i++) { if (!CTRL[i][1]) { console.log('CONTROL FAILED ' + CTRL[i][0]); ctrlFail++; } }
  if (ctrlFail > 0) { console.log('GATE_NOT_TRUSTWORTHY controls failed: ' + ctrlFail); process.exit(3); }
  console.log('CONTROLS ' + CTRL.length + ' of ' + CTRL.length + ' passed before any result');
  if (schemaErr.length > 0) { console.log('SCHEMA ' + JSON.stringify(schemaErr)); }

  // ---- mutants: each must be refused at its own code ----
  const MUT = [
    ['N01','V12',function (r) { delete r.county_fips; }],
    ['N02','V12',function (r) { r.county_fips = ['2804']; }],
    ['N03','V13',function (r) { r.period.basis = 'YEAR'; }],
    ['N04','V14',function (r) { r.age_band.min = 30; }],
    ['N05','V15',function (r) { r.instrument_locator.extract_hash = 'pending'; }],
    ['N06','V16',function (r) { r.axis_resolution.clock_anchor = { state: 'RESOLVED', reason: null, evidence_locator: '' }; }],
    ['N07','V17',function (r) { r.axis_resolution.index_test = { state: 'UNRESOLVED', reason: 'not verified', evidence_locator: null }; }],
    ['N08','V18',function (r) { r.print_mode = 'SHARE'; }],
    ['N09','V19',function (r) { r.lag_days = 5; }],
    ['N10','V19',function (r) { r.extract_cut_date = '2023-01-01'; }],
    ['N11','V20',function (r) { r.last_eligible_index_test_date = '2025-01-02'; }],
    ['N12','V21',function (r) { r.censored_index_days = 12; }],
    ['N13','V22',function (r) { r.exclusion_counts.PRIOR_POSITIVE = 21; }],
    ['N14','V23',function (r) { r.denominator_before_exclusions = 900; }],
    ['N15','V24',function (r) { r.numerator_completed = 1200; }],
    ['N16','V24',function (r) { r.numerator_completed = 0; r.numerator_ordered = 120; }],
    ['N17','V25',function (r) { r.ascertainment_source = 'ABSENT'; }],
    ['N18','V26',function (r) { r.axis_resolution.follow_up_window = { state: 'UNRESOLVED', reason: 'window not confirmed', evidence_locator: null }; r.non_valued_axis_count = 1; }],
    ['N19','V26',function (r) { r.unobservable_reasons = ['extract arrived late']; }],
    ['M01','V02',function (r) { r.construct.action_state = 'ordered'; }],
    ['M02','V03',function (r) { r.denominator.exclusion_precedence = 'BEFORE_NUMERATOR'; }],
    ['M03','V07',function (r) { r.numerator.criteria[0].provenance = ''; }],
    ['M04','V06',function (r) { r.convention.mixing = 'PERMITTED'; }],
    ['M05','V10',function (r) { r.rate = { value: 61.2, denominator: 0, unit: 'person' }; }],
    ['M06','V11',function (r) { r.stage = { share: 63.7 }; }],
    ['M07','V08',function (r) { r.state = 'UNKNOWN'; }],
    ['M08','V04',function (r) { r.clock.window_days = 365; }],
    ['M09','V05',function (r) { r.population.age_boundary = 'exclusive'; }],
    ['M10','V09',function (r) { r.source_capability.ascertainment_sources_named = ['registry']; }],
    ['M11','V01',function (r) { delete r.missingness; }],
    ['M12','V06',function (r) { r.convention.divergences[0].ECQM = null; }],
    ['M13','V07',function (r) { r.numerator.criteria[1].provenance = 'unknown'; }],
    ['N33','V18',function (r) { r.print_mode = ''; }],
    ['N34','V18',function (r) { delete r.print_mode; }]
  ];
  let survived = 0, wrong = 0;
  for (let i = 0; i < MUT.length; i++) {
    const r = clone(P01);
    MUT[i][2](r);
    const errs = checkRecord(r);
    if (errs.length === 0) { console.log('MUTANT SURVIVED ' + MUT[i][0] + ' expected ' + MUT[i][1]); survived++; }
    else if (!has(errs, MUT[i][1])) { console.log('MUTANT WRONG CODE ' + MUT[i][0] + ' expected ' + MUT[i][1] + ' got ' + JSON.stringify(errs)); wrong++; }
  }
  if (survived > 0 || wrong > 0) { console.log('GATE_NOT_TRUSTWORTHY mutants survived ' + survived + ', wrong code ' + wrong); process.exit(3); }
  console.log('MUTANTS ' + MUT.length + ' of ' + MUT.length + ' refused at their own code');

  // ---- records in the document ----
  const judged = [];
  for (let i = 0; i < doc.records.length; i++) {
    const r = doc.records[i];
    const errs = checkRecord(r);
    judged.push({ index: i, record_id: r.record_id || '(none)', state: r.state || null, print_mode: r.print_mode === undefined ? null : r.print_mode, v01_specimen: isV01MigrationSpecimen(r), refused: errs.length > 0, errors: errs });
  }
  for (let i = 0; i < judged.length; i++) { console.log('RECORD ' + judged[i].index + ' ' + judged[i].record_id + ' print_mode=' + judged[i].print_mode + ' refused=' + judged[i].refused + (judged[i].refused ? ' ' + JSON.stringify(judged[i].errors) : '')); }

  const v02Refused = refusedV02(judged);
  const out = {
    gate: 'measure-record conformance v2',
    v02_records_refused: v02Refused,
    file: FILE,
    controls_passed: CTRL.length,
    mutants_refused: MUT.length,
    records_judged: judged.length,
    records_refused: judged.filter(function (j) { return j.refused; }).length,
    v01_specimens_excluded: judged.filter(function (j) { return j.v01_specimen; }).length,
    schema_errors: schemaErr.length,
    judged: judged
  };
  console.log('SUMMARY ' + JSON.stringify(out));
  if (v02Refused > 0) { console.log('GATE_FAILED a record other than the positively identified v0.1 migration specimen was refused: ' + v02Refused); process.exit(3); }
  process.exit(0);
}
main();