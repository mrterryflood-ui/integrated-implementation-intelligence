import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchema} from '../scripts/execution-schema';
import {retentionArguments,retentionConnection,retentionReleaseIdentity,runFederationRetention} from '../scripts/purge-federation-payloads';
import type {Queryable} from '../lib/organizations/database';

test('retention entry is explicit, provider-bounded and cannot default to the application connection',()=>{
 assert.deepEqual(retentionArguments([]),{mode:'plan',batch:100});
 assert.deepEqual(retentionArguments(['execute','500']),{mode:'execute',batch:500});
 for(const args of [['execute','501'],['execute','0'],['execute','2','ignored'],['--force'],['execute','1;SELECT']])assert.throws(()=>retentionArguments(args),/RETENTION_/);
 assert.throws(()=>retentionConnection({DIS_DATABASE_URL:'postgres://postgres.example.test/app'}),/EXECUTION_CONNECTION_REQUIRED/);
 assert.throws(()=>retentionConnection({DIS_FEDERATION_MAINTENANCE_DATABASE_URL:'postgres://retired%2eneon%2etech/app'}),/RETIRED_DATABASE_PROVIDER/);
 assert.equal(retentionConnection({DIS_FEDERATION_MAINTENANCE_DATABASE_URL:'postgres://postgres.example.test/app',DIS_DATABASE_APPROVED_HOST:'postgres.example.test'}),'postgres://postgres.example.test/app');
 const env={...process.env};for(const k of ['DIS_FEDERATION_MAINTENANCE_DATABASE_URL','DIS_FEDERATION_MAINTENANCE_SOURCE_SHA','DIS_FEDERATION_MAINTENANCE_RUN_ID','RAILWAY_GIT_COMMIT_SHA','DIS_RELEASE_SHA'])delete env[k];
 const plan=spawnSync(process.execPath,['--import','tsx','scripts/purge-federation-payloads.ts'],{encoding:'utf8',env,timeout:10000});
 assert.equal(plan.status,0,plan.stderr);assert.equal(JSON.parse(plan.stdout).executed,false);
 const run=spawnSync(process.execPath,['--import','tsx','scripts/purge-federation-payloads.ts','execute'],{encoding:'utf8',env,timeout:10000});
 assert.equal(run.status,1);assert.equal(run.stdout,'');assert.equal(JSON.parse(run.stderr).code,'RETENTION_SOURCE_REVISION_REQUIRED');
});

test('maintenance source must equal the declared running release before any database action',async()=>{
 const source='a'.repeat(40),other='b'.repeat(40),expected={DIS_FEDERATION_MAINTENANCE_SOURCE_SHA:source};
 assert.deepEqual(retentionReleaseIdentity({...expected,RAILWAY_GIT_COMMIT_SHA:source.toUpperCase()}),{sourceRevision:source,commitSource:'RAILWAY_GIT_COMMIT_SHA'});
 assert.deepEqual(retentionReleaseIdentity({...expected,DIS_RELEASE_SHA:source}),{sourceRevision:source,commitSource:'DIS_RELEASE_SHA'});
 for(const[env,code]of [[expected,'RELEASE_SHA_UNAVAILABLE'],[{...expected,DIS_RELEASE_SHA:'invalid'},'INVALID_RELEASE_SHA'],[{...expected,RAILWAY_GIT_COMMIT_SHA:source,DIS_RELEASE_SHA:other},'RELEASE_SHA_CONFLICT'],[{...expected,DIS_RELEASE_SHA:other},'RETENTION_RELEASE_SHA_MISMATCH']]as const){
  assert.throws(()=>retentionReleaseIdentity(env),new RegExp(code));
  let queried=false;const db:Queryable={query:async()=>{queried=true;throw Error('UNEXPECTED_QUERY');}};
  await assert.rejects(runFederationRetention(db,{runId:randomUUID(),batch:1,sourceRevision:source,releaseEnv:env}),new RegExp(code));assert.equal(queried,false);
 }
});

