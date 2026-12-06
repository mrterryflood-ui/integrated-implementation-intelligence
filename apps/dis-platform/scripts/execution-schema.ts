/** Explicit, additive schema operation for the existing approved PostgreSQL
 * database. Never imported by a request or run automatically at startup. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import type {Queryable} from '../lib/organizations/database';

const FILES=['006_ecosystem_runs.sql','007_public_inquiry_quota.sql'] as const;
const TABLES=['dis_ecosystem_runs','dis_public_inquiry_budgets','dis_public_inquiry_requests','dis_public_inquiry_control'];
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
export function executionSchemaBundle(directory=resolve('db')){
 const migrations=FILES.map(name=>{const sql=readFileSync(resolve(directory,name),'utf8');return{name,sha256:digest(sql),sql}});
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
 await db.query("SELECT set_config('dis.subject_id','dis:public:quota:v1',true)");
 const control=(await db.query('SELECT singleton FROM dis_public_inquiry_control')).rows;
 insist(control.length===1&&control[0].singleton===true,'QUOTA_CONTROL_ROW_REQUIRED');
 return{schema:'dis-execution-schema-v1',schemaReady:true,sha256:bundle.sha256,migrations:bundle.migrations.map(({name,sha256})=>({name,sha256})),dataRewritten:false,providerActivated:false};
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
   migrations jsonb NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())`);
  await db.query('REVOKE ALL ON dis_execution_schema_migrations FROM PUBLIC;GRANT SELECT ON dis_execution_schema_migrations TO dis_app_safe');
  const prior=(await db.query('SELECT bundle_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0];
  if(!prior){
   const existing=(await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[TABLES])).rows;
   insist(existing.length===0,'UNRECORDED_SCHEMA_REQUIRES_REVIEW');
   for(const item of bundle.migrations){
    // The runner owns the one transaction spanning both reviewed additive files.
    const sql=item.sql.replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm,'');
    await db.query(sql);
   }
   await db.query('INSERT INTO dis_execution_schema_migrations(bundle_sha256,source_revision,migrations) VALUES($1,$2,$3::jsonb)',[bundle.sha256,sourceRevision,JSON.stringify(bundle.migrations.map(({name,sha256})=>({name,sha256})))]);
  }
  const receipt=await verifyExecutionSchema(db,bundle);await db.query('COMMIT');return{...receipt,applied:!prior};
 }catch(error){await db.query('ROLLBACK').catch(()=>{});throw error}
}
async function main(){
 const mode=executionSchemaMode(process.argv.slice(2)),bundle=executionSchemaBundle();
 if(mode==='plan'){console.log(JSON.stringify({schema:'dis-execution-schema-plan-v1',sha256:bundle.sha256,migrations:bundle.migrations.map(({name,sha256})=>({name,sha256})),executed:false}));return}
 const connectionString=mode==='apply'?process.env.DIS_MIGRATION_DATABASE_URL:process.env.DIS_DATABASE_URL;
 insist(connectionString,'EXISTING_DATABASE_AUTHORITY_REQUIRED');
 const url=new URL(connectionString);
 insist(['postgres:','postgresql:'].includes(url.protocol)&&!/(^|\.)neon\.tech$/i.test(url.hostname),'APPROVED_EXISTING_POSTGRES_REQUIRED');
 const client=new Client({connectionString,connectionTimeoutMillis:8000});
 try{await client.connect();let result;if(mode==='apply')result=await applyExecutionSchema(client,bundle,process.env.DIS_EXECUTION_MIGRATION_SHA256||'',process.env.DIS_EXECUTION_SOURCE_SHA||'');else{await client.query('BEGIN READ ONLY');try{await client.query("SET LOCAL statement_timeout='8000ms';SET LOCAL lock_timeout='5000ms'");result=await verifyExecutionSchemaAsApplication(client,bundle);await client.query('COMMIT')}catch(error){await client.query('ROLLBACK').catch(()=>{});throw error}}console.log(JSON.stringify(result))}finally{await client.end().catch(()=>{})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{console.error(JSON.stringify({schema:'dis-execution-schema-v1',schemaReady:false,code:/^[A-Z0-9_]{1,100}$/.test(error?.message||'')?error.message:'SCHEMA_OPERATION_FAILED',credentialValuesReturned:false}));process.exitCode=1});
