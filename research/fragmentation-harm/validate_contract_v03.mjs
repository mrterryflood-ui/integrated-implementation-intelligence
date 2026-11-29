#!/usr/bin/env node
/**
 * Fail-closed conformance check for comparability-contract.v0.3.json, schema 0.3.
 *
 * AI review, authored by the DIS-RPLICE campaign loop (sprint S971, ledger item M02).
 * Not qualified human scientific acceptance, not clinical acceptance, and no patient
 * benefit is claimed or implied. This file checks internal reproducibility of declared
 * derived fields. It does not validate any clinical, causal or comparative claim.
 *
 * Why this file exists: v0.3 shipped with its only quantitative pilot record, contrast_pp,
 * checked by nothing. A proposal whose derived fields are unchecked is fail-open exactly
 * where the layer is supposed to be fail-closed. This check recomputes every declared
 * derived field from the integer cells the contract names, refuses when a printed value
 * is not reproducible from those cells, and refuses when the illustrative label is absent.
 *
 * Dependency-free. Node 18+. No network.
 *
 *   node validate_contract_v03.mjs              check the shipped contract
 *   node validate_contract_v03.mjs --self-test  prove the check refuses known-bad inputs
 *
 * Exit 0 = every control held. Exit 1 = refused, with named error codes on stderr.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTRACT_PATH = join(HERE, 'comparability-contract.v0.3.json');

const FORMULAS = {
  // (a/b - c/d) * 100 : difference in percentage points between two case proportions
  share_difference_pp: (a, b, c, d) => (a / b - c / d) * 100,
};

const REQUIRED_KEYS = [
  'field', 'illustrative', 'label', 'formula', 'cell_pair', 'inputs',
  'tolerance_pp', 'identified_interval_pp', 'interval_provenance', 'display_consistency', 'declared_by',
];

function parseSegments(path) {
  const parts = [];
  for (const seg of String(path).split('.')) {
    const m = seg.match(/^([A-Za-z0-9_]+)\[(\d+)\]$/);
    if (m) { parts.push(m[1], Number(m[2])); } else { parts.push(seg); }
  }
  return parts;
}

function walk(obj, parts) {
  let cur = obj;
  for (const part of parts) {
    if (cur === null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, part)) {
      return { ok: false };
    }
    cur = cur[part];
  }
  return { ok: true, value: cur };
}

function resolve(root, derivation, path) {
  const parts = parseSegments(path);
  const fromRoot = walk(root, parts);
  if (fromRoot.ok) return fromRoot;
  return walk(derivation, parts);
}

function roundTo(value, decimals) {
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

/**
 * Returns an array of {code, detail}. Empty array means every control held.
 */
