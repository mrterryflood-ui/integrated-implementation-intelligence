/** One-time operator job: bootstrap a NEW, EMPTY approved PostgreSQL database
 * for DIS (owner decision, Dec 8 2026: start fresh). Never imported by a
 * request and never run at application startup or in pre-deploy.
 *
 * Inputs (runtime variables only; values are never printed):
 *  DIS_MIGRATION_DATABASE_URL  owner connection to the empty database
 *  DIS_APP_DB_PASSWORD         password to set for the restricted dis_app_safe login
 *  DIS_FRESH_BOOTSTRAP_CONFIRM must equal "fresh-empty-database"
 *  RAILWAY_GIT_COMMIT_SHA or DIS_EXECUTION_SOURCE_SHA  exact source revision
 * Refuses to run if any DIS table already exists. */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Client} from 'pg';
import {approvedDatabaseUrl} from '../lib/database-policy';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchemaAsApplication} from './execution-schema';

export const FRESH_ORDER=['000_fresh_bootstrap.sql','001_live_schema_baseline.sql','001a_fresh_runtime_tables.sql','002_document_delete_policy.sql','003_organization_workflow.sql','004_verified_email_invites.sql','005_decisions_connections.sql'] as const;
function insist(condition:unknown,code:string):asserts condition{if(!condition)throw Error(code)}

async function main(){
 const env=process.env;
 insist(env.DIS_FRESH_BOOTSTRAP_CONFIRM==='fresh-empty-database','FRESH_BOOTSTRAP_CONFIRMATION_REQUIRED');
 const owner=env.DIS_MIGRATION_DATABASE_URL,password=env.DIS_APP_DB_PASSWORD,source=env.DIS_EXECUTION_SOURCE_SHA||env.RAILWAY_GIT_COMMIT_SHA||'';
 insist(owner,'EXISTING_DATABASE_AUTHORITY_REQUIRED');
 insist(password&&/^[A-Za-z0-9]{32,128}$/.test(password),'APPLICATION_PASSWORD_REQUIRED');
 insist(/^[a-f0-9]{40}$/.test(source),'SOURCE_REVISION_REQUIRED');
 const ownerUrl=approvedDatabaseUrl(owner);
 const db=new Client({connectionString:ownerUrl,connectionTimeoutMillis:8000});
 await db.connect();
 try{
  const existing=(await db.query("SELECT count(*)::int AS n FROM pg_class WHERE relnamespace='public'::regnamespace AND relname LIKE 'dis\\_%'")).rows[0].n;
  insist(existing===0,'DATABASE_NOT_EMPTY');
  for(const file of FRESH_ORDER)await db.query(readFileSync(resolve('db',file),'utf8'));
  await db.query(`ALTER ROLE dis_app_safe LOGIN PASSWORD ${db.escapeLiteral(password)}`);
  await db.query(`GRANT CONNECT ON DATABASE ${db.escapeIdentifier((await db.query('SELECT current_database() AS d')).rows[0].d)} TO dis_app_safe`);
  const bundle=executionSchemaBundle();
  const applied=await applyExecutionSchema(db,bundle,bundle.sha256,source);
  const app=new URL(ownerUrl);app.username='dis_app_safe';app.password=password;
  const check=new Client({connectionString:app.toString(),connectionTimeoutMillis:8000});
  await check.connect();
  try{await check.query('BEGIN READ ONLY');const verified=await verifyExecutionSchemaAsApplication(check,bundle);await check.query('COMMIT');
   console.log(JSON.stringify({schema:'dis-fresh-bootstrap-v1',status:'PASS',sourceRevision:source,bundleSha256:bundle.sha256,files:FRESH_ORDER,applied:applied.applied,schemaReady:(verified as {schemaReady?:boolean}).schemaReady===true,neonDataRecovered:false,credentialValuesReturned:false}));
  }finally{await check.end().catch(()=>{})}
 }finally{await db.end().catch(()=>{})}
}
main().catch(error=>{const code=error?.message;console.error(JSON.stringify({schema:'dis-fresh-bootstrap-v1',status:'FAIL',code:/^[A-Z0-9_]{1,100}$/.test(code||'')?code:'FRESH_BOOTSTRAP_FAILED',credentialValuesReturned:false}));process.exitCode=1});
