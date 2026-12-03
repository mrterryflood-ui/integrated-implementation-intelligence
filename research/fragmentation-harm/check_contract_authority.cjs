#!/usr/bin/env node
'use strict';
// check_contract_authority.cjs
// Deterministic, offline authority check for research/fragmentation-harm.
// AI review, unverified by human - not scientific acceptance, not clinical
// acceptance, no patient benefit claimed or measured.
// Exit 0 only when every check passes. Exit 1 names each failed check.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const POINTER = path.join(ROOT, 'contract-authority.json');
const PILOT = path.join(ROOT, 'pilot_demo.py');
const OUTCOME = 'follow_up_completion_after_abnormal_test';
const PLACEHOLDERS = ['', 'unassigned', 'tbd', 'todo', 'none', 'null', 'ai', 'ai review', 'placeholder'];

const results = [];
function check(code, ok, required, observed) {
  results.push({ code: code, ok: Boolean(ok), required: required, observed: observed });
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function isDigest(v) { return typeof v === 'string' && /^[0-9a-f]{64}$/.test(v); }
// Pointer paths are repo-relative; the checker lives in the directory they name.
// Resolve the repo-relative path when it exists, otherwise the basename here.
function resolveTarget(p) {
  const direct = path.resolve(ROOT, p);
  if (fs.existsSync(direct)) return direct;
  return path.join(ROOT, path.basename(p));
}
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function dims(doc) {
  let list = [];
  if (Array.isArray(doc.required_dimensions)) list = doc.required_dimensions;
  else if (Array.isArray(doc.dimensions)) list = doc.dimensions;
  else if (doc.required_dimensions && typeof doc.required_dimensions === 'object') list = Object.keys(doc.required_dimensions);
  return list.map(function (d) {
    if (typeof d === 'string') return d;
    if (d && typeof d === 'object') return d.name || d.dimension || d.id || '';
    return '';
  });
}

let pointer = null;
try { pointer = readJson(POINTER); check('C01', true, 'pointer file exists and parses', POINTER); }
catch (e) { check('C01', false, 'pointer file exists and parses', String(e && e.message)); }

if (pointer) {
  check('C02', pointer.status === 'RESOLVED', "status is 'RESOLVED'", String(pointer.status));

  const ca = pointer.construct_authority || {};
  let caPath = null;
  if (typeof ca.path === 'string' && ca.path.trim()) {
    caPath = resolveTarget(ca.path);
    try {
      const buf = fs.readFileSync(caPath);
      const computed = sha256(buf);
      const ok = isDigest(ca.contract_sha256) && computed === ca.contract_sha256 && (typeof ca.bytes !== 'number' || buf.length === ca.bytes);
      check('C03', ok, 'construct authority resolves and sha256 matches its bytes', { path: ca.path, bytes: buf.length, declared_sha256: ca.contract_sha256, computed_sha256: computed });
    } catch (e) { check('C03', false, 'construct authority resolves and sha256 matches its bytes', String(e && e.message)); }
  } else { check('C03', false, 'construct authority resolves and sha256 matches its bytes', 'construct_authority.path is not set'); }

  const adopter = pointer.accountable_human_adopter;
  const stamp = pointer.adoption_timestamp;
  const adopterOk = typeof adopter === 'string' && PLACEHOLDERS.indexOf(adopter.trim().toLowerCase()) === -1 && !/^ai\b/i.test(adopter.trim());
  const stampOk = typeof stamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(stamp);
  check('C04', adopterOk && stampOk, 'named human adopter plus ISO-8601 adoption timestamp', { adopter: adopter, adoption_timestamp: stamp });

  const pi = pointer.primary_outcome_instrument || {};
  if (typeof pi.path === 'string' && pi.path.trim()) {
    try {
      const buf = fs.readFileSync(resolveTarget(pi.path));
      const computed = sha256(buf);
      const ok = isDigest(pi.contract_sha256) && computed === pi.contract_sha256;
      check('C05', ok, 'primary outcome instrument resolves and sha256 matches its bytes', { path: pi.path, declared_sha256: pi.contract_sha256, computed_sha256: computed });
      let names = [];
      try { names = dims(JSON.parse(buf.toString('utf8'))); } catch (e) { names = []; }
      check('C06', names.indexOf(OUTCOME) !== -1, 'instrument declares ' + OUTCOME + ' as a required dimension', names.slice(0, 40));
    } catch (e) {
      check('C05', false, 'primary outcome instrument resolves and sha256 matches its bytes', String(e && e.message));
      check('C06', false, 'instrument declares ' + OUTCOME + ' as a required dimension', 'instrument unreadable');
    }
  } else {
    check('C05', false, 'primary outcome instrument resolves and sha256 matches its bytes', 'primary_outcome_instrument.path is not set');
    check('C06', false, 'instrument declares ' + OUTCOME + ' as a required dimension', 'primary_outcome_instrument.path is not set');
  }

  let pilotText = '';
  try { pilotText = fs.readFileSync(PILOT, 'utf8'); } catch (e) { pilotText = ''; }
  const found = pilotText.match(/[A-Za-z0-9._-]*comparability-contract[A-Za-z0-9._-]*\.json/g) || [];
  const literals = found.filter(function (v, i) { return found.indexOf(v) === i; });
  const target = typeof ca.path === 'string' && ca.path.trim() ? path.basename(ca.path) : null;
  check('C07', target !== null && literals.length === 1 && literals[0] === target, 'pilot_demo.py reads exactly the pointer target and hardcodes no other contract', { pointer_target: target, pilot_literals: literals });

  if (caPath) {
    try {
      const doc = readJson(caPath);
      const recs = Array.isArray(doc.records) ? doc.records : [];
      const offenders = recs.filter(function (r) {
        return typeof r.reason === 'string' && /independently reproduced/i.test(r.reason) && !isDigest(r.source_sha256);
      }).map(function (r) { return r.comparison_id || '(no comparison_id)'; });
      check('C08', offenders.length === 0, 'no record asserts independent reproduction without a 64-hex source_sha256', { records: recs.length, offenders: offenders });
    } catch (e) { check('C08', false, 'no record asserts independent reproduction without a 64-hex source_sha256', String(e && e.message)); }
  } else { check('C08', false, 'no record asserts independent reproduction without a 64-hex source_sha256', 'no construct authority to inspect'); }
}

const failed = results.filter(function (r) { return !r.ok; });
const report = {
  tool: 'check_contract_authority.cjs',
  label: 'AI review, unverified by human - not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured',
  pointer: POINTER,
  checks: results,
  failed: failed.length,
  verdict: failed.length === 0 ? 'PASS' : 'FAIL'
};
if (process.argv.indexOf('--json') !== -1) {
  console.log(JSON.stringify(report, null, 2));
} else {
  results.forEach(function (r) { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.code + ' ' + r.required); });
  console.log(report.verdict + ' - ' + failed.length + ' of ' + results.length + ' checks failed');
}
process.exit(failed.length === 0 ? 0 : 1);
