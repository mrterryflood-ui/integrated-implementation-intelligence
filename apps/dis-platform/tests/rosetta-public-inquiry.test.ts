import test from "node:test";
import assert from "node:assert/strict";
import {publicPanoramaHandoff,readPublicPanoramaHandoff,PANORAMA_INQUIRY_PREFIX} from "../lib/public-inquiry";
import {auditInquiry,createBrief,FRASI,validRate,type Inquiry,type Observation} from "../lib/rosetta-public-inquiry";
const observation=(id:string,kind:Observation["kind"],name:string,reading:string,source:string):Observation=>({id,kind,name,reading,source,detects:"Specific recorded property",misses:"Unmeasured causes and selection",scope:"",enabled:true});
const base=():Inquiry=>({
 speaker:"Independent craft professional",audience:"A local family and an elected committee",discipline:"A self-defined practice domain",
 question:"Why are intended and experienced outcomes different?",purpose:"Identify what can be investigated, with evidence.",
 depth:"Simple",terrain:"Established process",atmosphere:"Changing workload and incentives",
 activeIngredient:"An additional active constraint",withoutIngredient:"The constraint is absent",
 mechanism:"Redundancy",transferReason:"Comparable failure modes",transferLimit:"Different legal and physical boundaries",
 route:"Compare source observations",detour:"Investigate a missing instrument",recipientWords:"",delivererWords:"",
 observations:[observation("a","Designed","Official plan","Target defined","Policy record"),
 observation("b","Experienced","People's experience","Reported burden","Stakeholder testimony")],
 strata:[],gates:Object.fromEntries(FRASI.map(g=>[g,"unassessed"])) as Inquiry["gates"]
});
test("free-form professional and audience labels remain unmodified in the export",()=>{
 const p=base();p.speaker="Marine engineer, poet and caregiver";p.audience="Anyone curious about our local reservoir";
 const text=createBrief(p);
 assert.match(text,/Marine engineer, poet and caregiver/);
 assert.match(text,/Anyone curious about our local reservoir/);
 assert.ok(!text.includes("ROOT CAUSE VERIFIED"));
 assert.match(text,/not independently verified/i);
});
test("different instruments remain separate and cannot be silently declared causal",()=>{
 const p=base();const a=auditInquiry(p);assert.equal(a.completeCount,2);assert.equal(a.withSource,2);
 const text=createBrief(p);assert.match(text,/Official plan: Target defined/);
 assert.match(text,/People's experience: Reported burden/);
 assert.match(text,/not proof of a diagnosis or mechanism/);
 assert.match(text,/not automatically an econometric difference-in-differences estimate/);
});
test("missing and switched-off instruments do not disappear from the audit",()=>{
 const p=base();p.observations[1].enabled=false;
 const a=auditInquiry(p);assert.equal(a.completeCount,1);assert.deepEqual(a.inactiveNames,["People's experience"]);
 assert.ok(a.unresolved.some(s=>s.includes("independent instrument")));
 assert.match(createBrief(p),/not independently verified/i);
});
test("nested rates require actual valid denominators, never invented strata",()=>{
 const p=base();p.strata=[{id:"s",name:"Community group",observed:"3",eligible:"7",source:"User-reported",finding:""}];
 assert.equal(validRate(p.strata[0]),42.9);
 p.strata[0].observed="8";assert.equal(validRate(p.strata[0]),null);
 assert.deepEqual(auditInquiry(p).invalidCounts,["Community group"]);
 p.strata[0].eligible="";assert.ok(auditInquiry(p).missingDenominators.includes("Community group"));
});
test("a non-zero count below the one-decimal resolution is refused, never printed as zero",()=>{
 const p=base();p.strata=[{id:"s",name:"County rate",observed:"46",eligible:"100000",source:"User-reported",finding:""}];
 assert.equal(validRate(p.strata[0]),null);
 assert.deepEqual(auditInquiry(p).invalidCounts,["County rate"]);
 p.strata[0].observed="49";assert.equal(validRate(p.strata[0]),null);
 p.strata[0].observed="50";assert.equal(validRate(p.strata[0]),0.1);
});
test("a true zero numerator remains a measured zero",()=>{
 const p=base();p.strata=[{id:"s",name:"Zero group",observed:"0",eligible:"5",source:"User-reported",finding:""}];
 assert.equal(validRate(p.strata[0]),0);
 assert.deepEqual(auditInquiry(p).invalidCounts,[]);
});
test("FRASI starts unassessed; user-marked support never constitutes authorization",()=>{
 const p=base();assert.equal(auditInquiry(p).gateUnassessed.length,5);
 for(const gate of FRASI)p.gates[gate]="user-supported";
 assert.equal(auditInquiry(p).gateUnassessed.length,0);
 assert.match(createBrief(p),/No route is authorized or scientifically validated/);
});
test("research mode adds methodological assurance but never invents a reference",()=>{
 const p=base();p.depth="Research";p.observations[0].source="";
 const text=createBrief(p);assert.match(text,/Source supplied: none/);
 assert.match(text,/causal identification assumptions/);
 assert.equal(auditInquiry(p).withSource,1);
});

test("public Rosetta handoff preserves the question and all four explanation levels",()=>{
 const question="How can a manufacturing team reduce downtime without increasing worker burden?";
 for(const [level,depth] of [["Simple","Quick"],["Moderate","Standard"],["Deep","Deep"],["Research","Research"]]){
  const handoff=publicPanoramaHandoff(question,level);
  assert.ok(handoff.ok);
  assert.deepEqual(readPublicPanoramaHandoff(handoff.href.slice(1)),{ok:true,question,depth});
  assert.ok(handoff.href.startsWith("/#"));
 }
});
test("handoff rejects invalid or sensitive inputs without silently truncating the question",()=>{
 for(const question of ["","short","x".repeat(10001),"Please review patient MRN: ABC123","Contact person@example.org about this question"]){
  assert.equal(publicPanoramaHandoff(question,"Research").ok,false);
 }
 const valid="How should a team evaluate public evidence?";
 assert.equal(publicPanoramaHandoff(valid,"unsupported").ok,false);
 for(const payload of [{question:valid,level:"Research",consent:true},{question:valid,level:"Research",sources:["private"]},{question:valid,level:"__proto__"},{question:"short",level:"Deep"}]){
  assert.equal(readPublicPanoramaHandoff(PANORAMA_INQUIRY_PREFIX+encodeURIComponent(JSON.stringify(payload))).ok,false);
 }
 assert.equal(readPublicPanoramaHandoff(PANORAMA_INQUIRY_PREFIX+"%").ok,false);
});
