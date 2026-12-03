/** Mechanism-discrimination contracts for the three internal research studies.
 * These are mathematical demonstrations and review gates, not causal estimators.
 */
export type StageFlow={incidentDiagnoses:number;stagedDiagnoses:number;lateStageDiagnoses:number};
export function stageFlowAudit(x:StageFlow){
 const valid=Object.values(x).every(v=>Number.isSafeInteger(v)&&v>=0)&&x.lateStageDiagnoses<=x.stagedDiagnoses&&x.stagedDiagnoses<=x.incidentDiagnoses&&x.incidentDiagnoses>0;
 if(!valid)return {status:"INVALID" as const,lateAmongStaged:null,stagingCompleteness:null,lateAmongAll:null,warning:"Invalid or unbounded stage counts."};
 return {status:"DESCRIPTIVE_ONLY" as const,lateAmongStaged:x.stagedDiagnoses?x.lateStageDiagnoses/x.stagedDiagnoses:null,stagingCompleteness:x.stagedDiagnoses/x.incidentDiagnoses,lateAmongAll:x.lateStageDiagnoses/x.incidentDiagnoses,warning:"Different denominators produce different shares. Unstaged cases may have unknown stage; late among all is not an unbiased true late-stage proportion."};
}
export type AgeCell={ageBand:string;cases:number;personYears:number;standardWeight:number};
/** A standardised rate is a function of its declaration as well as its cells.
 * Without a declaration the arithmetic below is an unlabelled number, and two
 * unlabelled numbers computed on different age groupings cannot be subtracted:
 * that difference is a construct difference, not noise. */
