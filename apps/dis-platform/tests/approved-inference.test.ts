/** Synthetic provider responses only. No credentials, catalog or inference calls leave this process. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedModel,approvedInferenceConfigurationIssues,preflightApprovedModel,requestApprovedInference,ApprovedInferenceError} from '../lib/approved-inference';
import {research,infer} from '../lib/council-runtime';
const env={DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-openrouter-key-only',AI_GATEWAY_MODEL:'openai/synthetic:free'};
const wire=(data:unknown,status=200)=>Response.json(data,{status});
const catalog=(pricing:unknown={prompt:'0',completion:'0',request:'0'},patch:Record<string,unknown>={})=>({data:[{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing,...patch}]});
const completion=(patch:Record<string,unknown>={})=>({id:'synthetic-response',model:'openai/synthetic',choices:[{finish_reason:'stop',message:{content:'A cautious cited preliminary response [S1].'}}],usage:{cost:0},...patch});

test('missing, disabled or retired transports cause zero network calls and no implicit paid model selection',async()=>{
 let calls=0;const fetcher=(async()=>{calls++;throw Error('unexpected network')}) as typeof fetch;
 for(const changed of [{},{...env,DIS_AI_TRANSPORT:'disabled'},{...env,DIS_AI_TRANSPORT:'neon'},{...env,DIS_AI_TRANSPORT:'vercel'},{...env,OPENROUTER_API_KEY:''},{...env,AI_GATEWAY_MODEL:'openrouter/auto'},{...env,AI_GATEWAY_MODEL:'openai/synthetic:online'}]){
  assert.equal(approvedModel(changed),null);assert.deepEqual(await preflightApprovedModel(changed,undefined,fetcher),{ok:false,reason:'NOT_CONFIGURED'});
 }
 assert.equal(approvedModel(env,'google/not-explicitly-selected'),null);assert.equal(calls,0);
 assert.equal(approvedModel({...env,AI_GATEWAY_MODEL:undefined,AI_GATEWAY_PRIMARY_A_MODEL:'openai/leftover'},'openai/leftover'),null,'a role-specific key cannot activate a model behind an unconfigured preview');
});
test('configured model whitespace is normalized consistently without broadening transport, credential or model authority',()=>{
 const configured={...env,AI_GATEWAY_MODEL:'  openai/synthetic:free\n',AI_GATEWAY_PRIMARY_A_MODEL:'\tgoogle/explicit:free  ',AI_GATEWAY_PRIMARY_B_MODEL:'  synthetic/second:free ',AI_GATEWAY_RED_MODEL:' synthetic/challenge:free\n',AI_GATEWAY_SYNTHESIS_MODEL:' synthetic/synthesis:free ',AI_GATEWAY_PLAN_MODEL:'\tsynthetic/plan:free '};
 assert.equal(approvedModel(configured)?.model,'openai/synthetic:free');
 for(const model of ['google/explicit:free','synthetic/second:free','synthetic/challenge:free','synthetic/synthesis:free','synthetic/plan:free']){
  assert.equal(approvedModel(configured,model)?.model,model);
  assert.equal(approvedModel(configured,' '+model+'\n')?.model,model);
 }
 assert.deepEqual(approvedInferenceConfigurationIssues(configured),[]);
 for(const patch of [{DIS_AI_TRANSPORT:' openrouter '},{OPENROUTER_API_KEY:' '+env.OPENROUTER_API_KEY},{AI_GATEWAY_MODEL:' openrouter/auto '},{AI_GATEWAY_MODEL:'openai/synthetic :free'}])assert.equal(approvedModel({...configured,...patch}),null);
 assert.equal(approvedModel(configured,'google/not-explicitly-selected:free'),null);
});
test('configuration diagnostics identify fixed failing gates without returning supplied values or claiming availability',()=>{
 assert.deepEqual(approvedInferenceConfigurationIssues({}),['APPROVED_TRANSPORT_NOT_SELECTED','DEFAULT_MODEL_NOT_CONFIGURED','APPROVED_CREDENTIAL_NOT_CONFIGURED']);
 assert.deepEqual(approvedInferenceConfigurationIssues({...env,DIS_AI_TRANSPORT:'neon'}),['APPROVED_TRANSPORT_NOT_SELECTED']);
 assert.deepEqual(approvedInferenceConfigurationIssues({...env,AI_GATEWAY_MODEL:'https://private.example/model-value'}),['DEFAULT_MODEL_INVALID']);
 assert.deepEqual(approvedInferenceConfigurationIssues({...env,AI_GATEWAY_MODEL:'openrouter/auto'}),['DEFAULT_MODEL_INVALID']);
 assert.deepEqual(approvedInferenceConfigurationIssues({...env,OPENROUTER_API_KEY:'private credential value'}),['APPROVED_CREDENTIAL_NOT_CONFIGURED']);
 assert.deepEqual(approvedInferenceConfigurationIssues(env,'unapproved/model'),['SELECTED_MODEL_NOT_APPROVED']);
 assert.deepEqual(approvedInferenceConfigurationIssues(env),[],'valid configuration is not a provider availability assertion');
 const supplied={DIS_AI_TRANSPORT:'private-transport-value',AI_GATEWAY_MODEL:'https://private.example/model-value',OPENROUTER_API_KEY:'private credential value'};
 const serialized=JSON.stringify(approvedInferenceConfigurationIssues(supplied));
 for(const value of Object.values(supplied))assert.ok(!serialized.includes(value));
});
test('catalog zero pricing must be complete and literal, never unknown, negative, dynamic or paid',async()=>{
 for(const pricing of [undefined,null,[],{}, {prompt:'0'}, {prompt:'0',completion:'1'}, {prompt:'-1',completion:'-1'}, {prompt:'0',completion:'0',request:'0.01'}, {prompt:'',completion:'0'}, {prompt:false,completion:'0'}]){
  const result=await preflightApprovedModel(env,undefined,(async()=>wire(catalog(undefined,{pricing}))) as typeof fetch);
  assert.equal(result.ok,false);if(!result.ok)assert.equal(result.reason,'ZERO_PRICE_NOT_VERIFIED');
 }
 for(const data of [{data:[]},{data:[...catalog().data,...catalog().data]},catalog({prompt:'0',completion:'0'},{context_length:null})])assert.equal((await preflightApprovedModel(env,undefined,(async()=>wire(data)) as typeof fetch)).ok,false);
});
test('one selected model POST applies zero price ceiling, no fallback/web search, and reports observed rather than invented costs',async()=>{
 const preflight=await preflightApprovedModel(env,undefined,(async()=>wire(catalog())) as typeof fetch);assert.ok(preflight.ok);
 let calls=0;
 const invoke=(cost:unknown)=>requestApprovedInference(preflight,[{role:'user',content:'Synthetic public question'}],6000,(async(url,init)=>{
  calls++;assert.equal(String(url),'https://openrouter.ai/api/v1/chat/completions');assert.equal(init?.redirect,'error');assert.equal(init?.credentials,'omit');
  const body=JSON.parse(String(init?.body));assert.equal(body.model,env.AI_GATEWAY_MODEL);assert.equal(body.max_tokens,6000);
  assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0,image:0});assert.equal(body.provider.allow_fallbacks,false);assert.equal(body.provider.data_collection,'deny');assert.deepEqual(body.plugins,[{id:'web',enabled:false}]);
  return wire(completion({usage:cost===undefined?{}:{cost}}));
 }) as typeof fetch,{dataCollection:'deny'});
 assert.equal((await invoke(0)).cost.state,'PROVIDER_REPORTED_ZERO');
 const unknown=await invoke(undefined);assert.equal(unknown.cost.state,'USAGE_COST_UNKNOWN');assert.equal(unknown.cost.reportedUsd,null);
 await assert.rejects(invoke(0.01),error=>error instanceof ApprovedInferenceError&&error.code==='ZERO_PRICE_VIOLATION'&&error.reportedCostUsd===0.01);
 assert.equal(calls,3);
});
test('pre-send context overflow does not emit; rejected versus unknown dispatch never retries',async()=>{
 const preflight=await preflightApprovedModel(env,undefined,(async()=>wire(catalog())) as typeof fetch);assert.ok(preflight.ok);
 let calls=0;const never=(async()=>{calls++;return wire(completion());}) as typeof fetch;
 await assert.rejects(requestApprovedInference(preflight,[{role:'user',content:'x'.repeat(131072)}],6000,never),error=>error instanceof ApprovedInferenceError&&error.disposition==='NOT_SENT');
 await assert.rejects(requestApprovedInference({...preflight,checkedAt:Date.now()-60001},[],1000,never),error=>error instanceof ApprovedInferenceError&&error.disposition==='NOT_SENT');assert.equal(calls,0);
 for(const status of [429,503]){
  const isolated={...preflight,configuration:{...preflight.configuration,model:"fixture/unit-"+status}};
  await assert.rejects(requestApprovedInference(isolated,[{role:'user',content:'question'}],1000,(async()=>{calls++;return wire({},status);}) as typeof fetch),error=>error instanceof ApprovedInferenceError&&error.disposition===(status===429?'REJECTED':'UNCONFIRMED'));
 }
 await assert.rejects(requestApprovedInference({...preflight,configuration:{...preflight.configuration,model:'fixture/lost'}},[{role:'user',content:'question'}],1000,(async()=>{calls++;throw Error('socket lost');}) as typeof fetch),error=>error instanceof ApprovedInferenceError&&error.disposition==='UNCONFIRMED');assert.equal(calls,3);
 await assert.rejects(requestApprovedInference(preflight,[{role:'user',content:'question'}],1000,(async()=>wire(completion({model:'other/wrong'}))) as typeof fetch),error=>error instanceof ApprovedInferenceError&&error.code==='MODEL_RECEIPT_INVALID');
});
test('Council retired-provider failure makes no discovery or inference request; configured Council denies data collection',async()=>{
 const keys=[...Object.keys(env),'NEON_AI_GATEWAY_TOKEN','AI_GATEWAY_API_KEY'];const saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 try{
  Object.assign(process.env,env,{DIS_AI_TRANSPORT:'neon',NEON_AI_GATEWAY_TOKEN:'synthetic-retired-key',AI_GATEWAY_API_KEY:'synthetic-retired-key'});
  let calls=0;const fetcher=(async(_url,init)=>{calls++;if(!init?.body)return wire(catalog());const body=JSON.parse(String(init.body));assert.equal(body.provider.data_collection,'deny');assert.equal(body.max_tokens,4000);return wire(completion());}) as typeof fetch;
  const blocked=await infer('system','question',undefined,fetcher);assert.equal(blocked.ok,false);assert.equal(blocked.unavailableReason,'NOT_CONFIGURED');assert.equal(calls,0);
  process.env.DIS_AI_TRANSPORT='openrouter';const ready=await infer('system','question',undefined,fetcher,4000);assert.equal(ready.ok,true);assert.equal(ready.model,'openai/synthetic');assert.equal(ready.fallbackUsed,false);assert.equal(calls,2);
 }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;}
});
test('scholarly source count is depth-capable and clamps hostile limits without fabricated records',async()=>{
 for(const [requested,expected] of [[undefined,6],[12,12],[24,24],[999,24],[0,1]] as const){
  const findings=await research('synthetic public question',(async(url)=>{assert.equal(new URL(String(url)).searchParams.get('per-page'),String(expected));return wire({results:Array.from({length:30},(_,i)=>({id:'https://openalex.org/W'+i,title:'Synthetic work '+i,abstract_inverted_index:{Synthetic:[0],evidence:[1]}}))});}) as typeof fetch,{limit:requested});
  assert.equal(findings.sources.length,expected);assert.equal(findings.sources[0].abstract,'Synthetic evidence');
 }
});

test('OpenRouter organization answers preserve exact quotes, completeness and no-fallback guards for GPT and Gemini',async()=>{
 const {askKnowledgeProvider,knowledgeProviderStatus}=await import('../lib/organizations/knowledge-provider');
 const {recordPassages}=await import('../lib/organizations/knowledge-passages');
 const {NetworkBudget}=await import('../lib/ecosystem/transport');
 const passages=recordPassages({id:'00000000-0000-4000-8000-000000000001',version:1,digest:'a'.repeat(64),title:'Synthetic source',kind:'evidence',body:{bundle:{records:[{title:'Synthetic source',summary:'The proposed pilot requires verified local delivery capacity before implementation.'}]}}});
 const valid={claims:[{text:'The supplied passage describes a proposed prerequisite.',citations:[{id:passages[0].id,quote:passages[0].text}]}],questions:[],unknowns:[]};
 for(const provider of ['gpt','gemini'] as const){
  const model=provider==='gpt'?'openai/synthetic:free':'google/synthetic:free';
  const configured={...env,DIS_ORG_ASK_ENABLED:'true',DIS_ORG_ASK_OPENAI_MODEL:'openai/synthetic:free',DIS_ORG_ASK_GEMINI_MODEL:'google/synthetic:free'};
  assert.equal(knowledgeProviderStatus(provider,configured).canExecute,false,'configuration alone is not a live catalog receipt');
  for(const variant of ['valid','incomplete','bad-quote','invalid-json','wrong-model','oversize']){
   let calls=0;
   const fetcher=(async(_url,init)=>{
    calls++;if(!init?.body)return wire({data:[{id:model,context_length:131072,pricing:{prompt:'0',completion:'0'}}]});
    assert.equal(JSON.parse(String(init.body)).provider.data_collection,'deny');
    if(variant==='oversize')return new Response('x'.repeat(524289),{headers:{'Content-Type':'application/json'}});
    const content=variant==='invalid-json'?'not JSON':JSON.stringify(variant==='bad-quote'?{...valid,claims:[{text:'Unsupported',citations:[{id:passages[0].id,quote:'This text is not present in the source passage.'}]}]}:valid);
    return wire({id:'synthetic-org-response',model:variant==='wrong-model'?'other/not-selected':model,usage:{cost:0},choices:[{finish_reason:variant==='incomplete'?'length':'stop',message:{content}}]});
   }) as typeof fetch;
   const pending=askKnowledgeProvider(provider,'{"question":"Synthetic source review"}',passages,configured,new NetworkBudget(2,15000,524288,fetcher));
   if(variant==='valid'){const result=await pending;assert.equal(result.state,'DRAFT_WITH_CITATIONS');assert.equal(result.approvalGranted,false);}else await assert.rejects(pending);
   assert.equal(calls,2,'one metadata read and one exact selected inference; no retry or substitution');
  }
  let calls=0;const boundary=new NetworkBudget(2,15000,524288,(async()=>{calls++;throw Error('unexpected');}) as typeof fetch);
  assert.equal((await askKnowledgeProvider(provider,'{}',[],configured,boundary)).state,'ABSTAIN');
  await assert.rejects(askKnowledgeProvider(provider,'x'.repeat(40001),passages,configured,boundary),/transfer boundary/);assert.equal(calls,0);
 }
});


test('provider rejection receipts reveal only the bounded HTTP status, never upstream body or credentials',async()=>{
 const preflight=await preflightApprovedModel(env,undefined,(async()=>wire(catalog())) as typeof fetch);assert.ok(preflight.ok);
 let calls=0;
 for(const status of [400,401,402,403,404,413,422,429,503]){
  const upstream='private provider detail '+env.OPENROUTER_API_KEY;
  await assert.rejects(requestApprovedInference({...preflight,configuration:{...preflight.configuration,model:'fixture/status-'+status}},[{role:'user',content:'Synthetic public question'}],1000,(async()=>{calls++;return wire({error:upstream},status);}) as typeof fetch),error=>{
   assert.ok(error instanceof ApprovedInferenceError);
   assert.equal(error.code,'PROVIDER_HTTP_'+status);
   assert.equal(error.disposition,status===503?'UNCONFIRMED':'REJECTED');
   assert.match(error.message,new RegExp('HTTP '+status+'\\.'));
   assert.ok(!error.message.includes(upstream));
   assert.ok(!error.message.includes(env.OPENROUTER_API_KEY));
   return true;
  });
 }
 assert.equal(calls,9,'one deliberate dispatch per test case and no automatic retries');
});

test('dedicated key wins and invalid dedicated configuration never borrows a different credential',()=>{
 const specific={...env,WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-test-key'};
 assert.equal(approvedModel(specific)?.token,specific.WRAPAROUND_OPENROUTER_API_KEY);
 assert.equal(approvedModel({...specific,WRAPAROUND_OPENROUTER_API_KEY:''}),null);
});
test('one preflight skips a priced model for an approved free alternative only in adaptive public mode',async()=>{
 const config={...env,AI_GATEWAY_PRIMARY_B_MODEL:'fixture/backup:free'};
 const rows=[...catalog({prompt:'1',completion:'0'}).data,...catalog(undefined,{id:config.AI_GATEWAY_PRIMARY_B_MODEL}).data];
 let reads=0;
 const read:typeof fetch=async()=>{reads++;return wire({data:rows})};
 assert.deepEqual(await preflightApprovedModel(config,undefined,read),{ok:false,reason:'ZERO_PRICE_NOT_VERIFIED'});
 const verified=await preflightApprovedModel(config,undefined,read,true);
 assert.ok(verified.ok);assert.equal(reads,2);
 assert.equal(verified.configuration.model,config.AI_GATEWAY_PRIMARY_B_MODEL);
 for(const [privacy,enabled] of [[{dataCollection:'deny',publicProviderFallback:true},true],[{dataCollection:'allow',publicProviderFallback:true},false],[{dataCollection:'deny'},false]] as const){
  let posts=0;
  await requestApprovedInference(verified,[{role:'user',content:'synthetic'}],50,async(_,init)=>{
   posts++;const body=JSON.parse(String(init?.body));
   assert.equal(body.provider.allow_fallbacks,enabled);
   assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0,image:0});
   assert.equal(body.model,config.AI_GATEWAY_PRIMARY_B_MODEL);
   return wire(completion({model:'fixture/backup'}));
  },privacy);
  assert.equal(posts,1);
 }
});

test('operator readiness uses metadata only and discloses no token, label or upstream body',async()=>{
 const {gatewayReadiness}=await import('../lib/gateway-readiness');
 for(const [label,status,want] of [['synthetic...a42',200,'AUTH_OK_WRAPAROUND_HINT'],['synthetic...xyz',200,'AUTH_OK_OTHER_HINT'],['sensitive',401,'AUTH_REJECTED'],['sensitive',429,'CHECK_UNAVAILABLE']] as const){
  let safe=false;
  const state=await gatewayReadiness(env,async (url,init)=>{
   safe=String(url)==='https://openrouter.ai/api/v1/key'&&init?.method==='GET'&&init.redirect==='error'&&!init.body;
   return wire({data:{label}},status);
  });
  assert.ok(safe);assert.equal(state,want);
 }
});

test('dedicated key identifies the updated hint and expands only adaptive free public requests',async()=>{
 const {gatewayReadiness}=await import('../lib/gateway-readiness');
 const specific={...env,WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-test-key'};
 assert.equal(await gatewayReadiness(specific,async()=>wire({data:{label:'test...489'}})),'AUTH_OK_WRAPAROUND_HINT');
 const id='liquid/lfm-3-1.7b:free';
 const get=async()=>wire(catalog(undefined,{id}));
 assert.equal(approvedModel(specific,id),null);
 assert.equal((await preflightApprovedModel(specific,id,get)).ok,false);
 assert.equal((await preflightApprovedModel(env,id,get,true)).ok,false);
 assert.equal((await preflightApprovedModel(specific,id,get,true)).ok,true);
 assert.equal((await preflightApprovedModel(specific,id,async()=>wire(catalog({prompt:0,completion:1},{id})),true)).ok,false);
});

test('public model fallback is explicitly enabled, single-request and restricted to verified zero-price routes',async()=>{
 const first='test/primary:free',second='test/alternate:free';
 const config={...env,AI_GATEWAY_MODEL:first,AI_GATEWAY_PRIMARY_B_MODEL:second,AI_GATEWAY_RED_MODEL:'test/charged'};
 const rows=[...catalog(undefined,{id:first}).data,...catalog(undefined,{id:second}).data,...catalog({prompt:0,completion:1},{id:'test/charged'}).data];
 const ready=await preflightApprovedModel(config,undefined,async()=>wire({data:rows}),true);
 assert.ok(ready.ok);let calls=0;
 const result=await requestApprovedInference(ready,[{role:'user',content:'Synthetic public question'}],300,async(_,init)=>{
   calls++;const body=JSON.parse(String(init?.body));
   assert.deepEqual(body.models,[first,second]);assert.equal(body.model,undefined);assert.equal(body.provider.data_collection,'deny');
   return wire(completion({model:'test/alternate'}));
 },{dataCollection:'deny',publicProviderFallback:true,modelFallbackConsent:true});
 assert.equal(calls,1);assert.equal(result.modelIdentity,'test/alternate');
 await assert.rejects(requestApprovedInference(ready,[],300,async()=>wire(completion({model:'test/charged'})),{dataCollection:'deny',publicProviderFallback:true,modelFallbackConsent:true}),/exact selected model/);
});
test('limit diagnostics expose only reviewed categories',async()=>{
 const {publicErrorCategory}=await import('../lib/approved-inference');
 assert.equal(await publicErrorCategory(wire({error:{message:'Rate limit exceeded: free-models-per-day.'}},429)),'OpenRouter reported a daily request limit.');
 assert.equal(await publicErrorCategory(wire({error:{metadata:{raw:'private provider payload temporarily rate-limited upstream'}}},429)),'OpenRouter reported a temporarily rate-limited model provider.');
 assert.equal(await publicErrorCategory(wire({error:{message:'secret opaque body'}},429)),'The provider did not identify a recognized limiting condition.');
});

test('adaptive dispatch respects remaining route time and separates transport, response type and body failures',async()=>{
 const ready=await preflightApprovedModel(env,undefined,async()=>wire(catalog()));assert.ok(ready.ok);
 const opts={dataCollection:'deny' as const,publicProviderFallback:true,deadlineAt:Date.now()+70000};
 let calls=0;
 const run=(response:Response)=>requestApprovedInference(ready,[],100,async(_,init)=>{
  calls++;assert.equal(JSON.parse(String(init?.body)).provider.sort,'latency');return response;
 },opts);
 for(const [response,code] of [
  [new Response('text',{headers:{'Content-Type':'text/plain'}}),'PROVIDER_CONTENT_TYPE_INVALID'],
  [new Response('{',{headers:{'Content-Type':'application/json'}}),'PROVIDER_BODY_INVALID'],
  [wire({error:{message:'sensitive provider text'}}),'PROVIDER_COMPLETION_ERROR']
 ] as const)await assert.rejects(run(response),error=>error instanceof ApprovedInferenceError&&error.code===code&&!error.message.includes('sensitive'));
 await assert.rejects(requestApprovedInference(ready,[],100,async()=>{calls++;return wire(completion())},{...opts,deadlineAt:Date.now()-1}),error=>error instanceof ApprovedInferenceError&&error.disposition==='NOT_SENT');
 assert.equal(calls,3);
});
test('clinical reminder research excludes supervision appointments and retains studies in a care setting',async()=>{
 const {admitPublicSources,publicSourcePlan,scholarlyCandidates}=await import('../lib/public-inquiry-sources');
 const {publicBiomedicalTopic}=await import('../lib/public-biomedical-evidence');
 const q='How can a clinic measure whether appointment reminders reduce missed visits?';
 const records=scholarlyCandidates([
  {id:'x',title:'SMS appointment reminders for parole supervision',url:'https://example.org/parole',abstract:'Text reminders before parole officer appointments were evaluated.',year:2024},
  {id:'y',title:'Outpatient appointment reminders',url:'https://example.org/clinic',abstract:'Text reminders and attendance were compared at outpatient visits.',year:2024}
 ]);
 const found=admitPublicSources(q,records,'Standard',publicSourcePlan(q).audit);
 assert.ok(publicBiomedicalTopic(q));assert.deepEqual(found.sources.map(x=>x.url),['https://example.org/clinic']);
 assert.ok(found.sourceAudit.candidates[0].reasons.includes('REQUESTED_CARE_SETTING_ABSENT'));
});
