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

// The newest clause must exercise the actual base and supplementary validators
// together. The legacy base is projected to its declared subset, not handed
// unfamiliar fields or invented counts. The licensed national specification is
// not established by these draft clause mechanics.
function compositeRefuse(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
function checkCompositeV013(clause, record, base, supplement) {
  const names = clause.required_fields.map(f => f.name);
  const transport = clause.transport_fields.fields.map(f => f.name);
  const baseNames = Object.keys(base.FIELD_CHECKERS);
  const baseTransport = Object.keys(base.TRANSPORT_CHECKERS);
  const supplementalNames = Object.keys(supplement.FIELD_CHECKERS);
  const sameSet = (a, b) => a.length === b.length && new Set(a).size === a.length && new Set(b).size === b.length && a.every(n => b.includes(n));
  if (!sameSet(names, baseNames.concat(supplementalNames)) ||
      !sameSet(transport, baseTransport.concat('ascertainment_class'))) {
    compositeRefuse('COF_COMPOSITE_UNBOUND_FIELD', 'The latest declaration does not match the implemented base, supplement and transport checker sets.');
  }
  if (!record || typeof record !== 'object' || Array.isArray(record)) compositeRefuse('R16','Expected a measure record.');
  if (Object.keys(record).some(n => !names.includes(n) && !transport.includes(n))) compositeRefuse('R27','The record has an undeclared field.');
  if (names.some(n => !Object.prototype.hasOwnProperty.call(record,n))) compositeRefuse('R16','The record omits a required declared field.');
  const supplementalSpec = supplement.compileClause(clause);
  supplement.checkStructuralCompleteness(supplementalSpec);
  if (record.numerator_state !== 'VALUED' || record.denominator_state !== 'VALUED') {
    // The old base and the exclusion-arithmetic gate require observed counts.
    // Do not replace a missing count with zero to make the old validator pass.
    compositeRefuse('COF_COMPOSITE_COUNT_STATE_WITHHELD','This composite valued-record gate cannot establish a rate from unresolved counts.');
  }
  const spec = base.compileClause(clause);
  const projectedSpec = {...spec,requiredFields:spec.requiredFields.filter(n=>baseNames.includes(n)),transportFields:spec.transportFields.filter(n=>baseTransport.includes(n))};
  base.checkStructuralCompleteness(projectedSpec);
  const projection = Object.fromEntries(Object.entries(record).filter(([n])=>baseNames.includes(n)||baseTransport.includes(n)));
  base.checkMeasure(projection, projectedSpec);
  supplement.checkRecord(record, supplementalSpec);
  if (Object.prototype.hasOwnProperty.call(record,'ascertainment_class') &&
      !clause.vocabularies.ascertainment_classes.some(x=>x.id===record.ascertainment_class)) compositeRefuse('R35','Unknown ascertainment class.');
  if (supplementalSpec.invasiveness[record.index_test] !== record.index_test_invasiveness) compositeRefuse('COF_INDEX_CLASS_MISMATCH','The declared index-test class disagrees with the clause mapping.');
  if (record.construct_relation === 'national_measure') {
    // The draft clause's falsification note identifies a 45–75 national age
    // scope, but the licensed full specification and complete exclusion
    // contract have not been established. Even a matching fixture is withheld.
    if (record.age_band !== '45-75') compositeRefuse('COF_NATIONAL_AGE_SCOPE_MISMATCH','The record does not match the draft national age scope.');
    compositeRefuse('COF_NATIONAL_SPEC_NOT_VERIFIED','National measure identity is withheld pending a verified complete specification and exclusion contract.');
  }
  return {state:'VALUED_RECORD_MECHANICS_PASSED',nationalConformance:false};
}

function runCompositeV013(dir, newest, validator) {
  if (newest.minor !== 13) compositeRefuse('COF_COMPOSITE_VERSION_UNBOUND','No reviewed composite binding for the newest clause revision.');
  const clause=JSON.parse(fs.readFileSync(newest.path,'utf8'));
  const base=require(path.resolve(dir,'validate_cof_measure_v06.cjs'));
  const supplement=require(path.resolve(validator));
  const spec=supplement.compileClause(clause);
  const fixture=(national=false)=>{
    const record=supplement.syntheticFixture(spec,national?{national:true,variant:'cof_e_full_2027_draft'}:{});
    record.ordered_not_completed_clause='A test ordered is '+clause.vocabularies.ordered_not_completed_phrase+'; only a completed examination counts.';
    if(national)record.age_band='45-75';
    return record;
  };
  const cases=[
    ['COMPOSITE01',null,()=>fixture()],
    ['COMPOSITE02','R24',()=>({...fixture(),age_band:'0-200'})],
    ['COMPOSITE03','R17',()=>({...fixture(),numerator_completed:999999})],
    ['COMPOSITE04','R22',()=>({...fixture(),instrument_locator:''})],
    ['COMPOSITE05','R27',()=>({...fixture(),undeclared_field:true})],
    ['COMPOSITE06','COF_NATIONAL_AGE_SCOPE_MISMATCH',()=>({...fixture(true),age_band:'50-75'})],
    ['COMPOSITE07','COF_NATIONAL_SPEC_NOT_VERIFIED',()=>fixture(true)],
    ['COMPOSITE08','R35',()=>({...fixture(),ascertainment_class:'not_declared'})],
    ['COMPOSITE09','COF_COMPOSITE_COUNT_STATE_WITHHELD',()=>({...fixture(),numerator_state:'UNKNOWN',numerator_completed:null})],
    ['COMPOSITE10','COF_INDEX_CLASS_MISMATCH',()=>({...fixture(),index_test_invasiveness:'structural_endoscopy'})],
    ['COMPOSITE11','COF_COMPOSITE_UNBOUND_FIELD',()=>fixture(),{...clause,required_fields:[...clause.required_fields,{name:'unimplemented_field'}]}],
    ['COMPOSITE12','COF_NATIONAL_SPEC_NOT_VERIFIED',()=>{const m=fixture(true);m.exclusion_variant='none';m.exclusion_counts=Object.fromEntries(Object.keys(m.exclusion_counts).map(k=>[k,{applied:false,count:0}]));m.denominator_before_exclusions=m.denominator_eligible;return m;}]
  ];
  let failures=0;
  for(const [id,expected,make,alternate] of cases){
    let actual=null;
    try { const result=checkCompositeV013(alternate||clause,make(),base,supplement);if(result.state!=='VALUED_RECORD_MECHANICS_PASSED'||result.nationalConformance!==false)actual='INVALID_ACCEPTANCE_STATE'; }
    catch(error){actual=error.code||'UNCLASSIFIED_VALIDATION_FAILURE';}
    const ok=actual===expected;
    if(!ok)failures++;
    process.stdout.write(id+' '+(ok?'PASS':'FAIL')+' expected '+(expected||'VALUED_RECORD_MECHANICS_PASSED')+' observed '+(actual||'VALUED_RECORD_MECHANICS_PASSED')+'\n');
  }
  process.stdout.write('Composite controls: '+(cases.length-failures)+'/'+cases.length+'; national conformance NOT VERIFIED; no observed patient/count evidence.\n');
  return failures?9:0;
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
  let compositeStatus;
  try { compositeStatus=runCompositeV013(dir,newest,validator); } catch(error) { compositeStatus=9;process.stdout.write('COMPOSITE FAIL: '+(error.code||'UNCLASSIFIED_VALIDATION_FAILURE')+' '+error.message+'\n'); }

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
  tail.push('newest composite base + supplement exit: '+compositeStatus+' (national conformance remains withheld)');
  const failed = newestStatus !== 0 || compositeStatus !== 0 || chainStatus !== 0;
  tail.push('RESULT: ' + (failed ? 'FAIL' : 'PASS'));
  tail.push('SCOPE: field and measure gate mechanics only. No county quantity, no comparability conclusion, and the pilot primary outcome -- completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test at Hinds 28049 and Harris 48201 -- is not measured here.');
  process.stdout.write(tail.join('\n') + '\n');
  process.exitCode = failed ? (newestStatus || compositeStatus || chainStatus || 9) : 0;
}

if (require.main === module) runChain();

module.exports = { clauseFiles: clauseFiles, fieldsValidatorFor: fieldsValidatorFor, CLAUSE_FILE: CLAUSE_FILE, checkCompositeV013: checkCompositeV013 };
