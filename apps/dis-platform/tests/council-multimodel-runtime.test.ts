import test from 'node:test';
import assert from 'node:assert/strict';
import {convene,infer,type CouncilInferenceResult} from '../lib/council-runtime';
import {canonicalCouncilModel,councilExecutionPlan} from '../lib/council-model-policy';
import {councilModelFixture,installCouncilModelFixture,withCouncilModelFixture,syntheticReceipt,syntheticPlan,singlePerspectiveFixture} from './helpers/council-runtime-fixture';

const input={prompt:'Compare a synthetic coordination workflow with current practice and preserve dissent.',count:6,redCount:4,selected:[],redSelected:[],depth:'Standard'};
const sources=[{id:'S1',title:'Synthetic evidence only',doi:null,url:'https://example.test/fixture',year:2026,abstract:'This fictitious source represents limited evidence; no real outcome was measured.'}];
const research=async()=>({sources,status:'SYNTHETIC_TEST_EXCERPTS'});
const response=(system:string,model?:string)=>syntheticReceipt(model,system.includes('Return ONLY a JSON object')?syntheticPlan:'A proposed comparison needs original-source appraisal and local observation [S1].');

test('a large conceptual roster cannot turn one configured free model into a multi-model Council',async()=>{
 const restore=installCouncilModelFixture();
 try{
  Object.assign(process.env,{AI_GATEWAY_PRIMARY_B_MODEL:councilModelFixture.AI_GATEWAY_MODEL,AI_GATEWAY_RED_MODEL:councilModelFixture.AI_GATEWAY_MODEL});
  let calls=0;
  const out=await convene({...input,count:12,redCount:12},{research:async()=>{calls++;return research();},infer:async()=>{calls++;throw Error('No provider request is permitted');}});
  assert.equal(out.state,'COUNCIL_CONFIGURATION_REQUIRED');assert.equal(calls,0);
  assert.equal(out.deliberation,undefined);assert.equal(out.actionPlan,null);
  assert.ok(out.callStatuses.every(row=>row.status==='NOT_RUN'));
 }finally{restore();}
});

test('a free catalog alias is not counted as another model and a router is not an explicit model',()=>{
 assert.equal(canonicalCouncilModel('fixture/model-a:free'),'fixture/model-a');
 const alias=councilExecutionPlan({...councilModelFixture,AI_GATEWAY_PRIMARY_B_MODEL:'fixture/model-a'});
 assert.equal(alias.ok,false);assert.equal(alias.configuredModelCount,2);
 assert.ok(alias.issues.includes('THREE_DISTINCT_ANALYSIS_MODELS_REQUIRED'));
 assert.equal(councilExecutionPlan({...councilModelFixture,AI_GATEWAY_RED_MODEL:'openrouter/free'}).ok,false);
});

test('distinct models from one model owner execute all five stages without an independence claim',()=>withCouncilModelFixture(async()=>{
 const calls:{system:string;model:string|undefined}[]=[];
 const out=await convene(input,{research,infer:async(system,_prompt,model)=>{calls.push({system,model});return response(system,model);}});
 assert.equal(calls.length,5);assert.equal(out.state,'PRELIMINARY_DELIBERATION');
 assert.equal(new Set(calls.slice(0,3).map(row=>canonicalCouncilModel(row.model!))).size,3);
 assert.ok(calls[2].system.includes('adversarial analysis'));
 assert.equal(out.modelProvenance.verifiedModelCount,3);assert.equal(out.modelProvenance.verifiedProviderCount,1);
 assert.equal(out.modelProvenance.multiModelVerified,true);assert.equal(out.modelProvenance.separatelyExecutedChallenge,true);
 assert.equal(out.modelProvenance.independentSystemsVerified,false);
 assert.deepEqual(out.callStatuses.map(row=>row.stage),['primaryA','primaryB','challenge','synthesis','planner']);
 assert.ok(out.callStatuses.every(row=>row.ok&&row.status==='COMPLETED'&&row.responseId&&row.cost?.state==='PROVIDER_REPORTED_ZERO'));
 assert.equal(out.actionPlan?.status,'MODEL_PROPOSED_UNVERIFIED');
 assert.equal(out.citations.claimSupport,'NOT INDEPENDENTLY VERIFIED');
}));

