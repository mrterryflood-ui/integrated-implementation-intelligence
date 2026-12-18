import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {addToTotals,readSubmission,readTotals,shownTotal} from '../lib/progress-totals';
import {PUBLIC_QUOTA_ACTOR} from '../lib/public-inquiry-quota';
import {preflightApprovedModel,requestPublicInference} from '../lib/approved-inference';
import {providerHealth} from '../lib/provider-health';
import type {Queryable} from '../lib/organizations/database';

test('only listed choices are accepted, so typed words, names and unknown places cannot be stored',()=>{
 assert.deepEqual(readSubmission({place:'Austin',items:['need.food','need.food'],name:'x'}),{place:'Austin',items:['need.food']});
 for(const bad of [null,{},{place:'Austin',items:[]},{place:'Austin',items:['my name is Pat']},{place:'12 Main St',items:['need.food']},{place:'Austin',items:['need.food',7]},{place:'Austin',items:'need.food'}])assert.equal(readSubmission(bad),null);
});
test('totals hold no per-person row, cannot be joined by time, and stay hidden below ten',async()=>{
 const db=new PGlite();await db.waitReady;
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  const tx=<T>(work:(q:Queryable)=>Promise<T>)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[PUBLIC_QUOTA_ACTOR]);return work(q as Queryable);});
  for(let i=0;i<13;i++)await tx(q=>addToTotals(q,'Austin',i<9?['need.food','about.veteran']:['need.food']));
  await tx(q=>addToTotals(q,'Elsewhere',['need.food']));
  const rows=(await db.query<{calls:number;same:boolean}>("SELECT calls,updated_at=date_trunc('day',updated_at) AS same FROM dis_public_inquiry_budgets")).rows;
  assert.deepEqual(rows.map(row=>row.calls).sort((a,b)=>a-b),[1,9,13]);assert.ok(rows.every(row=>row.same));
  const totals=await tx(q=>readTotals(q,'Austin'));
  assert.equal(totals.groups.needs.find(x=>x.id==='need.food')!.about,10);
  assert.equal(totals.groups.about.find(x=>x.id==='about.veteran')!.about,null,'nine people is too few to show');
 }finally{await db.close();}
 assert.deepEqual([0,9,10,14,15].map(shownTotal),[null,null,10,10,15]);
});
test('paid models use the main OpenRouter key, free models keep the dedicated key, and no refusal swaps keys',async()=>{
 const env={DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-main-openrouter-key',WRAPAROUND_OPENROUTER_API_KEY:'synthetic-dedicated-free-key',AI_GATEWAY_MODEL:'fixture/free:free'};
 const rows=[{id:'fixture/free:free',context_length:131072,pricing:{prompt:'0',completion:'0'}},{id:'openai/gpt-6-luna',context_length:1050000,pricing:{prompt:'0.0000001',completion:'0.0000005'}}];
 const ready=await preflightApprovedModel(env,undefined,(async()=>Response.json({data:rows})) as typeof fetch,true,true);assert.ok(ready.ok);
 const used:Record<string,string[]>={};
 await assert.rejects(requestPublicInference(ready,[{role:'user',content:'q'}],500,()=>true,(async(_:unknown,init:RequestInit)=>{const model=JSON.parse(String(init.body)).model;(used[model]??=[]).push(String((init.headers as Record<string,string>).Authorization));return Response.json({error:{message:'x'}},{status:model.includes('luna')?401:403});}) as typeof fetch));
 assert.deepEqual(used,{'openai/gpt-6-luna':['Bearer synthetic-main-openrouter-key'],'fixture/free:free':['Bearer synthetic-dedicated-free-key']});
 providerHealth.succeeded('openai/gpt-6-luna');
});
