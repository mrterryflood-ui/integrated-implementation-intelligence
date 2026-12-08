import test from "node:test";
import assert from "node:assert/strict";
import {publicPanoramaHandoff,readPublicPanoramaHandoff,PANORAMA_INQUIRY_PREFIX} from "../lib/public-inquiry";
import {auditInquiry,buildRosettaInquiryTransfer,createBrief,FRASI,rateBand,rateText,validRate,type Inquiry,type Observation} from "../lib/rosetta-public-inquiry";
import {buildPanoramaInquirySnapshot,panoramaInquiryPlanningReport,validatePanoramaInquiryTransfer,validatePanoramaInquirySnapshot} from '../lib/panorama-inquiry-transfer';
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
test("each nested-rate refusal names the cause that was actually applied",()=>{
 const p=base();
 p.strata=[
  {id:"a",name:"Decimal rate entry",observed:"12.5",eligible:"100",source:"User-reported",finding:""},
  {id:"b",name:"Fractional denominator",observed:"60",eligible:"100000.5",source:"User-reported",finding:""},
  {id:"c",name:"Numerator above denominator",observed:"8",eligible:"7",source:"User-reported",finding:""},
  {id:"d",name:"Zero denominator",observed:"5",eligible:"0",source:"User-reported",finding:""},
  {id:"e",name:"Below display resolution",observed:"46",eligible:"100000",source:"User-reported",finding:""}
 ];
 const a=auditInquiry(p);
 assert.deepEqual(a.invalidCounts,["Decimal rate entry","Fractional denominator","Numerator above denominator","Zero denominator","Below display resolution"]);
 assert.ok(a.unresolved.some(s=>s.includes("whole-number counts")&&s.includes("Decimal rate entry")));
 assert.ok(a.unresolved.some(s=>s.includes("whole-number counts")&&s.includes("Fractional denominator")));
 assert.ok(a.unresolved.some(s=>s.includes("exceed their own eligible denominators")&&s.includes("Numerator above denominator")));
 assert.ok(a.unresolved.some(s=>s.includes("not positive whole numbers")&&s.includes("Zero denominator")));
 assert.ok(a.unresolved.some(s=>s.includes("50 per 100,000")&&s.includes("Below display resolution")));
 assert.equal(a.unresolved.filter(s=>s.includes("50 per 100,000")).length,1);
 assert.equal(a.unresolved.filter(s=>s.startsWith("Correct or re-express")).length,0);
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
 assert.ok(auditInquiry(p).unresolved.some(gap=>gap.includes('readings that still have no source')));
});

