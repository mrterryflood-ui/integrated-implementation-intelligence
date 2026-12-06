#!/usr/bin/env node
'use strict';
// validate_cof_measure_v08.cjs  --  revision 0.8.1  (sprint S1198, ledger item M02; R36 added sprint S1267, ledger item H01)
// AI review, authored by the DIS-RPLICE campaign loop. Not qualified human scientific acceptance,
// not clinical acceptance, no patient benefit claimed or measured. No human has adopted this file.
// Dependency-free. No network, no clock, no randomness, no environment read, no filesystem write.
// Three filesystem reads: the v0.6 clause, the v0.7 clause and the v0.8 clause.
//
// WHY THIS FILE EXISTS. The merged 0.7 gate extends the pair invariant to lag_days and
// exclusion_variant and stops there. It requires each record to resolve all six axes with a reason
// and an evidence locator (R20) but it never compares the two records' resolutions, and it never
// compares the endpoint term their completion_definition names. A Hinds record ending in
// "colonoscopy completed" and a Harris record ending in "diagnosis recorded" therefore pass every
// compared field and are admitted as a comparable pair, and their difference is reported as a place
// difference. This gate adds refusal R35 with four limbs and one optional field. It delegates every
// 0.7 rule, and through 0.7 every 0.6 rule, unchanged: it does not reimplement, relax or shadow them.
//
// BINDING. Every field this gate enforces must be declared in cof-measure-clause.v0.8.json and every
// declared field must be enforced here or by a delegated gate. Every 0.7 vocabulary and refusal code
// must survive byte-equal in 0.8. The gate fails itself before printing any result byte otherwise.

//
// REVISION 0.8.1 -- R36, CUT-DATE PARITY (sprint S1267, ledger item H01). The 0.7 pair invariant
// compares lag_days, which is a DERIVED quantity. A record cut 2024-06-30 against a last eligible
// index test of 2023-12-31, and a record cut 2024-01-01 against 2023-07-03, both carry lag_days 182
// and are admitted as a comparable pair, although their extraction vintages differ by 181 days and
// the 0.7 refusal message for R34 says a cut-date difference must not be reported as a place
// difference. R36 refuses a pair whose extract_cut_date differs. No new field is introduced:
// extract_cut_date is already declared required and enforced by the delegated 0.7 gate (R30), so the
// binding rule above holds without change. Every 0.7 and every existing 0.8 rule is delegated
// unchanged; R36 is additive and refuses nothing the earlier rules admit except the vintage gap.

const fs = require('fs');
const v07 = require('./validate_cof_measure_v07.cjs');
const base = require('./validate_cof_measure_v06.cjs');

const OPTIONAL_FIELDS = ['ascertainment_class'];
const COMPARED_AXES = ['completion_definition', 'ascertainment_source'];

function isText(v) { return typeof v === 'string' && v.trim().length > 0; }
function isWordChar(ch) { return ch >= 'a' && ch <= 'z'; }

function hasToken(text, tok) {
  const t = String(text).toLowerCase();
  const k = String(tok).toLowerCase();
  if (k.length === 0) return false;
  let i = 0;
  for (;;) {
    const at = t.indexOf(k, i);
    if (at < 0) return false;
    const before = at === 0 ? ' ' : t.charAt(at - 1);
    const after = at + k.length >= t.length ? ' ' : t.charAt(at + k.length);
    if (!isWordChar(before) && !isWordChar(after)) return true;
    i = at + 1;
  }
}

function normaliseReason(s) {
  if (typeof s !== 'string') return '';
  let t = s.toLowerCase().replace(/\s+/g, ' ').trim();
  if (t.charAt(t.length - 1) === '.') t = t.slice(0, t.length - 1).trim();
  return t;
}

function namedEndpoints(text, terms) {
  if (typeof text !== 'string') return [];
  return terms.filter(function (term) { return hasToken(text, term); }).sort();
}

// The 0.7 gate strips its own seven declaration fields internally and checks them before the base
// call, so a record handed to it must still carry them. Only the 0.8 optional field is removed here,
// because the 0.6 base gate refuses an own property the clause does not declare (R27).
function stripOptional(m) {
  const s = {};
  for (const k of Object.keys(m)) if (OPTIONAL_FIELDS.indexOf(k) < 0) s[k] = m[k];
  return s;
}

