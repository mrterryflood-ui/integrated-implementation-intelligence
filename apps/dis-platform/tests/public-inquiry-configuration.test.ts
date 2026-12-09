import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {createRequire} from "node:module";
import {build} from "esbuild";
import CouncilLab from "../app/council-lab";
import CouncilPage from "../app/council/page";
import {APPROVED_AI_ORIGIN} from "../lib/approved-inference";
import {publicInquiryConfiguration,privateCouncilConfiguration} from "../lib/public-inquiry-configuration";
import {readPublicInquiryConfiguration,type PublicInquiryConfiguration} from "../lib/public-review-providers";

const routerFixture={DIS_AI_TRANSPORT:"openrouter",AI_GATEWAY_MODEL:"openai/fixture-model",OPENROUTER_API_KEY:"synthetic-router-token-only"};
const peerFixture={DIS_PUBLIC_RESEARCH_TOKEN:"p".repeat(43),DIS_PUBLIC_RESEARCH_PROVIDERS:"Gemini,OpenAI"};
const empty:PublicInquiryConfiguration={defaultProvider:null,reviewProviders:[],peerReviewConfigured:false,availability:"NOT_CHECKED"};
const render=(publicInquiry?:PublicInquiryConfiguration,privateReady=false)=>renderToStaticMarkup(React.createElement(CouncilLab,{publicInquiry,privateReady,authenticated:privateReady}));
function uncheckedPrivacyConsents(html:string,expectedCount:number){
 const labels=[...html.matchAll(/<label class="privacy-consent">([\s\S]*?)<\/label>/g)].map(match=>match[1]);
 assert.equal(labels.length,expectedCount);
 for(const label of labels){assert.ok(label.includes('type="checkbox"'));assert.ok(!label.includes('checked=""'),"external transfer consent starts unchecked");}
}
function explicitSelectForLabel(html:string,text:string){
 const labels=[...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/g)];
 // These selector labels must be plain text; do not strip markup to make a malformed label pass.
 const matching=labels.filter(label=>label[2].replace(/\s+/g," ").trim()===text);
 assert.equal(matching.length,1,"the visible label must remain exactly "+text+" independent of its options");
 const id=matching[0][1].match(/\bfor="([^"]+)"/)?.[1];
 assert.ok(id,"the stable label must identify its select");
 const selects=[...html.matchAll(/<select\b([^>]*)>/g)].filter(select=>select[1].includes('id="'+id+'"'));
 assert.equal(selects.length,1,"the label must reference exactly one actual selector");
}
const providerSelectCount=(html:string)=>[...html.matchAll(/<select\b[^>]*\bid="(?:public-research-provider|public-backup-research-provider)"/g)].length;

test("an unconfigured public inquiry offers scholarly sources without advertising a default AI provider",()=>{
 const html=render(empty);
 assert.ok(html.includes("No AI provider is configured for this public inquiry."),"the public status must describe the actual source-only configuration");
 assert.ok(html.includes("You can still search public sources with your consent."));
 assert.ok(!html.includes("Neon is the default"),"an absent AI route must not be advertised as the default");
 assert.ok(html.includes("Explore this question"),"source discovery must remain actionable without claiming a multi-model Council");
 assert.equal(providerSelectCount(html),0);
 uncheckedPrivacyConsents(html,1);
 assert.ok(!html.includes("Save plan and checkpoints"),"source-only mode does not release private persistence");
});

test("configuration requires the existing selected transport, model and gateway validators, not leftover variable names",()=>{
 assert.deepEqual(publicInquiryConfiguration({}),empty);
 assert.deepEqual(publicInquiryConfiguration({...routerFixture,DIS_AI_TRANSPORT:"disabled"}),empty);
 assert.deepEqual(publicInquiryConfiguration({AI_GATEWAY_API_KEY:"private-only",OPENAI_API_KEY:"organization-only",...peerFixture,DIS_PUBLIC_RESEARCH_TOKEN:undefined}),empty);
 const configured=publicInquiryConfiguration(routerFixture);
 assert.equal(configured.defaultProvider,"OpenRouter");
 assert.equal(configured.availability,"NOT_CHECKED","no quota ledger or provider availability was inspected");
 for(const patch of [
  {DIS_AI_TRANSPORT:"OpenRouter"},{AI_GATEWAY_MODEL:""},{AI_GATEWAY_MODEL:"private/path/model"},
  {AI_GATEWAY_MODEL:"https://private.example/secret"},{DIS_AI_TRANSPORT:"neon"},
  {AI_GATEWAY_MODEL:"openrouter/auto"},{OPENROUTER_API_KEY:"short"},
  {OPENROUTER_API_KEY:"synthetic token containing spaces"},{OPENROUTER_API_KEY:"x".repeat(4097)},
 ])assert.deepEqual(publicInquiryConfiguration({...routerFixture,...patch}),empty);
});

