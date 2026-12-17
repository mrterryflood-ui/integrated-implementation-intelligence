import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {applyExecutionSchema,executionSchemaBundle,executionSchemaMode,verifyExecutionSchema,verifyExecutionSchemaAsApplication} from '../scripts/execution-schema';
import type {Queryable} from '../lib/organizations/database';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {verifyConnectedSchema} from '../scripts/connected-schema';

test('contribution and family readiness are independent and name the missing family before receipt checks',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  await db.exec(readFileSync('db/011_governed_contributions.sql','utf8'));
  assert.deepEqual(await verifyConnectedSchema(q,{contributions:true,familyCoverage:false}),{contributionSchemaReady:true,familyCoverageSchemaReady:false});
  await assert.rejects(verifyExecutionSchema(q,executionSchemaBundle()),/FAMILY_COVERAGE_SCHEMA_TABLE_MISSING/);
  await db.exec(readFileSync('db/012_family_coverage.sql','utf8'));
  assert.deepEqual(await verifyConnectedSchema(q,{contributions:false,familyCoverage:true}),{contributionSchemaReady:false,familyCoverageSchemaReady:true});
  await db.exec('DROP TABLE dis_contribution_delegations CASCADE');
  await assert.rejects(verifyConnectedSchema(q,{contributions:true,familyCoverage:false}),/CONTRIBUTION_SCHEMA_TABLE_MISSING/);
 }finally{await db.close();}
});

test('the reviewed eight-migration release upgrades to all operating controls without replacing prior evidence',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,true,true,true,true,false),current=executionSchemaBundle(),source='a'.repeat(40);
  assert.equal(prior.migrations.length,8);assert.equal(current.migrations.length,13);
  await applyExecutionSchema(q,prior,prior.sha256,source);
  const receipt=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0];
  const controls=(await db.query('SELECT * FROM dis_public_inquiry_control')).rows;
  const upgraded=await applyExecutionSchema(q,current,current.sha256,source);
  for(const flag of ['integrationAcceptanceSchemaReady','documentScanSchemaReady','coverageHandoffSchemaReady','marketplaceCapacitySchemaReady','navigationEpisodesSchemaReady'] as const)assert.equal(upgraded[flag],true);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0],receipt);
  assert.deepEqual((await db.query('SELECT * FROM dis_public_inquiry_control')).rows,controls);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
 }finally{await db.close();}
});

test('the reviewed 010 installation upgrades both workstreams without rewriting the old receipt or control data',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,true,true,false),current=executionSchemaBundle(),source='a'.repeat(40);
  await applyExecutionSchema(q,prior,prior.sha256,source);
  const receipt=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0];
  const controls=(await db.query('SELECT * FROM dis_public_inquiry_control')).rows;
  const upgraded=await applyExecutionSchema(q,current,current.sha256,source);
  assert.equal(upgraded.contributionSchemaReady,true);assert.equal(upgraded.familyCoverageSchemaReady,true);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0],receipt);
  assert.deepEqual((await db.query('SELECT * FROM dis_public_inquiry_control')).rows,controls);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchemaAsApplication(q,current)).familyCoverageSchemaReady,true);await db.exec('COMMIT');
  // Independent privilege inspection rejects technical-admin authority writes.
  await db.exec('GRANT INSERT ON dis_contribution_roots TO dis_app_safe');
  await assert.rejects(verifyConnectedSchema(q),/CONNECTED_SCHEMA_PRIVILEGES_INVALID/);
  await db.exec('REVOKE INSERT ON dis_contribution_roots FROM dis_app_safe');
  await verifyExecutionSchema(q,current);
  // Pin real definitions, not only policy names: a weakened owner clause fails.
  await db.exec("ALTER POLICY dis_coverage_read ON dis_family_coverage_plans USING(dis_organization_role(organization_id) IS NOT NULL)");
  await assert.rejects(verifyExecutionSchema(q,current),/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
 }finally{await db.close();}
});

test('schema CLI defaults to no-op planning and rejects ambiguous or unsupported modes',()=>{
 assert.equal(executionSchemaMode([],{}),'plan');
 assert.equal(executionSchemaMode(['verify'],{}),'verify');
 assert.equal(executionSchemaMode([],{DIS_EXECUTION_SCHEMA_MODE:'apply'}),'apply');
 assert.throws(()=>executionSchemaMode(['plan'],{DIS_EXECUTION_SCHEMA_MODE:'apply'}),/SCHEMA_MODE_CONFLICT/);
 assert.throws(()=>executionSchemaMode(['verify','--force'],{}),/SCHEMA_ARGUMENTS_INVALID/);
 assert.throws(()=>executionSchemaMode(['--force'],{}),/SCHEMA_MODE_INVALID/);
});