export function validate(doc) {
  const errors = [];
  const refuse = (code, detail) => errors.push({ code, detail });

  if (!doc || typeof doc !== 'object') { refuse('E01', 'contract is not a JSON object'); return errors; }
  if (doc.schema_version !== '0.3') refuse('E01', 'schema_version is ' + JSON.stringify(doc.schema_version) + ', expected "0.3"');

  const records = Array.isArray(doc.records) ? doc.records : [];
  if (records.length === 0) { refuse('E02', 'no records[] to check'); return errors; }

  records.forEach((record, ri) => {
    const derivations = record && record.illustrative_derivations;
    if (!Array.isArray(derivations) || derivations.length === 0) {
      refuse('E02', 'records[' + ri + '].illustrative_derivations is absent or empty: every derived field must be declared before it may be printed');
      return;
    }
    derivations.forEach((d, di) => {
      const at = 'records[' + ri + '].illustrative_derivations[' + di + ']';
      for (const key of REQUIRED_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(d, key)) refuse('E03', at + ' is missing required key ' + key);
      }
      if (d.illustrative !== true) refuse('E04', at + '.illustrative must be exactly true, found ' + JSON.stringify(d.illustrative));
      if (typeof d.label !== 'string' || d.label.trim() === '') {
        refuse('E05', at + '.label is missing or empty');
      } else if (!/ILLUSTRATIVE/.test(d.label)) {
        refuse('E05', at + '.label does not carry the ILLUSTRATIVE marker the proposal requires');
      }
      if (typeof d.formula !== 'string' || !Object.prototype.hasOwnProperty.call(FORMULAS, d.formula)) {
        refuse('E06', at + '.formula is not a known formula id: ' + JSON.stringify(d.formula));
      }
      if (typeof d.interval_provenance !== 'string' || d.interval_provenance.trim().length < 40) {
        refuse('E15', at + '.interval_provenance is missing or too short to state what the interval is and is not');
      }
      if (typeof d.declared_by !== 'string' || d.declared_by.trim() === '') {
        refuse('E16', at + '.declared_by is missing');
      }

      // interval shape
      const iv = d.identified_interval_pp;
      let intervalOk = false;
      if (!Array.isArray(iv) || iv.length !== 2 || !iv.every((x) => typeof x === 'number' && Number.isFinite(x))) {
        refuse('E13', at + '.identified_interval_pp is not a pair of finite numbers');
      } else if (iv[0] > iv[1]) {
        refuse('E13', at + '.identified_interval_pp is reversed: ' + iv[0] + ' > ' + iv[1]);
      } else {
        intervalOk = true;
      }

      // inputs
      const names = Object.keys(d.inputs || {}).sort();
      const values = {};
      let inputsOk = true;
      for (const name of names) {
        const found = resolve(doc, d, d.inputs[name]);
        if (!found.ok) { refuse('E07', at + '.inputs.' + name + ' does not resolve: ' + JSON.stringify(d.inputs[name])); inputsOk = false; continue; }
        if (typeof found.value !== 'number' || !Number.isFinite(found.value)) {
          refuse('E08', at + '.inputs.' + name + ' is not a finite number'); inputsOk = false; continue;
        }
        values[name] = found.value;
      }
      if (inputsOk) {
        for (const name of ['a', 'b', 'c', 'd']) {
          if (!(name in values)) { refuse('E07', at + '.inputs is missing ' + name); inputsOk = false; }
        }
      }
      if (inputsOk) {
        for (const name of ['a', 'b', 'c', 'd']) {
          if (!Number.isInteger(values[name])) { refuse('E09', at + '.inputs.' + name + ' must be an integer count, found ' + values[name]); inputsOk = false; }
        }
      }
      if (inputsOk) {
        for (const name of ['b', 'd']) {
          if (values[name] <= 0) { refuse('E10', at + '.inputs.' + name + ' must be a positive denominator, found ' + values[name]); inputsOk = false; }
        }
      }

      // recompute the declared field from the cells it names
      let recomputed = null;
      if (inputsOk && typeof d.formula === 'string' && Object.prototype.hasOwnProperty.call(FORMULAS, d.formula)) {
        recomputed = FORMULAS[d.formula](values.a, values.b, values.c, values.d);
        const printed = resolve(doc, d, 'records[' + ri + '].' + d.field);
        const tol = typeof d.tolerance_pp === 'number' && Number.isFinite(d.tolerance_pp) ? d.tolerance_pp : 0;
        if (!printed.ok || typeof printed.value !== 'number' || !Number.isFinite(printed.value)) {
          refuse('E11', at + ' names field ' + JSON.stringify(d.field) + ' which is absent or not a finite number on records[' + ri + ']');
        } else if (Math.abs(printed.value - recomputed) > tol) {
          refuse('E11', 'records[' + ri + '].' + d.field + ' = ' + printed.value + ' is not reproducible from ' + at + ' cells: recomputed ' + recomputed + ' (|delta| ' + Math.abs(printed.value - recomputed) + ' > tolerance ' + tol + ')');
        } else if (intervalOk && (printed.value < iv[0] || printed.value > iv[1])) {
          refuse('E12', 'records[' + ri + '].' + d.field + ' = ' + printed.value + ' lies outside its own identified interval [' + iv[0] + ', ' + iv[1] + ']');
        }
      }

      // display consistency: a printed one-decimal percent must round from the same cells
      if (Array.isArray(d.display_consistency)) {
        for (const dc of d.display_consistency) {
          if (!dc || typeof dc.path !== 'string') { refuse('E14', at + '.display_consistency entry has no path'); continue; }
          const cell = resolve(doc, d, dc.source);
          const printedPct = resolve(doc, d, dc.path);
          if (!cell.ok || !printedPct.ok) { refuse('E14', at + '.display_consistency cannot resolve ' + JSON.stringify(dc.path) + ' or ' + JSON.stringify(dc.source)); continue; }
          const { late, denominator } = cell.value || {};
          if (!Number.isInteger(late) || !Number.isInteger(denominator) || denominator <= 0) { refuse('E14', at + '.display_consistency source ' + dc.source + ' lacks integer late/denominator'); continue; }
          const decimals = Number.isInteger(dc.decimals) ? dc.decimals : 1;
          const expected = roundTo((late / denominator) * 100, decimals);
          if (typeof printedPct.value !== 'number' || roundTo(printedPct.value, decimals) !== expected) {
            refuse('E14', dc.path + ' prints ' + printedPct.value + ' but ' + late + '/' + denominator + ' rounds to ' + expected + ' at ' + decimals + ' dp');
          }
        }
      }
    });
  });

  return errors;
}