test("the existing peer token and provider allowlist define explicit alternatives without silently choosing one",()=>{
 const configured=publicInquiryConfiguration({...peerFixture,DIS_PUBLIC_RESEARCH_PROVIDERS:"Gemini,OpenAI,Unknown,OpenAI,LINER,Anthropic,OpenRouter"});
 assert.deepEqual(configured,{...empty,reviewProviders:["Anthropic","OpenAI","Gemini","OpenRouter","LINER"],peerReviewConfigured:true});
 for(const token of [undefined,"", "x".repeat(42),"x".repeat(129),"x".repeat(42)+"!", "a b".repeat(20)])
  assert.deepEqual(publicInquiryConfiguration({...peerFixture,DIS_PUBLIC_RESEARCH_TOKEN:token}),empty);
 assert.deepEqual(publicInquiryConfiguration({...peerFixture,DIS_PUBLIC_RESEARCH_PROVIDERS:"OpenAi,unapproved"}),{...empty,peerReviewConfigured:true});
 const json=JSON.stringify(publicInquiryConfiguration({...routerFixture,...peerFixture}));
 for(const value of [routerFixture.AI_GATEWAY_MODEL,routerFixture.OPENROUTER_API_KEY,peerFixture.DIS_PUBLIC_RESEARCH_TOKEN])assert.ok(!json.includes(value));
});

test("public configuration readback rejects invented availability and unauthorized alternatives",()=>{
 assert.deepEqual(readPublicInquiryConfiguration(empty),empty);
 for(const value of [null,[],{}, {...empty,availability:"AVAILABLE"},{...empty,defaultProvider:"OpenAI"},
  {...empty,reviewProviders:["OpenAI"]},{...empty,reviewProviders:["secret-provider"],peerReviewConfigured:true},
  {...empty,reviewProviders:["OpenAI","OpenAI"],peerReviewConfigured:true}])
  assert.equal(readPublicInquiryConfiguration(value),null);
 assert.deepEqual(readPublicInquiryConfiguration({...empty,untrusted:"not forwarded"}),empty);
});

test("rendered configured/default, alternate-only, unknown and private states retain distinct consent and authority",()=>{
 const configured=render(publicInquiryConfiguration({...routerFixture,...peerFixture}));
 assert.equal(providerSelectCount(configured),2);
 assert.ok(configured.includes("OpenRouter is configured as the default AI route. Provider availability and zero pricing have not been checked."));
 assert.ok(configured.includes('value="" selected="">OpenRouter (configured default)</option>'));
 assert.ok(configured.includes("Your daily allowance, shared server limits and provider availability can limit AI requests"));
 assert.ok(configured.includes("If OpenRouter is unavailable"));
 uncheckedPrivacyConsents(configured,2);

 const alternatives=render(publicInquiryConfiguration(peerFixture));
 assert.equal(providerSelectCount(alternatives),1);
 assert.ok(alternatives.includes("No default AI provider is configured."));
 assert.ok(alternatives.includes('value="" selected="">Default route (no AI configured)</option>'));
 assert.ok(alternatives.includes('<option value="OpenAI">OpenAI</option>'));
 assert.ok(alternatives.includes('<option value="Gemini">Gemini</option>'));
 assert.ok(!alternatives.includes("If OpenRouter is"),"a nonexistent default route cannot offer OpenRouter recovery");
 assert.ok(!alternatives.includes("Backup research provider"),"backup is offered after an explicit provider selection");
 uncheckedPrivacyConsents(alternatives,1);
 assert.ok(alternatives.includes("Allow DIS to send this question to external public source search and AI model providers."));

 const unknown=render();
 assert.equal(providerSelectCount(unknown),0);
 assert.ok(unknown.includes("Provider configuration has not been confirmed."));
 assert.ok(!unknown.includes("Neon is"));
 const malformed=render({...empty,availability:"AVAILABLE"} as unknown as PublicInquiryConfiguration);
 assert.ok(malformed.includes("Provider configuration has not been confirmed."));
 const privateHtml=render(publicInquiryConfiguration(peerFixture),true);
 assert.ok(!privateHtml.includes('aria-label="Public inquiry configuration"'));
 assert.equal(providerSelectCount(privateHtml),0);
 assert.ok(privateHtml.includes("external scholarly search and AI model providers"));
});

