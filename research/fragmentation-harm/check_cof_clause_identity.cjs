#!/usr/bin/env node
'use strict';
// check_cof_clause_identity.cjs -- revision 0.2.0 (sprint S1591, ledger item M02)
// CHANGE FROM 0.1.0 (AI review, measured, not assumed): 0.1.0 required revision to equal
// "<filename major.minor>.0" exactly, which REFUSES two generations the shipped chain itself
// treats as coherent -- cof-measure-clause.v0.5.json declares revision 0.5.1 and
// cof-measure-clause.v0.6.json declares revision 0.6.1. v0.6's own supersedes text states
// "Revision 0.6.0 is superseded by this file, not deleted", so the filename is a GENERATION
// slot and the revision carries the patch. 0.2.0 therefore compares the revision's
// major.minor to the filename's major.minor and admits any patch level, while clause_id and
// schema_version must still name the filename's generation. The v0.13 defect is unaffected:
// its clause_id and schema_version name 0.12 while its filename and revision name 0.13.
// AI review, authored by the DIS-RPLICE campaign loop. Not qualified human scientific acceptance,
// not clinical acceptance, no patient benefit claimed or measured. No human has adopted this file.
//
// WHY THIS FILE EXISTS. The shipped clause family carries a revision field, a clause_id and a
// schema_version, and none of the shipped validators binds the three to each other.
// validate_cof_fields_v013.cjs (revision 0.14.0-r50, blob d2f67e64) runs 43 controls, 11 binding
// probes and 10 structural probes and still prints RESULT: PASS on a clause whose clause_id and
// schema_version name revision 0.12 while its revision field reads 0.13.0 -- measured, not assumed:
// see the sprint record for the byte hashes and the exit code. This file is the missing leg: it
// refuses a clause whose own identity fields disagree with each other or with its filename.
//
// WHAT IT DOES NOT DO. It does not validate a measure record, a pair, a vocabulary or a rule. It
// reads identity fields only. A green run here says nothing about comparability, nothing about any
// county quantity, and nothing about the pilot primary outcome.
//
// Dependency-free. No network, no clock, no randomness, no environment read, no filesystem write.

const fs = require('fs');
const path = require('path');

const CLAUSE_FILE = /^cof-measure-clause\.v(\d+)\.(\d+)\.json$/;

function isText(v) { return typeof v === 'string' && v.trim().length > 0; }

function clauseFiles(dir) {
  return fs.readdirSync(dir)
    .filter(function (name) { return CLAUSE_FILE.test(name); })
    .sort(function (a, b) {
      const ma = CLAUSE_FILE.exec(a); const mb = CLAUSE_FILE.exec(b);
      return (Number(ma[1]) - Number(mb[1])) || (Number(ma[2]) - Number(mb[2]));
    })
    .map(function (name) { return path.join(dir, name); });
}

function checkOne(file) {
  const name = path.basename(file);
  const m = CLAUSE_FILE.exec(name);
  const major = Number(m[1]);
  const minor = Number(m[2]);
  const version = major + '.' + minor;
  const findings = [];

  let clause;
  try { clause = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { return { file: name, version: version, findings: ['CLAUSE_UNREADABLE: ' + e.message], revision: null, clause_id: null, schema_version: null }; }

  const revision = clause.revision;
  const clauseId = clause.clause_id;
  const schemaVersion = clause.schema_version;

  if (!isText(revision)) findings.push('REVISION_MISSING');
  else {
    // The filename names a generation (major.minor); the revision may carry any patch level.
    // A revision in a different generation, or one that is not three-part, is a mismatch.
    const rm = /^(\d+)\.(\d+)\.(\d+)$/.exec(revision);
    if (!rm) findings.push('REVISION_MALFORMED: revision reads ' + JSON.stringify(revision) + ', expected <major>.<minor>.<patch>');
    else if (rm[1] + '.' + rm[2] !== version) findings.push('REVISION_FILENAME_MISMATCH: filename names generation ' + version + ', revision reads ' + revision);
  }

  if (!isText(clauseId)) findings.push('CLAUSE_ID_MISSING');
  else if (clauseId !== 'v' + version + '-cof-clause') findings.push('CLAUSE_ID_REVISION_MISMATCH: expected v' + version + '-cof-clause, clause_id reads ' + clauseId);

  if (!isText(schemaVersion)) findings.push('SCHEMA_VERSION_MISSING');
  else if (schemaVersion !== version + '-clause') findings.push('SCHEMA_VERSION_REVISION_MISMATCH: expected ' + version + '-clause, schema_version reads ' + schemaVersion);

  const history = clause.revision_history;
  if (!Array.isArray(history) || history.length === 0) findings.push('REVISION_HISTORY_MISSING');
  else {
    const last = history[history.length - 1];
    if (!last || last.revision !== revision) findings.push('REVISION_HISTORY_HEAD_MISMATCH: last history entry reads ' + JSON.stringify(last && last.revision) + ', revision reads ' + JSON.stringify(revision));
    const seen = {};
    for (let i = 0; i < history.length; i += 1) {
      const r = history[i] && history[i].revision;
      if (!isText(r)) { findings.push('REVISION_HISTORY_ENTRY_UNLABELLED at index ' + i); continue; }
      if (Object.prototype.hasOwnProperty.call(seen, r)) findings.push('REVISION_HISTORY_DUPLICATE: ' + r + ' at indexes ' + seen[r] + ' and ' + i);
      else seen[r] = i;
    }
  }

  if (!isText(clause.status)) findings.push('STATUS_MISSING');

  return { file: name, version: version, findings: findings, revision: revision, clause_id: clauseId, schema_version: schemaVersion };
}

function run() {
  const dir = process.argv[2] || __dirname;
  const files = clauseFiles(dir);
  const lines = [];
  lines.push('COF clause identity check, revision 0.2.0 (AI review, not scientific acceptance, not clinical acceptance, no patient benefit claimed)');
  lines.push('directory: ' + dir);
  lines.push('clause files found: ' + files.length);
  lines.push('');
  if (files.length === 0) {
    lines.push('RESULT: FAIL -- no clause file matched cof-measure-clause.v<major>.<minor>.json, so identity is unverified rather than verified');
    process.stdout.write(lines.join('\n') + '\n');
    process.exitCode = 2;
    return;
  }
  let failed = 0;
  for (const file of files) {
    const r = checkOne(file);
    const ok = r.findings.length === 0;
    if (!ok) failed += 1;
    lines.push((ok ? 'ok   ' : 'FAIL ') + r.file + '  revision ' + JSON.stringify(r.revision) + '  clause_id ' + JSON.stringify(r.clause_id) + '  schema_version ' + JSON.stringify(r.schema_version));
    for (const f of r.findings) lines.push('       ' + f);
  }
  lines.push('');
  lines.push('clauses checked: ' + files.length + '; coherent: ' + (files.length - failed) + '; incoherent: ' + failed);
  lines.push('RESULT: ' + (failed === 0 ? 'PASS' : 'FAIL'));
  lines.push('SCOPE: identity fields only. A PASS says the clause names itself consistently; it says nothing about any rule, vocabulary, record, pair, county quantity or the pilot primary outcome.');
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = failed === 0 ? 0 : 1;
}

if (require.main === module) run();

module.exports = { checkOne: checkOne, clauseFiles: clauseFiles, CLAUSE_FILE: CLAUSE_FILE };
