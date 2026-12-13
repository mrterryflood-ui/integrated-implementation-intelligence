#!/usr/bin/env node
'use strict';
// run_cof_clause_chain.cjs -- revision 0.1.0 (sprint S1529, ledger item M02)
// AI review, authored by the DIS-RPLICE campaign loop. Not qualified human scientific acceptance,
// not clinical acceptance, no patient benefit claimed or measured. No human has adopted this file.
//
// WHY THIS FILE EXISTS. The measure-gate chain shipped in this directory ends at revision 0.8.1:
// validate_cof_measure_v08.cjs requires ./validate_cof_measure_v07.cjs, which requires
// ./validate_cof_measure_v06.cjs, and run() takes three clause paths -- the v0.6, v0.7 and v0.8
// clauses -- with self-test D4 requiring every 0.7 vocabulary to survive byte-equal in the 0.8
// clause. That chain therefore validates the 0.8 generation only. The shipped clause is
// cof-measure-clause.v0.13.json, and a CI leg that runs only the 0.6/0.7/0.8 chain can be green
// while the shipped clause is never read by any validator -- which is the failure mode the M02
// closure test names. This runner binds the newest clause to the validator that matches it, and
// refuses rather than reporting green when no such validator exists.
//
// WHAT IT DOES NOT DO. It does not author, relax or reimplement any rule. It does not decide
// comparability, does not read a county quantity, and does not measure the pilot primary outcome.
//
// Dependency-free beyond node's own child_process. No network, no clock, no randomness, no
// filesystem write.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const CLAUSE_FILE = /^cof-measure-clause\.v(\d+)\.(\d+)\.json$/;
const FIELDS_VALIDATOR = /^validate_cof_fields_v0*(\d+)\.cjs$/;
const MEASURE_CHAIN = 'validate_cof_measure_v08.cjs';

function clauseFiles(dir) {
  return fs.readdirSync(dir)
    .filter(function (name) { return CLAUSE_FILE.test(name); })
    .sort(function (a, b) {
      const ma = CLAUSE_FILE.exec(a); const mb = CLAUSE_FILE.exec(b);
      return (Number(ma[1]) - Number(mb[1])) || (Number(ma[2]) - Number(mb[2]));
    })
    .map(function (name) { return { name: name, minor: Number(CLAUSE_FILE.exec(name)[2]), path: path.join(dir, name) }; });
}

function fieldsValidatorFor(dir, minor) {
  const candidates = fs.readdirSync(dir).filter(function (name) {
    const m = FIELDS_VALIDATOR.exec(name);
    return m !== null && Number(m[1]) === minor;
  });
  return candidates.length === 0 ? null : path.join(dir, candidates[0]);
}

function clauseAt(dir, minor) {
  const name = 'cof-measure-clause.v0.' + minor + '.json';
  const p = path.join(dir, name);
  return fs.existsSync(p) ? p : null;
}

function run(file, args) {
  const r = spawnSync(process.execPath, [file].concat(args), { stdio: 'inherit' });
  return typeof r.status === 'number' ? r.status : 70;
}

function runChain() {
  const dir = process.argv[2] || __dirname;
  const lines = [];
  lines.push('COF clause chain, revision 0.1.0 (AI review, not scientific acceptance, not clinical acceptance, no patient benefit claimed)');
  lines.push('directory: ' + dir);
  const files = clauseFiles(dir);
  if (files.length === 0) {
    lines.push('RESULT: FAIL -- no clause file matched cof-measure-clause.v<major>.<minor>.json');
    process.stdout.write(lines.join('\n') + '\n');
    process.exitCode = 2;
    return;
  }
  const newest = files[files.length - 1];
  lines.push('newest clause: ' + newest.name);
  const validator = fieldsValidatorFor(dir, newest.minor);
  if (!validator) {
    lines.push('UNCOVERED REVISION: no validate_cof_fields_v*' + newest.minor + '.cjs is present for clause ' + newest.name + ', so the shipped clause is not read by any field validator');
    lines.push('RESULT: FAIL -- a green run here would be a green check on a clause no validator read');
    process.stdout.write(lines.join('\n') + '\n');
    process.exitCode = 4;
    return;
  }
  lines.push('bound validator: ' + path.basename(validator));
  lines.push('');
  process.stdout.write(lines.join('\n') + '\n');

  const newestStatus = run(validator, [newest.path]);

  const lines2 = [''];
  lines2.push('-- 0.8 generation leg (covers the 0.8 generation only, never the newest clause) --');
  const v6 = clauseAt(dir, 6); const v7 = clauseAt(dir, 7); const v8 = clauseAt(dir, 8);
  const chain = path.join(dir, MEASURE_CHAIN);
  let chainStatus = null;
  if (v6 && v7 && v8 && fs.existsSync(chain)) {
    process.stdout.write(lines2.join('\n') + '\n');
    chainStatus = run(chain, [v6, v7, v8]);
  } else {
    const missing = [];
    if (!v6) missing.push('cof-measure-clause.v0.6.json');
    if (!v7) missing.push('cof-measure-clause.v0.7.json');
    if (!v8) missing.push('cof-measure-clause.v0.8.json');
    if (!fs.existsSync(chain)) missing.push(MEASURE_CHAIN);
    lines2.push('SKIPPED: missing ' + missing.join(', ') + ' -- recorded as unrun, not as passed');
    process.stdout.write(lines2.join('\n') + '\n');
  }

  const tail = [''];
  tail.push('newest-clause leg exit: ' + newestStatus + ' (' + path.basename(validator) + ' on ' + newest.name + ')');
  tail.push('0.8 generation leg exit: ' + (chainStatus === null ? 'UNRUN' : chainStatus));
  const failed = newestStatus !== 0 || (chainStatus !== null && chainStatus !== 0);
  tail.push('RESULT: ' + (failed ? 'FAIL' : 'PASS'));
  tail.push('SCOPE: field and measure gate mechanics only. No county quantity, no comparability conclusion, and the pilot primary outcome -- completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test at Hinds 28049 and Harris 48201 -- is not measured here.');
  process.stdout.write(tail.join('\n') + '\n');
  process.exitCode = failed ? (newestStatus !== 0 ? newestStatus : chainStatus) : 0;
}

if (require.main === module) runChain();

module.exports = { clauseFiles: clauseFiles, fieldsValidatorFor: fieldsValidatorFor, CLAUSE_FILE: CLAUSE_FILE };