test("provider labels identify their rendered selectors without incorporating option text",()=>{
 const configured=render(publicInquiryConfiguration({...routerFixture,...peerFixture}));
 explicitSelectForLabel(configured,"Research provider");
 explicitSelectForLabel(configured,"Backup research provider");
 explicitSelectForLabel(render(publicInquiryConfiguration(peerFixture)),"Research provider");
});

test("private compatibility fields identify only the selected explicit transport and never publish arbitrary model configuration",()=>{
 assert.deepEqual(privateCouncilConfiguration(routerFixture),{model:null,gatewayConfigured:true,transport:"openrouter",availability:"NOT_CHECKED",executionMode:"COUNCIL_CONFIGURATION_REQUIRED",multiModelConfigured:false,configuredModelCount:1,configuredModelOwnerCount:1,configurationIssues:["THREE_DISTINCT_ANALYSIS_MODELS_REQUIRED"]});
 assert.equal(privateCouncilConfiguration({...routerFixture,OPENROUTER_API_KEY:undefined,AI_GATEWAY_API_KEY:"unused"}).gatewayConfigured,false);
 assert.deepEqual(privateCouncilConfiguration({DIS_AI_TRANSPORT:"other",AI_GATEWAY_API_KEY:"fixture",AI_GATEWAY_MODEL:"private-or-secret-config"}),{model:null,gatewayConfigured:false,transport:"disabled",availability:"NOT_CHECKED",executionMode:"NOT_CONFIGURED",multiModelConfigured:false,configuredModelCount:0,configuredModelOwnerCount:0,configurationIssues:["APPROVED_TRANSPORT_NOT_SELECTED","DEFAULT_MODEL_INVALID","APPROVED_CREDENTIAL_NOT_CONFIGURED"]});
 assert.equal(privateCouncilConfiguration({}).gatewayConfigured,false);
});

test("private Council readiness distinguishes configured distinct models from model owners and observed execution",()=>{
 const fixture={...routerFixture,AI_GATEWAY_PRIMARY_A_MODEL:"synthetic/model-a:free",AI_GATEWAY_PRIMARY_B_MODEL:"synthetic/model-b:free",AI_GATEWAY_RED_MODEL:"synthetic/model-c:free"};
 const ready=privateCouncilConfiguration(fixture);
 assert.equal(ready.executionMode,"MULTI_MODEL_COUNCIL");
 assert.equal(ready.multiModelConfigured,true);
 assert.equal(ready.configuredModelCount,3);
 assert.equal(ready.configuredModelOwnerCount,1);
 assert.equal(ready.availability,"NOT_CHECKED");
 assert.deepEqual(ready.configurationIssues,[]);
 const serialized=JSON.stringify(ready);
 for(const [key,value] of Object.entries(fixture).filter(([key])=>key!=="DIS_AI_TRANSPORT"))assert.ok(!serialized.includes(value),key+" must not disclose model selections or credentials");
 const duplicate=privateCouncilConfiguration({...fixture,AI_GATEWAY_RED_MODEL:"synthetic/model-a"});
 assert.equal(duplicate.multiModelConfigured,false,"a :free alias does not create another model");
 assert.equal(duplicate.configuredModelCount,2);
 assert.equal(privateCouncilConfiguration({...fixture,AI_GATEWAY_PLAN_MODEL:"openrouter/auto"}).multiModelConfigured,false);
});