function report(errors, label) {
  if (errors.length === 0) {
    process.stdout.write('PASS ' + label + ': every declared derived field is reproducible from the cells it names, carries the ILLUSTRATIVE label, and lies inside its own identified interval.\n');
    process.stdout.write('NOT A CLINICAL, CAUSAL OR COMPARATIVE VALIDATION. Internal reproducibility only. AI review, unverified by human.\n');
    return 0;
  }
  process.stdout.write('REFUSED ' + label + ' with ' + errors.length + ' finding(s):\n');
  for (const e of errors) process.stdout.write('  ' + e.code + ' ' + e.detail + '\n');
  return 1;
}

function selfTest() {
  const base = JSON.parse(readFileSync(CONTRACT_PATH, 'utf8'));
  const clone = () => JSON.parse(JSON.stringify(base));
  const deriv = (doc) => doc.records[0].illustrative_derivations[0];

  const cases = [];
  cases.push(['C01 shipped contract as amended passes', () => clone(), null]);
  cases.push(['C02 refusal when the declaration is absent (the shipped v0.3 before this change)', () => { const d = clone(); delete d.records[0].illustrative_derivations; return d; }, 'E02']);
  cases.push(['C03 refusal when illustrative is false', () => { const d = clone(); deriv(d).illustrative = false; return d; }, 'E04']);
  cases.push(['C04 refusal when the label loses its marker', () => { const d = clone(); deriv(d).label = 'a reconstruction'; return d; }, 'E05']);
  cases.push(['C05 refusal on an unknown formula id', () => { const d = clone(); deriv(d).formula = 'mean_difference_pp'; return d; }, 'E06']);
  cases.push(['C06 refusal when the printed contrast is not reproducible from the cells', () => { const d = clone(); deriv(d).cell_pair.hinds.late = 376; return d; }, 'E11']);
  cases.push(['C07 refusal when the printed contrast leaves its own interval', () => { const d = clone(); deriv(d).identified_interval_pp = [0.30, 0.40]; return d; }, 'E12']);
  cases.push(['C08 refusal when a printed percent does not round from the cells', () => { const d = clone(); d.records[0].cells.hinds.percent_late = 63.6; return d; }, 'E14']);
  cases.push(['C09 refusal on a non-integer count', () => { const d = clone(); deriv(d).cell_pair.hinds.denominator = 589.5; return d; }, 'E09']);
  cases.push(['C10 refusal when the provenance sentence is removed', () => { const d = clone(); delete deriv(d).interval_provenance; return d; }, 'E03']);
  cases.push(['C11 refusal when the interval is reversed', () => { const d = clone(); deriv(d).identified_interval_pp = [0.377787, 0.202565]; return d; }, 'E13']);
  cases.push(['C12 refusal when an input path does not resolve', () => { const d = clone(); deriv(d).inputs.a = 'cell_pair.hinds.absent_field'; return d; }, 'E07']);

  let failed = 0;
  for (const [name, build, expected] of cases) {
    let doc;
    try { doc = build(); } catch (err) { process.stdout.write('SELFTEST FAIL ' + name + ': fixture build threw ' + err.message + '\n'); failed += 1; continue; }
    const errors = validate(doc);
    const codes = errors.map((e) => e.code);
    if (expected === null) {
      if (errors.length !== 0) { process.stdout.write('SELFTEST FAIL ' + name + ': expected no findings, got ' + codes.join(',') + '\n'); failed += 1; }
      else process.stdout.write('SELFTEST OK ' + name + '\n');
    } else if (!codes.includes(expected)) {
      process.stdout.write('SELFTEST FAIL ' + name + ': expected ' + expected + ', got [' + codes.join(',') + ']\n'); failed += 1;
    } else {
      process.stdout.write('SELFTEST OK ' + name + ': refused ' + expected + '\n');
    }
  }
  process.stdout.write('SELFTEST ' + (failed === 0 ? 'PASS' : 'FAIL') + ': ' + (cases.length - failed) + ' of ' + cases.length + ' controls held.\n');
  return failed === 0 ? 0 : 1;
}

function main(argv) {
  if (argv.includes('--self-test')) return selfTest();
  const unknown = argv.filter((a) => a !== '--self-test');
  if (unknown.length > 0) { process.stderr.write('REFUSED: unknown argument(s) ' + unknown.join(' ') + '\n'); return 2; }
  let doc;
  try { doc = JSON.parse(readFileSync(CONTRACT_PATH, 'utf8')); }
  catch (err) { process.stderr.write('REFUSED: cannot read or parse ' + CONTRACT_PATH + ': ' + err.message + '\n'); return 1; }
  return report(validate(doc), 'comparability-contract.v0.3.json');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main(process.argv.slice(2)));
}
