import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {publicBiomedicalEvidence,publicBiomedicalTopic} from "../lib/public-biomedical-evidence";
const question="According to recent peer-reviewed research, which implementation strategies improve follow-up colonoscopy completion after a positive fecal immunochemical test (FIT)? Distinguish evidence from uncertainty and cite sources.";
const syntheticRecords={
 resultList:{result:[
  {source:"MED",id:"38123456",title:"SYNTHETIC follow-up program study",pubYear:"2024",doi:"10.1234/fictional",
   abstractText:"<h4>Methods</h4> Synthetic-only patient navigation study. <b>Results</b> This is a test fixture, not a real study."},
  {source:"PPR",id:"PPR1234",title:"Unreviewed preprint",pubYear:"2026",doi:"10.1234/preprint",
   abstractText:"Never copy a preprint as PubMed-indexed evidence"},
  {source:"MED",id:"38123457",title:"No abstract",pubYear:"2024",doi:"10.1234/empty",abstractText:""}
 ]}};
const valid=async(input:RequestInfo|URL,options?:RequestInit)=>{
 const url=new URL(String(input)),query=url.searchParams.get("query")||"";
 assert.equal(url.origin,"https://www.ebi.ac.uk");
 assert.match(query,/SRC:MED/);
 assert.match(query,/FIRST_PDATE:\[2020-11-28 TO 2026-11-28\]/);
 assert.ok(query.includes("colonoscopy"));
 assert.equal(options?.headers&&"Accept" in (options.headers as object),true);
 return new Response(JSON.stringify(syntheticRecords),{status:200,headers:{"Content-Type":"application/json"}});
};
test("real public biomedical question has bounded user-derived topic, non-biomedical question does not transfer",()=>{
 assert.equal(publicBiomedicalTopic(question),"follow-up colonoscopy fit");
 assert.equal(publicBiomedicalTopic("How should a nonprofit improve grant budgeting?"),null);
});
test("Europe PMC result requires MED source and actual nonempty abstract; source DOI is retained",async()=>{
 const r=await publicBiomedicalEvidence(question,valid as typeof fetch,new Date("2026-11-28T18:00:00Z"));
 assert.equal(r.status,"PUBMED_ABSTRACTS");
 assert.equal(r.sources.length,1);
 assert.equal(r.sources[0].id,"S1");
 assert.equal(r.sources[0].url,"https://doi.org/10.1234/fictional");
 assert.ok(r.sources[0].abstract.includes("Synthetic-only"));
 assert.ok(!r.sources[0].abstract.includes("<h4>"));
});
test("provider 429 is unavailable, never evidence absent or model success",async()=>{
 const denied=async()=>new Response(JSON.stringify({reason:"daily_budget"}),{status:429});
 const r=await publicBiomedicalEvidence(question,denied as typeof fetch,new Date("2026-11-28T18:00:00Z"));
 assert.equal(r.status,"UNAVAILABLE");assert.equal(r.error,"EUROPE_PMC_HTTP_429");
 assert.equal(r.sources.length,0);
});
test("research fallback never creates unrelated domain evidence or hits a provider",async()=>{
 let calls=0;const provider=async()=>{calls++;return new Response("{}",{status:200})};
 const r=await publicBiomedicalEvidence("How can an electrical contractor compare procurement costs?",provider as typeof fetch,new Date());
 assert.equal(calls,0);assert.equal(r.status,"NOT_APPLICABLE");
});
test("real DIS route distinguishes provider unavailability and sources before any model invocation",()=>{
 const code=readFileSync("app/api/public-inquiry/route.ts","utf8");
 assert.match(code,/publicBiomedicalEvidence\(question\)/);
 assert.match(code,/sourceProvider="Europe PMC \/ PubMed"/);
 assert.match(code,/providerErrors/);
 assert.match(code,/RESEARCH_PROVIDER_UNAVAILABLE/);
 const retrieval=code.indexOf("publicBiomedicalEvidence(question)");
 const preflight=code.search(/await\s+preflightApprovedModel\s*\(/);
 const inference=code.search(/await\s+requestApprovedInference\s*\(/);
 assert.ok(retrieval>=0&&preflight>retrieval&&inference>preflight,"Retrieve sources before model preflight and inference");
 assert.ok(code.indexOf("publicBiomedicalEvidence(question)")<code.lastIndexOf("reservePublicInquiry(db,quotaRequest,policy)"));
});


test("a named trial must match its DOI even when the index also returns a readable unrelated paper",async()=>{
 const asked="What were the patient outcomes (DOI 10.1234/FICTIONAL)? End with a citation.";
 const lookup=async(input:RequestInfo|URL)=>{
  assert.match(new URL(String(input)).searchParams.get("query")||"",/DOI:"10\.1234\/fictional"/);
  const rows=syntheticRecords.resultList.result;
  return Response.json({resultList:{result:[{...rows[0],id:"38123458",doi:"10.5555/unrelated"},rows[0]]}});
 };
 const result=await publicBiomedicalEvidence(asked,lookup as typeof fetch,new Date("2026-11-28"));
 assert.deepEqual(result.sources.map(record=>record.doi),["10.1234/fictional"]);
});
