import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';

test('actual assessment route enforces identity, consent, origin, generic-only input, dedicated credentials and SQL allowance before egress',async()=>{
 const db=new PGlite();await db.waitReady;
 await db.exec(`CREATE ROLE dis_app_safe;CREATE TABLE dis_consult_usage(subject_id text,usage_day date DEFAULT CURRENT_DATE,calls integer NOT NULL,PRIMARY KEY(subject_id,usage_day));
 ALTER TABLE dis_consult_usage ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_consult_usage FORCE ROW LEVEL SECURITY;
 CREATE POLICY usage_owner ON dis_consult_usage USING(subject_id=current_setting('dis.subject_id',true)) WITH CHECK(subject_id=current_setting('dis.subject_id',true));
 GRANT SELECT,INSERT,UPDATE ON dis_consult_usage TO dis_app_safe;`);
 const key='__disAssessmentRouteFixture',globals=globalThis as any;
 assert.equal(globals[key],undefined,'the isolated fixture must not overwrite another test');
 globals[key]={actor:'synthetic-owner',transaction:async(actor:string,work:any)=>{await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db);await db.exec('COMMIT');return result}catch(e){await db.exec('ROLLBACK');throw e}}};
 mkdirSync(resolve('test-results'),{recursive:true});const directory=mkdtempSync(resolve('test-results/assessment-route-'));
 const envNames=['NODE_ENV','DIS_PUBLIC_ORIGIN','DIS_HOST_PRODUCTION','DIS_RPLICE_METHODS_READ_KEY'] as const;
 const testEnvironment=process.env as Record<string,string|undefined>;
 const previous=Object.fromEntries(envNames.map(name=>[name,testEnvironment[name]])),priorFetch=globalThis.fetch;
 testEnvironment.NODE_ENV='test';process.env.DIS_PUBLIC_ORIGIN='https://synthetic.example';delete process.env.DIS_HOST_PRODUCTION;delete process.env.DIS_RPLICE_METHODS_READ_KEY;
 let egress=0;globalThis.fetch=async(raw,init)=>{egress++;assert.equal(new Headers(init?.headers).get('authorization'),'Bearer rplice_'+'a'.repeat(40));const body=JSON.parse(String(init?.body));assert.ok(!JSON.stringify(body).includes('synthetic-owner'));return Response.json({mode:'live',provenance:{mode:'live',runtime:'remote',model:'deterministic',generated_at:'2026-12-06T20:00:00Z',citations:[]},result:String(raw).endsWith('/fidelity')?{passed:1,total:1,score:1,stage:'Unverified Checklist',validation_state:'NOT_INDEPENDENTLY_VERIFIED',critical_missed:[]}:{level:'L5',requires_checkpoint:false,severity:'info',hitl_triggers:[]}})};
 try{
  const outfile=join(directory,'route.mjs');
  await build({entryPoints:[resolve('app/api/implementation-assessment/route.ts')],outfile,bundle:true,platform:'node',format:'esm',packages:'external',logLevel:'silent',plugins:[{name:'synthetic-boundary',setup(b){
   b.onResolve({filter:/^@clerk\/nextjs\/server$|lib\/organizations\/database$/},a=>({path:a.path,namespace:'fixture'}));
   b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path.includes('clerk')?'export async function auth(){return{userId:globalThis.__disAssessmentRouteFixture.actor}}':'export function inOrganizationTransaction(actor,work){return globalThis.__disAssessmentRouteFixture.transaction(actor,work)}'}));
  }}]});
  const route=await import(pathToFileURL(outfile).href);
  const input={externalConsent:true,assessment:{checklist:[{id:'step-1',passed:true,critical:false}],severity:'info',hitl_triggers:[]}};
  const post=(body:unknown,origin='https://synthetic.example')=>route.POST(new Request('https://synthetic.example/api/implementation-assessment',{method:'POST',headers:{origin,host:'synthetic.example','content-type':'application/json'},body:JSON.stringify(body)})) as Promise<Response>;
  globals[key].actor=null;assert.equal((await post(input)).status,401);globals[key].actor='synthetic-owner';
  assert.equal((await post(input,'https://other.example')).status,403);
  assert.equal((await post({...input,externalConsent:false})).status,403);
  assert.equal((await post({...input,subjectId:'someone-else'})).status,400);
  assert.equal((await post({...input,assessment:{...input.assessment,subject:'Private local project wording'}})).status,400);
  assert.equal((await post(input)).status,503);assert.equal(egress,0);
  assert.equal((await db.query('SELECT * FROM dis_consult_usage')).rows.length,0);
  process.env.DIS_RPLICE_METHODS_READ_KEY='rplice_'+'a'.repeat(40);
  const response=await post(input);assert.equal(response.status,200);const result=await response.json();assert.equal(result.review.approvalGranted,false);assert.equal(result.review.checkpointCreated,false);assert.equal(egress,2);assert.match(response.headers.get('cache-control')||'',/private, no-store/);
  await db.query('UPDATE dis_consult_usage SET calls=20 WHERE subject_id=$1',['synthetic-owner']);assert.equal((await post(input)).status,429);assert.equal(egress,2);
  globals[key].actor='other-owner';assert.equal((await post(input)).status,200);assert.equal(egress,4);
 }finally{globalThis.fetch=priorFetch;for(const name of envNames){if(previous[name]===undefined)delete testEnvironment[name];else testEnvironment[name]=previous[name]}delete globals[key];await db.close();rmSync(directory,{recursive:true,force:true})}
});
