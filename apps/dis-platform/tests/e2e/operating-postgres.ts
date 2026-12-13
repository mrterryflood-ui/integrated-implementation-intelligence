/** Opt-in synthetic rehearsal on an ephemeral loopback PostgreSQL cluster.
 * Never accepts a database URL or contacts a remote database/provider. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {Client} from 'pg';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchemaAsApplication} from '../../scripts/execution-schema';
import {PREVIEW_QUOTA_ACTOR,reservePreviewCapacity,releasePreviewCapacity} from '../../lib/coverage/preview-capacity';

async function main(){
const runtime=process.env.DIS_NATIVE_PG_ROOT;
assert.ok(runtime,'An explicitly selected verified PostgreSQL runtime is required');
const out=resolve(process.env.DIS_NATIVE_PG_OUTPUT||'test-results/operating-postgres');mkdirSync(out,{recursive:true,mode:0o700});
const temp=mkdtempSync('/tmp/dis-operating-pg-'),data=join(temp,'data'),pw=join(temp,'synthetic-password');
const password=randomBytes(32).toString('hex');writeFileSync(pw,password,{mode:0o600});
const socket=createServer();await new Promise<void>((ok,fail)=>{socket.once('error',fail);socket.listen(0,'127.0.0.1',ok);});
const port=(socket.address() as {port:number}).port;await new Promise<void>(ok=>socket.close(()=>ok()));
const user='dis_synthetic_operator',database='dis_synthetic_operating';
const env:NodeJS.ProcessEnv={NODE_ENV:'test',PATH:process.env.PATH,LANG:'C',LD_LIBRARY_PATH:join(runtime,'usr/lib/x86_64-linux-gnu'),PGHOST:'127.0.0.1',PGPORT:String(port),PGUSER:user,PGPASSWORD:password,PGDATABASE:database,PGCONNECT_TIMEOUT:'10'};
const binary=(name:string)=>join(runtime,'usr/lib/postgresql/18/bin',name);
function pg(name:string,...args:string[]){const r=spawnSync(binary(name),args,{env,encoding:'utf8',timeout:45000});assert.equal(r.status,0,`${name}: ${r.stderr}`);return r.stdout;}
const options=`-h 127.0.0.1 -p ${port} -c unix_socket_directories=''`;
let started=false;
async function connect(db=database){const c=new Client({host:'127.0.0.1',port,user,password,database:db,connectionTimeoutMillis:5000});await c.connect();return c;}
const receipt:any={schema:'dis-operating-native-postgres-v1',syntheticOnly:true,remoteDatabaseAccess:false,providerCalls:0,productionChanged:false,startedAt:new Date().toISOString(),checks:{},limitations:['Ephemeral local PostgreSQL with synthetic records; not production recovery, remote TLS, credentialed identity or participant acceptance.','Restore uses a second database in the same cluster with preexisting global roles; independent-cluster role recovery is not established.','Synthetic export stays local; no durable approved archive or independent key custody is asserted.']};
try{
 pg('initdb','--pgdata='+data,'--username='+user,'--auth-local=reject','--auth-host=scram-sha-256','--pwfile='+pw,'--encoding=UTF8','--locale=C','--no-instructions','-L',join(runtime,'usr/share/postgresql/18'));
 unlinkSync(pw);pg('pg_ctl','--pgdata='+data,'--log='+join(out,'server.log'),'--options='+options,'--wait','start');started=true;
 pg('createdb',database);pg('createdb','dis_synthetic_restored');
 const c=await connect();
 try{
  const arrays=(await c.query("SELECT ARRAY['synthetic_role']::name[] AS names,ARRAY['synthetic_role']::text[] AS texts")).rows[0];
  assert.deepEqual(arrays.texts,['synthetic_role']);receipt.driverCatalogArray={nameArrayDecodedAs:typeof arrays.names,textArrayIsArray:Array.isArray(arrays.texts)};
  await c.query('CREATE ROLE dis_app_safe NOLOGIN');await c.query(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,true,true,true,false),bundle=executionSchemaBundle(),source='a'.repeat(40);
  receipt.bundleSha256=bundle.sha256;receipt.migrations=bundle.migrations.map(({name,sha256})=>({name,sha256}));
  await applyExecutionSchema(c,prior,prior.sha256,source);
  const retained=(await c.query('SELECT * FROM dis_execution_schema_migrations ORDER BY bundle_sha256')).rows;
  const oldControl=(await c.query('SELECT * FROM dis_public_inquiry_control')).rows;
  const upgraded=await applyExecutionSchema(c,bundle,bundle.sha256,source);
  assert.equal(upgraded.marketplaceCapacitySchemaReady,true);assert.equal(upgraded.documentScanSchemaReady,true);
  assert.deepEqual((await c.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows,[retained[0]]);
  assert.deepEqual((await c.query('SELECT * FROM dis_public_inquiry_control')).rows,oldControl);
  assert.equal((await applyExecutionSchema(c,bundle,bundle.sha256,source)).applied,false);
  receipt.checks.nativeAdditiveUpgradePreservesReceiptAndControl=true;
  await c.query('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchemaAsApplication(c,bundle)).schemaReady,true);await c.query('COMMIT');
  receipt.checks.restrictedApplicationCatalogVerified=true;
 }finally{await c.end();}
 const policy={perMinute:100,perDay:4,perCallerDay:100,concurrent:4};
 const clients=await Promise.all(Array.from({length:20},()=>connect()));
 let leases:string[]=[];
 try{
  const results=await Promise.allSettled(clients.map(async(c,i)=>{
   await c.query('BEGIN;SET LOCAL ROLE dis_app_safe');
   try{await c.query("SELECT set_config('dis.subject_id',$1,true)",[PREVIEW_QUOTA_ACTOR]);
    const lease=await reservePreviewCapacity(c,createHash('sha256').update('synthetic-browser-'+i).digest('hex'),policy);await c.query('COMMIT');return lease;
   }catch(e){await c.query('ROLLBACK');throw e;}
  }));
  leases=results.filter(r=>r.status==='fulfilled').map(r=>(r as PromiseFulfilledResult<string>).value);
  assert.equal(leases.length,4);assert.equal(results.filter(r=>r.status==='rejected').length,16);
  for(const r of results)if(r.status==='rejected')assert.equal(r.reason.code,'PREVIEW_CAPACITY_FULL');
  receipt.checks.independentPostgresConnections=20;receipt.checks.admitted=4;receipt.checks.deniedWithoutOverrun=16;
 }finally{await Promise.all(clients.map(c=>c.end()));}
 const inspect=await connect();let usage:unknown[],receipts:unknown[];
 try{
  assert.equal((await inspect.query("SELECT calls FROM dis_marketplace_preview_usage WHERE period_kind='day' AND bucket='global'")).rows[0].calls,4);
  await inspect.query('BEGIN;SET LOCAL ROLE dis_app_safe');await inspect.query("SELECT set_config('dis.subject_id',$1,true)",['ordinary-synthetic-member']);
  assert.equal((await inspect.query('SELECT * FROM dis_marketplace_preview_usage')).rows.length,0);
  await assert.rejects(inspect.query("INSERT INTO dis_marketplace_preview_usage VALUES(now(),'day','global',0)"),/row-level security/);await inspect.query('ROLLBACK');
  receipt.checks.privateActorCannotReadOrForgeLedger=true;
  await inspect.query('BEGIN;SET LOCAL ROLE dis_app_safe');await inspect.query("SELECT set_config('dis.subject_id',$1,true)",[PREVIEW_QUOTA_ACTOR]);
  for(const id of leases)await releasePreviewCapacity(inspect,id);await inspect.query('COMMIT');
  usage=(await inspect.query('SELECT * FROM dis_marketplace_preview_usage ORDER BY period_start,period_kind,bucket')).rows;
  receipts=(await inspect.query('SELECT * FROM dis_execution_schema_migrations ORDER BY bundle_sha256')).rows;
  assert.equal((await inspect.query('SELECT count(*)::int AS n FROM dis_marketplace_preview_leases')).rows[0].n,0);
 }finally{await inspect.end();}
 const archive=join(out,'synthetic-operating.dump');pg('pg_dump','--format=custom','--file='+archive,'--dbname='+database);
 pg('pg_restore','--exit-on-error','--single-transaction','--dbname=dis_synthetic_restored',archive);
 pg('pg_ctl','--pgdata='+data,'--log='+join(out,'server.log'),'--options='+options,'--wait','restart');
 for(const db of [database,'dis_synthetic_restored']){const c=await connect(db);try{
  assert.deepEqual((await c.query('SELECT * FROM dis_marketplace_preview_usage ORDER BY period_start,period_kind,bucket')).rows,usage!);
  assert.deepEqual((await c.query('SELECT * FROM dis_execution_schema_migrations ORDER BY bundle_sha256')).rows,receipts!);
  await c.query('BEGIN;SET LOCAL ROLE dis_app_safe');await verifyExecutionSchemaAsApplication(c,executionSchemaBundle());await c.query('COMMIT');
  await c.query('BEGIN;SET LOCAL ROLE dis_app_safe');await c.query("SELECT set_config('dis.subject_id',$1,true)",[PREVIEW_QUOTA_ACTOR]);
  await assert.rejects(reservePreviewCapacity(c,'f'.repeat(64),policy),/capacity is temporarily full/);await c.query('ROLLBACK');
 }finally{await c.end();}}
 receipt.checks.nativeRestartRetainsCountersAndReceipts=true;receipt.checks.nativeDumpRestoreRetainsPoliciesCountersAndReceipts=true;receipt.checks.globalAllowanceRemainsConsumedAfterRestartAndRestore=true;
 receipt.archive={bytes:readFileSync(archive).length,sha256:createHash('sha256').update(readFileSync(archive)).digest('hex')};
 receipt.postgresVersion=pg('pg_dump','--version').trim();receipt.status='PASS_SYNTHETIC_ONLY';
}catch(error){receipt.status='FAIL_SYNTHETIC_ONLY';receipt.error=error instanceof Error?error.message:String(error);process.exitCode=1;}
finally{
 if(started){const r=spawnSync(binary('pg_ctl'),['--pgdata='+data,'--mode=fast','--wait','stop'],{env,encoding:'utf8',timeout:30000});receipt.localServerStopExit=r.status;if(r.status!==0){receipt.status='FAIL_SYNTHETIC_ONLY';receipt.error='LOCAL_SERVER_STOP_FAILED';process.exitCode=1;}}
 receipt.finishedAt=new Date().toISOString();receipt.runnerSha256=createHash('sha256').update(readFileSync('tests/e2e/operating-postgres.ts')).digest('hex');writeFileSync(join(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(receipt,null,2));
}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