test('the actual production bundle runs only the maintenance entry, with one plan receipt',async()=>{
 const directory=mkdtempSync(join(process.cwd(),'.retention-cli-test-'));
 try{
  const outfile=join(directory,'purge-federation-payloads.mjs');
  await build({entryPoints:['scripts/purge-federation-payloads.ts'],outfile,bundle:true,platform:'node',format:'esm',packages:'external',target:'node24',logLevel:'silent'});
  const result=spawnSync(process.execPath,[outfile,'plan'],{encoding:'utf8',timeout:10000});
  assert.equal(result.status,0,result.stderr);const lines=result.stdout.trim().split('\n');assert.equal(lines.length,1);assert.equal(JSON.parse(lines[0]).schema,'dis-federation-retention-plan-v1');
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('actual SQL/RLS sweep is bounded, attributed, replay-safe and leaves signed history and applied custody intact',async t=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,values)=>values?db.query(sql,values):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const bundle=executionSchemaBundle(),source='a'.repeat(40),releaseEnv={DIS_RELEASE_SHA:source};await applyExecutionSchema(q,bundle,bundle.sha256,source);
  const transferIds:string[]=[];
  for(const owner of ['synthetic-a','synthetic-b']){
   const org=randomUUID(),link='link-'+randomUUID();
   await db.query('INSERT INTO dis_organizations(id,name,created_by) VALUES($1,$2,$3)',[org,'Synthetic retention organization',owner]);
   await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,$2,'Synthetic member','admin')",[org,owner]);
   await db.query("INSERT INTO dis_federation_links(id,organization_id,owner_subject,sender_app,sender_tenant,recipient_app,recipient_tenant,recipient_subject_ref,state,authority_reference,verified_by,verified_at,expires_at) VALUES($1,$2,$3,'thriveup','synthetic-source','dis','synthetic-target',$3,'VERIFIED','SYNTHETIC verified mapping','synthetic-operator',now(),now()+interval '1 day')",[link,org,owner]);
   for(const [direction,state,expired] of [['INBOUND','RECEIVED',true],['INBOUND','REVOKED',false],['INBOUND','REJECTED',false],['INBOUND','APPLIED',false],['INBOUND','RECEIVED',false],['OUTBOUND','APPLIED',false]] as const){
    const id=randomUUID(),envelope={transferId:id,senderAppId:'thriveup',senderTenantId:'synthetic-source',idempotencyKey:id,synthetic:true};transferIds.push(id);
    await db.query('INSERT INTO dis_federation_transfers(id,organization_id,owner_subject,link_id,direction,sender_app,sender_tenant,idempotency_key,envelope,payload,signature,envelope_sha256,state,payload_retention_until) VALUES($1,$2,$3,$4,$5,\'thriveup\',\'synthetic-source\',($1::uuid)::text,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10,now()+$11::interval)',[id,org,owner,link,direction,JSON.stringify(envelope),JSON.stringify({synthetic:true,body:'no actual person'}),JSON.stringify({synthetic:true}),'b'.repeat(64),state,expired?'-1 second':'1 day']);
    const receiptId=randomUUID();await db.query('INSERT INTO dis_federation_receipts(id,transfer_id,organization_id,owner_subject,receipt,signature,sha256) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7)',[receiptId,id,org,owner,JSON.stringify({receiptId,transferId:id,status:'RECEIVED',synthetic:true}),JSON.stringify({synthetic:true}),id.replaceAll('-','').repeat(2)]);
   }
   await db.query("INSERT INTO dis_organization_records(id,organization_id,owner_subject,last_editor,kind,title,body,digest) VALUES($1,$2,$3,$3,'evidence','Synthetic applied evidence',$4::jsonb,$5)",[randomUUID(),org,owner,JSON.stringify({claimValidation:'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED',synthetic:true}),'c'.repeat(64)]);
  }
  const originalHistory=(await db.query('SELECT id,envelope,signature,state FROM dis_federation_transfers ORDER BY id')).rows;
  const originalReceipts=(await db.query('SELECT * FROM dis_federation_receipts ORDER BY id')).rows;
  const originalEvidence=(await db.query('SELECT * FROM dis_organization_records ORDER BY id')).rows;
  await db.exec('CREATE ROLE synthetic_retention_runner LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;GRANT dis_federation_maintenance TO synthetic_retention_runner');
  await t.test('application, executor and owner boundaries prevent arbitrary patient reads or mutation',async()=>{
   await db.exec('SET ROLE dis_app_safe');await assert.rejects(db.query('SELECT * FROM public.dis_purge_federation_payloads($1,1,$2)',[randomUUID(),source]),/permission denied/);await db.exec('RESET ROLE');
   await db.exec('SET SESSION AUTHORIZATION synthetic_retention_runner');
   for(const sql of ['SELECT payload FROM dis_federation_transfers','UPDATE dis_federation_transfers SET payload=NULL','SELECT * FROM dis_organization_records','SET ROLE dis_federation_retention_owner'])await assert.rejects(db.query(sql),/permission denied/);
   await db.exec('SET ROLE dis_federation_maintenance');
   for(const sql of ['SELECT payload FROM dis_federation_transfers','UPDATE dis_federation_transfers SET payload=NULL','SELECT * FROM dis_federation_retention_runs'])await assert.rejects(db.query(sql),/permission denied/);
   await db.exec('SET SESSION AUTHORIZATION postgres;RESET ROLE');
   await assert.rejects(runFederationRetention(q,{runId:randomUUID(),batch:1,sourceRevision:source,releaseEnv}),/RESTRICTED_LOGIN_REQUIRED/);
  });
  let first:any;const runId=randomUUID();
  await t.test('one real invocation removes only its bounded eligible batch and records its database actor',async()=>{
   await db.exec('SET SESSION AUTHORIZATION synthetic_retention_runner');
   first=await runFederationRetention(q,{runId,batch:3,sourceRevision:source,releaseEnv});assert.equal(first.purged,3);assert.equal(first.patientDataReturned,false);assert.equal(first.globalBacklogVerified,false);assert.equal(first.commitSource,'DIS_RELEASE_SHA');assert.equal(first.sourceProvenance,'DECLARED_RUNTIME_ENVIRONMENT');
   const replay=await runFederationRetention(q,{runId,batch:3,sourceRevision:source,releaseEnv});assert.equal(replay.replayed,true);assert.equal(replay.purged,first.purged);
   await assert.rejects(runFederationRetention(q,{runId,batch:4,sourceRevision:source,releaseEnv}),/RETENTION_RUN_CONFLICT/);
   await db.exec('SET SESSION AUTHORIZATION postgres;RESET ROLE');
   const audit=(await db.query('SELECT * FROM dis_federation_retention_runs WHERE id=$1',[runId])).rows[0] as any;
   assert.equal(audit.executed_by,'synthetic_retention_runner');assert.equal(audit.requested_batch,3);assert.equal(audit.purged_count,3);
   assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_federation_transfers WHERE payload IS NULL')).rows[0].n,3);
  });
  await t.test('subsequent calls remove the remaining eligible bodies while retaining active and applied source custody',async()=>{
   await db.exec('SET SESSION AUTHORIZATION synthetic_retention_runner');
   const second=await runFederationRetention(q,{runId:randomUUID(),batch:500,sourceRevision:source,releaseEnv});assert.equal(second.purged,5);
   assert.equal((await runFederationRetention(q,{runId:randomUUID(),batch:500,sourceRevision:source,releaseEnv})).purged,0);
   await db.exec('SET SESSION AUTHORIZATION postgres;RESET ROLE');
   assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_federation_transfers WHERE payload IS NOT NULL')).rows[0].n,4);
   assert.deepEqual((await db.query('SELECT id,envelope,signature,state FROM dis_federation_transfers ORDER BY id')).rows,originalHistory);
   assert.deepEqual((await db.query('SELECT * FROM dis_federation_receipts ORDER BY id')).rows,originalReceipts);
   assert.deepEqual((await db.query('SELECT * FROM dis_organization_records ORDER BY id')).rows,originalEvidence);
   for(const statement of ['UPDATE dis_federation_retention_runs SET purged_count=0','DELETE FROM dis_federation_retention_runs','TRUNCATE dis_federation_retention_runs'])await assert.rejects(db.query(statement),/RETENTION_AUDIT_IMMUTABLE/);
  });
  await t.test('schema proof detects sweep ACL, function-body, role and column-authority drift',async()=>{
   for(const [mutation,pattern] of [
    ["GRANT EXECUTE ON FUNCTION dis_purge_federation_payloads(uuid,integer,text) TO dis_app_safe",/RETENTION_FUNCTION_AUTHORITY_INVALID/],
    ["GRANT SELECT(envelope) ON dis_federation_transfers TO dis_federation_retention_owner",/RETENTION_COLUMN_PRIVILEGE_INVALID/],
    ["ALTER ROLE dis_federation_retention_owner BYPASSRLS",/RETENTION_ROLE_BOUNDARY_INVALID/],
    ["ALTER TABLE dis_federation_retention_runs DISABLE TRIGGER dis_federation_retention_audit_immutable",/SCHEMA_POLICY_FINGERPRINT_MISMATCH/],
   ] as const){await db.exec('BEGIN');await db.exec(mutation);await assert.rejects(verifyExecutionSchema(q,bundle),pattern);await db.exec('ROLLBACK');}
   await db.exec('SET SESSION AUTHORIZATION synthetic_retention_runner');
   await assert.rejects(runFederationRetention(q,{runId:randomUUID(),batch:1,sourceRevision:source,releaseEnv,definitionSql:readFileSync('db/009_federation_retention.sql','utf8').replace('LIMIT p_batch','LIMIT 999')}),/RETENTION_FUNCTION_SOURCE_MISMATCH/);
   await db.exec('SET SESSION AUTHORIZATION postgres;RESET ROLE');
   assert.equal((await verifyExecutionSchema(q,bundle)).schemaReady,true);
  });
 }finally{await db.close();}
});
