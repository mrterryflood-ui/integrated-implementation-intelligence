/** Explicit, additive schema operation for the existing approved PostgreSQL
 * database. Never imported by a request or run automatically at startup. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import type {Queryable} from '../lib/organizations/database';
import {approvedDatabaseUrl} from '../lib/database-policy';

const FILES=['006_ecosystem_runs.sql','007_public_inquiry_quota.sql','008_federation_accountability.sql'] as const;
const TABLES=['dis_ecosystem_runs','dis_public_inquiry_budgets','dis_public_inquiry_requests','dis_public_inquiry_control'];
const FEDERATION_TABLES=['dis_federation_links','dis_federation_grants','dis_federation_transfers','dis_federation_receipts','dis_federation_consent_checks','dis_federation_receipt_deliveries'];
const POLICIES=['dis_ecosystem_owner','dis_public_budget_server','dis_public_request_server','dis_public_control_server'];
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
function insist(condition:unknown,code:string):asserts condition{if(!condition)throw Error(code)}
export function executionSchemaMode(args:readonly string[],env:Record<string,string|undefined>=process.env):'plan'|'apply'|'verify'{
 insist(args.length<=1,'SCHEMA_ARGUMENTS_INVALID');
 const argument=args[0],configured=env.DIS_EXECUTION_SCHEMA_MODE;
 insist(argument===undefined||configured===undefined||argument===configured,'SCHEMA_MODE_CONFLICT');
 const mode=argument??configured??'plan';
 insist(mode==='plan'||mode==='apply'||mode==='verify','SCHEMA_MODE_INVALID');
 return mode;
}
export function executionSchemaBundle(directory=resolve('db'),includeFederation=true){
 const migrations=FILES.filter(name=>includeFederation||name!=='008_federation_accountability.sql').map(name=>{const sql=readFileSync(resolve(directory,name),'utf8');return{name,sha256:digest(sql),sql}});
 return{sha256:digest(JSON.stringify(migrations.map(({name,sha256})=>({name,sha256})))),migrations};
}
export async function verifyExecutionSchema(db:Queryable,bundle:ReturnType<typeof executionSchemaBundle>){
 const receipt=(await db.query('SELECT bundle_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0];
 insist(receipt?.bundle_sha256===bundle.sha256,'SCHEMA_RECEIPT_NOT_FOUND');
 const result=await db.query(`SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,
  has_table_privilege('dis_app_safe',c.oid,'SELECT') AS can_read,
  has_table_privilege('dis_app_safe',c.oid,'UPDATE') AS can_update,
  has_table_privilege('dis_app_safe',c.oid,'INSERT') AS can_insert,
  has_table_privilege('dis_app_safe',c.oid,'DELETE') AS can_delete
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[])`,[TABLES]);
 insist(result.rows.length===TABLES.length,'SCHEMA_TABLE_MISSING');
 for(const table of result.rows)insist(table.relrowsecurity&&table.relforcerowsecurity&&table.can_read&&table.can_update&&!table.can_delete&&(table.relname==='dis_public_inquiry_control'||table.can_insert),'SCHEMA_ACCESS_POLICY_MISMATCH');
 const policies=(await db.query("SELECT policyname,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[])",[TABLES])).rows;
 const normalized=(value:unknown)=>typeof value==='string'?value.replace(/\s+|::text|\(|\)/g,''):'';
 insist(policies.length===POLICIES.length&&POLICIES.every(name=>policies.some(p=>p.policyname===name))&&policies.every(p=>{
  const expected=p.policyname==='dis_ecosystem_owner'?"owner_subject=current_setting'dis.subject_id',true":"current_setting'dis.subject_id',true='dis:public:quota:v1'";
  return normalized(p.qual)===expected&&normalized(p.with_check)===expected;
 }),'SCHEMA_ROW_POLICY_MISMATCH');
 const role=(await db.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname='dis_app_safe'")).rows[0];
 insist(role&&!role.rolsuper&&!role.rolbypassrls,'RESTRICTED_APPLICATION_ROLE_REQUIRED');
 if(bundle.migrations.some(m=>m.name==='008_federation_accountability.sql')){
  await verifyFederationSchema(db);
  const retained=(await db.query('SELECT policy_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0];
  insist(retained?.policy_sha256===await currentPolicyDigest(db),'SCHEMA_POLICY_FINGERPRINT_MISMATCH');
 }
 await db.query("SELECT set_config('dis.subject_id','dis:public:quota:v1',true)");
 const control=(await db.query('SELECT singleton FROM dis_public_inquiry_control')).rows;
 insist(control.length===1&&control[0].singleton===true,'QUOTA_CONTROL_ROW_REQUIRED');
 return{schema:'dis-execution-schema-v1',schemaReady:true,sha256:bundle.sha256,migrations:bundle.migrations.map(({name,sha256})=>({name,sha256})),dataRewritten:false,providerActivated:false};
}
async function currentPolicyDigest(db:Queryable){
 const policies=(await db.query("SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[]) ORDER BY tablename,policyname",[[...TABLES,...FEDERATION_TABLES]])).rows;
 const functions=(await db.query("SELECT pg_get_functiondef(p.oid) AS definition,p.proacl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='dis_federation_lock_link' ORDER BY p.oid")).rows;
 return digest(JSON.stringify({policies,functions}));
}
async function verifyFederationSchema(db:Queryable){
 const tables=(await db.query(`SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,
 has_table_privilege('dis_app_safe',c.oid,'SELECT') AS r,has_table_privilege('dis_app_safe',c.oid,'INSERT') AS i,
 has_table_privilege('dis_app_safe',c.oid,'UPDATE') AS u,has_table_privilege('dis_app_safe',c.oid,'DELETE') AS d
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[])`,[FEDERATION_TABLES])).rows;
 insist(tables.length===FEDERATION_TABLES.length,'FEDERATION_SCHEMA_MISSING');
 for(const t of tables){const appendOnly=['dis_federation_receipts','dis_federation_consent_checks'].includes(t.relname),readOnly=t.relname==='dis_federation_links';
  insist(t.relrowsecurity&&t.relforcerowsecurity&&t.r&&!t.d&&t.i===!readOnly&&t.u===(!readOnly&&!appendOnly),'FEDERATION_PRIVILEGES_INVALID');
 }
 const policies=(await db.query("SELECT policyname,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[])",[FEDERATION_TABLES])).rows;
 const expected=['dis_federation_link_read','dis_federation_grant_owner','dis_federation_transfer_owner','dis_federation_receipt_read','dis_federation_receipt_add','dis_federation_check_owner','dis_federation_delivery_owner'];
 insist(policies.length===expected.length&&expected.every(name=>policies.some(p=>p.policyname===name)),'FEDERATION_POLICIES_MISSING');
 // Exact catalog definitions are pinned in the migration receipt, while these
 // independent catalog checks catch dangerous privilege/identity drift.
 for(const p of policies){const rule=[p.qual,p.with_check].filter(Boolean).join(' ');insist(rule.includes('owner_subject')&&rule.includes('dis.subject_id')&&!/\b(?:OR\s+true|true\s+OR)\b/i.test(rule),'FEDERATION_OWNER_POLICY_INVALID');}
 const authority=(await db.query("SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid='dis_organization_authority'::regclass AND conname='dis_organization_authority_scope_check'")).rows[0];
 insist(authority?.definition.includes('verify_outcome'),'OUTCOME_AUTHORITY_SCOPE_MISSING');
 const grants=(await db.query("SELECT has_table_privilege('dis_app_safe','dis_organization_authority','INSERT') AS i,has_table_privilege('dis_app_safe','dis_organization_authority','UPDATE') AS u,has_table_privilege('dis_app_safe','dis_organization_authority','DELETE') AS d")).rows[0];
 insist(grants&&!grants.i&&!grants.u&&!grants.d,'OUTCOME_AUTHORITY_SELF_DELEGATION_DENIED');
}
export async function verifyExecutionSchemaAsApplication(db:Queryable,bundle:ReturnType<typeof executionSchemaBundle>){
 const identity=(await db.query('SELECT current_user AS principal')).rows[0];
 insist(identity?.principal==='dis_app_safe','RESTRICTED_APPLICATION_CONNECTION_REQUIRED');
 return verifyExecutionSchema(db,bundle);
}
export async function applyExecutionSchema(db:Queryable,bundle:ReturnType<typeof executionSchemaBundle>,expectedDigest:string,sourceRevision:string){
 insist(expectedDigest===bundle.sha256&&/^[a-f0-9]{64}$/.test(expectedDigest),'REVIEWED_MIGRATION_DIGEST_REQUIRED');
 insist(/^[a-f0-9]{40}$/.test(sourceRevision),'SOURCE_REVISION_REQUIRED');
 await db.query('BEGIN');
 try{
  await db.query("SET LOCAL lock_timeout='5000ms';SET LOCAL statement_timeout='30000ms'");
  await db.query("SELECT pg_advisory_xact_lock(hashtext('dis-execution-schema-v1'))");
  await db.query(`CREATE TABLE IF NOT EXISTS dis_execution_schema_migrations (
   bundle_sha256 text PRIMARY KEY CHECK(bundle_sha256 ~ '^[a-f0-9]{64}$'),source_revision text NOT NULL CHECK(source_revision ~ '^[a-f0-9]{40}$'),
   migrations jsonb NOT NULL,policy_sha256 text CHECK(policy_sha256 ~ '^[a-f0-9]{64}$'),applied_at timestamptz NOT NULL DEFAULT now())`);
  await db.query("ALTER TABLE dis_execution_schema_migrations ADD COLUMN IF NOT EXISTS policy_sha256 text CHECK(policy_sha256 ~ '^[a-f0-9]{64}$')");
  await db.query('REVOKE ALL ON dis_execution_schema_migrations FROM PUBLIC;GRANT SELECT ON dis_execution_schema_migrations TO dis_app_safe');
  const prior=(await db.query('SELECT bundle_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0];
  if(!prior){
   const legacyMigrations=bundle.migrations.filter(m=>m.name!=='008_federation_accountability.sql');
   const legacy={migrations:legacyMigrations,sha256:digest(JSON.stringify(legacyMigrations.map(({name,sha256})=>({name,sha256}))))};
   const legacyReceipt=bundle.migrations.length>legacyMigrations.length?(await db.query('SELECT bundle_sha256,migrations FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[legacy.sha256])).rows[0]:null;
   const existing=(await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[TABLES])).rows;
   if(legacyReceipt){insist(digest(JSON.stringify(legacyReceipt.migrations))===legacy.sha256,'LEGACY_MIGRATION_RECEIPT_MISMATCH');await verifyExecutionSchema(db,legacy);}
   else insist(existing.length===0,'UNRECORDED_SCHEMA_REQUIRES_REVIEW');
   const pending=legacyReceipt?bundle.migrations.filter(m=>m.name==='008_federation_accountability.sql'):bundle.migrations;
   if(pending.some(m=>m.name==='008_federation_accountability.sql')){
    insist((await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[FEDERATION_TABLES])).rows.length===0,'UNRECORDED_FEDERATION_SCHEMA_REQUIRES_REVIEW');
    insist((await db.query("SELECT to_regclass('public.dis_organization_authority') AS authority")).rows[0]?.authority,'EXISTING_ORGANIZATION_SCHEMA_REQUIRED');
   }
   for(const item of pending){
    // The runner owns the one transaction spanning both reviewed additive files.
    const sql=item.sql.replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm,'');
    await db.query(sql);
   }
   await db.query('INSERT INTO dis_execution_schema_migrations(bundle_sha256,source_revision,migrations,policy_sha256) VALUES($1,$2,$3::jsonb,$4)',[bundle.sha256,sourceRevision,JSON.stringify(bundle.migrations.map(({name,sha256})=>({name,sha256}))),bundle.migrations.some(m=>m.name==='008_federation_accountability.sql')?await currentPolicyDigest(db):null]);
  }
  const receipt=await verifyExecutionSchema(db,bundle);await db.query('COMMIT');return{...receipt,applied:!prior};
 }catch(error){await db.query('ROLLBACK').catch(()=>{});throw error}
}
async function main(){
 const mode=executionSchemaMode(process.argv.slice(2)),bundle=executionSchemaBundle();
 if(mode==='plan'){console.log(JSON.stringify({schema:'dis-execution-schema-plan-v1',sha256:bundle.sha256,migrations:bundle.migrations.map(({name,sha256})=>({name,sha256})),executed:false}));return}
 const connectionString=mode==='apply'?process.env.DIS_MIGRATION_DATABASE_URL:process.env.DIS_DATABASE_URL;
 insist(connectionString,'EXISTING_DATABASE_AUTHORITY_REQUIRED');
 const client=new Client({connectionString:approvedDatabaseUrl(connectionString),connectionTimeoutMillis:8000});
 try{await client.connect();let result;if(mode==='apply')result=await applyExecutionSchema(client,bundle,process.env.DIS_EXECUTION_MIGRATION_SHA256||'',process.env.DIS_EXECUTION_SOURCE_SHA||'');else{await client.query('BEGIN READ ONLY');try{await client.query("SET LOCAL statement_timeout='8000ms';SET LOCAL lock_timeout='5000ms'");result=await verifyExecutionSchemaAsApplication(client,bundle);await client.query('COMMIT')}catch(error){await client.query('ROLLBACK').catch(()=>{});throw error}}console.log(JSON.stringify(result))}finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{const code=error?.code||error?.message;console.error(JSON.stringify({schema:'dis-execution-schema-v1',schemaReady:false,code:/^[A-Z0-9_]{1,100}$/.test(code||'')?code:'SCHEMA_OPERATION_FAILED',credentialValuesReturned:false}));process.exitCode=1});
