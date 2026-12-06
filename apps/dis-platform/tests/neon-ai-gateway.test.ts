/** Synthetic transports only. These tests never contact Neon or a model vendor. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {NEON_AI_GATEWAY_ORIGIN as origin,NEON_AI_RECIPIENT,NEON_CATALOG_MAX_AGE_MS,NeonGatewayError,neonGatewayConfiguration,neonModelAvailability,readNeonModelCatalog,requestNeonInference,type NeonModelCatalog} from '../lib/ai-gateway-neon';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {askKnowledgeProvider,knowledgeProviderStatus,observedKnowledgeProviders,type KnowledgeProvider} from '../lib/organizations/knowledge-provider';
import {recordPassages} from '../lib/organizations/knowledge-passages';
import {infer,convene} from '../lib/council-runtime';

const env={
 DIS_AI_TRANSPORT:'neon',NEON_AI_GATEWAY_BASE_URL:origin,NEON_AI_GATEWAY_TOKEN:'fixture-neon-invoke-token-not-real',
 DIS_ORG_ASK_ENABLED:'true',DIS_ORG_ASK_OPENAI_MODEL:'gpt-5-4-mini',DIS_ORG_ASK_GEMINI_MODEL:'gemini-3-5-flash-lite',
 DIS_ORG_ASK_OPENAI_API_KEY:'fixture-direct-openai-never-forward',DIS_ORG_ASK_GEMINI_API_KEY:'fixture-direct-gemini-never-forward',
 AI_GATEWAY_API_KEY:'fixture-legacy-vercel-never-forward',VERCEL_OIDC_TOKEN:'fixture-oidc-never-forward',
 AI_GATEWAY_MODEL:'openai/gpt-5-4-mini',AI_GATEWAY_PRIMARY_A_MODEL:'openai/gpt-5-4-mini',
 AI_GATEWAY_PRIMARY_B_MODEL:'google/gemini-3-5-flash-lite',AI_GATEWAY_RED_MODEL:'anthropic/claude-haiku-4-5',
 AI_GATEWAY_SYNTHESIS_MODEL:'openai/gpt-5-4-mini',AI_GATEWAY_PLAN_MODEL:'openai/gpt-5-4-mini',
};
const rows=()=>[
 {id:'gpt-5-4-mini',owned_by:'openai',enabled:true},
 {id:'gpt-another',owned_by:'openai',enabled:true},
 {id:'gemini-3-5-flash-lite',owned_by:'google',enabled:true},
 {id:'claude-haiku-4-5',owned_by:'anthropic',enabled:true},
];
const catalog=(enabled=true)=>({object:'list',data:rows().map(row=>({...row,enabled,...(enabled?{}:{unavailable_reason:'credits_required'})}))});
const observed=():NeonModelCatalog=>({state:'OBSERVED',observedAt:new Date().toISOString(),endpoint:origin+'/v1/models',reason:null,models:rows().map(row=>({id:row.id,owner:row.owned_by as 'openai'|'google'|'anthropic',enabled:true,unavailableReason:null}))});
const wire=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
type Call={url:string;init:RequestInit};
function transport(replies:Array<()=>Response>,maxBytes=524288){
 const calls:Call[]=[];
 const fetcher=(async(input:RequestInfo|URL,init:RequestInit={})=>{
  calls.push({url:String(input),init});
  const reply=replies[calls.length-1];assert.ok(reply,'No hidden retry or fallback is allowed');return reply();
 }) as typeof fetch;
 return{calls,fetcher,budget:new NetworkBudget(2,3000,maxBytes,fetcher)};
}
function safe(error:unknown,code?:string){
 assert.ok(error instanceof NeonGatewayError);
 if(code)assert.equal(error.code,code);
 for(const secret of [env.NEON_AI_GATEWAY_TOKEN,env.DIS_ORG_ASK_OPENAI_API_KEY,env.DIS_ORG_ASK_GEMINI_API_KEY,env.AI_GATEWAY_API_KEY,env.VERCEL_OIDC_TOKEN])assert.equal(String(error).includes(secret),false);
 return true;
}
const passages=recordPassages({id:'00000000-0000-4000-8000-000000000001',version:1,digest:'a'.repeat(64),title:'Synthetic retained source',kind:'evidence',body:{bundle:{records:[{title:'Synthetic capacity note',summary:'The proposed digital skills pilot requires available instructors and local access.'}]}}});
const rawAnswer=()=>({claims:[{text:'The supplied note describes proposed delivery requirements.',citations:[{id:passages[0].id,quote:passages[0].text}]}],questions:['Who should verify delivery capacity?'],unknowns:['Actual capacity has not been established.']});
function answer(provider:KnowledgeProvider,raw:unknown=rawAnswer()){
 return provider==='gpt'
  ?{model:env.DIS_ORG_ASK_OPENAI_MODEL,status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(raw)}]}]}
  :{modelVersion:env.DIS_ORG_ASK_GEMINI_MODEL,candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(raw)}]}}]};
}
async function withEnvironment<T>(values:Record<string,string|undefined>,work:()=>Promise<T>){
 const old=Object.fromEntries(Object.keys(values).map(key=>[key,process.env[key]]));
 try{for(const [key,value]of Object.entries(values))if(value===undefined)delete process.env[key];else process.env[key]=value;return await work();}
 finally{for(const[key,value]of Object.entries(old))if(value===undefined)delete process.env[key];else process.env[key]=value;}
}

test('Neon configuration pins the reviewed HTTPS origin and rejects unsafe or incomplete configuration without network',async()=>{
 assert.equal(neonGatewayConfiguration(env).origin,origin);
 assert.equal(neonGatewayConfiguration({...env,NEON_AI_GATEWAY_BASE_URL:origin+'/'}).origin,origin);
 const forbidden=[
  {...env,DIS_AI_TRANSPORT:undefined},{...env,NEON_AI_GATEWAY_TOKEN:undefined},
  {...env,NEON_AI_GATEWAY_TOKEN:'short'},{...env,NEON_AI_GATEWAY_TOKEN:'token with whitespace'},
  ...['http://'+new URL(origin).host,origin+'.untrusted.test',origin+'/v1',origin+'?token=secret','https://user:secret@'+new URL(origin).host,'https://untrusted.test',origin+':443'].map(base=>({...env,NEON_AI_GATEWAY_BASE_URL:base})),
 ];
 for(const bad of forbidden){
  assert.throws(()=>neonGatewayConfiguration(bad),e=>safe(e,'not_configured'));
  const t=transport([]);
  const status=await readNeonModelCatalog(bad,t.budget);
  assert.equal(status.state,'NOT_CONFIGURED');assert.equal(t.calls.length,0);
  await assert.rejects(requestNeonInference('chat','gpt-5-4-mini',{},bad,t.budget),e=>safe(e,'not_configured'));
 }
});

test('catalog provenance and freshness reject absent, duplicate, wrong-owner and stale model identities',async()=>{
 const valid=observed();
 assert.equal(neonModelAvailability('openai/gpt-5-4-mini',valid).model?.identity,'openai/gpt-5-4-mini');
 for(const [requested,current,owner,code]of [
  ['gpt-absent',valid,undefined,'model_not_listed'],
  ['google/gpt-5-4-mini',valid,undefined,'model_owner_mismatch'],
  ['gpt-5-4-mini',valid,'google','model_owner_mismatch'],
  ['openai/../../model',valid,undefined,'model_not_selected'],
  ['gpt-5-4-mini',{...valid,models:[...valid.models,valid.models[0]]},undefined,'catalog_invalid'],
  ['gpt-5-4-mini',{...valid,observedAt:new Date(Date.now()-NEON_CATALOG_MAX_AGE_MS-1000).toISOString()},undefined,'catalog_stale'],
  ['gpt-5-4-mini',{...valid,observedAt:new Date(Date.now()+60000).toISOString()},undefined,'catalog_stale'],
  ['gpt-5-4-mini',{...valid,endpoint:'https://untrusted.test/v1/models'},undefined,'catalog_stale'],
 ] as Array<[string,NeonModelCatalog,'google'|undefined,string]>){
  const result=neonModelAvailability(requested,current,owner);assert.equal(result.available,false);assert.equal(result.reason,code);
 }
 for(const data of [{data:[...rows(),rows()[0]]},{data:[{id:'../../arbitrary',owned_by:'openai',enabled:true}]},{models:rows()},{data:null}]){
  const t=transport([()=>wire(data)]),status=await readNeonModelCatalog(env,t.budget);
  assert.equal(status.state,'UNAVAILABLE');assert.equal(status.reason,'catalog_invalid');assert.deepEqual(status.models,[]);
 }
 const unknown=transport([()=>wire({data:[{id:'gpt-5-4-mini',owned_by:'untrusted',enabled:true}]})]);
 assert.equal(neonModelAvailability('gpt-5-4-mini',await readNeonModelCatalog(env,unknown.budget)).reason,'model_not_listed');
});

test('catalog failures, malicious reasons and redirect bodies are safe and never become model availability',async()=>{
 const redirect=()=>{const response=wire(catalog());Object.defineProperty(response,'redirected',{value:true});return response;};
 const fixtures:Array<{reply:()=>Response;reason:string}>=[
  {reply:()=>wire({error:{message:env.NEON_AI_GATEWAY_TOKEN}},401),reason:'authentication_required'},
  {reply:()=>wire({error:{message:env.NEON_AI_GATEWAY_TOKEN}},403),reason:'scope_denied'},
  {reply:()=>wire({},429),reason:'rate_limited'},
  {reply:()=>wire({unavailable_reason:'credits_required',recovery_url:'https://untrusted.test/'+env.NEON_AI_GATEWAY_TOKEN},402),reason:'credits_required'},
  {reply:()=>wire({unavailable_reason:env.NEON_AI_GATEWAY_TOKEN},500),reason:'gateway_unavailable'},
  {reply:()=>new Response('{broken',{headers:{'Content-Type':'application/json'}}),reason:'catalog_unavailable'},
  {reply:redirect,reason:'catalog_unavailable'},
  {reply:()=>new Response('x'.repeat(524289),{headers:{'Content-Type':'application/json'}}),reason:'catalog_unavailable'},
 ];
 for(const fixture of fixtures){
  const t=transport([fixture.reply]),result=await readNeonModelCatalog(env,t.budget);
  assert.equal(result.state,'UNAVAILABLE');assert.equal(result.reason,fixture.reason);assert.deepEqual(result.models,[]);
  assert.equal(JSON.stringify(result).includes(env.NEON_AI_GATEWAY_TOKEN),false);assert.equal(t.calls.length,1);
 }
});

test('Council distinguishes model variety from independently identified providers',async()=>{
 await withEnvironment({...env,AI_GATEWAY_FORCE_MULTIPROVIDER:'true'},async()=>{
  const input={prompt:'How should a synthetic service validate delivery?',count:4,redCount:2,selected:[],redSelected:[],depth:'Standard'};
  for(const [identities,expected]of [
   [['openai/gpt-5-4-mini','openai/gpt-another','openai/gpt-third'],1],
   [['gpt-5-4-mini','gemini-3-5-flash-lite','claude-haiku-4-5'],0],
   [['openai/gpt-5-4-mini','google/gemini-3-5-flash-lite','anthropic/claude-haiku-4-5'],3],
  ] as Array<[string[],number]>){
   let calls=0;
   const result=await convene(input,{
    research:async()=>({sources:[],status:'NO_RESULTS'}),
    infer:async()=>({ok:true,text:'Proposed validation requires local testing; outcomes are unknown.',model:identities[calls++]||identities[0]}),
   });
   assert.equal(result.modelProvenance?.verifiedProviderCount,expected);
   assert.equal(result.modelProvenance?.independentSystemsVerified,expected===3);assert.equal(calls,5);
  }
 });
});

// The transport helper remains a historical standalone adapter. No application
// entrypoint may reactivate it or use direct legacy keys as an implicit fallback.
test('retired Neon organization and Council paths reject without any egress',async()=>{
 const t=transport([]);const status=await observedKnowledgeProviders(env,t.budget);
 assert.equal(t.calls.length,0);assert.ok(status.providers.every(provider=>!provider.configured&&!provider.canExecute&&provider.availability==='NOT_CONFIGURED'));
 for(const provider of ['gpt','gemini'] as const)await assert.rejects(askKnowledgeProvider(provider,'{}',passages,env,t.budget),/not configured/);
 await withEnvironment(env,async()=>{const result=await infer('synthetic','question',undefined,t.fetcher);assert.equal(result.ok,false);assert.equal(result.unavailableReason,'NOT_CONFIGURED');});
 assert.equal(t.calls.length,0);
});