export type StandardisationDeclaration={standardId:string;ageGroupCount:number};
export type StandardisedIncidence={status:"ARITHMETIC_ONLY"|"INVALID";per100k:number|null;standardId:string|null;ageGroupCount:number|null;warning:string};
export function ageStandardizedIncidence(cells:readonly AgeCell[],declaration:StandardisationDeclaration):StandardisedIncidence{
 const refuse=(w:string):StandardisedIncidence=>({status:"INVALID" as const,per100k:null,standardId:null,ageGroupCount:null,warning:w});
 if(!declaration||typeof declaration!=="object")return refuse("No standardisation declaration: an undeclared standardised rate may not be computed or printed.");
 if(typeof declaration.standardId!=="string"||declaration.standardId.trim().length===0)return refuse("standardId must name the standard population and its vintage; an unnamed standard cannot be compared with any other.");
 if(!Number.isSafeInteger(declaration.ageGroupCount)||declaration.ageGroupCount<=0)return refuse("ageGroupCount must be a positive integer carried on the figure itself.");
 if(declaration.ageGroupCount!==cells.length)return refuse("Declared ageGroupCount "+declaration.ageGroupCount+" does not match the "+cells.length+" supplied age bands; a figure may not carry a grouping other than the one it was computed on.");
 if(!cells.length||new Set(cells.map(c=>c.ageBand)).size!==cells.length||cells.some(c=>!Number.isFinite(c.cases)||!Number.isFinite(c.personYears)||!Number.isFinite(c.standardWeight)||c.cases<0||c.personYears<=0||c.standardWeight<0))return refuse("Invalid or duplicated age cell.");
 const sum=cells.reduce((a,c)=>a+c.standardWeight,0);
 if(Math.abs(sum-1)>1e-8)return refuse("Standard weights must sum to one.");
 const per100k=100000*cells.reduce((a,c)=>a+c.standardWeight*(c.cases/c.personYears),0);
 if(!Number.isFinite(per100k))return refuse("Nonfinite standardised incidence.");
 return {status:"ARITHMETIC_ONLY" as const,per100k,standardId:declaration.standardId.trim(),ageGroupCount:declaration.ageGroupCount,warning:"Declared standardisation carried with the figure. Arithmetic only: no uncertainty, missingness, case-definition or standard-population review performed."};
}
export type StandardisedComparison={status:"COMPARABLE"|"NOT_COMPARABLE"|"INVALID";per100kA:number|null;per100kB:number|null;differencePer100k:number|null;blockingDifferences:string[];warning:string};
export function compareAgeStandardizedIncidence(a:readonly AgeCell[],da:StandardisationDeclaration,b:readonly AgeCell[],db:StandardisationDeclaration):StandardisedComparison{
 const ra=ageStandardizedIncidence(a,da),rb=ageStandardizedIncidence(b,db);
 if(ra.status!=="ARITHMETIC_ONLY"||rb.status!=="ARITHMETIC_ONLY")return {status:"INVALID" as const,per100kA:ra.per100k,per100kB:rb.per100k,differencePer100k:null,blockingDifferences:[ra.status!=="ARITHMETIC_ONLY"?"A: "+ra.warning:"B: "+rb.warning],warning:"At least one side is not a computable standardised rate, so no difference is printed."};
 const blockingDifferences:string[]=[];
 if(ra.standardId!==rb.standardId)blockingDifferences.push("standardId: "+ra.standardId+" vs "+rb.standardId);
 if(ra.ageGroupCount!==rb.ageGroupCount)blockingDifferences.push("ageGroupCount: "+ra.ageGroupCount+" vs "+rb.ageGroupCount);
 if(blockingDifferences.length)return {status:"NOT_COMPARABLE" as const,per100kA:ra.per100k,per100kB:rb.per100k,differencePer100k:null,blockingDifferences,warning:"Two standardised rates on different declarations cannot be subtracted; the difference is a construct difference and is not printed."};
 const differencePer100k=(ra.per100k as number)-(rb.per100k as number);
 if(!Number.isFinite(differencePer100k))return {status:"INVALID" as const,per100kA:ra.per100k,per100kB:rb.per100k,differencePer100k:null,blockingDifferences:[],warning:"Nonfinite difference."};
 return {status:"COMPARABLE" as const,per100kA:ra.per100k,per100kB:rb.per100k,differencePer100k,blockingDifferences:[],warning:"Same declared standardisation on both sides; arithmetic comparability only, with no uncertainty, missingness or case-definition review performed."};
}
export type CorrelationCell={unitId:string;x:number;y:number;period:string;sourceVersion:string};
export function pairedCorrelationAudit(rows:readonly CorrelationCell[]){
 const issues:string[]=[];if(rows.length<5)issues.push("At least five paired units required for exploratory correlation");
 if(new Set(rows.map(r=>r.unitId)).size!==rows.length)issues.push("Duplicate geographic unit");
 if(rows.some(r=>!Number.isFinite(r.x)||!Number.isFinite(r.y)))issues.push("Nonfinite measurement");
 if(new Set(rows.map(r=>r.period)).size!==1||new Set(rows.map(r=>r.sourceVersion)).size!==1)issues.push("Unharmonized period or source release");
 if(issues.length)return {status:"MEASUREMENT_BLOCK" as const,pearson:null,issues};
 const mx=rows.reduce((s,r)=>s+r.x,0)/rows.length,my=rows.reduce((s,r)=>s+r.y,0)/rows.length;
 const dx=rows.map(r=>r.x-mx),dy=rows.map(r=>r.y-my);
 const xx=dx.reduce((s,v)=>s+v*v,0),yy=dy.reduce((s,v)=>s+v*v,0);
 if(![mx,my,xx,yy].every(Number.isFinite)||!Number.isFinite(xx*yy))return {status:"MEASUREMENT_BLOCK" as const,pearson:null,issues:["Numeric overflow in descriptive correlation"]};
 if(xx<=0||yy<=0)return {status:"MEASUREMENT_BLOCK" as const,pearson:null,issues:["Zero variance"]};
 const r=dx.reduce((s,v,i)=>s+v*dy[i],0)/Math.sqrt(xx*yy);
 if(!Number.isFinite(r))return {status:"MEASUREMENT_BLOCK" as const,pearson:null,issues:["Nonfinite descriptive correlation"]};
 return {status:"DESCRIPTIVE_ONLY" as const,pearson:r,issues:["Ecological correlation does not establish shared mechanism or individual-level association.","No uncertainty, confounding, missingness or spatial dependence review performed."]};
}
export type MechanismRecord={id:string;observationId:string;proposedMechanism:string;rivalMechanism:string;discriminatingEvidence:string;possibleConfounders:string[];wouldDisconfirm:string;reviewStatus:"NOT_TESTED"|"SUPPORTED_DESCRIPTIVELY"|"CONTRADICTED"|"INDETERMINATE";independentReviewerVerified:boolean};
export function assessMechanism(m:MechanismRecord){
 const complete=[m.id,m.observationId,m.proposedMechanism,m.rivalMechanism,m.discriminatingEvidence,m.wouldDisconfirm].every(v=>typeof v==="string"&&v.trim().length>0)&&Array.isArray(m.possibleConfounders);
 return {status:!complete?"INVALID":m.reviewStatus==="NOT_TESTED"?"UNTESTED":"REVIEW_REQUIRED",causalMechanismEstablished:false,independentVerificationRecorded:complete&&m.independentReviewerVerified,needs:["Actual discriminating observation","Confounder assessment","Independent review of original source and methods","Causal design where an effect is claimed"]};
}

