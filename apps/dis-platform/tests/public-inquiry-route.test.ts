/** Registered public route + real SQL/RLS; synthetic identity and provider responses.
 * These tests prove source behavior, not production configuration or real model answers. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {publicCaller} from '../lib/public-inquiry-quota';
import type {Queryable} from '../lib/organizations/database';

test('registered public inference separates callers, preserves depth and refuses unsafe/repeated dispatch',async t=>{
 const env:Record<string,string|undefined>={NODE_ENV:'test',DIS_HOST_PRODUCTION:undefined,VERCEL_ENV:undefined,DIS_PUBLIC_ORIGIN:undefined,DIS_AI_TRANSPORT:'openrouter',AI_GATEWAY_MODEL:'openai/synthetic:free',OPENROUTER_API_KEY:'synthetic-provider-key-not-real',DIS_PUBLIC_QUOTA_SECRET:'s'.repeat(43),DIS_PUBLIC_ANONYMOUS_DAILY_LIMIT:'2',DIS_PUBLIC_GLOBAL_DAILY_LIMIT:'200',DIS_PUBLIC_GLOBAL_OUTPUT_TOKEN_LIMIT:'256000',DIS_PUBLIC_PEER_DAILY_LIMIT:'1',DIS_PUBLIC_RESEARCH_TOKEN:undefined,DIS_PUBLIC_RESEARCH_PROVIDERS:undefined,CLERK_SECRET_KEY:undefined,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:undefined};
 const saved=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
 const globals=globalThis as any;let db=new PGlite();await db.waitReady;
 mkdirSync('test-results',{recursive:true});const directory=mkdtempSync(join(process.cwd(),'test-results/public-route-'));
 let mode='answer',gets=0,posts=0,catalogs=0,authCalls=0,lastOutputLimit=0,inTransaction=false,settleFailure=false;
 const as=<T>(actor:string,work:(query:Queryable)=>Promise<T>)=>db.transaction(async q=>{
  inTransaction=true;
  try{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);if(settleFailure&&posts>0)throw Error('synthetic ledger unavailable after dispatch');return await work(q as Queryable);}finally{inTransaction=false;}
 });
 const newCookie=()=>publicCaller(new Request('https://synthetic-dis.test'),env.DIS_PUBLIC_QUOTA_SECRET!).cookie!.split(';')[0];
 const post=(patch:Record<string,unknown>={},cookie=newCookie(),origin='https://synthetic-dis.test')=>api.POST(new Request('https://synthetic-dis.test/api/public-inquiry',{method:'POST',headers:{origin,host:'synthetic-dis.test','content-type':'application/json',cookie},body:JSON.stringify({prompt:'Which synthetic implementation strategies support community education outcomes?',depth:'Standard',requestId:randomUUID(),allowExternalResearch:true,...patch})}));
 let api:{POST:(request:Request)=>Promise<Response>};
 try{
  for(const[key,value]of Object.entries(env))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  globals.__publicRouteFixture={transaction:as,auth:()=>{authCalls++;return {userId:null};}};
  const bundle=join(directory,'route.cjs');
  await build({entryPoints:['app/api/public-inquiry/route.ts'],outfile:bundle,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'public-route-identity-and-sql',setup(builder){
    builder.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'identity',namespace:'public-fixture'}));
    builder.onResolve({filter:/organizations\/database$/},()=>({path:'database',namespace:'public-fixture'}));
    builder.onLoad({filter:/.*/,namespace:'public-fixture'},args=>({loader:'js',contents:args.path==='identity'?'export async function auth(){return globalThis.__publicRouteFixture.auth()}':'export const inOrganizationTransaction=(actor,work)=>globalThis.__publicRouteFixture.transaction(actor,work);'}));
   },
  }]});api=createRequire(import.meta.url)(bundle);
  globalThis.fetch=(async(url,init)=>{
   assert.equal(inTransaction,false,'No provider network under a quota SQL transaction');
   const target=new URL(String(url));
   if(target.origin==='https://api.openalex.org'){
    gets++;const marker=encodeURIComponent(target.searchParams.get('search')||'query');
    return Response.json({results:Array.from({length:6},(_,i)=>({id:'https://openalex.org/W'+marker+i,title:'SYNTHETIC research lead '+i,publication_year:2025,abstract_inverted_index:{Synthetic:[0],community:[1],education:[2],evidence:[3],requires:[4],local:[5],verification:[6]}}))});
   }
   assert.equal(target.origin,'https://openrouter.ai');
   if(target.pathname==='/api/v1/models'){
    catalogs++;return Response.json({data:[{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing:{prompt:mode==='paid'?'0.01':'0',completion:'0'}}]});
   }
   assert.equal(target.pathname,'/api/v1/chat/completions');posts++;
   const body=JSON.parse(String(init?.body));lastOutputLimit=body.max_tokens;
   assert.equal(body.model,env.AI_GATEWAY_MODEL);assert.equal(body.provider.allow_fallbacks,false);assert.equal(body.provider.max_price.prompt,0);assert.equal(body.provider.data_collection,'deny');
   if(mode==='reject')return Response.json({error:'synthetic refusal'},{status:429});
   if(mode==='disconnect')throw Error('synthetic uncertain dispatch');
   return Response.json({id:'synthetic-response-'+posts,model:'openai/synthetic',usage:mode==='unknown-cost'?{}:{cost:0},choices:[{finish_reason:mode==='partial'?'length':'stop',message:{content:mode==='bad-citation'?'An unsupported fixture answer [S999].':'A preliminary fixture conclusion needs local verification [S1].'}}]});
  }) as typeof fetch;
  await t.test('origin, identifier, request ID and consent failures happen before scholarly or provider egress',async()=>{
   for(const [patch,status] of [[{allowExternalResearch:false},403],[{prompt:'Patient MRN: A219303 treatment question'},400],[{requestId:'invalid'},400],[{depth:'Quick',prompt:'a'.repeat(1001)},400]] as Array<[Record<string,unknown>,number]>)assert.equal((await post(patch)).status,status);
   assert.equal((await post({},newCookie(),'https://foreign.test')).status,403);assert.equal(gets+posts+catalogs,0);assert.equal(authCalls,0);
  });
  await t.test('general grant-process question receives reviewed official guidance without external consent or egress',async()=>{
   const before=gets+posts+catalogs;
   const prompt='How could a small organization find, win, and sustainably deliver more competitive grant opportunities?';
   const response=await post({prompt,allowExternalResearch:false}),body=await response.json();
   assert.equal(response.status,200);assert.equal(body.state,'REVIEWED_GENERAL_GUIDANCE');
   assert.equal(body.guidance.sources.length,4);assert.equal(body.guidance.steps.length,4);
   assert.match(body.guidance.limits,/No current grant opportunities were searched or verified/);
   assert.equal(body.deliberation,undefined);assert.equal(body.modelProvenance.models.length,0);
   assert.equal(gets+posts+catalogs,before);
   const specific=await post({prompt:'Which grants are currently open in Texas?',allowExternalResearch:false});
   assert.equal(specific.status,422);assert.equal((await specific.json()).code,'AUTHORITATIVE_SOURCE_REQUIRED');
   assert.equal(gets+posts+catalogs,before);
  });
  await t.test('official-source decisions return a precise non-answer before identity, scholarly egress or quota work',async()=>{
   const before={gets,posts,catalogs,authCalls};
   const beforeReservations=(await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows;
   for(const prompt of ['How can a Canadian nonprofit find grants?','Is our nonprofit eligible for this grant?','Where can I find a dental clinic near me?','What laws apply to a nonprofit in Kenya?']){
    const response=await post({prompt}),body=await response.json();
    assert.equal(response.status,422);assert.equal(body.state,'AUTHORITATIVE_SOURCE_REQUIRED');
    assert.match(body.error,/scholarly abstracts/);assert.match(body.error,/No external search or AI request was made/);
    assert.equal(body.deliberation,undefined);assert.equal(body.quota,undefined);
   }
   assert.deepEqual({gets,posts,catalogs,authCalls},before);
   assert.deepEqual((await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows,beforeReservations);
  });
  await t.test('two browsers receive independent allowances and retries do not invoke twice',async()=>{
   const firstCookie=newCookie(),secondCookie=newCookie(),requestId=randomUUID();
   const first=await post({requestId},firstCookie),answer=await first.json();assert.equal(answer.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(answer.cost.reportedUsd,0);assert.equal(answer.quota.callerRemainingAtReservation,1);
   assert.equal(answer.capacity.evidenceScope,'RETRIEVED_ABSTRACTS_ONLY');assert.equal(answer.citations.checked,'IDENTIFIER_EXISTENCE_ONLY');assert.equal(answer.citations.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
   assert.equal((await (await post({},secondCookie)).json()).state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');
   const before=posts,replay=await post({requestId},firstCookie);assert.equal(replay.status,409);assert.equal((await replay.json()).state,'REQUEST_ALREADY_RECORDED');assert.equal(posts,before);
   assert.equal((await post({},firstCookie)).status,200);const exhausted=await post({},firstCookie);assert.equal(exhausted.status,429);assert.equal((await exhausted.json()).state,'PUBLIC_CALLER_DAILY_LIMIT');
  });
  await t.test('a closed production identity gate leaves anonymous public inquiry usable without a Clerk call',async()=>{
   process.env.DIS_HOST_PRODUCTION='1';process.env.DIS_PUBLIC_ORIGIN='https://synthetic-dis.test';
   process.env.CLERK_SECRET_KEY='sk_test_synthetic';process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='pk_test_synthetic';
   const response=await post();assert.equal(response.status,200);assert.equal((await response.json()).state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(authCalls,0);
   delete process.env.DIS_HOST_PRODUCTION;delete process.env.DIS_PUBLIC_ORIGIN;delete process.env.CLERK_SECRET_KEY;delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  });
  await t.test('parallel duplicate submissions produce one provider POST',async()=>{
   const cookie=newCookie(),requestId=randomUUID(),before=posts;
   const responses=await Promise.all([post({requestId},cookie),post({requestId},cookie)]);assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);assert.equal(posts-before,1);
  });
  await t.test('Research carries a longer question, twelve unique sources, its framing and expanded output reserve',async()=>{
   const question='Which synthetic implementation strategies support community education outcomes? '+('Context from public research. '.repeat(150));
   const response=await post({prompt:question,depth:'Research'}),body=await response.json();assert.equal(response.status,200);assert.equal(body.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(body.capacity.depth,'Research');assert.equal(body.sources.length,12);assert.equal(new Set(body.sources.map((source:any)=>source.id)).size,12);assert.equal(lastOutputLimit,6000);assert.equal(body.scholarlyQueries.length,2);
  });
  await t.test('retired and paid providers make no model request or quota reservation',async()=>{
   const before=posts;process.env.DIS_AI_TRANSPORT='neon';const disabled=await (await post()).json();assert.equal(disabled.state,'MODEL_NOT_CONFIGURED');assert.equal(disabled.sources.length,6);
   process.env.DIS_AI_TRANSPORT='openrouter';mode='paid';const paid=await (await post()).json();assert.equal(paid.state,'MODEL_UNAVAILABLE');assert.match(paid.notice,/ZERO_PRICE_NOT_VERIFIED/);assert.equal(posts,before);mode='answer';
  });
  await t.test('rejection releases the allowance, timeout retains it, neither automatically retries',async()=>{
   const cookie=newCookie(),before=posts;mode='reject';const rejected=await (await post({},cookie)).json();assert.equal(rejected.quota.state,'RELEASED');
   mode='disconnect';const uncertain=await (await post({},cookie)).json();assert.equal(uncertain.quota.state,'UNCONFIRMED');assert.equal(posts-before,2);
   mode='answer';assert.equal((await post({},cookie)).status,200);assert.equal((await post({},cookie)).status,429);
  });
  await t.test('missing ledger prevents dispatch and partial/citation-invalid responses remain counted',async()=>{
   const before=posts;await db.exec('ALTER TABLE dis_public_inquiry_control RENAME TO fixture_held_control');
   assert.equal((await post()).status,503);assert.equal(posts,before);await db.exec('ALTER TABLE fixture_held_control RENAME TO dis_public_inquiry_control');
   const cookie=newCookie();mode='partial';const partial=await (await post({},cookie)).json();assert.equal(partial.state,'INCOMPLETE');assert.equal(partial.quota.state,'COMPLETED');assert.equal(partial.deliberation,undefined);
   mode='bad-citation';const invalid=await (await post({},cookie)).json();assert.equal(invalid.state,'CITATION_REVIEW_REQUIRED');assert.equal(invalid.deliberation,undefined);assert.equal((await post({},cookie)).status,429);mode='answer';
  });
  await t.test('unknown usage cost is not zero and ledger records no public question or answer',async()=>{
   mode='unknown-cost';const body=await (await post()).json();assert.equal(body.cost.reportedUsd,null);assert.equal(body.cost.state,'USAGE_COST_UNKNOWN');mode='answer';
   const serialized=JSON.stringify((await db.query('SELECT * FROM dis_public_inquiry_requests')).rows);assert.ok(!serialized.includes('community education'));assert.ok(!serialized.includes('preliminary fixture conclusion'));
  });
 }finally{
  globalThis.fetch=originalFetch;delete globals.__publicRouteFixture;for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
