import test from "node:test";import assert from "node:assert/strict";
import {stageFlowAudit,ageStandardizedIncidence,pairedCorrelationAudit,assessMechanism,metricComparability,stageShareGapIdentification} from "../lib/three-study-mechanism-audit";
test("stage shares shift when staging completeness changes, even with identical late-stage count",()=>{
 const a=stageFlowAudit({incidentDiagnoses:100,stagedDiagnoses:100,lateStageDiagnoses:40});
 const b=stageFlowAudit({incidentDiagnoses:100,stagedDiagnoses:80,lateStageDiagnoses:40});
 assert.equal(a.lateAmongStaged,.4);assert.equal(b.lateAmongStaged,.5);
 assert.equal(a.lateAmongAll,b.lateAmongAll);assert.equal(b.stagingCompleteness,.8);
});
test("age standardization uses age-specific rates and weights, not a crude stage-share ratio",()=>{
 const a=ageStandardizedIncidence([{ageBand:"young",cases:10,personYears:100000,standardWeight:.8},{ageBand:"older",cases:40,personYears:100000,standardWeight:.2}]);
 const b=ageStandardizedIncidence([{ageBand:"young",cases:10,personYears:100000,standardWeight:.2},{ageBand:"older",cases:40,personYears:100000,standardWeight:.8}]);
 assert.ok(a.per100k!==null&&b.per100k!==null);assert.equal(a.per100k,16);assert.equal(b.per100k,34);
 assert.equal(ageStandardizedIncidence([{ageBand:"all",cases:1,personYears:10,standardWeight:.5}]).status,"INVALID");
});
test("ecological association requires matched releases and does not certify causal mechanism",()=>{
 const rows=Array.from({length:6},(_,i)=>({unitId:"state-"+i,x:i,y:i*2,period:"2018-2022",sourceVersion:"v1"}));
 const r=pairedCorrelationAudit(rows);assert.equal(r.status,"DESCRIPTIVE_ONLY");assert.ok(r.pearson!==null&&Math.abs(r.pearson-1)<1e-12);
 assert.match(r.issues.join(" "),/does not establish/);
 assert.equal(pairedCorrelationAudit(rows.map((x,i)=>({...x,period:i?"2018-2022":"2019-2023"}))).status,"MEASUREMENT_BLOCK");
});
test("competing explanations remain unresolved even when someone checks independent verification",()=>{
 const x=assessMechanism({id:"M1",observationId:"S1",proposedMechanism:"Diagnostic capacity",rivalMechanism:"Different incidence",discriminatingEvidence:"Referral time series",possibleConfounders:["age"],wouldDisconfirm:"Similar delays with different capacity",reviewStatus:"SUPPORTED_DESCRIPTIVELY",independentReviewerVerified:true});
 assert.equal(x.causalMechanismEstablished,false);assert.equal(x.status,"REVIEW_REQUIRED");
});
test("finite but overflowing correlation cannot become descriptive evidence",()=>{
 const rows=Array.from({length:6},(_,i)=>({unitId:"state-"+i,x:i*1e154,y:i*1e154,period:"2019-2023",sourceVersion:"v1"}));
 const r=pairedCorrelationAudit(rows);assert.equal(r.status,"MEASUREMENT_BLOCK");assert.equal(r.pearson,null);assert.match(r.issues.join(" "),/overflow/i);
});
test("incidence event counts are not constrained by the numerical person-time exposure",()=>{
 const r=ageStandardizedIncidence([{ageBand:"all",cases:2,personYears:.5,standardWeight:1}]);
 assert.equal(r.status,"ARITHMETIC_ONLY");assert.equal(r.per100k,400000);
 const overflow=ageStandardizedIncidence([{ageBand:"all",cases:1e308,personYears:1e-308,standardWeight:1}]);
 assert.equal(overflow.status,"INVALID");assert.equal(overflow.per100k,null);
});
test("two county metrics on different standardisations and stage variables are not comparable",()=>{
 const hinds={standardId:"2000-US-19",ageGroupCount:19,stageVariable:"NPCR-Merged-Summary-Stage",registryProgramme:"NPCR",release:"2025-submission"};
 const harris={standardId:"2000-US-20",ageGroupCount:20,stageVariable:"SEER-CSS-Expanded-Regional",registryProgramme:"SEER",release:"2025-submission"};
 const r=metricComparability(hinds,harris);
 assert.equal(r.status,"NOT_COMPARABLE");
 assert.deepEqual(r.blockingDifferences,["standardId: 2000-US-19 vs 2000-US-20","ageGroupCount: 19 vs 20","stageVariable: NPCR-Merged-Summary-Stage vs SEER-CSS-Expanded-Regional"]);
 assert.deepEqual(r.productionDifferences,["registryProgramme: NPCR vs SEER"]);
 assert.equal(metricComparability(hinds,{...hinds}).status,"COMPARABLE");
 assert.equal(metricComparability(hinds,{...hinds,registryProgramme:"SEER"}).status,"COMPARABLE");
 assert.equal(metricComparability(hinds,{...harris,standardId:"   "}).status,"PROVENANCE_INCOMPLETE");
 assert.equal(metricComparability(hinds,{...hinds,ageGroupCount:0}).status,"PROVENANCE_INCOMPLETE");
});
test("a marginal stage-share gap is never sign-identified by its two marginals alone",()=>{
 const hinds={lateStageDiagnoses:75,stagedDiagnoses:118},harris={lateStageDiagnoses:1098,stagedDiagnoses:1732};
 const r=stageShareGapIdentification(hinds,harris);
 assert.equal(r.status,"NOT_IDENTIFIED");
 assert.ok(r.shareGapPp!==null&&Math.abs(r.shareGapPp-4200/25547)<1e-9);
 assert.ok(r.signFlipThresholdPp!==null&&Math.abs(r.signFlipThresholdPp-2800/10825)<1e-9);
 assert.ok(r.maxAdmissibleDifferentialPp!==null&&Math.abs(r.maxAdmissibleDifferentialPp-63400/1732)<1e-9);
 const period=stageShareGapIdentification({lateStageDiagnoses:375,stagedDiagnoses:589},{lateStageDiagnoses:5490,stagedDiagnoses:8660});
 assert.ok(period.shareGapPp!==null&&Math.abs(period.shareGapPp-0.2723134290)<1e-9);
 assert.ok(period.signFlipThresholdPp!==null&&Math.abs(period.signFlipThresholdPp-46300/108250)<1e-9);
 for(let i=1;i<=99;i++)for(let j=1;j<=99;j++){
  const g=stageShareGapIdentification({lateStageDiagnoses:i,stagedDiagnoses:100},{lateStageDiagnoses:j,stagedDiagnoses:100});
  assert.equal(g.status,"NOT_IDENTIFIED");
  assert.ok(g.signFlipThresholdPp!==null&&g.maxAdmissibleDifferentialPp!==null&&g.signFlipThresholdPp<g.maxAdmissibleDifferentialPp);
 }
 assert.equal(stageShareGapIdentification({lateStageDiagnoses:5,stagedDiagnoses:4},{lateStageDiagnoses:1,stagedDiagnoses:10}).status,"INVALID");
 assert.equal(stageShareGapIdentification({lateStageDiagnoses:1,stagedDiagnoses:0},{lateStageDiagnoses:1,stagedDiagnoses:10}).status,"INVALID");
 assert.equal(stageShareGapIdentification({lateStageDiagnoses:0,stagedDiagnoses:100},{lateStageDiagnoses:0,stagedDiagnoses:100}).status,"INVALID");
});