function axisEntry(m, axisId) {
  const res = m.axis_resolution;
  if (!Array.isArray(res)) return null;
  for (const e of res) if (e && e.axis_id === axisId) return e;
  return null;
}

function refuse(code, message) { throw new v07.Refusal(code, message); }

// ---------- R35 limb 4: the optional field on a single record ----------
function checkAscertainmentClass(m, v8, mut) {
  const mu = mut || {};
  if (!Object.prototype.hasOwnProperty.call(m, 'ascertainment_class')) return null;
  const c = m.ascertainment_class;
  if (!isText(c)) refuse('R35', 'ascertainment_class is present but not text: ' + JSON.stringify(c));
  if (mu.noClassVocabulary) return c;
  const known = v8.classes.map(function (x) { return x.id; });
  if (known.indexOf(c) < 0) {
    refuse('R35', 'ascertainment_class is ' + JSON.stringify(c) + ', not one of the declared classes: ' + known.join(', '));
  }
  return c;
}

function checkMeasureV08(m, spec, v7v, v8, mut) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) refuse('R16', 'the pilot primary outcome is not a measure object');
  const r = v07.checkMeasureV07(stripOptional(m), spec, v7v);
  const c = checkAscertainmentClass(m, v8, mut);
  return Object.assign({}, r, { ascertainmentClass: c });
}

// ---------- R35: the pair parity rule ----------
function checkPairV08(a, b, spec, v7v, v8, mut) {
  const mu = mut || {};
  checkMeasureV08(a, spec, v7v, v8, mu);
  checkMeasureV08(b, spec, v7v, v8, mu);
  v07.checkPairV07(stripOptional(a), stripOptional(b), spec, v7v);

  // limb 1 -- the endpoint term named in completion_definition
  if (!mu.noEndpointParity) {
    const ta = namedEndpoints(a.completion_definition, v8.endpointTerms);
    const tb = namedEndpoints(b.completion_definition, v8.endpointTerms);
    if (ta.join('|') !== tb.join('|')) {
      refuse('R35', 'the two records name different endpoint terms in completion_definition: [' + ta.join(', ') + '] against [' + tb.join(', ') + '], so the difference between their shares includes an endpoint difference');
    }
  }

  // limbs 2 and 3 -- the two compared axis resolutions
  for (const axisId of COMPARED_AXES) {
    const skip = axisId === 'completion_definition' ? mu.noCompletionAxisParity : mu.noAscertainmentAxisParity;
    if (skip) continue;
    const ea = axisEntry(a, axisId);
    const eb = axisEntry(b, axisId);
    if (!ea || !eb) refuse('R35', 'the ' + axisId + ' axis resolution is missing from one record, so there is nothing to compare');
    if (ea.state !== eb.state) {
      refuse('R35', 'the two records resolve the ' + axisId + ' axis to different states: ' + JSON.stringify(ea.state) + ' against ' + JSON.stringify(eb.state));
    }
    if (normaliseReason(ea.reason) !== normaliseReason(eb.reason)) {
      refuse('R35', 'the two records give different reasons for the ' + axisId + ' axis: ' + JSON.stringify(ea.reason) + ' against ' + JSON.stringify(eb.reason) + '. One written definition is required for a pair');
    }
  }

  // limb 4 -- the optional class, across the pair
  if (!mu.noClassParity) {
    const hasA = Object.prototype.hasOwnProperty.call(a, 'ascertainment_class');
    const hasB = Object.prototype.hasOwnProperty.call(b, 'ascertainment_class');
    if (hasA !== hasB && !mu.classAbsentAsWildcard) {
      refuse('R35', 'ascertainment_class is carried on one record and not the other (' + JSON.stringify(a.ascertainment_class) + ' against ' + JSON.stringify(b.ascertainment_class) + '), so the pair compares two ascertainment classes without naming the difference');
    }
    if (hasA && hasB && a.ascertainment_class !== b.ascertainment_class) {
      refuse('R35', 'the two records carry different ascertainment_class values: ' + JSON.stringify(a.ascertainment_class) + ' against ' + JSON.stringify(b.ascertainment_class));
    }
  }
  // limb 5 (0.8.1) -- extraction cut-date parity, R36
  if (!mu.noCutDateParity) {
    if (a.extract_cut_date !== b.extract_cut_date) {
      refuse('R36', 'the two records were cut on different dates: ' + JSON.stringify(a.extract_cut_date) + ' against ' + JSON.stringify(b.extract_cut_date) + ', so a difference between their shares includes a cut-vintage difference; equal lag_days is derived from the cut date and does not establish an equal vintage');
    }
  }
  return true;
}