/** Construct provenance for one published metric. Two values may be subtracted
 * only when every blocking field below is declared and identical on both sides.
 * A standardisation, age-grouping or stage-variable difference is a construct
 * difference, not noise, so no ratio between different constructs is a
 * construct contrast. */
export type MetricProvenance={standardId:string;ageGroupCount:number;stageVariable:string;registryProgramme:string;release:string};
export type MetricComparability={status:"COMPARABLE"|"NOT_COMPARABLE"|"PROVENANCE_INCOMPLETE";blockingDifferences:string[];productionDifferences:string[];warning:string};
export function metricComparability(a:MetricProvenance,b:MetricProvenance):MetricComparability{
 const declared=(v:unknown)=>typeof v==="string"&&v.trim().length>0;
 const complete=[a,b].every(p=>declared(p.standardId)&&declared(p.stageVariable)&&declared(p.registryProgramme)&&declared(p.release)&&Number.isSafeInteger(p.ageGroupCount)&&p.ageGroupCount>0);
 if(!complete)return {status:"PROVENANCE_INCOMPLETE" as const,blockingDifferences:[],productionDifferences:[],warning:"Every construct field must be declared on both sides before two published metrics can be compared."};
 const blockingDifferences:string[]=[];
 if(a.standardId!==b.standardId)blockingDifferences.push("standardId: "+a.standardId+" vs "+b.standardId);
 if(a.ageGroupCount!==b.ageGroupCount)blockingDifferences.push("ageGroupCount: "+a.ageGroupCount+" vs "+b.ageGroupCount);
 if(a.stageVariable!==b.stageVariable)blockingDifferences.push("stageVariable: "+a.stageVariable+" vs "+b.stageVariable);
 if(a.release!==b.release)blockingDifferences.push("release: "+a.release+" vs "+b.release);
 const productionDifferences:string[]=[];
 if(a.registryProgramme!==b.registryProgramme)productionDifferences.push("registryProgramme: "+a.registryProgramme+" vs "+b.registryProgramme);
 if(blockingDifferences.length)return {status:"NOT_COMPARABLE" as const,blockingDifferences,productionDifferences,warning:"Different declared constructs; a ratio between these values is not identified as a construct contrast."};
 return {status:"COMPARABLE" as const,blockingDifferences,productionDifferences,warning:"Same declared construct on both sides; arithmetic comparability only, with no uncertainty, missingness or case-definition review performed."};
}
export type StageShareInput={lateStageDiagnoses:number;stagedDiagnoses:number};
export type StageShareGapIdentification={status:"NOT_IDENTIFIED"|"INVALID";shareGapPp:number|null;signFlipThresholdPp:number|null;maxAdmissibleDifferentialPp:number|null;warning:string};
export function stageShareGapIdentification(a:StageShareInput,b:StageShareInput):StageShareGapIdentification{
 const bounded=(x:StageShareInput)=>Number.isSafeInteger(x.lateStageDiagnoses)&&Number.isSafeInteger(x.stagedDiagnoses)&&x.lateStageDiagnoses>=0&&x.stagedDiagnoses>0&&x.lateStageDiagnoses<=x.stagedDiagnoses;
 if(!bounded(a)||!bounded(b))return {status:"INVALID" as const,shareGapPp:null,signFlipThresholdPp:null,maxAdmissibleDifferentialPp:null,warning:"Stage counts must be bounded integers with a positive staged denominator."};
 const sa=a.lateStageDiagnoses/a.stagedDiagnoses,sb=b.lateStageDiagnoses/b.stagedDiagnoses;
 const high=Math.max(sa,sb),low=Math.min(sa,sb);
 if(!(high>0))return {status:"INVALID" as const,shareGapPp:null,signFlipThresholdPp:null,maxAdmissibleDifferentialPp:null,warning:"No late-stage cases on either side; the share gap carries no information."};
 return {status:"NOT_IDENTIFIED" as const,shareGapPp:100*(sa-sb),signFlipThresholdPp:100*(1-low/high),maxAdmissibleDifferentialPp:100*(1-low),warning:"Two marginal stage shares cannot identify the sign of their difference: the unknown-stage differential that reverses it, 1 minus s_low/s_high, is always below the largest admissible differential, 1 minus s_low, so some admissible missingness configuration reverses the sign at every gap. Report the share with its unknown-stage bound, never as an identified contrast."};
}

/** A subgroup contrast is a stratification claim before it is a number. The
 * mechanism rule admits four mechanism classes and no fifth: race is never a
 * mechanism in its own right, and an ancestry-keyed contrast must name what it
 * proxies. Guideline stratification is on the biomarker; an ancestry label may
 * target delivery, never a treatment recommendation. */
