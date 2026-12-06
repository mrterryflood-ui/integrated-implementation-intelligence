/** Real PostgreSQL-compatible SQL/RLS/restart fixtures; no hosted database or user identity. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {PUBLIC_QUOTA_ACTOR,publicCaller,publicQuotaPolicy,publicQuotaSecret,publicRequestHash,reservePublicInquiry,markPublicInquiryDispatched,settlePublicInquiry,type QuotaRequest} from '../lib/public-inquiry-quota';
import type {Queryable} from '../lib/organizations/database';
const secret='s'.repeat(43);
const request=(caller='alice',patch:Partial<QuotaRequest>={}):QuotaRequest=>({requestId:randomUUID(),requestHash:publicRequestHash(secret,{question:'Synthetic public research question'}),caller:publicCaller(new Request('https://synthetic.test'),secret,caller),lane:'direct',maxOutputTokens:1000,...patch});

test('quota configuration is bounded, zero can disable, invalid values cannot reopen capacity',()=>{
 assert.deepEqual(publicQuotaPolicy({}),{anonymousDaily:5,authenticatedDaily:20,globalDaily:200,globalOutputTokens:256000,peerDaily:1});
 for(const value of ['-1','NaN','Infinity','1.2','10001',''])assert.equal(publicQuotaPolicy({DIS_PUBLIC_GLOBAL_DAILY_LIMIT:value}),null);
 assert.equal(publicQuotaPolicy({DIS_PUBLIC_GLOBAL_DAILY_LIMIT:'0'})?.globalDaily,0);
 assert.equal(publicQuotaPolicy({DIS_PUBLIC_PEER_DAILY_LIMIT:'2'}),null,'unverified paid peer capacity cannot increase');
 for(const value of [undefined,'', 'short','x'.repeat(129)])assert.equal(publicQuotaSecret({DIS_PUBLIC_QUOTA_SECRET:value}),null);
});
test('signed anonymous browser identity is stable, tamper resistant and distinct from authenticated identity',()=>{
 const initial=publicCaller(new Request('https://synthetic.test'),secret,null,1800000000000);
 assert.match(initial.cookie!,/HttpOnly; SameSite=Strict; Max-Age=2592000; Secure/);
 const cookie=initial.cookie!.split(';')[0];
 const again=publicCaller(new Request('https://synthetic.test',{headers:{cookie}}),secret,null,1800000000010);
 assert.equal(again.hash,initial.hash);assert.equal(again.cookie,undefined);assert.equal(again.authenticated,false);
 const changed=publicCaller(new Request('https://synthetic.test',{headers:{cookie:cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a')}}),secret,null,1800000000010);
 assert.notEqual(changed.hash,initial.hash);assert.ok(changed.cookie);
 const expired=publicCaller(new Request('https://synthetic.test',{headers:{cookie}}),secret,null,1800000000000+31*86400000);
 assert.notEqual(expired.hash,initial.hash);
 assert.equal(publicCaller(new Request('https://synthetic.test'),secret,'alice').hash,publicCaller(new Request('https://other.test'),secret,'alice').hash);
 assert.notEqual(publicCaller(new Request('https://synthetic.test'),secret,'alice').hash,publicCaller(new Request('https://synthetic.test'),secret,'bob').hash);
});
test('durable quota transactions preserve independent callers, concurrent caps, refund and replay boundaries',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'public-quota-'));let db=new PGlite(directory);await db.waitReady;
 const policy={anonymousDaily:2,authenticatedDaily:2,globalDaily:20,globalOutputTokens:20000,peerDaily:1};
 const tx=<T>(work:(q:Queryable)=>Promise<T>,actor=PUBLIC_QUOTA_ACTOR)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(q as Queryable);});
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  const alice=request('alice'),bob=request('bob');
  await t.test('two independent users each reserve despite an earlier public call',async()=>{
   assert.equal((await tx(q=>reservePublicInquiry(q,alice,policy))).ok,true);
   assert.equal((await tx(q=>reservePublicInquiry(q,bob,policy))).ok,true);
  });
  await t.test('parallel duplicate request claims have exactly one winner',async()=>{
   const same=request('duplicate');
   const outcomes=await Promise.all(Array.from({length:8},()=>tx(q=>reservePublicInquiry(q,same,policy))));
   assert.equal(outcomes.filter(x=>x.ok).length,1);
   assert.ok(outcomes.filter(x=>!x.ok).every(x=>!x.ok&&x.code==='REQUEST_ALREADY_RECORDED'));
   assert.equal((await tx(q=>reservePublicInquiry(q,{...same,caller:request('stranger').caller},policy))).ok,false);
   assert.equal((await tx(q=>reservePublicInquiry(q,{...same,requestHash:publicRequestHash(secret,'changed')},policy))).ok,false);
  });
  await t.test('concurrent same-user calls cannot overdraw and do not consume other callers',async()=>{
   const outcomes=await Promise.all(Array.from({length:10},()=>tx(q=>reservePublicInquiry(q,request('race'),policy))));
   assert.equal(outcomes.filter(x=>x.ok).length,2);
   assert.ok(outcomes.filter(x=>!x.ok).every(x=>!x.ok&&x.code==='PUBLIC_CALLER_DAILY_LIMIT'));
   assert.equal((await tx(q=>reservePublicInquiry(q,request('separate'),policy))).ok,true);
  });
  await t.test('unsent and verified rejected work releases exactly once; unconfirmed sent work does not',async()=>{
   await tx(q=>settlePublicInquiry(q,alice.requestId,alice.caller.hash,{state:'RELEASED',code:'PREFLIGHT_EXPIRED'}));
   await tx(q=>settlePublicInquiry(q,alice.requestId,alice.caller.hash,{state:'RELEASED'}));
   assert.equal((await tx(q=>reservePublicInquiry(q,request('alice'),policy))).ok,true);
   assert.equal(await tx(q=>markPublicInquiryDispatched(q,bob.requestId,bob.caller.hash)),true);
   assert.equal(await tx(q=>markPublicInquiryDispatched(q,bob.requestId,bob.caller.hash)),false);
   await assert.rejects(tx(q=>settlePublicInquiry(q,bob.requestId,bob.caller.hash,{state:'RELEASED'})),/cannot be refunded/);
   await tx(q=>settlePublicInquiry(q,bob.requestId,bob.caller.hash,{state:'UNCONFIRMED',code:'RESPONSE_UNCONFIRMED'}));
   const replay=await tx(q=>reservePublicInquiry(q,bob,policy));assert.equal(replay.ok,false);if(!replay.ok)assert.equal(replay.state,'UNCONFIRMED');
   const reject=request('rejection');await tx(q=>reservePublicInquiry(q,reject,policy));await tx(q=>markPublicInquiryDispatched(q,reject.requestId,reject.caller.hash));
   await tx(q=>settlePublicInquiry(q,reject.requestId,reject.caller.hash,{state:'RELEASED',confirmedRejection:true,code:'PROVIDER_HTTP_429'}));
   const row=(await db.query<{calls:number}>("SELECT calls FROM dis_public_inquiry_budgets WHERE bucket=$1",['caller:'+reject.caller.hash])).rows[0];assert.equal(row.calls,0);
  });
  await t.test('global token and call ceilings are independent from caller allowances',async()=>{
   const item=request('global');
   assert.deepEqual(await tx(q=>reservePublicInquiry(q,item,{...policy,globalOutputTokens:1})),{ok:false,code:'PUBLIC_GLOBAL_DAILY_LIMIT'});
   assert.deepEqual(await tx(q=>reservePublicInquiry(q,item,{...policy,globalDaily:0})),{ok:false,code:'PUBLIC_GLOBAL_DAILY_LIMIT'});
   const peer=request('peer',{lane:'peer'});assert.equal((await tx(q=>reservePublicInquiry(q,peer,policy))).ok,true);
   assert.deepEqual(await tx(q=>reservePublicInquiry(q,request('peer-other',{lane:'peer'}),policy)),{ok:false,code:'PUBLIC_PEER_DAILY_LIMIT'});
  });
  await t.test('rollback, private subject isolation and restart retain accounting without prompt contents',async()=>{
   const item=request('rollback');await assert.rejects(tx(async q=>{await reservePublicInquiry(q,item,policy);throw Error('rollback fixture');}),/rollback fixture/);
   assert.equal((await db.query('SELECT * FROM dis_public_inquiry_requests WHERE request_id=$1',[item.requestId])).rows.length,0);
   assert.equal((await tx(q=>q.query('SELECT * FROM dis_public_inquiry_requests'),'private-alice')).rows.length,0);
   await assert.rejects(tx(q=>q.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket) VALUES(CURRENT_DATE,'global')"),'private-alice'),/row-level security/);
   const before=(await db.query('SELECT * FROM dis_public_inquiry_requests ORDER BY request_id')).rows;
   await db.close();db=new PGlite(directory);await db.waitReady;
   assert.deepEqual((await db.query('SELECT * FROM dis_public_inquiry_requests ORDER BY request_id')).rows,before);
   assert.ok(!JSON.stringify(before).includes('Synthetic public research question'));
   const replay=await tx(q=>reservePublicInquiry(q,bob,policy));assert.equal(replay.ok,false);
  });
  await t.test('a provider-reported price violation durably holds subsequent dispatch',async()=>{
   const item=request('price');await tx(q=>reservePublicInquiry(q,item,policy));await tx(q=>markPublicInquiryDispatched(q,item.requestId,item.caller.hash));
   await tx(q=>settlePublicInquiry(q,item.requestId,item.caller.hash,{state:'UNCONFIRMED',code:'ZERO_PRICE_VIOLATION',reportedCostUsd:0.01}));
   await db.close();db=new PGlite(directory);await db.waitReady;
   assert.deepEqual(await tx(q=>reservePublicInquiry(q,request('after-hold'),policy)),{ok:false,code:'PUBLIC_COST_HOLD'});
  });
 }finally{await db.close();rmSync(directory,{recursive:true,force:true});}
});

test('migration preserves the already-used legacy public allowance instead of enabling a second peer call',async()=>{
 const db=new PGlite();await db.waitReady;
 try{
  await db.exec("CREATE ROLE dis_app_safe NOLOGIN; CREATE TABLE dis_council_usage(subject_id text,usage_day date,calls int); INSERT INTO dis_council_usage VALUES('dis:public:single-model',CURRENT_DATE,1);");
  await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  const execute=(item:QuotaRequest)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[PUBLIC_QUOTA_ACTOR]);return reservePublicInquiry(q as Queryable,item,publicQuotaPolicy({})!);});
  assert.deepEqual(await execute(request('peer',{lane:'peer'})),{ok:false,code:'PUBLIC_PEER_DAILY_LIMIT'});
  const free=await execute(request('free'));assert.equal(free.ok,true);if(free.ok)assert.equal(free.globalRemaining,198);
 }finally{await db.close();}
});
