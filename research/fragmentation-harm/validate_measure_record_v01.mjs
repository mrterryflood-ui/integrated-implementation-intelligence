#!/usr/bin/env node
'use strict';
/*
  S982 / M02 measure-record conformance gate v1
  AI review artefact. Deterministic: no clock, no randomness, no environment read,
  no filesystem write, no network. Reads one JSON file.
  Exit 0 = controls passed, record conforms, results printed.
  Exit 3 = a control failed or a mutant was not refused.
  Exit 7 = unknown argument or unreadable record.
*/

import fs from 'node:fs';
const ARGS = process.argv.slice(2);
const SELF_TEST = ARGS.indexOf('--self-test') !== -1;
const FILE = 'research/fragmentation-harm/measure-record.v0.1.json';

const ENUM_CONV = ['HEDIS_FINAL', 'ECQM'];
const REQUIRED = ['construct', 'population', 'numerator', 'denominator', 'unit', 'clock', 'adjustment', 'missingness', 'convention', 'source_capability'];

const SPEC = {
  version: 'COF-E-backcast-v1',
  windowDays: 180,
  ageMin: 45,
  ageMax: 75,
  priorPositiveLookbackDays: 365,
  priorColonoscopyLookbackDaysHEDIS: 365,
  priorColonoscopyLookbackDaysECQM: 1095,
  settingExclusionsHEDIS: ['inpatient', 'ed', 'observation'],
  settingExclusionsECQM: ['inpatient', 'ed'],
  numeratorBoundaryInclusive: true,
  indexSelect: 'earliest'
};