test('disabling challenge cannot create a completed Council',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const out=await convene({...input,challengeEnabled:false},{research,infer:async()=>{calls++;return syntheticReceipt('fixture/model-a','A draft');}});
 assert.equal(out.state,'CHALLENGE_REQUIRED');assert.equal(calls,0);assert.equal(out.modelProvenance.multiModelVerified,false);
}));

test('one educational perspective remains available as an explicitly single-model discussion',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const out=await convene({...input,...singlePerspectiveFixture},{research,infer:async(system,_prompt,model)=>{calls++;return response(system,model);}});
 assert.equal(calls,1);assert.equal(out.state,'SINGLE_PERSPECTIVE_DRAFT');
 assert.equal(out.modelProvenance.executionMode,'SINGLE_PERSPECTIVE');assert.equal(out.modelProvenance.multiModelVerified,false);
 assert.equal(out.modelProvenance.separatelyExecutedChallenge,false);assert.equal(out.callStatuses.length,1);
}));

for(const [name,mutate] of [
 ['wrong actual identity',(value:CouncilInferenceResult)=>({...value,model:'fixture/model-a'})],
 ['missing verification',(value:CouncilInferenceResult)=>({...value,modelVerified:undefined})],
 ['missing response receipt',(value:CouncilInferenceResult)=>({...value,responseId:undefined})],
 ['fallback substituted',(value:CouncilInferenceResult)=>({...value,fallbackUsed:true})],
] as const)test('an unverified challenge blocks synthesis: '+name,()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const out=await convene(input,{research,infer:async(system,_prompt,model)=>{calls++;const receipt=response(system,model);return system.includes('Independent challenge strand')?mutate(receipt):receipt;}});
 assert.equal(calls,3);assert.equal(out.state,'MODEL_RECEIPT_INVALID');assert.equal(out.actionPlan,null);
 assert.equal(out.modelProvenance.multiModelVerified,false);
 assert.equal(out.callStatuses.find(row=>row.stage==='challenge')?.status,'FAILED');
 assert.equal(out.callStatuses.find(row=>row.stage==='synthesis')?.status,'NOT_RUN');
 assert.equal(out.callStatuses.find(row=>row.stage==='planner')?.status,'NOT_RUN');
}));

test('an unavailable analysis model does not lead to simulated agreement or an automatic substitute',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const out=await convene(input,{research,infer:async(system,_prompt,model)=>{calls++;return system.includes('Primary council strand B')?{ok:false,text:'',error:'Fixture provider unavailable'}:response(system,model);}});
 assert.equal(calls,3);assert.equal(out.state,'INCOMPLETE');assert.equal(out.deliberation,undefined);
 assert.equal(out.callStatuses[1].error,'Fixture provider unavailable');
}));

test('synthesis failure leaves planning visibly unstarted',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const out=await convene(input,{research,infer:async(system,_prompt,model)=>{calls++;return system.startsWith('Synthesis strand')?{ok:false,text:'',error:'Fixture synthesis failed'}:response(system,model);}});
 assert.equal(calls,4);assert.equal(out.state,'INCOMPLETE');assert.equal(out.actionPlan,null);
 assert.equal(out.callStatuses[3].status,'FAILED');assert.equal(out.callStatuses[4].status,'NOT_RUN');
}));