test('an existing reviewed 006+007 installation upgrades additively and retains its receipt and data',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const legacy=executionSchemaBundle(undefined,false),current=executionSchemaBundle(),source='a'.repeat(40);
  await applyExecutionSchema(q,legacy,legacy.sha256,source);
  const before=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[legacy.sha256])).rows[0];
  const control=(await db.query('SELECT * FROM dis_public_inquiry_control')).rows;
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,true);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[legacy.sha256])).rows[0],before);
  assert.deepEqual((await db.query('SELECT * FROM dis_public_inquiry_control')).rows,control);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchemaAsApplication(q,current)).schemaReady,true);await db.exec('COMMIT');
  await db.exec("ALTER POLICY dis_federation_grant_owner ON dis_federation_grants USING(owner_subject=current_setting('dis.subject_id',true) OR 1=1)");
  await assert.rejects(verifyExecutionSchema(q,current),/POLICY_FINGERPRINT/);
 }finally{await db.close();}
});
test('the actual verify/apply entry cannot silently run plan or connect without existing authority',()=>{
 const env={...process.env};for(const key of ['DIS_EXECUTION_SCHEMA_MODE','DIS_DATABASE_URL','DIS_MIGRATION_DATABASE_URL'])delete env[key];
 const run=(mode:string)=>spawnSync(process.execPath,['--import','tsx','scripts/execution-schema.ts',mode],{encoding:'utf8',env,timeout:10000});
 const plan=run('plan');assert.equal(plan.status,0);assert.equal(JSON.parse(plan.stdout).executed,false);
 for(const mode of ['verify','apply']){const result=run(mode);assert.equal(result.status,1);assert.equal(result.stdout,'');assert.equal(JSON.parse(result.stderr).code,'EXISTING_DATABASE_AUTHORITY_REQUIRED');}
});

test('an exact reviewed 006+007+008 installation gains the additive retention and private quota migrations',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,false),current=executionSchemaBundle(),source='a'.repeat(40);
  await applyExecutionSchema(q,prior,prior.sha256,source);
  const retained=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0];
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,true);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows[0],retained);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
 }finally{await db.close();}
});

test('reviewed additive migration is transactional, digest-pinned, idempotent, and verifies restricted policies',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  const bundle=executionSchemaBundle(),source='a'.repeat(40);
  await assert.rejects(applyExecutionSchema(q,bundle,'b'.repeat(64),source),/REVIEWED_MIGRATION_DIGEST/);
  // No app role: the grant must fail and the entire additive transaction roll back.
  await assert.rejects(applyExecutionSchema(q,bundle,bundle.sha256,source));
  assert.equal((await db.query<{receipt:string|null}>("SELECT to_regclass('public.dis_execution_schema_migrations') AS receipt")).rows[0].receipt,null);
  assert.equal((await db.query<{continuation:string|null}>("SELECT to_regclass('public.dis_ecosystem_runs') AS continuation")).rows[0].continuation,null);
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');
  await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const first=await applyExecutionSchema(q,bundle,bundle.sha256,source);assert.equal(first.schemaReady,true);assert.equal(first.privateCouncilQuotaReady,true);assert.equal(first.applied,true);
  const second=await applyExecutionSchema(q,bundle,bundle.sha256,source);assert.equal(second.applied,false);
  await assert.rejects(verifyExecutionSchemaAsApplication(q,bundle),/RESTRICTED_APPLICATION_CONNECTION_REQUIRED/);
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchemaAsApplication(q,bundle)).schemaReady,true);await db.exec('COMMIT;SET ROLE dis_app_safe');
  await assert.rejects(q.query('UPDATE dis_execution_schema_migrations SET source_revision=$1',[source]),/permission denied/);
  await db.exec("RESET ROLE;ALTER POLICY dis_ecosystem_owner ON dis_ecosystem_runs USING(owner_subject=current_setting('dis.subject_id',true) OR true)");
  await assert.rejects(verifyExecutionSchema(q,bundle),/SCHEMA_ROW_POLICY_MISMATCH/);
 }finally{await db.close()}
});

test('production Community Voices prefix upgrades additively and keeps prior receipt and records',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,true,true,true,false),current=executionSchemaBundle(),source='a'.repeat(40);
  assert.deepEqual(prior.migrations.map(m=>m.name),['006_ecosystem_runs.sql','007_public_inquiry_quota.sql','008_federation_accountability.sql','009_federation_retention.sql','010_council_usage.sql','011_community_voices.sql']);
  assert.deepEqual(current.migrations.slice(0,6),prior.migrations);
  await applyExecutionSchema(q,prior,prior.sha256,source);
  await db.exec("INSERT INTO dis_community_moderators(subject_id,display_name) VALUES ('synthetic-moderator','Synthetic moderator')");
  const record=(await db.query('SELECT * FROM dis_community_moderators')).rows;
  const receipt=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows;
  const upgraded=await applyExecutionSchema(q,current,current.sha256,source);
  assert.equal(upgraded.communityVoicesSchemaReady,true);assert.equal(upgraded.contributionSchemaReady,true);assert.equal(upgraded.marketplaceCapacitySchemaReady,true);
  assert.deepEqual((await db.query('SELECT * FROM dis_community_moderators')).rows,record);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows,receipt);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
 }finally{await db.close();}
});

test('the deployed 016 receipt upgrades only navigation and retains the byte-identical prior evidence',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  await db.exec("CREATE ROLE dis_app_safe NOLOGIN");await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  const prior=executionSchemaBundle(undefined,true,true,true,true,true,true,false),next=executionSchemaBundle();
  assert.equal(prior.migrations.length,12);assert.deepEqual(next.migrations.slice(0,-1),prior.migrations);
  await applyExecutionSchema(q,prior,prior.sha256,'a'.repeat(40));
  const before=(await q.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows;
  assert.equal((await applyExecutionSchema(q,next,next.sha256,'b'.repeat(40))).navigationEpisodesSchemaReady,true);
  assert.deepEqual((await q.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[prior.sha256])).rows,before);
  assert.equal((await applyExecutionSchema(q,next,next.sha256,'b'.repeat(40))).applied,false);
  await db.exec('GRANT SELECT ON dis_navigation_grants TO dis_app_safe');
  await assert.rejects(verifyExecutionSchema(q,next),/NAVIGATION_SCHEMA_AUTHORITY_INVALID/);
 }finally{await db.close();}
});
