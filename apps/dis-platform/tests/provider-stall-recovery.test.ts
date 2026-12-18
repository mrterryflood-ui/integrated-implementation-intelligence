/** Regression for December 17, 2026: the provider accepted questions with HTTP 200, kept the connection
 * open and was cut off at 45 seconds. Nothing was logged, the slow model stayed first for every later
 * visitor, and provider-side fallback never ran because slowness is not an HTTP error. Synthetic only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {preflightApprovedModel,requestApprovedInference,requestPublicInference,PublicInferenceError,ApprovedInferenceError,OPENROUTER_ACCOUNT} from '../lib/approved-inference';
import {readCompletion,CompletionStreamError} from '../lib/completion-stream';
import {providerHealth,ProviderHealth} from '../lib/provider-health';
import {providerEvent} from '../lib/provider-telemetry';
import {lookup,scopeFor,tinyfishPause} from '../lib/tinyfish-public';

const encoder=new TextEncoder();
const messages=[{role:'user' as const,content:'PRIVATE-MARKER synthetic question'}];
const chunk=(value:unknown)=>'data: '+JSON.stringify(value)+'\n\n';
type Step={text:string;wait?:number};
function sse(steps:Step[],hang=false){
 let cancelled=false;
 const body=new ReadableStream<Uint8Array>({async start(controller){
  for(const step of steps){if(step.wait)await new Promise(resolve=>setTimeout(resolve,step.wait));if(cancelled)return;controller.enqueue(encoder.encode(step.text));}
  if(!hang)controller.close();
 },cancel(){cancelled=true;}});
 return new Response(body,{headers:{'content-type':'text/event-stream'}});
}
const answer=(model:string,text='A complete synthetic answer.')=>[
 {text:': OPENROUTER PROCESSING\n\n'},{text:chunk({id:'gen-1',model,choices:[{delta:{reasoning:'hidden thinking'}}]})},
 ...text.match(/.{1,9}/g)!.map(part=>({text:chunk({id:'gen-1',model,choices:[{delta:{content:part}}]})})),
 {text:chunk({id:'gen-1',model,usage:{cost:0},choices:[{delta:{},finish_reason:'stop'}]})+'data: [DONE]\n\n'}];
const row=(id:string,patch:Record<string,unknown>={})=>({id,context_length:131072,pricing:{prompt:'0',completion:'0'},architecture:{output_modalities:['text']},supported_parameters:['max_tokens'],...patch});
const setup=(prefix:string)=>{
 const ids=['a','b','c'].map(x=>prefix+'/'+x+':free');
 const env={DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-openrouter-key-only',AI_GATEWAY_MODEL:ids[0],AI_GATEWAY_PRIMARY_A_MODEL:ids[1],AI_GATEWAY_PRIMARY_B_MODEL:ids[2]};
 return {ids,env};
};
const ready=async(env:Record<string,string|undefined>,rows:unknown[])=>{
 const result=await preflightApprovedModel(env,undefined,(async()=>Response.json({data:rows})) as typeof fetch,true);
 assert.ok(result.ok);return result;
};
const text=(data:unknown)=>(data as any).choices[0].message.content as string;

test('a 200 response with keepalives only is released, and the next model answers the same visitor',async()=>{
 const {ids,env}=setup('stall'),preflight=await ready(env,ids.map(id=>row(id)));
 const sent:string[]=[];
 const result=await requestPublicInference(preflight,messages,200,()=>true,(async(_url,init)=>{
  const body=JSON.parse(String(init?.body));sent.push(body.model);
  assert.equal(body.stream,true);assert.equal(body.models,undefined);assert.equal(body.provider.data_collection,'deny');
  assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0,image:0});
  return body.model===ids[0]?sse([{text:': OPENROUTER PROCESSING\n\n'},{text:': OPENROUTER PROCESSING\n\n',wait:20}],true):sse(answer('stall/b'));
 }) as typeof fetch,600);
 assert.deepEqual(sent,ids.slice(0,2));
 assert.equal(text(result.data),'A complete synthetic answer.');assert.ok(!JSON.stringify(result.data).includes('hidden thinking'));
 assert.deepEqual(result.attempts.map(x=>x.outcome),['PROVIDER_STALLED','ANSWERED']);
 assert.ok(providerHealth.remaining(ids[0])>0,'the slow model is paused for later visitors');
 const next=await ready(env,ids.map(id=>row(id)));
 assert.equal(next.configuration.model,ids[1],'the model that just answered goes first');
 assert.ok(!next.verifiedRoutes!.some(route=>route.model===ids[0]));
});
test('a model that keeps writing past the old fixed limit is allowed to finish',async()=>{
 const steps=answer('steady/a').map(step=>({...step,wait:15})),started=Date.now();
 const data=await readCompletion(sse(steps),{firstMs:60,contentMs:90,idleMs:60,totalMs:5000},started);
 assert.equal(text(data),'A complete synthetic answer.');
});
test('reasoning without an answer, mid-answer silence, stream errors and truncation never become an answer',async()=>{
 const timing={firstMs:60,contentMs:120,idleMs:60,totalMs:1000};
 const thinking=Array.from({length:30},()=>({text:chunk({id:'x',model:'m',choices:[{delta:{reasoning:'more'}}]}),wait:15}));
 const reason=(wanted:string)=>(error:unknown)=>error instanceof CompletionStreamError&&error.reason===wanted;
 await assert.rejects(readCompletion(sse(thinking,true),timing,Date.now()),reason('STALLED'));
 await assert.rejects(readCompletion(sse(answer('m').slice(0,4),true),timing,Date.now()),reason('STALLED'));
 await assert.rejects(readCompletion(sse([{text:chunk({error:{message:'private'},choices:[{finish_reason:'error'}]})}]),timing,Date.now()),reason('PROVIDER_ERROR'));
 await assert.rejects(readCompletion(sse([{text:chunk({id:'x',model:'m'})+chunk({id:'x',model:'other'})}]),timing,Date.now()),reason('INVALID'));
 const cut=await readCompletion(sse(answer('m').slice(0,4)),timing,Date.now()) as any;
 assert.equal(cut.choices[0].finish_reason,null,'a closed stream without a finish reason stays incomplete');
});
test('an answer that fails the evidence check moves on, and is returned only as an unusable receipt',async()=>{
 const {ids,env}=setup('quality'),preflight=await ready(env,ids.map(id=>row(id)));
 const reply=(async(_url,init)=>{const model=JSON.parse(String(init?.body)).model.replace(':free','');return sse(answer(model,model==='quality/c'?'Supported answer.':'Unsupported answer.'));}) as typeof fetch;
 const good=await requestPublicInference(preflight,messages,200,data=>text(data)==='Supported answer.',reply,3000);
 assert.equal(good.modelIdentity,'quality/c');assert.deepEqual(good.attempts.map(x=>x.outcome),['ANSWER_NOT_USABLE','ANSWER_NOT_USABLE','ANSWERED']);
 const none=await requestPublicInference(preflight,messages,200,()=>false,reply,3000);
 assert.equal(none.attempts.length,3);assert.ok(none.attempts.every(x=>x.outcome==='ANSWER_NOT_USABLE'));
});
test('account, price and identity problems stop at once; a daily limit pauses every free route',async()=>{
 for(const [prefix,response,code] of [
  ['auth',()=>Response.json({},{status:401}),'PROVIDER_HTTP_401'],
  ['price',()=>Response.json({id:'x',model:'price/a',usage:{cost:0.01},choices:[]}),'ZERO_PRICE_VIOLATION'],
  ['identity',()=>Response.json({id:'x',model:'other/model',choices:[]}),'MODEL_RECEIPT_INVALID'],
  ['daily',()=>Response.json({error:{message:'Rate limit exceeded: free-models-per-day'}},{status:429}),'PROVIDER_DAILY_LIMIT'],
 ] as const){
  const {ids,env}=setup(prefix),preflight=await ready(env,ids.map(id=>row(id)));let calls=0;
  await assert.rejects(requestPublicInference(preflight,messages,200,()=>true,(async()=>{calls++;return response();}) as typeof fetch,3000),
   error=>error instanceof PublicInferenceError&&error instanceof ApprovedInferenceError&&error.code===code&&error.attempts.length===1);
  assert.equal(calls,1,prefix);
 }
 let reads=0;
 assert.deepEqual(await preflightApprovedModel(setup('later').env,undefined,(async()=>{reads++;return Response.json({data:[]});}) as typeof fetch,true),{ok:false,reason:'PROVIDER_DAILY_LIMIT'});
 assert.equal(reads,0);assert.ok(providerHealth.remaining(OPENROUTER_ACCOUNT)>0);
 (providerHealth as any).pauses.delete(OPENROUTER_ACCOUNT);
});
test('attempts are capped at three and any uncertain dispatch keeps the visitor allowance reserved',async()=>{
 const {ids,env}=setup('cap'),preflight=await ready(env,ids.map(id=>row(id)));let calls=0;
 await assert.rejects(requestPublicInference(preflight,messages,200,()=>true,(async()=>{calls++;if(calls===1)throw Error('socket lost');return Response.json({},{status:503});}) as typeof fetch,3000),
  error=>error instanceof PublicInferenceError&&error.disposition==='UNCONFIRMED'&&error.attempts.length===3);
 assert.equal(calls,3);
});
test('withdrawn models are replaced from the live catalog, inside every admission rule and only with the dedicated key',async()=>{
 const base=setup('gone').env,env={...base,WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-test-key'};
 const good='nvidia/brand-new-model:free';
 const rows=[row(good,{reasoning:{supported_efforts:['low','none']}}),
  row('z-ai/glm:free'),row('nvidia/paid',{pricing:{prompt:'1',completion:'1'}}),row('nvidia/charged:free',{pricing:{prompt:'0',completion:'0.1'}}),
  row('nvidia/embed-8b:free'),row('google/picture:free',{architecture:{output_modalities:['image','text']}}),
  row('openai/no-limit:free',{supported_parameters:['tools']}),row('google/old:free',{expiration_date:'2020-01-01'}),row('google/tiny:free',{context_length:8192})];
 const found=await ready(env,rows);
 assert.deepEqual(found.verifiedRoutes,[{model:good,contextLength:131072,reasoning:'none'}]);
 const read=(async()=>Response.json({data:rows})) as typeof fetch;
 assert.equal((await preflightApprovedModel(base,undefined,read,true)).ok,false);
 assert.equal((await preflightApprovedModel(env,undefined,read)).ok,false,'pinned and private requests never discover a model');
 await requestPublicInference(found,messages,200,()=>true,(async(_url,init)=>{assert.deepEqual(JSON.parse(String(init?.body)).reasoning,{effort:'none'});return sse(answer('nvidia/brand-new-model'));}) as typeof fetch,3000);
});
test('pinned requests still send one model once',async()=>{
 const {ids,env}=setup('pinned'),preflight=await ready(env,ids.map(id=>row(id)));let calls=0;
 await assert.rejects(requestApprovedInference(preflight,messages,200,(async()=>{calls++;return sse([],true);}) as typeof fetch,{dataCollection:'deny',timing:{firstMs:50,contentMs:50,idleMs:50,totalMs:100}}),
  error=>error instanceof ApprovedInferenceError&&error.code==='PROVIDER_STALLED'&&error.disposition==='UNCONFIRMED');
 assert.equal(calls,1);
});
test('repeated stalls back off further and a success clears them',()=>{
 let now=0;const health=new ProviderHealth(()=>now);
 for(const seconds of [120,240,480,900,900]){health.stalled('m');assert.equal(health.remaining('m'),seconds);now+=seconds*1000;}
 health.succeeded('m');health.stalled('m');assert.equal(health.remaining('m'),120);
 health.succeeded('y');assert.deepEqual(health.rank(['x','y','m']),['y','x']);
});
test('operator log lines carry a fixed shape and no question text',async()=>{
 const lines:string[]=[],original=console.info;console.info=(...parts:unknown[])=>{lines.push(parts.join(' '));};
 try{
  const {ids,env}=setup('log'),preflight=await ready(env,ids.map(id=>row(id)));
  await requestPublicInference(preflight,messages,200,()=>true,(async()=>sse(answer('log/a'))) as typeof fetch,3000);
  providerEvent({provider:'TinySearch',outcome:'a b\n"c"',ms:1.6});
 }finally{console.info=original;}
 assert.match(lines[0],/^PanoramaProvider \{"provider":"OpenRouter","outcome":"ANSWERED"/);
 assert.ok(!lines.join().includes('PRIVATE-MARKER')&&!lines.join().includes('synthetic answer'));
 assert.ok(lines[1].includes('"outcome":"abc"'));
});
test('one unreadable government page no longer discards the others, and a failed read is not "no results"',async()=>{
 const env={...process.env,TINYFISH_API_KEY:'fixture',DIS_TINYSEARCH_ENABLED:'true'};
 const urls=['https://www.cdc.gov/lead','https://www.epa.gov/lead'],title='Childhood lead poisoning prevention';
 const passage='Families can prevent childhood lead poisoning by testing older homes for sources of lead.';
 const run=(read:()=>Response)=>lookup('childhood lead poisoning',scopeFor('','')!,false,env,(async(url,init)=>{
  if(String(url).startsWith('https://api.search.'))return Response.json({results:urls.map(url=>({url,title}))});
  const body=JSON.parse(String(init?.body));assert.ok(body.per_url_timeout_ms>0&&body.per_url_timeout_ms<12000);
  return read();
 }) as typeof fetch);
 const partial=await run(()=>Response.json({results:[{url:urls[1],final_url:urls[1],text:passage}],errors:[{url:urls[0],error:'timeout'}]}));
 assert.deepEqual(partial.leads.map(lead=>lead.passage),[undefined,passage]);assert.equal(partial.pagesUnread,undefined);
 const failed=await run(()=>{throw Error('timeout');});
 assert.equal(failed.state,'MATCHES');assert.equal(failed.pagesUnread,true);
});
test('TinyFish waits follow the provider: daily reset, Retry-After, then a bounded default',()=>{
 const now=Date.parse('2026-12-17T22:00:00Z'),none=new Headers();
 assert.equal(tinyfishPause(429,{details:{reason:'free_allowance_exhausted'}},none,now),Date.parse('2026-12-18T00:00:00Z'));
 assert.equal(tinyfishPause(429,null,new Headers({'retry-after':'17'}),now),now+17000);
 assert.equal(tinyfishPause(429,null,none,now),now+60000);
 assert.equal(tinyfishPause(402,null,none,now),now+900000);
});

test('instant refusals do not use up the tries, and a thinking model gets room to answer',async()=>{
 const base=setup('refuse').env,env={...base,WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-test-key'};
 const ids=['nvidia/r1:free','nvidia/r2:free','google/r3:free','google/r4:free','liquid/r5:free'];
 const preflight=await ready(env,ids.map(id=>row(id,id.includes('r5')?{reasoning:{mandatory:true}}:{})));
 const sent:any[]=[];
 const result=await requestPublicInference(preflight,messages,200,()=>true,(async(_url,init)=>{
  const body=JSON.parse(String(init?.body));sent.push(body);
  return sent.length<5?Response.json({},{status:sent.length%2?429:404}):sse(answer('liquid/r5'));
 }) as typeof fetch,3000);
 assert.equal(sent.length,5);assert.equal(result.modelIdentity,'liquid/r5');
 assert.equal(sent[0].max_tokens,200);assert.equal(sent[4].max_tokens,2200);assert.equal(sent[4].reasoning,undefined);
});
test('a code fence around valid claims is removed; the evidence check itself is unchanged',async()=>{
 const {auditPublicAnswer}=await import('../lib/public-inquiry-claim-audit');
 const quote='Community health workers supported blood pressure control in two trials.';
 const source=[{id:'S1',url:'https://example.gov/x',passages:[quote]}];
 const claims=(text:string)=>JSON.stringify({blocks:[{kind:'answer',text:quote,citations:[{sourceId:'S1',quote:text}]}]});
 assert.equal(auditPublicAnswer('```json\n'+claims(quote)+'\n```',source).state,auditPublicAnswer(claims(quote),source).state);
 assert.equal(auditPublicAnswer('```json\n'+claims('Words that are not in the source passage.')+'\n```',source).state,'CLAIM_SUPPORT_REVIEW_REQUIRED');
});