test('planner failure and malformed plans cannot masquerade as completed Council work',()=>withCouncilModelFixture(async()=>{
 for(const mode of ['failed','malformed'] as const){
  let calls=0;
  const out=await convene(input,{research,infer:async(system,_prompt,model)=>{calls++;if(system.includes('Return ONLY a JSON object'))return mode==='failed'?{ok:false,text:'',error:'Fixture planner failed'}:syntheticReceipt(model,'No structured plan');return response(system,model);}});
  assert.equal(calls,5);assert.equal(out.state,'INCOMPLETE');assert.equal(out.actionPlan,null);
  assert.equal(out.callStatuses[4].status,'FAILED');assert.ok(out.callStatuses[4].error);
  assert.ok(out.deliberation?.challenge,'completed challenge stays inspectable without claiming a finished workflow');
 }
}));

test('late dissent and every primary analysis reach both synthesis and planning without silent clipping',()=>withCouncilModelFixture(async()=>{
 const contexts:{stage:string;prompt:string}[]=[];
 const out=await convene(input,{research,infer:async(system,prompt,model)=>{
  if(system.includes('Primary council strand A'))return syntheticReceipt(model,'A'.repeat(6000)+' END_A');
  if(system.includes('Primary council strand B'))return syntheticReceipt(model,'B'.repeat(6000)+' END_B');
  if(system.includes('Independent challenge strand'))return syntheticReceipt(model,'C'.repeat(6000)+' LATE_DISSENT_MUST_SURVIVE');
  contexts.push({stage:system.startsWith('Synthesis strand')?'synthesis':'planner',prompt});
  return response(system,model);
 }});
 assert.equal(out.state,'PRELIMINARY_DELIBERATION');assert.equal(contexts.length,2);
 for(const row of contexts){assert.ok(row.prompt.includes('END_A'));assert.ok(row.prompt.includes('END_B'));assert.ok(row.prompt.includes('LATE_DISSENT_MUST_SURVIVE'));}
}));

test('missing cost reporting remains unknown rather than an invented zero-cost receipt',()=>withCouncilModelFixture(async()=>{
 const out=await convene(input,{research,infer:async(system,_prompt,model)=>({...response(system,model),cost:undefined})});
 assert.equal(out.state,'PRELIMINARY_DELIBERATION');assert.ok(out.callStatuses.every(row=>row.cost===null));
}));

test('the real approved inference boundary preserves identity and cost metadata from synthetic provider responses',async()=>{
 const env={DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-test-only-key',...councilModelFixture};
 const prior=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));Object.assign(process.env,env);
 try{
  let requests=0;
  const result=await infer('Synthetic transport test','No real user information',env.AI_GATEWAY_MODEL,async(_url,init)=>{
   requests++;
   if(!init?.body)return Response.json({data:[{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing:{prompt:'0',completion:'0',request:'0'}}]});
   const request=JSON.parse(String(init.body));assert.equal(request.provider.allow_fallbacks,false);assert.equal(request.provider.data_collection,'deny');
   return Response.json({id:'synthetic-provider-response',model:'fixture/model-a',usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'A fixture response [S1].'}}]});
  });
  assert.equal(requests,2);assert.equal(result.ok,true);assert.equal(result.responseId,'synthetic-provider-response');
  assert.equal(result.modelVerified,true);assert.equal(result.cost?.state,'PROVIDER_REPORTED_ZERO');
 }finally{for(const [key,value] of Object.entries(prior)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});

test('an oversized complete review is rejected before inference instead of silently dropping dissent',async()=>{
 const env={DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-test-only-key',...councilModelFixture};
 const prior=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));Object.assign(process.env,env);
 try{
  let posts=0;
  const out=await infer('Synthetic context-boundary test','A'.repeat(140000)+' LATE_DISSENT',env.AI_GATEWAY_MODEL,async(_url,init)=>{
   if(init?.body){posts++;throw Error('An oversized request must not be submitted');}
   return Response.json({data:[{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing:{prompt:'0',completion:'0',request:'0'}}]});
  });
  assert.equal(out.ok,false);assert.equal(posts,0);assert.equal(out.unavailableReason,'CONTEXT_BUDGET');
  assert.match(out.error||'',/No text was silently omitted/);
 }finally{for(const [key,value] of Object.entries(prior)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
