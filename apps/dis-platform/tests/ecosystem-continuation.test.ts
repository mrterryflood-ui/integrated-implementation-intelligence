import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {build} from 'esbuild';
import {createContinuation,advanceContinuation,continuationResult,retryUnavailable,MAX_CAPABILITY_ATTEMPTS} from '../lib/ecosystem/continuation';
import {startRun,getRun,claimRun,finishRun,recoverRun} from '../lib/ecosystem/continuation-store';
import type {Queryable} from '../lib/organizations/database';

const input={problem:'SYNTHETIC: assess community health, transportation, veterans, benefits, education, research, funding, hazards and safety.',audience:'Synthetic fixture operators',geography:{kind:'county',countyFips:'48453',stateFips:'48'},domains:['community','health','veterans','social-care','safety','research','business','funding','hazards','education','security'],externalConsent:true};
const fixtureFetch:typeof fetch=async(raw)=>{
 const url=new URL(String(raw));
 if(url.pathname==='/api/ceds/framework')return Response.json({performanceMeasures:[],categories:[]});
 if(url.pathname==='/api/ceds/lookup')return Response.json({regions:[],goals:[]});
 if(url.pathname==='/api/community-story')return Response.json({place:{resolved:true,countyFips:'48453',stateFips:'48'},history:{series:[]}});
 return Response.json({error:'SYNTHETIC unavailable source'}, {status:503});
};
test('continuation visits every deferred capability in bounded batches and retains failed attempts',async()=>{
 let run=createContinuation(input);assert.ok(run.order.length>8);
 for(let i=0;run.pending.length&&i<30;i++){
  const next=await advanceContinuation(run,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'synthetic'},{env:{},fetcher:fixtureFetch});
  assert.ok(next.batches.at(-1)!.receipts.length<=8);assert.ok(next.batches.at(-1)!.networkRequests<=12);
  run=next;
 }
 assert.equal(run.pending.length,0);
 const result=continuationResult(run);
 assert.deepEqual(new Set(result.receipts.map(r=>r.capabilityId)),new Set(run.order));
 assert.equal(result.plan.deferred.length,0);assert.equal(result.outcomeState,'NOT_MEASURED');
 assert.equal(result.plan.selected.length,run.order.length);
 const successful=new Set(run.receipts.filter(r=>['RETURNED','EMPTY_SOURCE_RESULT'].includes(r.state)).map(r=>r.capabilityId));
 const history=structuredClone(run.batches);
 for(let attempt=1;attempt<MAX_CAPABILITY_ATTEMPTS;attempt++){
  run=retryUnavailable(run);assert.ok(run.pending.every(id=>!successful.has(id)));
  while(run.pending.length)run=await advanceContinuation(run,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'synthetic'},{env:{},fetcher:fixtureFetch});
 }
 assert.deepEqual(run.batches.slice(0,history.length),history);
 assert.throws(()=>retryUnavailable(run),/three-attempt/);
 assert.ok(Object.values(run.attempts).every(n=>n<=3));
 assert.throws(()=>createContinuation({...input,externalConsent:false}),/Approve/);
});