// ---------- fixtures ----------
function fixture(spec, v7v, over) {
  const counts = {};
  for (const e of v7v.exclusions) counts[e.id] = { applied: false, count: 0 };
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
    axis_resolution: spec.axes.map(function (id) {
      return { axis_id: id, state: 'VALUED', reason: 'declared and evidenced for this fixture', evidence_locator: 'fixture:' + id };
    }),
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

function withAxis(m, axisId, patch) {
  const out = JSON.parse(JSON.stringify(m));
  for (const e of out.axis_resolution) if (e.axis_id === axisId) for (const k of Object.keys(patch)) e[k] = patch[k];
  return out;
}

function pairFor(spec, v7v, overridesA, overridesB) {
  const a = fixture(spec, v7v, overridesA);
  const b = fixture(spec, v7v, Object.assign({ county_fips: spec.fips[1] }, overridesB || {}));
  return [a, b];
}

// ---------- controls ----------
function controls(spec, v7v, v8) {
  const cs = [];
  // W01 one written definition, one class: admitted
  cs.push({ id: 'W01', expect: 'ACCEPT', note: 'identical endpoint, identical axis resolutions, same ascertainment_class', make: function () {
    const p = pairFor(spec, v7v, { ascertainment_class: 'ehr_only' }, { ascertainment_class: 'ehr_only' });
    return p;
  } });
  // W02 the S1179 defect pair: admitted by 0.7, refused here
  cs.push({ id: 'W02', expect: 'REFUSE', code: 'R35', note: 'S1179 defect pair: Hinds endpoint colonoscopy, Harris endpoint diagnosis, every compared field equal', make: function () {
    return pairFor(spec, v7v, {}, { completion_definition: 'diagnosis recorded within 180 days of the abnormal index test result' });
  } });
  // W03 endpoint text equal, completion_definition axis reason differs
  cs.push({ id: 'W03', expect: 'REFUSE', code: 'R35', note: 'same completion_definition text, different completion_definition axis reason', make: function () {
    const a = fixture(spec, v7v);
    const b = withAxis(fixture(spec, v7v, { county_fips: spec.fips[1] }), 'completion_definition', { reason: 'diagnosis recorded for this fixture' });
    return [a, b];
  } });
  // W04 ascertainment_source axis reason differs
  cs.push({ id: 'W04', expect: 'REFUSE', code: 'R35', note: 'same endpoint and definition, different ascertainment_source axis reason', make: function () {
    const a = fixture(spec, v7v);
    const b = withAxis(fixture(spec, v7v, { county_fips: spec.fips[1] }), 'ascertainment_source', { reason: 'registry linkage only for this fixture' });
    return [a, b];
  } });
  // W05 class on one record only
  cs.push({ id: 'W05', expect: 'REFUSE', code: 'R35', note: 'ascertainment_class on Hinds and absent on Harris', make: function () {
    return pairFor(spec, v7v, { ascertainment_class: 'ehr_only' }, {});
  } });
  // W06 class differs
  cs.push({ id: 'W06', expect: 'REFUSE', code: 'R35', note: 'ascertainment_class ehr_only against claims_only', make: function () {
    return pairFor(spec, v7v, { ascertainment_class: 'ehr_only' }, { ascertainment_class: 'claims_only' });
  } });
  // W07 undeclared class value
  cs.push({ id: 'W07', expect: 'REFUSE', code: 'R35', note: 'ascertainment_class registry, not a declared class', make: function () {
    return pairFor(spec, v7v, { ascertainment_class: 'registry' }, { ascertainment_class: 'registry' });
  } });
  // W08 class absent from both: optional means absent is acceptable
  cs.push({ id: 'W08', expect: 'ACCEPT', note: 'no ascertainment_class on either record, everything else identical', make: function () {
    return pairFor(spec, v7v, {}, {});
  } });
  // W09 delegation to 0.7: differing lag must still refuse at R34
  cs.push({ id: 'W09', expect: 'REFUSE', code: 'R34', note: 'delegation check: differing lag_days still refuses at the 0.7 code R34, not at R35', make: function () {
    return pairFor(spec, v7v, {}, { extract_cut_date: '2024-12-31', lag_days: 366 });
  } });
  // W10 delegation to 0.7: missing declaration still refuses at R30
  cs.push({ id: 'W10', expect: 'REFUSE', code: 'R30', note: 'delegation check: absent extract_cut_date still refuses at the 0.7 code R30', make: function () {
    return pairFor(spec, v7v, {}, { extract_cut_date: undefined });
  } });
  // W11 an axis left unvalued on both records with the same reason: states equal, reason equal, admitted by R35
  cs.push({ id: 'W11', expect: 'ACCEPT', note: 'both records leave ascertainment_source UNKNOWN with the same reason and print RESOLUTION_LIMITED: R35 compares states and reasons, not valuedness', make: function () {
    const a = withAxis(fixture(spec, v7v), 'ascertainment_source', { state: 'UNKNOWN', reason: 'source not supplied for this fixture' });
    const b = withAxis(fixture(spec, v7v, { county_fips: spec.fips[1] }), 'ascertainment_source', { state: 'UNKNOWN', reason: 'source not supplied for this fixture' });
    for (const m of [a, b]) { m.non_valued_axis_count = 1; m.print_mode = spec.modeLimited; }
    return [a, b];
  } });
  // W12 two records cut 181 days apart with equal lag_days: admitted by 0.7, refused here at R36
  cs.push({ id: 'W12', expect: 'REFUSE', code: 'R36', note: 'S1258 defect pair: cut dates 2024-06-30 and 2024-01-01, last eligible index test 2023-12-31 and 2023-07-03, lag_days 182 on both, every compared field equal', make: function () {
    return pairFor(spec, v7v, {}, { extract_cut_date: '2024-01-01', last_eligible_index_test_date: '2023-07-03', lag_days: 182 });
  } });
  return cs;
}

function run() {
  const p06 = process.argv[2] || './cof-measure-clause.v0.6.json';
  const p07 = process.argv[3] || './cof-measure-clause.v0.7.json';
  const p08 = process.argv[4] || './cof-measure-clause.v0.8.json';
  const c06 = JSON.parse(fs.readFileSync(p06, 'utf8'));
  const c07 = JSON.parse(fs.readFileSync(p07, 'utf8'));
  const c08 = JSON.parse(fs.readFileSync(p08, 'utf8'));
  const spec = base.compileClause(c06);
  const v7v = { minLag: c07.vocabularies.min_lag_days, exclusions: c07.vocabularies.exclusions, variants: c07.vocabularies.exclusion_variants };
  const v8 = {
    endpointTerms: c07.vocabularies.completion_endpoint_terms,
    classes: c08.vocabularies.ascertainment_classes,
    axes: c08.cof_axes.map(function (a) { return a.id; })
  };

  const lines = [];
  lines.push('COF measure gate v0.8.0 (AI review, not scientific acceptance, not clinical acceptance, no patient benefit claimed)');
  lines.push('base clause: ' + p06 + ' revision ' + c06.revision + '; 0.7 clause: ' + p07 + ' revision ' + c07.revision + '; 0.8 clause: ' + p08 + ' revision ' + c08.revision);
  lines.push('required fields: base ' + spec.requiredFields.length + ', 0.7 declarations ' + v07.DECLARATION_FIELDS.length + ', 0.8 optional ' + OPTIONAL_FIELDS.length + '; declared in 0.8: ' + c08.required_fields.length + ' required, ' + c08.transport_fields.fields.length + ' optional');
  lines.push('R36 compares: extract_cut_date across the pair; it introduces no field, since extract_cut_date is already required and enforced at R30');
  lines.push('R35 compares: endpoint terms from ' + v8.endpointTerms.join('/') + '; axes ' + COMPARED_AXES.join(' and ') + '; ascertainment_class from ' + v8.classes.map(function (x) { return x.id; }).join('/'));

  // ---- self-tests, before any result byte ----
  const self = [];
  const declaredRequired = c08.required_fields.map(function (f) { return f.name; });
  const enforced = spec.requiredFields.concat(v07.DECLARATION_FIELDS);
  self.push({ id: 'D1', ok: enforced.every(function (f) { return declaredRequired.indexOf(f) >= 0; }), detail: 'every field enforced by the delegated gates is declared required in 0.8' });
  self.push({ id: 'D2', ok: declaredRequired.every(function (f) { return enforced.indexOf(f) >= 0; }), detail: 'every field 0.8 declares required is enforced by the 0.6 base gate or by the 0.7 declaration block' });
  const declaredOptional = c08.transport_fields.fields.map(function (f) { return f.name; });
  self.push({ id: 'D3', ok: OPTIONAL_FIELDS.every(function (f) { return declaredOptional.indexOf(f) >= 0; }) && declaredOptional.length === spec.transportFields.length + OPTIONAL_FIELDS.length, detail: 'the optional block is the seven 0.6 transport fields plus ascertainment_class, and nothing else' });
  const additiveVocab = Object.keys(c07.vocabularies).every(function (k) { return JSON.stringify(c08.vocabularies[k]) === JSON.stringify(c07.vocabularies[k]); });
  self.push({ id: 'D4', ok: additiveVocab, detail: 'every 0.7 vocabulary survives byte-equal in 0.8: the revision is additive' });
  const additiveCodes = Object.keys(c07.refusal_codes).every(function (k) { return c08.refusal_codes[k] === c07.refusal_codes[k]; });
  self.push({ id: 'D5', ok: additiveCodes && !!c08.refusal_codes.R35, detail: 'every 0.7 refusal code survives byte-equal and R35 is added' });
  self.push({ id: 'D6', ok: JSON.stringify(c08.cof_axes) === JSON.stringify(c07.cof_axes) && COMPARED_AXES.every(function (a) { return v8.axes.indexOf(a) >= 0; }), detail: 'the six axes are unchanged and both compared axes exist in the clause' });
  self.push({ id: 'D8', ok: !!c08.refusal_codes.R36 && declaredRequired.indexOf('extract_cut_date') >= 0, detail: 'R36 is declared in the clause and reads extract_cut_date, which the clause declares required: the new limb introduces no undeclared field' });
  self.push({ id: 'D7', ok: v8.classes.length === 4 && v8.classes.every(function (x) { return isText(x.id) && isText(x.label); }), detail: 'the ascertainment vocabulary is four named classes, each with an id and a label' });
  let selfOk = true;
  for (const t of self) { if (!t.ok) selfOk = false; lines.push(t.id + ' ' + (t.ok ? 'ok' : 'FAIL') + '  ' + t.detail); }
  if (!selfOk) { lines.push('SELF-TEST FAILED: no result bytes are printed'); process.stdout.write(lines.join('\n') + '\n'); process.exitCode = 3; return; }

  // ---- controls ----
  const cs = controls(spec, v7v, v8);
  let passed = 0;
  const observed = [];
  for (const c of cs) {
    let got = 'ACCEPT', code = null;
    try { const p = c.make(); checkPairV08(p[0], p[1], spec, v7v, v8); } catch (e) {
      if (!(e && typeof e.code === 'string' && /^R[0-9]+$/.test(e.code))) throw e;
      got = 'REFUSE'; code = e.code;
    }
    observed.push({ id: c.id, got: got, code: code });
    const ok = c.expect === got && (c.expect === 'ACCEPT' || c.code === code);
    if (ok) passed += 1;
    lines.push(c.id + ' ' + got + (code ? ' ' + code : '') + ' ' + (ok ? 'ok' : 'FAIL expected ' + c.expect + (c.code ? ' ' + c.code : '')) + '  [' + c.note + ']');
  }
  lines.push('controls: ' + passed + ' of ' + cs.length + ' passed');
  if (passed !== cs.length) { lines.push('CONTROL FAILURE: no result bytes are printed'); process.stdout.write(lines.join('\n') + '\n'); process.exitCode = 4; return; }

  // ---- what the merged 0.7 gate does with the same pairs ----
  lines.push('');
  lines.push('HEAD MEASUREMENT (0.7 gate bytes unchanged):');
  const headPairs = [['W02 the S1179 defect pair', cs[1]], ['W03 different definition reason', cs[2]], ['W04 different ascertainment reason', cs[3]], ['W06 different ascertainment class', cs[5]], ['W12 different cut dates, equal lag', cs[11]]];
  for (const hp of headPairs) {
    const p = hp[1].make();
    let got = 'ACCEPT', code = null;
    try { v07.checkPairV07(stripOptional(p[0]), stripOptional(p[1]), spec, v7v); } catch (e) { got = 'REFUSE'; code = e.code; }
    lines.push('  ' + hp[0] + ': 0.7 says ' + got + (code ? ' ' + code : '') + '; 0.8 says ' + (observed.filter(function (o) { return o.id === hp[1].id; })[0].got) + ' ' + (observed.filter(function (o) { return o.id === hp[1].id; })[0].code || ''));
  }
  const defect = cs[1].make();
  lines.push('  the endpoint difference in the W02 pair is: Hinds "' + defect[0].completion_definition + '" against Harris "' + defect[1].completion_definition + '"');
  let headSingle = 'ACCEPT', headSingleCode = null;
  try { v07.checkMeasureV07(fixture(spec, v7v, { ascertainment_class: 'ehr_only' }), spec, v7v); } catch (e) { headSingle = 'REFUSE'; headSingleCode = e.code; }
  lines.push('  a single record carrying ascertainment_class, at 0.7: ' + headSingle + (headSingleCode ? ' at ' + headSingleCode : '') + ' (R27 refuses an own property the clause does not declare); at 0.8 the field is stripped before delegation and checked here');

  // ---- mutants ----
  const mutants = [
    { id: 'N1', mut: { noEndpointParity: true }, expect: 'W02' },
    { id: 'N2', mut: { noCompletionAxisParity: true }, expect: 'W03' },
    { id: 'N3', mut: { noAscertainmentAxisParity: true }, expect: 'W04' },
    { id: 'N4', mut: { noClassParity: true }, expect: 'W05' },
    { id: 'N5', mut: { classAbsentAsWildcard: true }, expect: 'W05' },
    { id: 'N6', mut: { noClassVocabulary: true }, expect: 'W07' },
    { id: 'N7', mut: { noCutDateParity: true }, expect: 'W12' }
  ];
  lines.push('');
  let caughtAll = 0;
  for (const mu of mutants) {
    let firstFail = null;
    for (const c of cs) {
      let got = 'ACCEPT', code = null;
      try { const p = c.make(); checkPairV08(p[0], p[1], spec, v7v, v8, mu.mut); } catch (e) {
        if (!(e && typeof e.code === 'string' && /^R[0-9]+$/.test(e.code))) throw e;
        got = 'REFUSE'; code = e.code;
      }
      const ok = c.expect === got && (c.expect === 'ACCEPT' || c.code === code);
      if (!ok) { firstFail = c.id + ' (' + got + (code ? ' ' + code : '') + ')'; break; }
    }
    const caught = firstFail && firstFail.indexOf(mu.expect) === 0;
    if (caught) caughtAll += 1;
    lines.push(mu.id + ' ' + JSON.stringify(Object.keys(mu.mut)) + ' -> ' + (firstFail ? 'caught at ' + firstFail : 'NOT CAUGHT') + (caught ? ' ok' : ' FAIL expected ' + mu.expect));
  }
  lines.push('mutants: ' + caughtAll + ' of ' + mutants.length + ' caught at their predicted control');

  lines.push('');
  lines.push('RESULT: 0.8 admits a pair only when both records name the same endpoint term, resolve completion_definition and ascertainment_source identically in state and reason, carry the same ascertainment_class or none, and carry the same extract_cut_date; the merged 0.7 gate admits the same pairs except the cut-date pair.');
  lines.push('UNRUN: the repository test suite, lint, typecheck, build and every CI leg; no real county extract was read; the v0.6 clause file was supplied by the caller and its identity is the caller responsibility; no record here is a measurement.');
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = 0;
}

if (require.main === module) {
  run();
} else {
  module.exports = { checkMeasureV08: checkMeasureV08, checkPairV08: checkPairV08, normaliseReason: normaliseReason, namedEndpoints: namedEndpoints, OPTIONAL_FIELDS: OPTIONAL_FIELDS, COMPARED_AXES: COMPARED_AXES };
}
