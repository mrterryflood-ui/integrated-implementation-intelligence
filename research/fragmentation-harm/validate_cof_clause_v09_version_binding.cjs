// validate_cof_clause_v09_false_zero.cjs
// AI review, authored by the DIS-RPLICE campaign loop (sprint S1305, ledger item M02).
// Not qualified human scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.
// Dependency-free. No network, no imports beyond node's own fs for the CLI footer.
// Usage: node validate_cof_clause_v09_false_zero.cjs <cof-measure-clause.v0.8.json> <cof-measure-clause.v0.9.json>
// Exit 0 when every control passes and every mutant is refused; exit 1 otherwise.
// The gate reports code SETS, so a rule that duplicates another is visible rather than hidden.
'use strict';
// S1380 fix (AI review, unverified by human): baseRecord reads the v0.8 clause through the
// module-level name v08, which was never declared in this file. Executed as a process at
// main (blob ef84b6d7), the gate therefore aborted with "ReferenceError: v08 is not defined"
// at baseRecord line 152, exit 1, before a single control or mutant ran. v08 is declared here
// and bound to the first clause argument inside runGate. No rule, control, mutant, fixture or
// expected code is altered by this change.
var v08 = null;
// S1391 patch (AI review, unverified by human): the gate read C.clause_version, a key neither
// shipped clause carries; both carry schema_version. isV9 was therefore false for the v0.9
// clause and refusal codes R37-R41 never fired. clauseVersion() resolves either key, so a
// clause written in the older shape keeps working and a clause carrying neither is visible.
function clauseVersion(C){
  if (!C || typeof C !== 'object') return null;
  if (typeof C.schema_version === 'string') return C.schema_version;
  if (typeof C.clause_version === 'string') return C.clause_version;
  return null;
}
function countStates(){ return ["VALUED","PARTIAL","UNKNOWN","ABSENT"]; }

