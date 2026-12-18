import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {PAID_PUBLIC_ROUTES,PAID_SPEND_BUCKET,paidDailyMicroUsd,withinCeiling,worstCaseMicroUsd} from '../lib/paid-public-routes';
import {preflightApprovedModel,paidReserveMicroUsd,refusalReason,OPENROUTER_ACCOUNT} from '../lib/approved-inference';
import {providerHealth} from '../lib/provider-health';
import {PUBLIC_QUOTA_ACTOR,publicCaller,publicRequestHash,reservePublicInquiry,settlePublicInquiry} from '../lib/public-inquiry-quota';
import type {Queryable} from '../lib/organizations/database';

const luna='openai/gpt-6-luna',price=PAID_PUBLIC_ROUTES[luna];
const env={DIS_AI_TRANSPORT:'openrouter',WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-key',AI_GATEWAY_MODEL:'fixture/free:free'};
const rows=(pricing:unknown)=>[{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing:{prompt:'0',completion:'0'}},{id:luna,context_length:1050000,pricing}];
const check=(pricing:unknown,paid=true,custom:Record<string,string>={})=>preflightApprovedModel({...env,...custom},undefined,(async()=>Response.json({data:rows(pricing)})) as typeof fetch,true,paid);
const listed={prompt:'0.0000001',completion:'0.0000005'};

test('the dollar limit defaults to two, can be zero, and fails closed',()=>{
 assert.equal(paidDailyMicroUsd({}),2_000_000);assert.equal(paidDailyMicroUsd({DIS_PUBLIC_PAID_DAILY_USD:'0'}),0);assert.equal(paidDailyMicroUsd({DIS_PUBLIC_PAID_DAILY_USD:'5.50'}),5_500_000);
 for(const value of ['','-1','26','99','1e2','NaN','2 dollars'])assert.equal(paidDailyMicroUsd({DIS_PUBLIC_PAID_DAILY_USD:value}),0,value);
});
test('a price above the ceiling, missing, negative or per-request is never admitted',()=>{
 assert.equal(withinCeiling(listed,price),true);
 for(const bad of [{...listed,prompt:'0.000001'},{...listed,completion:'0.000001'},{...listed,prompt:'-1'},{prompt:'0.0000001'},{...listed,request:'0.01'},{...listed,prompt:'x'},null])assert.equal(withinCeiling(bad,price),false,JSON.stringify(bad));
});
test('paid models lead only when asked for, and survive an exhausted free allowance',async()=>{
 const on=await check(listed);assert.ok(on.ok);assert.equal(on.configuration.model,luna);
 assert.equal(paidReserveMicroUsd(on,[{role:'user',content:'q'}],1000),worstCaseMicroUsd(price,Buffer.byteLength(JSON.stringify([{role:'user',content:'q'}])),1000));
 for(const result of [await check(listed,false),await check(listed,true,{DIS_PUBLIC_PAID_DAILY_USD:'0'}),await check({...listed,prompt:'0.00001'})]){assert.ok(result.ok);assert.equal(result.configuration.model,env.AI_GATEWAY_MODEL);}
 const pinned=await preflightApprovedModel(env,luna,(async()=>Response.json({data:rows(listed)})) as typeof fetch);assert.equal(pinned.ok,false,'private and pinned requests cannot select a paid model');
 providerHealth.pause(OPENROUTER_ACCOUNT,60);
 const limited=await check(listed);assert.ok(limited.ok);assert.deepEqual(limited.verifiedRoutes!.map(x=>x.model),[luna]);
 const none=await check(listed,false);assert.ok(!none.ok&&none.reason==='PROVIDER_DAILY_LIMIT');
});
test('simultaneous questions cannot reserve past the daily total, and settling twice counts once',async()=>{
 const db=new PGlite();await db.waitReady;
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  const tx=<T>(work:(q:Queryable)=>Promise<T>)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[PUBLIC_QUOTA_ACTOR]);return work(q as Queryable);});
  const policy={anonymousDaily:5,authenticatedDaily:20,globalDaily:200,globalOutputTokens:512000,peerDaily:1},secret='s'.repeat(43);
  const requests=Array.from({length:12},(_,i)=>({requestId:randomUUID(),requestHash:publicRequestHash(secret,i),caller:publicCaller(new Request('https://x.test'),secret,'user'+i),lane:'direct' as const,maxOutputTokens:1000,paid:{reserveMicroUsd:300_000,dailyMicroUsd:2_000_000}}));
  const results=await Promise.all(requests.map(request=>tx(q=>reservePublicInquiry(q,request,policy))));
  assert.ok(results.every(x=>x.ok),'a question past the limit may still use free models');
  assert.equal(results.filter(x=>x.ok&&x.paidReserved).length,6);
  const total=async()=>Number((await db.query<{n:number}>('SELECT output_tokens AS n FROM dis_public_inquiry_budgets WHERE bucket=$1',[PAID_SPEND_BUCKET])).rows[0].n);
  assert.equal(await total(),1_800_000);
  const first=requests[results.findIndex(x=>x.ok&&x.paidReserved)],outcome={state:'UNCONFIRMED' as const,paid:{reservedMicroUsd:300_000,spentMicroUsd:1500}};
  for(let i=0;i<2;i++)await tx(q=>settlePublicInquiry(q,first.requestId,first.caller.hash,outcome));
  assert.equal(await total(),1_501_500);
 }finally{await db.close();}
});
test('a refusal is logged as one fixed word and never as provider text',()=>{
 const why=(status:number,message:string,metadata?:unknown)=>refusalReason(status,{error:{message,metadata}});
 assert.equal(why(403,'Budget limit exceeded',{limit_source:'openrouter_key_limit'}),'KEY_LIMIT');assert.equal(why(403,'Key limit exceeded (total limit).'),'KEY_LIMIT');
 assert.equal(why(403,'x',{limit_source:'openrouter_workspace_budget'}),'WORKSPACE_BUDGET');assert.equal(why(402,'Insufficient credits'),'NO_CREDIT');
 assert.equal(why(404,'No endpoints found matching your data policy'),'PRIVACY_RULE');assert.equal(why(404,'No endpoints found'),'NO_ENDPOINT');assert.equal(why(403,'secret text'),'GUARDRAIL_OR_PERMISSION');
 assert.equal(refusalReason(500,null),undefined);assert.equal(refusalReason(404,null),'OTHER');
});
