import test from "node:test";import assert from "node:assert/strict";
import {stageFlowAudit,ageStandardizedIncidence,compareAgeStandardizedIncidence,pairedCorrelationAudit,assessMechanism,metricComparability,stageShareGapIdentification} from "../lib/three-study-mechanism-audit";
import type {AgeCell,StandardisationDeclaration} from "../lib/three-study-mechanism-audit";
test("stage shares shift when staging completeness changes, even with identical late-stage count",()=>{
 const a=stageFlowAudit({incidentDiagnoses:100,stagedDiagnoses:100,lateStageDiagnoses:40});
 const b=stageFlowAudit({incidentDiagnoses:100,stagedDiagnoses:80,lateStageDiagnoses:40});
 assert.equal(a.lateAmongStaged,.4);assert.equal(b.lateAmongStaged,.5);
 assert.equal(a.lateAmongAll,b.lateAmongAll);assert.equal(b.stagingCompleteness,.8);
});
test("age standardization uses age-specific rates and weights, not a crude stage-share ratio",()=>{
 const d={standardId:"2000-US-19",ageGroupCount:2};
 const a=ageStandardizedIncidence([{ageBand:"young",cases:10,personYears:100000,standardWeight:.8},{ageBand:"older",cases:40,personYears:100000,standardWeight:.2}],d);
 const b=ageStandardizedIncidence([{ageBand:"young",cases:10,personYears:100000,standardWeight:.2},{ageBand:"older",cases:40,personYears:100000,standardWeight:.8}],d);
 assert.ok(a.per100k!==null&&b.per100k!==null);assert.equal(a.per100k,16);assert.equal(b.per100k,34);
 assert.equal(a.standardId,"2000-US-19");assert.equal(a.ageGroupCount,2);
 assert.equal(ageStandardizedIncidence([{ageBand:"all",cases:1,personYears:10,standardWeight:.5}],{standardId:"2000-US-19",ageGroupCount:1}).status,"INVALID");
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
 const d={standardId:"2000-US-19",ageGroupCount:1};
 const r=ageStandardizedIncidence([{ageBand:"all",cases:2,personYears:.5,standardWeight:1}],d);
 assert.equal(r.status,"ARITHMETIC_ONLY");assert.equal(r.per100k,400000);
 const overflow=ageStandardizedIncidence([{ageBand:"all",cases:1e308,personYears:1e-308,standardWeight:1}],d);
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

test("an undeclared or mislabelled standardisation cannot produce a standardised rate",()=>{
 const cells:readonly AgeCell[]=[{ageBand:"young",cases:10,personYears:100000,standardWeight:.8},{ageBand:"older",cases:40,personYears:100000,standardWeight:.2}];
 // The signature requires a declaration, so a caller that omits one fails the type check;
 // this call forces the runtime path with an explicit cast to prove the function refuses it too.
 const undeclared=ageStandardizedIncidence(cells,undefined as unknown as StandardisationDeclaration);
 assert.equal(undeclared.status,"INVALID");assert.equal(undeclared.per100k,null);assert.match(undeclared.warning,/No standardisation declaration/);
 assert.equal(ageStandardizedIncidence(cells,{standardId:"   ",ageGroupCount:2}).status,"INVALID");
 assert.equal(ageStandardizedIncidence(cells,{standardId:"2000-US-19",ageGroupCount:0}).status,"INVALID");
 const mismatch=ageStandardizedIncidence(cells,{standardId:"2000-US-20",ageGroupCount:20});
 assert.equal(mismatch.status,"INVALID");assert.match(mismatch.warning,/does not match the 2 supplied age bands/);
});
test("two standardisations cannot be subtracted and the guard, not the arithmetic, decides",()=>{
 const a:readonly AgeCell[]=[{ageBand:"young",cases:10,personYears:100000,standardWeight:.8},{ageBand:"older",cases:40,personYears:100000,standardWeight:.2}];
 const b:readonly AgeCell[]=[{ageBand:"young",cases:10,personYears:100000,standardWeight:.2},{ageBand:"older",cases:40,personYears:100000,standardWeight:.8}];
 const d19={standardId:"2000-US-19",ageGroupCount:2};
 const diff=compareAgeStandardizedIncidence(a,d19,b,{standardId:"2000-US-20",ageGroupCount:2});
 assert.equal(diff.status,"NOT_COMPARABLE");assert.equal(diff.differencePer100k,null);
 assert.deepEqual(diff.blockingDifferences,["standardId: 2000-US-19 vs 2000-US-20"]);
 const same=compareAgeStandardizedIncidence(a,d19,b,d19);
 assert.equal(same.status,"COMPARABLE");assert.equal(same.differencePer100k,-18);
 const b3:readonly AgeCell[]=[{ageBand:"young",cases:10,personYears:100000,standardWeight:.2},{ageBand:"mid",cases:25,personYears:100000,standardWeight:.3},{ageBand:"older",cases:40,personYears:100000,standardWeight:.5}];
 const grouping=compareAgeStandardizedIncidence(a,d19,b3,{standardId:"2000-US-19",ageGroupCount:3});
 assert.equal(grouping.status,"NOT_COMPARABLE");assert.equal(grouping.differencePer100k,null);
 assert.deepEqual(grouping.blockingDifferences,["ageGroupCount: 2 vs 3"]);
 assert.ok(grouping.per100kA!==null&&grouping.per100kB!==null&&Math.abs(grouping.per100kB-29.5)<1e-9);
 const invalid=compareAgeStandardizedIncidence(a,d19,[{ageBand:"all",cases:1,personYears:10,standardWeight:.5}],{standardId:"2000-US-19",ageGroupCount:1});
 assert.equal(invalid.status,"INVALID");assert.equal(invalid.differencePer100k,null);
});