function isoDays(s){ if (typeof s!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return null; var t=Date.parse(s+"T00:00:00Z"); return isNaN(t)?null:Math.round(t/86400000); }

function normReason(s){ return String(s).toLowerCase().replace(/\s+/g," ").trim().replace(/\.$/,""); }

function endpointTerms(def,terms){ var d=String(def).toLowerCase(),o=[]; for(var i=0;i<terms.length;i++) if(d.indexOf(terms[i])>=0) o.push(terms[i]); o.sort(); return o; }

function addCode(c,c2){ if(c.indexOf(c2)<0) c.push(c2); }

function axisOf(m,id){ var r=((m&&m.axis_resolution)||[]).filter(function(z){return z&&z.axis===id;})[0]; return r?{state:r.state,reason:r.reason}:null; }

function sharePrinted(m){
  if(!m||m.numerator_state!=='VALUED'||m.denominator_state!=='VALUED') return null;
  if(!Number.isInteger(m.numerator_completed)||!Number.isInteger(m.denominator_eligible)||m.denominator_eligible<=0) return null;
  return m.numerator_completed/m.denominator_eligible;
}

function checkSingle(m,C){
  var codes=[];
  if(typeof m!=='object'||m===null||Array.isArray(m)){ addCode(codes,'R16'); return codes; }
  var required=C.required_fields.map(function(f){return f.name;});
  var allowed=required.concat(C.optional_fields||[]);
  var missing=required.filter(function(n){return !(n in m);});
  if(missing.length) addCode(codes,'R16');
  Object.keys(m).forEach(function(k){ if(allowed.indexOf(k)<0) addCode(codes,'R27'); });
  if(missing.length) return codes;
  var v=C.vocabularies, isV9=(clauseVersion(C)==='0.9-clause');
  var n=m.numerator_completed,d=m.denominator_eligible,ns=m.numerator_state,ds=m.denominator_state;
  var ascAxis=axisOf(m,'ascertainment_source'), denAxis=axisOf(m,'eligible_denominator');
  if(!isV9){
    if(!Number.isInteger(n)||!Number.isInteger(d)||d<0||(Number.isInteger(n)&&Number.isInteger(d)&&n>d)) addCode(codes,'R17');
  } else {
    if(countStates().indexOf(ns)<0||countStates().indexOf(ds)<0) addCode(codes,'R37');
    if(ns!=='VALUED'&&n!==null&&n!==undefined) addCode(codes,'R37');
    if(ns==='VALUED'&&(!ascAxis||ascAxis.state!=='VALUED')) addCode(codes,'R37');
    if(ds!=='VALUED'&&d!==null&&d!==undefined) addCode(codes,'R39');
    if(ds==='VALUED'&&(!denAxis||denAxis.state!=='VALUED')) addCode(codes,'R39');
    if(ns==='VALUED'&&(n===null||n===undefined)) addCode(codes,'R38');
    if(ds==='VALUED'&&(d===null||d===undefined)) addCode(codes,'R38');
    if(ns==='VALUED'&&ds!=='VALUED') addCode(codes,'R39');
    if(ns==='VALUED'&&ds==='VALUED'){ if(!Number.isInteger(n)||!Number.isInteger(d)||d<=0||n<0||n>d) addCode(codes,'R17'); }
  }
  if(m.follow_up_window_days!==180) addCode(codes,'R18');
  if(v.index_tests.map(function(x){return x.id||x;}).indexOf(m.index_test)<0) addCode(codes,'R19');
  if(v.index_event_anchors.map(function(x){return x.id||x;}).indexOf(m.index_event_anchor)<0) addCode(codes,'R19');
  var win=(v.period_admissible.windows||[]).filter(function(w){return m.period&&w.start===m.period.start&&w.end===m.period.end;});
  if(!m.period||typeof m.period!=='object'||win.length!==1) addCode(codes,'R23');
  if(v.age_bands.indexOf(m.age_band)<0) addCode(codes,'R24');
  if(typeof m.instrument_locator!=='string'||m.instrument_locator.length<v.min_instrument_locator_chars) addCode(codes,'R25');
  if(typeof m.ordered_not_completed_clause!=='string'||m.ordered_not_completed_clause.indexOf(v.ordered_not_completed_phrase)<0) addCode(codes,'R21');
  if(!m.instrument||!m.instrument_locator) addCode(codes,'R22');
  var axisIds=C.cof_axes.map(function(a){return a.id;}), ar=m.axis_resolution, nonValued=0;
  if(!Array.isArray(ar)||ar.length!==6) addCode(codes,'R20');
  else{
    var seen=[];
    for(var i=0;i<ar.length;i++){ var a=ar[i];
      if(!a||axisIds.indexOf(a.axis)<0||seen.indexOf(a.axis)>=0){ addCode(codes,'R20'); continue; }
      seen.push(a.axis);
      if(countStates().indexOf(a.state)<0) addCode(codes,'R20');
      if(a.state!=='VALUED') nonValued++;
      if(typeof a.reason!=='string'||a.reason.length<v.min_reason_chars) addCode(codes,'R20');
      if(typeof a.evidence_locator!=='string'||a.evidence_locator.length===0) addCode(codes,'R20');
    }
    if(seen.length!==6) addCode(codes,'R20');
    if(m.non_valued_axis_count!==nonValued) addCode(codes,'R20');
    if(nonValued>0&&m.print_mode!=='RESOLUTION_LIMITED') addCode(codes,'R20');
    if(nonValued===0&&m.print_mode!=='RESOLVED') addCode(codes,'R20');
  }
  if(isV9&&m.print_mode==='RESOLVED'&&(ns!=='VALUED'||ds!=='VALUED')) addCode(codes,'R41');
  var cut=isoDays(m.extract_cut_date), last=isoDays(m.last_eligible_index_test_date), pend=isoDays(m.period.end);
  if(cut===null||last===null||pend===null) addCode(codes,'R30');
  else{ if(cut<pend) addCode(codes,'R30'); if(m.lag_days!==(cut-last)) addCode(codes,'R30'); if(m.lag_days<v.min_lag_days) addCode(codes,'R30'); }
  if(isV9&&ds!=='VALUED'){ if(!Number.isInteger(m.censored_index_days)||m.censored_index_days<0) addCode(codes,'R31'); }
  else if(!Number.isInteger(m.censored_index_days)||m.censored_index_days<0||m.censored_index_days>(Number.isInteger(d)?d:0)) addCode(codes,'R31');
  if(Number.isInteger(m.lag_days)&&m.lag_days>=v.min_lag_days&&m.censored_index_days!==0) addCode(codes,'R31');
  var variant=(v.exclusion_variants||[]).filter(function(x){return x.id===m.exclusion_variant;})[0];
  if(!variant) addCode(codes,'R32');
  else{
    var ec=m.exclusion_counts||{}, exIds=(v.exclusions||[]).map(function(x){return x.id;});
    for(var j=0;j<exIds.length;j++){ var e=ec[exIds[j]];
      if(!e||typeof e!=='object'||typeof e.applied!=='boolean'||!Number.isInteger(e.count)||e.count<0){ addCode(codes,'R32'); continue; }
      var shouldApply=variant.applied.indexOf(exIds[j])>=0;
      if(e.applied!==shouldApply) addCode(codes,'R32');
      if(!e.applied&&e.count!==0) addCode(codes,'R32');
    }
    if(isV9&&ds!=='VALUED'){ }
    else if(!Number.isInteger(m.denominator_before_exclusions)||!Number.isInteger(d)) addCode(codes,'R33');
    else{
      var sum=0; for(var k=0;k<exIds.length;k++){ if(variant.applied.indexOf(exIds[k])>=0) sum+=(ec[exIds[k]]?ec[exIds[k]].count:0); }
      if(m.denominator_before_exclusions<d) addCode(codes,'R33');
      if(m.denominator_before_exclusions-d!==sum) addCode(codes,'R33');
    }
  }
  return codes;
}

function checkPair(a,b,C){
  var codes=[];
  if(a.county_fips===b.county_fips) addCode(codes,'R26');
  var keys=['period','age_band','index_test','index_event_anchor','follow_up_window_days'];
  for(var i=0;i<keys.length;i++){ var x=a[keys[i]], y=b[keys[i]];
    var same=(typeof x==='object'&&x!==null)?(x.start===y.start&&x.end===y.end):(x===y);
    if(!same) addCode(codes,'R26');
  }
  if(a.lag_days!==b.lag_days||a.exclusion_variant!==b.exclusion_variant) addCode(codes,'R34');
  var terms=C.vocabularies.completion_endpoint_terms;
  if(endpointTerms(a.completion_definition,terms).join('|')!==endpointTerms(b.completion_definition,terms).join('|')) addCode(codes,'R35');
  function ax(m,id){ var r=axisOf(m,id); return r?r.state+"|"+normReason(r.reason):"MISSING"; }
  if(ax(a,'completion_definition')!==ax(b,'completion_definition')) addCode(codes,'R35');
  if(ax(a,'ascertainment_source')!==ax(b,'ascertainment_source')) addCode(codes,'R35');
  var ca=a.ascertainment_class, cb=b.ascertainment_class;
  if((ca===undefined)!==(cb===undefined)) addCode(codes,'R35');
  if(ca!==undefined&&cb!==undefined&&ca!==cb) addCode(codes,'R35');
  if(a.extract_cut_date!==b.extract_cut_date) addCode(codes,'R36');
  if(clauseVersion(C)==='0.9-clause'){ if(a.numerator_state!==b.numerator_state||a.denominator_state!==b.denominator_state) addCode(codes,'R40'); }
  return codes;
}

function migrateV08toV09(m,invertRule){
  var out=JSON.parse(JSON.stringify(m));
  var asc=axisOf(m,'ascertainment_source'), den=axisOf(m,'eligible_denominator');
  function st(axis){ if(!axis) return 'UNKNOWN'; return axis.state==='VALUED'?'VALUED':(axis.state==='ABSENT'?'ABSENT':'UNKNOWN'); }
  var ns=st(asc), ds=st(den);
  if(invertRule){ ns='VALUED'; ds='VALUED'; }
  out.numerator_state=ns; out.denominator_state=ds;
  out.numerator_completed=(ns==='VALUED')?m.numerator_completed:null;
  out.denominator_eligible=(ds==='VALUED')?m.denominator_eligible:null;
  out.denominator_before_exclusions=(ds==='VALUED')?m.denominator_before_exclusions:null;
  out.print_mode=(ns==='VALUED'&&ds==='VALUED')?'RESOLVED':'RESOLUTION_LIMITED';
  return out;
}

function baseRecord(fips,ascState,ascReason){
  var axes=[
    {axis:"eligible_denominator",state:"VALUED",reason:"denominator counted as persons with an abnormal index test",evidence_locator:"S1305 fixture"},
    {axis:"index_test_definition",state:"VALUED",reason:"FIT positivity threshold declared at the source",evidence_locator:"S1305 fixture"},
    {axis:"clock_anchor",state:"VALUED",reason:"clock anchored on the result date as declared",evidence_locator:"S1305 fixture"},
    {axis:"completion_definition",state:"VALUED",reason:"one written endpoint: colonoscopy completed or diagnosis recorded",evidence_locator:"S1305 fixture"},
    {axis:"censoring_attrition",state:"VALUED",reason:"deaths and disenrollment counted as censored not as non-completers",evidence_locator:"S1305 fixture"},
    {axis:"ascertainment_source",state:ascState,reason:ascReason,evidence_locator:"S1305 fixture"}
  ];
  var nonValued=axes.filter(function(a){return a.state!=='VALUED';}).length;
  var ex={}; v08.vocabularies.exclusions.forEach(function(e){ ex[e.id]={applied:false,count:0}; });
  return { measure_id:"cof_180d_after_abnormal_crc_test", county_fips:fips,
    period:{start:"2019-01-01",end:"2023-12-31"}, age_band:"45-74", index_test:"fit", index_event_anchor:"result_date",
    follow_up_window_days:180, numerator_completed:0, denominator_eligible:1204,
    completion_definition:"colonoscopy completed within 180 days of the abnormal result, or a colorectal diagnosis recorded",
    instrument:"county extract fixture, S1305", instrument_locator:"S1305-FIXTURE-EXTRACT-0001",
    ordered_not_completed_clause:"An abnormal test ordered is not a completed action.",
    axis_resolution:axes, non_valued_axis_count:nonValued,
    print_mode: nonValued>0?"RESOLUTION_LIMITED":"RESOLVED",
    extract_cut_date:"2026-06-30", last_eligible_index_test_date:"2025-12-31", lag_days:181, censored_index_days:0,
    exclusion_variant:"none", exclusion_counts:ex, denominator_before_exclusions:1204 };
}

function withCounts(rec,n,d,ns,ds){
  var out=JSON.parse(JSON.stringify(rec));
  out.numerator_completed=n; out.denominator_eligible=d; out.numerator_state=ns; out.denominator_state=ds;
  if(Number.isInteger(d)) out.denominator_before_exclusions=d;
  out.print_mode=(ns==='VALUED'&&ds==='VALUED')?'RESOLVED':'RESOLUTION_LIMITED';
  return out;
}

function runGate(C08,C09,noSelfTest){
  v08 = C08;
  var controls=[], mutants=[], fixtures=[];
  function ctl(id,ok,detail){ controls.push({id:id,ok:!!ok,detail:String(detail)}); }
  function mut(id,codes,expect){ mutants.push({id:id,expected:expect,codes:codes,refused:codes.indexOf(expect)>=0}); }
  var req08=C08.required_fields.map(function(f){return f.name;}), req09=C09.required_fields.map(function(f){return f.name;});
  ctl("C01",req08.length===23,"v0.8 required field count = "+req08.length+" (expected 23)");
  ctl("C02",req09.length===25,"v0.9 required field count = "+req09.length+" (expected 25)");
  ctl("C03",req08.every(function(n){return req09.indexOf(n)>=0;}),"every v0.8 required field name survives in v0.9");
  ctl("C04",req08.indexOf("numerator_state")<0&&req08.indexOf("denominator_state")<0,"v0.8 declares no count-state field");
  ctl("C05",Object.keys(C08.refusal_codes).length===21&&Object.keys(C09.refusal_codes).length===26,
      "refusal codes v0.8 = "+Object.keys(C08.refusal_codes).length+", v0.9 = "+Object.keys(C09.refusal_codes).length);
  var sub={}; Object.keys(C09.refusal_codes).forEach(function(k){ if(C08.refusal_codes[k]) sub[k]=C09.refusal_codes[k]; });
  ctl("C06",JSON.stringify(C08.refusal_codes)===JSON.stringify(sub),"every v0.8 refusal code text is preserved verbatim in v0.9");
  ctl("C07",countStates().join("|")===(C08.vocabularies.axis_states||[]).join("|"),"v0.9 count_states equals the clause axis_states vocabulary: "+countStates().join("/"));
  ctl("C08",C08.cof_axes.length===6&&JSON.stringify(C08.cof_axes)===JSON.stringify(C09.cof_axes),"six COF axes preserved verbatim");
  ctl("C09",clauseVersion(C08)==='0.8-clause'&&clauseVersion(C09)==='0.9-clause',"version key resolved: v0.8 = "+String(clauseVersion(C08))+" (expected 0.8-clause), v0.9 = "+String(clauseVersion(C09))+" (expected 0.9-clause)");

  var f1=baseRecord("28049","ABSENT","no ascertainment route exists for this county");
  var f1_08=checkSingle(f1,C08);
  fixtures.push({id:"F1",label:"Hinds v0.8 record, ascertainment ABSENT, numerator_completed = 0",v08_codes:f1_08,v08_admissible:f1_08.length===0,
    v08_share:sharePrinted({numerator_state:'VALUED',denominator_state:'VALUED',numerator_completed:f1.numerator_completed,denominator_eligible:f1.denominator_eligible})});
  fixtures.push({id:"F1b",label:"the same record carried forward with numerator_state VALUED",v09_codes:checkSingle(withCounts(f1,0,1204,"VALUED","VALUED"),C09)});
  var f2=migrateV08toV09(f1,false), f2_09=checkSingle(f2,C09);
  fixtures.push({id:"F2",label:"migrated by rule M1: ascertainment ABSENT -> numerator ABSENT, count null",v09_codes:f2_09,v09_admissible:f2_09.length===0,
    numerator_state:f2.numerator_state,numerator_completed:f2.numerator_completed,share:sharePrinted(f2)});
  var f3base=baseRecord("48201","VALUED","claims plus registry linkage resolves completion for this county");
  var f3=withCounts(f3base,0,1204,"VALUED","VALUED"), f3_09=checkSingle(f3,C09);
  fixtures.push({id:"F3",label:"Harris record with an observed zero (ascertainment VALUED)",v09_codes:f3_09,v09_admissible:f3_09.length===0,share:sharePrinted(f3)});
  var f4a=migrateV08toV09(f1,false), f4b=withCounts(f3base,512,1204,"VALUED","VALUED");
  fixtures.push({id:"F4",label:"pair: Hinds unobserved + Harris observed",v08_codes:checkPair(f1,f3base,C08),v09_codes:checkPair(f4a,f4b,C09)});
  var f5a=withCounts(baseRecord("28049","VALUED","claims plus registry linkage resolves completion for this county"),301,1204,"VALUED","VALUED");
  var f5b=withCounts(baseRecord("48201","VALUED","claims plus registry linkage resolves completion for this county"),512,1204,"VALUED","VALUED");
  fixtures.push({id:"F5",label:"pair: both observed",v09_codes:checkPair(f5a,f5b,C09)});

  var m1=withCounts(f3base,0,1204,"VALUED","VALUED"); delete m1.numerator_state;
  mut("M01 numerator_state removed",checkSingle(m1,C09),"R16");
  var m2=withCounts(f3base,0,1204,"VALUED","VALUED"); m2.numerator_state="OBSERVED";
  mut("M02 numerator_state outside the declared vocabulary",checkSingle(m2,C09),"R37");
  mut("M03 concrete 0 with numerator_state ABSENT",checkSingle(withCounts(f1,0,1204,"ABSENT","VALUED"),C09),"R37");
  mut("M04 numerator_state VALUED while ascertainment_source is ABSENT",checkSingle(withCounts(f1,0,1204,"VALUED","VALUED"),C09),"R37");
  mut("M05 null numerator with numerator_state VALUED",checkSingle(withCounts(f3base,null,1204,"VALUED","VALUED"),C09),"R38");
  var m6=withCounts(f1,null,1204,"ABSENT","VALUED"); m6.axis_resolution[0].state="ABSENT"; m6.non_valued_axis_count=2;
  mut("M06 denominator_state VALUED while eligible_denominator is ABSENT",checkSingle(m6,C09),"R39");
  mut("M07 numerator VALUED with denominator_state UNKNOWN",checkSingle(withCounts(f3base,0,null,"VALUED","UNKNOWN"),C09),"R39");
  var m8=withCounts(f1,null,1204,"ABSENT","VALUED"); m8.print_mode="RESOLVED";
  mut("M08 print_mode RESOLVED with an unvalued numerator",checkSingle(m8,C09),"R41");
  mut("M09 pair whose numerator_state differs",checkPair(f4a,f4b,C09),"R40");
  mut("M10 migration inverted to map an unobserved zero onto VALUED",checkSingle(migrateV08toV09(f1,true),C09),"R37");

  var clauseMutants=[];
  if(!noSelfTest){
    var stripped=JSON.parse(JSON.stringify(C09));
    delete stripped.schema_version; delete stripped.clause_version;
    var inner=runGate(C08,stripped,true);
    var innerC09=inner.controls.filter(function(c){return c.id==='C09';})[0];
    clauseMutants.push({id:"M11",label:"v0.9 clause with its version key deleted",expected:"C09",c09_ok:innerC09?innerC09.ok:null,refused:!(innerC09&&innerC09.ok),inner_controls_passed:inner.controls_passed});
  }
  var allC=controls.every(function(c){return c.ok;}), allM=mutants.every(function(m){return m.refused;}), allCM=clauseMutants.every(function(m){return m.refused;});
  return {gate:"S1305-M02-false-zero-gate v1.1.0 (S1391 version binding)",controls:controls,mutants:mutants,clause_mutants:clauseMutants,fixtures:fixtures,
    controls_passed:controls.filter(function(c){return c.ok;}).length,controls_total:controls.length,
    mutants_refused:mutants.filter(function(m){return m.refused;}).length,mutants_total:mutants.length,
    verdict_trustworthy:allC&&allM&&allCM};
}
if (typeof process !== 'undefined' && process && process.argv && process.argv.length >= 4) {
  var fsN = require('fs');
  var C08 = JSON.parse(fsN.readFileSync(process.argv[2], 'utf8'));
  var C09 = JSON.parse(fsN.readFileSync(process.argv[3], 'utf8'));
  var out = runGate(C08, C09);
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  process.exit(out.verdict_trustworthy ? 0 : 1);
}