const FIX = [
  { id: 'F01', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 120, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F02', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 180, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F03', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 181, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F04', age: 44, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 90, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F05', age: 76, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 90, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F06', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: 100, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 90, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F10', age: 60, setting: 'observation', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 100, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F16', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: null, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: 500, diedWithin180: false },
  { id: 'F17', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: 90, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: 200, diedWithin180: false },
  { id: 'F18', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: null, orderPlacedOnly: true, priorColonoscopyDaysBeforeIndex: null, diedWithin180: false },
  { id: 'F19', age: 60, setting: 'outpatient', priorPositiveDaysBeforeIndex: null, crcHistory: false, totalColectomy: false, hospiceOrPalliative: false, colonoscopyDaysAfterIndex: null, orderPlacedOnly: false, priorColonoscopyDaysBeforeIndex: null, diedWithin180: true }
];

const EXPECT = {
  F01: { HEDIS_FINAL: 'NUM', ECQM: 'NUM' },
  F02: { HEDIS_FINAL: 'NUM', ECQM: 'NUM' },
  F03: { HEDIS_FINAL: 'NONUM', ECQM: 'NONUM' },
  F04: { HEDIS_FINAL: 'EX:AGE', ECQM: 'EX:AGE' },
  F05: { HEDIS_FINAL: 'EX:AGE', ECQM: 'EX:AGE' },
  F06: { HEDIS_FINAL: 'EX:PRIOR_POSITIVE', ECQM: 'EX:PRIOR_POSITIVE' },
  F10: { HEDIS_FINAL: 'EX:SETTING', ECQM: 'NUM' },
  F16: { HEDIS_FINAL: 'NONUM', ECQM: 'EX:PRIOR_COLONOSCOPY' },
  F17: { HEDIS_FINAL: 'NUM', ECQM: 'NUM' },
  F18: { HEDIS_FINAL: 'NONUM', ECQM: 'NONUM' },
  F19: { HEDIS_FINAL: 'EX:DEATH', ECQM: 'EX:DEATH' }
};

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function nonEmptyStr(v) { return typeof v === 'string' && v.trim().length > 0; }
const PROV_REFUSED = ['unknown', 'tbd', 'n/a', 'na', 'none', 'pending', 'source', 'unsourced', 'to be determined', 'provenance'];
function provenanceOk(v) {
  if (!nonEmptyStr(v)) { return false; }
  const t = v.trim().toLowerCase();
  if (t.length < 12) { return false; }
  if (PROV_REFUSED.indexOf(t) !== -1) { return false; }
  return /[0-9]/.test(v);
}

function classify(f, spec, variant, precedence) {
  if (f.age < spec.ageMin || f.age > spec.ageMax) { return { reason: 'EX:AGE', num: false, den: false }; }
  const settings = variant === 'ECQM' ? spec.settingExclusionsECQM : spec.settingExclusionsHEDIS;
  if (settings.indexOf(f.setting) !== -1) { return { reason: 'EX:SETTING', num: false, den: false }; }
  if (f.crcHistory || f.totalColectomy || f.hospiceOrPalliative) { return { reason: 'EX:HISTORY', num: false, den: false }; }
  if (f.priorPositiveDaysBeforeIndex !== null && f.priorPositiveDaysBeforeIndex < spec.priorPositiveLookbackDays) { return { reason: 'EX:PRIOR_POSITIVE', num: false, den: false }; }
  const completed = f.orderPlacedOnly !== true && f.colonoscopyDaysAfterIndex !== null && f.colonoscopyDaysAfterIndex <= spec.windowDays;
  if (precedence === 'AFTER_NUMERATOR' && completed) { return { reason: 'NUM', num: true, den: true }; }
  const lookback = variant === 'ECQM' ? spec.priorColonoscopyLookbackDaysECQM : spec.priorColonoscopyLookbackDaysHEDIS;
  if (f.priorColonoscopyDaysBeforeIndex !== null && f.priorColonoscopyDaysBeforeIndex < lookback) { return { reason: 'EX:PRIOR_COLONOSCOPY', num: false, den: false }; }
  if (f.diedWithin180) { return { reason: 'EX:DEATH', num: false, den: false }; }
  if (completed) { return { reason: 'NUM', num: true, den: true }; }
  return { reason: 'NONUM', num: false, den: true };
}

function checkRecord(rec) {
  const e = [];
  if (!isObj(rec)) { return ['V00 record is not an object']; }
  if (rec.state === 'UNKNOWN') { e.push('V08 record is an UNKNOWN placeholder, not a typed measure'); }
  for (let i = 0; i < REQUIRED.length; i++) { if (!(REQUIRED[i] in rec)) { e.push('V01 missing required field ' + REQUIRED[i]); } }
  if (e.length > 0) { return e; }

  const c = rec.construct;
  if (!isObj(c)) { e.push('V02 construct must be an object'); }
  else {
    if (c.action_state !== 'completed') { e.push('V02 construct.action_state must be completed, a test ordered is not a completed action'); }
    if (c.ordered_is_not_completed !== true) { e.push('V02 construct.ordered_is_not_completed must be true'); }
  }

  const d = rec.denominator;
  if (!isObj(d)) { e.push('V03 denominator must be an object'); }
  else if (d.exclusion_precedence !== 'AFTER_NUMERATOR') { e.push('V03 denominator.exclusion_precedence must be AFTER_NUMERATOR'); }

  const cl = rec.clock;
  const n = rec.numerator;
  if (!isObj(cl) || !Number.isInteger(cl.window_days) || cl.window_days <= 0) { e.push('V04 clock.window_days must be a positive integer'); }
  if (isObj(cl) && isObj(n) && n.window_days !== cl.window_days) { e.push('V04 numerator.window_days must equal clock.window_days'); }
  if (isObj(cl) && typeof cl.day_at_window_counted !== 'boolean') { e.push('V04 clock.day_at_window_counted must be boolean'); }

  const p = rec.population;
  if (!isObj(p)) { e.push('V05 population must be an object'); }
  else {
    if (!Number.isInteger(p.age_min) || !Number.isInteger(p.age_max) || !(p.age_min < p.age_max)) { e.push('V05 population age bounds must be integers with age_min below age_max'); }
    if (p.age_boundary !== 'inclusive') { e.push('V05 population.age_boundary must be inclusive'); }
    if (!nonEmptyStr(p.index_test)) { e.push('V05 population.index_test must name the index test'); }
    if (!nonEmptyStr(p.index_select)) { e.push('V05 population.index_select must state which qualifying test is the index'); }
  }

  const cv = rec.convention;
  if (!isObj(cv)) { e.push('V06 convention must be an object'); }
  else {
    if (cv.required !== true) { e.push('V06 convention.required must be true'); }
    if (cv.mixing !== 'PROHIBITED') { e.push('V06 convention.mixing must be PROHIBITED'); }
    if (cv.declared !== null && ENUM_CONV.indexOf(cv.declared) === -1) { e.push('V06 convention.declared must be null or one of ' + ENUM_CONV.join('/')); }
    if (!Array.isArray(cv.divergences) || cv.divergences.length === 0) { e.push('V06 convention.divergences must be a non-empty array'); }
    else {
      for (let i = 0; i < cv.divergences.length; i++) {
        const dv = cv.divergences[i];
        if (!isObj(dv) || !nonEmptyStr(dv.field) || !isObj(dv.HEDIS_FINAL) || !isObj(dv.ECQM)) { e.push('V06 divergence ' + i + ' must name its field and declare both conventions'); }
      }
    }
  }

  if (!isObj(n)) { e.push('V07 numerator must be an object'); }
  else if (!Array.isArray(n.criteria) || n.criteria.length === 0) { e.push('V07 numerator.criteria must be a non-empty array'); }
  else {
    for (let i = 0; i < n.criteria.length; i++) {
      const k = n.criteria[i];
      if (!isObj(k) || !nonEmptyStr(k.text) || !provenanceOk(k.provenance)) { e.push('V07 numerator criterion ' + i + ' has no provenance, or its provenance is a placeholder rather than a named source'); }
    }
  }

  const sc = rec.source_capability;
  const CAP = ['yes', 'conditional', 'no'];
  if (!isObj(sc) || !isObj(sc.sources)) { e.push('V09 source_capability.sources must be an object'); }
  else {
    const keys = Object.keys(sc.sources);
    if (keys.length === 0) { e.push('V09 source_capability.sources is empty'); }
    for (let i = 0; i < keys.length; i++) {
      const s = sc.sources[keys[i]];
      if (!isObj(s) || CAP.indexOf(s.index_test) === -1 || CAP.indexOf(s.completion) === -1) { e.push('V09 source ' + keys[i] + ' must declare index_test and completion capability'); }
    }
    if (Array.isArray(sc.ascertainment_sources_named)) {
      for (let i = 0; i < sc.ascertainment_sources_named.length; i++) {
        const nm = sc.ascertainment_sources_named[i];
        if (!isObj(sc.sources[nm]) || sc.sources[nm].index_test === 'no' || sc.sources[nm].completion === 'no') { e.push('V09 source ' + nm + ' is named as an ascertainment source but cannot observe a required side'); }
      }
    }
  }

  if ('rate' in rec) {
    if (!isObj(rec.rate) || !(rec.rate.denominator > 0) || !nonEmptyStr(rec.rate.unit)) { e.push('V10 a printed rate needs a denominator above zero and a unit'); }
  }
  if ('stage' in rec) {
    if (!isObj(rec.stage) || !nonEmptyStr(rec.stage.definition)) { e.push('V11 any stage field must carry its stage definition'); }
  }
  return e;
}

function clone(v) { return JSON.parse(JSON.stringify(v)); }

const MUT = {
  M01: { ctrl: 'C23', code: 'V02', f: function (r) { r.construct.action_state = 'ordered'; } },
  M02: { ctrl: 'C24', code: 'V03', f: function (r) { r.denominator.exclusion_precedence = 'BEFORE_NUMERATOR'; } },
  M03: { ctrl: 'C25', code: 'V07', f: function (r) { r.numerator.criteria[0].provenance = ''; } },
  M04: { ctrl: 'C26', code: 'V06', f: function (r) { r.convention.mixing = 'PERMITTED'; } },
  M05: { ctrl: 'C27', code: 'V10', f: function (r) { r.rate = { value: 61.2, denominator: 0, unit: 'person' }; } },
  M06: { ctrl: 'C28', code: 'V11', f: function (r) { r.stage = { share: 63.7 }; } },
  M07: { ctrl: 'C22', code: 'V08', f: function (r) { r.state = 'UNKNOWN'; } },
  M08: { ctrl: 'C29', code: 'V04', f: function (r) { r.clock.window_days = 365; } },
  M09: { ctrl: 'C30', code: 'V05', f: function (r) { r.population.age_boundary = 'exclusive'; } },
  M10: { ctrl: 'C31', code: 'V09', f: function (r) { r.source_capability.ascertainment_sources_named = ['registry']; } },
  M11: { ctrl: 'C32', code: 'V01', f: function (r) { delete r.missingness; } },
  M12: { ctrl: 'C33', code: 'V06', f: function (r) { r.convention.divergences[0].ECQM = null; } },
  M13: { ctrl: 'C38', code: 'V07', f: function (r) { r.numerator.criteria[1].provenance = 'unknown'; } }
};

const CTRL = {
  C01: function () { return REQUIRED.length === 10; },
  C02: function () { return SPEC.windowDays === 180; },
  C03: function () { return SPEC.ageMin === 45 && SPEC.ageMax === 75; },
  C04: function () { return SPEC.indexSelect === 'earliest'; },
  C05: function () { return SPEC.priorPositiveLookbackDays === 365; },
  C06: function () { return SPEC.priorColonoscopyLookbackDaysHEDIS === 365; },
  C07: function () { return SPEC.priorColonoscopyLookbackDaysECQM === 1095; },
  C08: function () { return SPEC.settingExclusionsHEDIS.indexOf('observation') !== -1; },
  C09: function () { return SPEC.settingExclusionsECQM.indexOf('observation') === -1; },
  C10: function () { return classify(byId('F01'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NUM'; },
  C11: function () { return classify(byId('F02'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NUM'; },
  C12: function () { return classify(byId('F03'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NONUM'; },
  C13: function () { return classify(byId('F04'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'EX:AGE'; },
  C14: function () { return classify(byId('F05'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'EX:AGE'; },
  C15: function () { return classify(byId('F06'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'EX:PRIOR_POSITIVE'; },
  C16: function () { return classify(byId('F10'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'EX:SETTING' && classify(byId('F10'), SPEC, 'ECQM', 'AFTER_NUMERATOR').reason === 'NUM'; },
  C17: function () { return classify(byId('F16'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NONUM' && classify(byId('F16'), SPEC, 'ECQM', 'AFTER_NUMERATOR').reason === 'EX:PRIOR_COLONOSCOPY'; },
  C18: function () { return classify(byId('F17'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NUM' && classify(byId('F17'), SPEC, 'ECQM', 'AFTER_NUMERATOR').reason === 'NUM'; },
  C19: function () { return classify(byId('F18'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'NONUM'; },
  C20: function () { return classify(byId('F19'), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === 'EX:DEATH'; },
  C21: function () { return FIX.every(function (f) { return classify(f, SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason === EXPECT[f.id].HEDIS_FINAL && classify(f, SPEC, 'ECQM', 'AFTER_NUMERATOR').reason === EXPECT[f.id].ECQM; }); },
  C22: function (rec) { return checkRecord({ state: 'UNKNOWN' }).indexOf('V08 record is an UNKNOWN placeholder, not a typed measure') !== -1; },
  C23: function (rec) { const r = clone(rec.records[0]); r.construct.action_state = 'ordered'; return has(checkRecord(r), 'V02'); },
  C24: function (rec) { const r = clone(rec.records[0]); r.denominator.exclusion_precedence = 'BEFORE_NUMERATOR'; return has(checkRecord(r), 'V03'); },
  C25: function (rec) { const r = clone(rec.records[0]); r.numerator.criteria[0].provenance = ''; return has(checkRecord(r), 'V07'); },
  C26: function (rec) { const r = clone(rec.records[0]); r.convention.mixing = 'PERMITTED'; return has(checkRecord(r), 'V06'); },
  C27: function (rec) { const r = clone(rec.records[0]); r.rate = { value: 1, denominator: 0, unit: 'person' }; return has(checkRecord(r), 'V10'); },
  C28: function (rec) { const r = clone(rec.records[0]); r.stage = { share: 1 }; return has(checkRecord(r), 'V11'); },
  C29: function (rec) { const r = clone(rec.records[0]); r.clock.window_days = 365; return has(checkRecord(r), 'V04'); },
  C30: function (rec) { const r = clone(rec.records[0]); r.population.age_boundary = 'exclusive'; return has(checkRecord(r), 'V05'); },
  C31: function (rec) { const r = clone(rec.records[0]); r.source_capability.ascertainment_sources_named = ['registry']; return has(checkRecord(r), 'V09'); },
  C32: function (rec) { const r = clone(rec.records[0]); delete r.missingness; return has(checkRecord(r), 'V01'); },
  C33: function (rec) { const r = clone(rec.records[0]); r.convention.divergences[0].ECQM = null; return has(checkRecord(r), 'V06'); },
  C34: function (rec) { return checkRecord(rec.records[0]).length === 0; },
  C35: function (rec) { return rec.records.length === 1 && rec.records[0].convention.declared === null; },
  C36: function (rec) { const observed = divergences(); const declared = rec.records[0].convention.divergences.map(function (d) { return d.field; }).sort(); return JSON.stringify(observed) === JSON.stringify(declared); },
  C37: function (rec) { return rec.records[0].numerator.criteria.every(function (k) { return k.text.indexOf('pathology') === -1; }); },
  C38: function (rec) { const r = clone(rec.records[0]); r.numerator.criteria[1].provenance = 'unknown'; return has(checkRecord(r), 'V07'); },
  C39: function (rec) { const r = clone(rec.records[0]); r.numerator.criteria[1].provenance = 'pending review'; return has(checkRecord(r), 'V07'); }
};

function byId(id) { for (let i = 0; i < FIX.length; i++) { if (FIX[i].id === id) { return FIX[i]; } } throw new Error('no fixture ' + id); }
function has(errs, code) { for (let i = 0; i < errs.length; i++) { if (errs[i].indexOf(code) === 0) { return true; } } return false; }

function divergences() {
  const out = [];
  const pairs = [['setting_exclusions', 'F10'], ['prior_colonoscopy_lookback_days', 'F16']];
  for (let i = 0; i < pairs.length; i++) {
    const h = classify(byId(pairs[i][1]), SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason;
    const q = classify(byId(pairs[i][1]), SPEC, 'ECQM', 'AFTER_NUMERATOR').reason;
    if (h !== q) { out.push(pairs[i][0]); }
  }
  return out.sort();
}

function readRecord() {
  const raw = fs.readFileSync(FILE, 'utf8');
  return JSON.parse(raw);
}

function main() {
  if (ARGS.length > 0 && !SELF_TEST) {
    process.stdout.write('unknown argument: ' + ARGS[0] + '\n');
    return 7;
  }
  let rec;
  try { rec = readRecord(); } catch (err) { process.stdout.write('cannot read ' + FILE + ': ' + err.message + '\n'); return 7; }

  const lines = [];
  const failures = [];
  const ids = Object.keys(CTRL).sort();
  for (let i = 0; i < ids.length; i++) {
    let ok = false;
    try { ok = CTRL[ids[i]](rec) === true; } catch (err) { ok = false; }
    if (!ok) { failures.push(ids[i]); }
  }
  if (failures.length > 0) {
    process.stdout.write('CONTROL FAILURE before any result byte: ' + failures.join(',') + '\n');
    return 3;
  }
  if (SELF_TEST) {
    process.stdout.write('controls=' + ids.length + ' failed=0 spec=' + SPEC.version + '\n');
    process.stdout.write('self-test OK\n');
    return 0;
  }

  const mutIds = Object.keys(MUT).sort();
  const notRefused = [];
  for (let i = 0; i < mutIds.length; i++) {
    const m = MUT[mutIds[i]];
    const r = clone(rec.records[0]);
    m.f(r);
    const errs = checkRecord(r);
    if (!has(errs, m.code)) { notRefused.push(mutIds[i] + ':' + m.ctrl); }
  }
  if (notRefused.length > 0) {
    process.stdout.write('MUTANT NOT REFUSED: ' + notRefused.join(',') + '\n');
    return 3;
  }

  lines.push('measure-record conformance gate v1 - AI review, sprint S982, ledger item M02');
  lines.push('not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured');
  lines.push('controls=' + ids.length + ' evaluated before any result byte, all passed');
  lines.push('mutants=' + mutIds.length + ' each refused by its named control');
  lines.push('spec=' + SPEC.version + ' window=' + SPEC.windowDays + 'd age=' + SPEC.ageMin + '-' + SPEC.ageMax + ' index=' + SPEC.indexSelect + ' precedence=AFTER_NUMERATOR');
  lines.push('');
  lines.push('FIXTURE CLASSIFICATION (same record, two published conventions)');
  lines.push('  id   HEDIS_FINAL          ECQM                 agree');
  for (let i = 0; i < FIX.length; i++) {
    const h = classify(FIX[i], SPEC, 'HEDIS_FINAL', 'AFTER_NUMERATOR').reason;
    const q = classify(FIX[i], SPEC, 'ECQM', 'AFTER_NUMERATOR').reason;
    lines.push('  ' + FIX[i].id + '  ' + h.padEnd(20) + q.padEnd(21) + (h === q ? 'yes' : 'NO'));
  }
  lines.push('');
  lines.push('DECLARED DIVERGENCES OBSERVED: ' + divergences().join(', '));
  const declared = rec.records[0].convention.divergences.map(function (d) { return d.field; }).sort();
  lines.push('DECLARED DIVERGENCES IN RECORD: ' + declared.join(', '));
  lines.push('');
  const r0 = rec.records[0];
  lines.push('RECORD ' + r0.measure_id);
  lines.push('  state=' + r0.state + ' convention.declared=' + String(r0.convention.declared) + ' mixing=' + r0.convention.mixing);
  lines.push('  fields present=' + REQUIRED.length + ' of ' + REQUIRED.length);
  lines.push('  numerator criteria=' + r0.numerator.criteria.length + ' all with provenance');
  lines.push('  exclusions=' + r0.denominator.exclusions.length + ' precedence=' + r0.denominator.exclusion_precedence);
  lines.push('  ascertainment sources named=' + r0.source_capability.ascertainment_sources_named.length + ' (none, no source is secured)');
  lines.push('  denominator=0 numerator=0 rate=absent - this is a specification, not a measurement');
  lines.push('');
  lines.push('THREE STATEMENTS');
  lines.push('  ENGINEERING REPRODUCIBILITY: yes for this gate only. No repository test, lint, type check, build, CI leg or deployment was run by the authoring sprint.');
  lines.push('  SCIENTIFIC ACCEPTANCE: none. One AI reviewer, no independent analyst, no qualified human reviewer, no pre-registration, no data-use agreement, no cohort, no patient data.');
  lines.push('  CLINICAL BENEFIT: none claimed, implied or measured. No patient observed, no test ordered, no colonoscopy completed.');
  lines.push('');
  lines.push('UNRUN: any comparison of this specification with a real source; any numerator; any denominator; any rate; any interval.');

  process.stdout.write(lines.join('\n') + '\n');
  return 0;
}

process.exitCode = main();