test("actual GET and standalone page read the same pure projection without identity, provider or database calls",async()=>{
 const keys=[...new Set([...Object.keys(routerFixture),...Object.keys(peerFixture),"AI_GATEWAY_API_KEY","VERCEL_OIDC_TOKEN","DIS_DATABASE_URL"])];
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 const originalFetch=globalThis.fetch;
 const globals=globalThis as typeof globalThis&{__publicConfigUnexpectedCalls?:string[]};
 globals.__publicConfigUnexpectedCalls=[];
 mkdirSync("test-results",{recursive:true});
 const directory=mkdtempSync(join(process.cwd(),"test-results/public-configuration-"));
 try{
  const outfile=join(directory,"council-route.cjs");
  await build({entryPoints:["app/api/council/route.ts"],outfile,bundle:true,platform:"node",format:"cjs",packages:"external",logLevel:"silent",plugins:[{
   name:"forbid-identity-and-database-effects",setup(builder){
    builder.onResolve({filter:/^(@vercel\/oidc|@clerk\/nextjs\/server)$|\/lib\/postgres$/},args=>({path:args.path,namespace:"configuration-fixture"}));
    builder.onLoad({filter:/.*/,namespace:"configuration-fixture"},args=>({loader:"js",contents:args.path==="@vercel/oidc"
     ? 'export async function getVercelOidcToken(){globalThis.__publicConfigUnexpectedCalls.push("oidc");throw Error("Unexpected OIDC discovery")}'
     :args.path==="@clerk/nextjs/server"
     ? 'export async function auth(){globalThis.__publicConfigUnexpectedCalls.push("identity");throw Error("Unexpected identity lookup")}'
     : 'export function postgres(){globalThis.__publicConfigUnexpectedCalls.push("database");throw Error("Unexpected database access")}'}));
   },
  }]});
  const api=createRequire(import.meta.url)(outfile) as {GET:()=>Promise<Response>};
  globalThis.fetch=async()=>{globals.__publicConfigUnexpectedCalls!.push("network");throw Error("Unexpected network request")};
  for(const fixture of [{},{...routerFixture},{...peerFixture},{...routerFixture,...peerFixture},{...routerFixture,AI_GATEWAY_MODEL:"https://private.example/credential",AI_GATEWAY_API_KEY:"never-publish-this"}]){
   for(const key of keys)delete process.env[key];
   Object.assign(process.env,fixture);
   const response=await api.GET();assert.equal(response.status,200);
   assert.equal(response.headers.get("cache-control"),"no-store");
   const data=await response.json();
   assert.deepEqual(data.publicInquiry,publicInquiryConfiguration(fixture));
   assert.deepEqual(data.runtime,privateCouncilConfiguration(fixture));
   assert.ok(Array.isArray(data.members)&&data.members.length>0,"the existing council registry remains present");
   assert.equal(data.members.find((member:any)=>member.id==="deming")?.name,"Quality systems lens","unreviewed biographies use a neutral method label without changing the ID");
   assert.equal(data.members.find((member:any)=>member.id==="socrates")?.name,"Socrates","the reviewed canonical biography remains named with its original ID");
   assert.ok(Array.isArray(data.defaultRed)&&data.defaultRed.length>0);
   assert.ok(data.operatingContract);
   const serialized=JSON.stringify(data);
   for(const value of ["https://private.example/credential","never-publish-this",routerFixture.OPENROUTER_API_KEY,APPROVED_AI_ORIGIN,peerFixture.DIS_PUBLIC_RESEARCH_TOKEN])assert.ok(!serialized.includes(value));
   const standalone=renderToStaticMarkup(React.createElement(CouncilPage));
   const expected=publicInquiryConfiguration(fixture);
   assert.ok(standalone.includes(expected.defaultProvider?"OpenRouter is configured":expected.reviewProviders.length?"No default AI provider is configured":"No AI provider is configured"));
  }
  assert.deepEqual(globals.__publicConfigUnexpectedCalls,[],"metadata retrieval must not discover credentials, probe providers, or call a model/database");
 }finally{
  globalThis.fetch=originalFetch;delete globals.__publicConfigUnexpectedCalls;
  for(const[key,value]of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;
  rmSync(directory,{recursive:true,force:true});
 }
});
