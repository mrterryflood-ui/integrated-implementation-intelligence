import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {publicQuestion,publicAiModel,publicSourceLeads,PUBLIC_AI_DAILY_LIMIT} from "../lib/public-inquiry";

test("anonymous public question accepts valid nonsensitive text without requiring an account",()=>{
 const q=publicQuestion("How does evidence change an implementation decision?");
 assert.equal(q.ok,true);if(q.ok)assert.equal(q.question,"How does evidence change an implementation decision?");
});
test("public question rejects empty/oversize/identifying private information",()=>{
 for(const item of ["", "short","a".repeat(501),"What about John@example.org?", "My MRN: A912302 diagnosis", "Patient DOB: 01/01/2000 and medicine"]){
  const result=publicQuestion(item);
  assert.equal(result.ok,false,"must reject "+item.slice(0,25));
 }
});
test("public provider selection never implicitly selects a fallback or non-Neon vendor",()=>{
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"neon",AI_GATEWAY_MODEL:"openai/gpt-5-4-mini"}),"openai/gpt-5-4-mini");
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"neon",AI_GATEWAY_MODEL:""}),null);
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"direct",AI_GATEWAY_MODEL:"openai/gpt-5-4-mini"}),null);
 assert.equal(publicAiModel({DIS_AI_TRANSPORT:"neon",AI_GATEWAY_MODEL:"evil/path/other"}),null);
});
test("only nonempty public HTTPS scholarly passages are passed to a public model",()=>{
 const records=[
  {id:"S1",title:"Evidence one",url:"https://doi.org/10.0000/test",abstract:"This is a hypothetical public research passage.",year:2025},
  {id:"S2",title:"Empty",url:"https://example.org",abstract:null,year:2025},
  {id:"E1",title:"Private",url:"https://example.org",abstract:"Do not transfer",year:2025},
  {id:"S3",title:"Insecure",url:"http://example.org",abstract:"Do not transfer",year:2025}
 ];
 const leads=publicSourceLeads(records);
 assert.deepEqual(leads.map(x=>x.id),["S1"]);
 assert.equal(leads[0].abstract,records[0].abstract);
});
test("shared public inference has hard server-side single-call daily cap in initial owner-authorized canary",()=>{
 assert.equal(PUBLIC_AI_DAILY_LIMIT,1);
 const src=readFileSync("app/api/public-inquiry/route.ts","utf8");
 assert.match(src,/ON CONFLICT\(subject_id,usage_day\)/);
 assert.match(src,/dis_council_usage\.calls<\$\{PUBLIC_AI_DAILY_LIMIT\}/);
 assert.match(src,/readNeonModelCatalog/);
 assert.match(src,/reserveSingleDailyCall\(\)/);
 assert.match(src,/requestNeonInference\("chat"/);
 assert.doesNotMatch(src,/getVercelOidcToken|ai-gateway\.vercel\.sh/);
});
test("public API enforces same-origin explicit consent and avoids Clerk auth",()=>{
 const src=readFileSync("app/api/public-inquiry/route.ts","utf8");
 assert.match(src,/sameOriginRequestFailure\(req\)/);
 assert.match(src,/allowExternalResearch!==true/);
 assert.match(src,/publicQuestion\(data\?\.prompt\)/);
 assert.doesNotMatch(src,/auth\(\)|ClerkProvider|userId/);
});
test("existing public Council UI uses new public endpoint and protects deeper saves",()=>{
 const src=readFileSync("app/council-lab.tsx","utf8");
 const page=readFileSync("app/page.tsx","utf8");
 assert.match(src,/usePrivate\?"\/api\/council":"\/api\/public-inquiry"/);
 assert.match(src,/\{usePrivate&&<div className="case-save"/);
 assert.match(page,/authenticated=\{Boolean\(userId\)\}/);
 assert.doesNotMatch(src,/loading\|\|!privateReady\|\|prompt/);
});