export type MechanismClass="INHERITED_BIOLOGY"|"STRUCTURAL_EXPOSURE"|"ACCESS_AND_CARE_DELIVERY"|"MEASUREMENT_ARTEFACT";
export type StratificationBasis="BIOMARKER"|"ANCESTRY_PROXY"|"NOT_STRATIFIED";
export type StratifiedContrast={subgroupKey:string;basis:StratificationBasis;mechanismClass:MechanismClass;recommendationType:"TREATMENT"|"DELIVERY"|"DESCRIPTIVE";biologicalVariables?:readonly string[];structuralVariables?:readonly string[];ancestryProxyNames?:string};
export type StratificationAssessment={status:"ADMISSIBLE"|"REFUSED";reason:string|null;basis:StratificationBasis|null;mechanismClass:MechanismClass|null;warning:string};
const MECHANISM_CLASSES:readonly MechanismClass[]=["INHERITED_BIOLOGY","STRUCTURAL_EXPOSURE","ACCESS_AND_CARE_DELIVERY","MEASUREMENT_ARTEFACT"];
const STRATIFICATION_BASES:readonly StratificationBasis[]=["BIOMARKER","ANCESTRY_PROXY","NOT_STRATIFIED"];
const RACE_KEYED=/race|ethnic|black|white|african|european|hispanic|ancestr/i;
const named=(v:unknown)=>Array.isArray(v)&&v.length>0&&v.every(x=>typeof x==="string"&&x.trim().length>0);
export function assessStratifiedContrast(c:StratifiedContrast):StratificationAssessment{
 const refuse=(reason:string):StratificationAssessment=>({status:"REFUSED" as const,reason,basis:null,mechanismClass:null,warning:"Refused under the mechanism rule; no number from this contrast may be printed."});
 if(!c||typeof c!=="object")return refuse("No contrast supplied.");
 if(typeof c.subgroupKey!=="string"||c.subgroupKey.trim().length===0)return refuse("subgroupKey must name the published grouping variable.");
 if(!STRATIFICATION_BASES.includes(c.basis))return refuse("basis must declare BIOMARKER, ANCESTRY_PROXY or NOT_STRATIFIED; an undeclared basis lets an ancestry-keyed contrast pass as a biological one.");
 if(!MECHANISM_CLASSES.includes(c.mechanismClass))return refuse("mechanismClass must be one of INHERITED_BIOLOGY, STRUCTURAL_EXPOSURE, ACCESS_AND_CARE_DELIVERY, MEASUREMENT_ARTEFACT; race is not a mechanism in its own right and cannot be entered as one.");
 if(c.basis==="ANCESTRY_PROXY"){
  if(typeof c.ancestryProxyNames!=="string"||c.ancestryProxyNames.trim().length===0)return refuse("An ancestry-keyed contrast must name what the ancestry variable proxies; an unnamed proxy is race treated as a variable in its own right.");
  if(c.recommendationType==="TREATMENT")return refuse("An ancestry-keyed contrast may not carry a treatment recommendation; guideline stratification is on the biomarker, not on the ancestry label.");
 } else if(RACE_KEYED.test(c.subgroupKey))return refuse("subgroupKey "+JSON.stringify(c.subgroupKey)+" is keyed on race or ethnicity, so it is an ancestry proxy; declare basis ANCESTRY_PROXY and name what it proxies.");
 if(c.mechanismClass==="INHERITED_BIOLOGY"&&!named(c.biologicalVariables))return refuse("Inherited biology requires a named ancestry-linked or biomarker variable; a subgroup label is not a biological variable.");
 if(c.mechanismClass==="STRUCTURAL_EXPOSURE"&&!named(c.structuralVariables))return refuse("Structural exposure requires a named structural variable; the subgroup label is not an exposure.");
 if(c.basis==="BIOMARKER"&&!named(c.biologicalVariables))return refuse("A biomarker basis must name the biomarker; the grouping label alone is not a biomarker.");
 if(c.mechanismClass==="MEASUREMENT_ARTEFACT"&&c.recommendationType==="TREATMENT")return refuse("A measurement artefact cannot carry a treatment recommendation; it is a defect to be corrected, not a stratum to be treated.");
 return {status:"ADMISSIBLE" as const,reason:null,basis:c.basis,mechanismClass:c.mechanismClass,warning:"Admissible as a declared stratification claim only: no effect modification is established by this record, admissibility is not evidence of benefit, and no completed diagnostic follow-up has been observed."};
}