test('real SQL persistence: idempotency, owner/RLS, version/lease, recovery, restart, and actual HTTP boundaries',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'ecosystem-continuation-'));
 let db=new PGlite(directory);await db.waitReady;
 await db.exec(`CREATE ROLE dis_app_safe NOLOGIN; CREATE TABLE dis_consult_usage(subject_id text NOT NULL,usage_day date NOT NULL DEFAULT current_date,calls integer NOT NULL,PRIMARY KEY(subject_id,usage_day));
 ALTER TABLE dis_consult_usage ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_consult_usage FORCE ROW LEVEL SECURITY;
 CREATE POLICY usage_owner ON dis_consult_usage USING(subject_id=current_setting('dis.subject_id',true)) WITH CHECK(subject_id=current_setting('dis.subject_id',true));
 GRANT SELECT,INSERT,UPDATE ON dis_consult_usage TO dis_app_safe;`);
 await db.exec(readFileSync('db/006_ecosystem_runs.sql','utf8'));
 const as=async<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>=>{
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');
  try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db as Queryable);await db.exec('COMMIT');return result;}catch(e){await db.exec('ROLLBACK');throw e;}
 };
 let saved=await as('alice',q=>startRun(q,'alice',randomUUID(),input));
 const key=randomUUID();let original:any;
 await t.test('idempotent replay has one durable row; changed input and other owners cannot inherit it',async()=>{
  original=await as('alice',q=>startRun(q,'alice',key,input));assert.equal(original.created,true);
  const replay=await as('alice',q=>startRun(q,'alice',key,input));assert.equal(replay.created,false);assert.equal(replay.id,original.id);
  await assert.rejects(as('alice',q=>startRun(q,'alice',key,{...input,problem:input.problem+' changed'})),/different engagement/);
  await assert.rejects(as('bob',q=>getRun(q,'bob',original.id)),/not found/);
  const other=await as('bob',q=>startRun(q,'bob',key,input));assert.notEqual(other.id,original.id);
  // The SQL policy also denies application code that supplies another actor argument.
  await assert.rejects(as('bob',q=>getRun(q,'alice',original.id)),/not found/);
  await assert.rejects(as('bob',q=>startRun(q,'alice',randomUUID(),input)),/row-level security/);
 });
 await t.test('only one versioned lease can invoke; stale finish and caller-crossing are denied',async()=>{
  const claimed=await as('alice',q=>claimRun(q,'alice',saved.id,saved.version));
  await assert.rejects(as('alice',q=>claimRun(q,'alice',saved.id,saved.version)),/changed/);
  await assert.rejects(as('alice',q=>claimRun(q,'alice',claimed.id,claimed.version)),/already running/);
  const progressed=await advanceContinuation(claimed.body,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'alice'},{env:{},fetcher:fixtureFetch});
  await assert.rejects(as('bob',q=>finishRun(q,'bob',claimed,progressed)),/expired or changed/);
  saved=await as('alice',q=>finishRun(q,'alice',claimed,progressed));
  await assert.rejects(as('alice',q=>finishRun(q,'alice',claimed,progressed)),/expired or changed/);
  assert.equal(saved.body.batches.length,1);
 });
 await t.test('a worker interruption is retained as unknown, consumes an attempt and requires explicit retry',async()=>{
  const claimed=await as('alice',q=>claimRun(q,'alice',saved.id,saved.version));
  await assert.rejects(as('alice',q=>recoverRun(q,'alice',claimed.id,claimed.version)),/expired/);
  await db.query("UPDATE dis_ecosystem_runs SET lease_until=now()-interval '1 second' WHERE id=$1",[claimed.id]);
  await assert.rejects(as('alice',q=>claimRun(q,'alice',claimed.id,claimed.version)),/interrupted/);
  saved=await as('alice',q=>recoverRun(q,'alice',claimed.id,claimed.version));
  assert.ok(saved.body.batches.at(-1)!.receipts.every(r=>r.state==='UPSTREAM_ERROR'&&r.reason.includes('unknown')));
  assert.equal(continuationResult(saved.body).networkRequestAccounting,'INTERRUPTED_ATTEMPTS_UNKNOWN');
  assert.ok(Object.values(saved.body.attempts).every(n=>n===1));
  assert.equal(saved.lease_token,null);
  await assert.rejects(as('alice',q=>finishRun(q,'alice',claimed,claimed.body)),/expired or changed/);
 });
 await t.test('close and reopen the database retains exact input, attempts and ownership',async()=>{
  const snapshot=structuredClone(saved.body);await db.close();db=new PGlite(directory);await db.waitReady;
  saved=await as('alice',q=>getRun(q,'alice',saved.id));assert.deepEqual(saved.body,snapshot);
  await assert.rejects(as('bob',q=>getRun(q,'bob',saved.id)),/not found/);
 });
 const globals=globalThis as any,fixtureKey='__disContinuationHttpFixture';
 assert.equal(globals[fixtureKey],undefined,'the isolated fixture must not overwrite another test');
 const parent=resolve('test-results');mkdirSync(parent,{recursive:true});const bundleDir=mkdtempSync(join(parent,'continuation-http-'));
 globals[fixtureKey]={actor:'alice',transaction:as};
 const previousFetch=globalThis.fetch,previousOrigin=process.env.DIS_PUBLIC_ORIGIN;process.env.DIS_PUBLIC_ORIGIN='https://synthetic.example';
 try{
  const outfile=join(bundleDir,'route.mjs');
  await build({entryPoints:[resolve('app/api/ecosystem-runs/route.ts')],outfile,bundle:true,platform:'node',format:'esm',packages:'external',logLevel:'silent',plugins:[{name:'synthetic-identity-and-database',setup(builder){
   builder.onResolve({filter:/^@clerk\/nextjs\/server$|lib\/organizations\/database$|lib\/release-gates$/},args=>({path:args.path,namespace:'fixture'}));
   builder.onLoad({filter:/.*/,namespace:'fixture'},args=>({loader:'js',contents:args.path.includes('clerk')?'export async function auth(){return {userId:globalThis.__disContinuationHttpFixture.actor}}':args.path.endsWith('release-gates')?'export function productionIdentityBlocked(){return false} export function productionRelease(){return false}':'export function inOrganizationTransaction(actor,work){return globalThis.__disContinuationHttpFixture.transaction(actor,work)}'}));
  }}]});
  const route=await import(pathToFileURL(outfile).href);globalThis.fetch=fixtureFetch;
  const post=(body:unknown,origin='https://synthetic.example')=>route.POST(new Request('https://synthetic.example/api/ecosystem-runs',{method:'POST',headers:{'content-type':'application/json',origin,host:'synthetic.example'},body:JSON.stringify(body)})) as Promise<Response>;
  await t.test('actual route denies anonymous, foreign origin, forged actor and missing renewed consent before reads',async()=>{
   globals[fixtureKey].actor=null;assert.equal((await route.GET(new Request('https://synthetic.example/api/ecosystem-runs'))).status,401);globals[fixtureKey].actor='alice';
   assert.equal((await post({action:'advance',id:saved.id,version:saved.version,externalConsent:true},'https://evil.example')).status,403);
   assert.equal((await post({action:'advance',id:saved.id,version:saved.version,externalConsent:false})).status,400);
   assert.equal((await post({action:'advance',id:saved.id,version:saved.version,externalConsent:true,subjectId:'bob'})).status,400);
  });
  await t.test('actual start, advance, reopen and complete-original export preserve server custody and quota',async()=>{
   const requestId=randomUUID(),request={action:'start',requestId,engagement:input,externalConsent:true};
   const first=await post(request);assert.equal(first.status,201);let data=await first.json();
   const replay=await post(request);assert.equal((await replay.json()).run.id,data.run.id);
   let usage=(await db.query<{calls:number}>('SELECT calls FROM dis_consult_usage WHERE subject_id=$1',['alice'])).rows[0].calls;assert.equal(usage,1);
   const emptyConsent=await post({action:'advance',id:data.run.id,version:data.run.version});assert.equal(emptyConsent.status,400);
   while(data.run.pending){const response=await post({action:'advance',id:data.run.id,version:data.run.version,externalConsent:true});assert.equal(response.status,200);data=await response.json();}
   assert.equal(data.result.plan.deferred.length,0);assert.ok(data.result.receipts.length>8);
   const read=await route.GET(new Request('https://synthetic.example/api/ecosystem-runs?id='+data.run.id));assert.equal(read.status,200);assert.deepEqual((await read.json()).result,data.result);
   const original=await route.GET(new Request('https://synthetic.example/api/ecosystem-runs?id='+data.run.id+'&download=1'));assert.equal(original.status,200);assert.match(original.headers.get('cache-control')||'',/private, no-store/);const retained=await original.json();assert.equal(retained.engagement.batches.length,data.run.batches);assert.deepEqual(retained.engagement.plan.input.problem,input.problem);
   globals[fixtureKey].actor='bob';assert.equal((await route.GET(new Request('https://synthetic.example/api/ecosystem-runs?id='+data.run.id))).status,404);globals[fixtureKey].actor='alice';
  });
 }finally{globalThis.fetch=previousFetch;if(previousOrigin===undefined)delete process.env.DIS_PUBLIC_ORIGIN;else process.env.DIS_PUBLIC_ORIGIN=previousOrigin;delete globals[fixtureKey];await db.close();rmSync(directory,{recursive:true,force:true});rmSync(bundleDir,{recursive:true,force:true});}
});