test('readable export preserves excluded and incomplete evidence and exact entered denominators',()=>{
 const p=base();p.observations[1].enabled=false;p.observations[1].scope='A different catchment and time period';
 p.observations.push({...observation('c','Operational','Missing instrument reading','',''),scope:'Unmeasured local service'});
 p.strata=[{id:'s1',name:'Measured zero',observed:'0',eligible:'12',source:'Synthetic count',finding:'No observed events'},
  {id:'s2',name:'Unknown result',observed:'',eligible:'12',source:'',finding:''},
  {id:'s3',name:'',observed:'3',eligible:'0',source:'Invalid synthetic counts',finding:'Investigate the denominator'}];
 const text=createBrief(p);
 assert.match(text,/People's experience: Reported burden.*Scope: A different catchment and time period; Selection: Excluded/);
 assert.match(text,/Missing instrument reading: Reading not supplied.*Reading completeness: incomplete/);
 assert.match(text,/Measured zero: observed=0; eligible=12; 0%/);
 assert.match(text,/Unknown result: observed=not supplied; eligible=12; No valid comparable rate/);
 assert.match(text,/Unnamed layer: observed=3; eligible=0; No valid comparable rate/);
 assert.match(text,/Selection is an analytical choice/);
});

test('full Rosetta export uses the existing private-import contract without losing any entered field or granting transfer consent',async()=>{
 const p=base();p.observations[1].enabled=false;p.observations[1].scope='Original catchment and period';
 p.observations.push({...observation('c','Other','Incomplete source','',''),scope:'Unknown'});
 p.strata=[{id:'s1',name:'Group with a real zero',observed:'0',eligible:'12',source:'Synthetic local count',finding:'Not a causal estimate'},
  {id:'s2',name:'Group with a missing count',observed:'',eligible:'12',source:'',finding:'Unmeasured'}];
 p.recipientWords='User-reported experience, not verified testimony';p.gates.Acceptable='user-supported';
 const before=structuredClone(p),createdAt='2026-12-07T16:00:00Z';
 const exported=await buildRosettaInquiryTransfer(p,{bundleId:'b0000000-0000-4000-8000-000000000001',createdAt,selectedFactor:'without'});
 assert.deepEqual(p,before,'Export must not change the live worksheet.');
 assert.deepEqual(await validatePanoramaInquiryTransfer(JSON.parse(JSON.stringify(exported))),exported);
 const payload=JSON.parse(exported.records[0].payloadJson);
 assert.deepEqual(payload.inquiry,before);assert.equal(payload.view.selectedFactor,'without');
 assert.equal(payload.evidenceState,'USER_ENTERED_NOT_INDEPENDENTLY_VERIFIED');
 assert.equal(payload.providerConsent,false);assert.equal(payload.actionAuthorized,false);
 assert.deepEqual(exported.records[0].sourceIds,[],'Entered source names must not become authenticated source records.');
 const summaries=exported.records.map(record=>record.summary).join('\n');
 assert.match(summaries,/Official plan[\s\S]*Reading: Target defined[\s\S]*Source supplied: Policy record/);
 assert.match(summaries,/EXCLUDED FROM CURRENT ANALYSIS: People's experience/);
 assert.ok(!summaries.includes(p.observations[1].reading),'Deselected readings remain in originals, outside the external-review summaries.');
 assert.match(summaries,/Observed numerator: 0\nEligible denominator: 12/);
 assert.match(summaries,/Observed numerator: Not supplied\nEligible denominator: 12/);
 assert.equal(exported.records[0].inputIds.length,exported.records.length-1);
 const snapshot=await buildPanoramaInquirySnapshot(exported,{requestId:'c0000000-0000-4000-8000-000000000001',organizationId:'d0000000-0000-4000-8000-000000000001',receivedBy:'synthetic-reviewer',receivedAt:createdAt});
 assert.deepEqual((await validatePanoramaInquirySnapshot(snapshot)).bundle,exported);
 assert.deepEqual(JSON.parse(snapshot.bundle.records[0].payloadJson).inquiry,before);
 assert.equal(snapshot.interventionAuthorized,false);assert.equal(snapshot.externalCommunicationAuthorized,false);
 assert.equal(panoramaInquiryPlanningReport(snapshot).sections.question,p.question);
 assert.match(exported.records[0].limitations,/inspect the exact model-transfer preview/);
 p.observations[0].reading='Later edit';assert.equal(JSON.parse(exported.records[0].payloadJson).inquiry.observations[0].reading,before.observations[0].reading);
});

test('full inquiry export visibly rejects missing questions, oversize records and altered payloads instead of shortening them',async()=>{
 const p=base(),options={bundleId:'b0000000-0000-4000-8000-000000000002',createdAt:'2026-12-07T16:00:00Z'};
 await assert.rejects(buildRosettaInquiryTransfer({...p,question:''},options),/Original question must be nonempty/);
 await assert.rejects(buildRosettaInquiryTransfer({...p,terrain:'x'.repeat(128001)},options),(error:any)=>error.status===413&&/exceeds/.test(error.message));
 const exported=await buildRosettaInquiryTransfer(p,options);
 exported.records[0].payloadJson=exported.records[0].payloadJson.replace('Reported burden','Altered burden');
 await assert.rejects(validatePanoramaInquiryTransfer(exported),/fingerprint does not match/);
 const incomplete=await buildRosettaInquiryTransfer(p,options);incomplete.records.pop();
 await assert.rejects(validatePanoramaInquiryTransfer(incomplete),/Every dependency must be included/);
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
test("the first printable non-zero rate carries its rounding band instead of a doubled point estimate",()=>{
 const p=base();
 p.strata=[{id:"s1",name:"Boundary count",observed:"1",eligible:"2000",source:"Synthetic count",finding:""},
  {id:"s2",name:"Ordinary rate",observed:"3",eligible:"7",source:"Synthetic count",finding:""},
  {id:"s3",name:"Measured zero",observed:"0",eligible:"12",source:"Synthetic count",finding:""}];
 // 1 of 2000 is 50 per 100,000, the smallest accepted rate. One decimal place prints it as
 // 0.1 percent, which is 100 per 100,000: the printed figure doubles a rate on the boundary.
 assert.equal(validRate(p.strata[0]),0.1);
 assert.deepEqual([rateBand(0.1).per100k,rateBand(0.1).per100kLow,rateBand(0.1).per100kHigh,rateBand(0.1).material],[100,50,150,true]);
 assert.equal(rateBand(42.9).material,false);
 assert.equal(rateText(p.strata[0]),"0.1% (50 to 150 per 100,000)");
 assert.equal(rateText(p.strata[1]),"42.9%");
 assert.equal(rateText(p.strata[2]),"0%");
 const text=createBrief(p);
 assert.match(text,/Boundary count: observed=1; eligible=2000; 0.1% \(50 to 150 per 100,000\) of the user-entered eligible denominator/);
 assert.match(text,/Ordinary rate: observed=3; eligible=7; 42.9% of the user-entered eligible denominator/);
});
