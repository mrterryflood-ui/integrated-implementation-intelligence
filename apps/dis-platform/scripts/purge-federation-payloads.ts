/** One explicit, bounded maintenance invocation. No application startup hook,
 * scheduler, schema creation, patient output or connection fallback. */
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {approvedDatabaseUrl} from '../lib/database-policy';
import type {Queryable} from '../lib/organizations/database';
import {verifyFederationRetentionSchema} from './execution-schema';

function insist(value:unknown,code:string):asserts value{if(!value)throw Error(code);}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export function retentionArguments(args:readonly string[]){
 if(args.length===0||args.length===1&&args[0]==='plan')return{mode:'plan' as const,batch:100};
 insist(args[0]==='execute'&&(args.length===1||args.length===2&&/^[1-9][0-9]{0,2}$/.test(args[1])),'RETENTION_ARGUMENTS_INVALID');
 const batch=Number(args[1]||100);insist(batch>=1&&batch<=500,'RETENTION_BATCH_INVALID');return{mode:'execute' as const,batch};
}
export function retentionConnection(env:Record<string,string|undefined>=process.env){
 insist(env.DIS_FEDERATION_MAINTENANCE_DATABASE_URL,'RETENTION_EXECUTION_CONNECTION_REQUIRED');
 return approvedDatabaseUrl(env.DIS_FEDERATION_MAINTENANCE_DATABASE_URL,env);
}
export function retentionReleaseIdentity(env:Record<string,string|undefined>=process.env,expected=env.DIS_FEDERATION_MAINTENANCE_SOURCE_SHA||''){
 insist(/^[a-f0-9]{40}$/i.test(expected),'RETENTION_SOURCE_REVISION_REQUIRED');
 const railway=env.RAILWAY_GIT_COMMIT_SHA,artifact=env.DIS_RELEASE_SHA;
 insist((!railway||/^[a-f0-9]{40}$/i.test(railway))&&(!artifact||/^[a-f0-9]{40}$/i.test(artifact)),'INVALID_RELEASE_SHA');
 insist(!railway||!artifact||railway.toLowerCase()===artifact.toLowerCase(),'RELEASE_SHA_CONFLICT');
 insist(railway||artifact,'RELEASE_SHA_UNAVAILABLE');
 const sourceRevision=(railway||artifact)!.toLowerCase();
 insist(expected.toLowerCase()===sourceRevision,'RETENTION_RELEASE_SHA_MISMATCH');
 return{sourceRevision,commitSource:railway?'RAILWAY_GIT_COMMIT_SHA' as const:'DIS_RELEASE_SHA' as const};
}
export async function runFederationRetention(db:Queryable,{runId,batch,sourceRevision,releaseEnv=process.env,definitionSql=readFileSync(resolve('db/009_federation_retention.sql'),'utf8')}:{runId:string;batch:number;sourceRevision:string;releaseEnv?:Record<string,string|undefined>;definitionSql?:string}){
 insist(UUID.test(runId)&&Number.isInteger(batch)&&batch>=1&&batch<=500&&/^[a-f0-9]{40}$/.test(sourceRevision),'RETENTION_REQUEST_INVALID');
 const release=retentionReleaseIdentity(releaseEnv,sourceRevision);
 const definition=definitionSql.match(/CREATE FUNCTION public\.dis_purge_federation_payloads\([\s\S]*?AS \$\$([\s\S]*?)\$\$;/)?.[1];
 insist(definition,'RETENTION_DEFINITION_MISSING');
 await db.query('BEGIN');
 try{
  await db.query("SET LOCAL statement_timeout='8000ms';SET LOCAL lock_timeout='1000ms';SET LOCAL idle_in_transaction_session_timeout='10000ms'");
  const actor=(await db.query(`SELECT current_user AS current_principal,session_user AS session_principal,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolreplication,
   pg_has_role(session_user,'dis_federation_maintenance','MEMBER') AS executor,
   pg_has_role(session_user,'dis_federation_retention_owner','MEMBER') AS owner_member
   FROM pg_roles r WHERE r.rolname=session_user`)).rows[0];
  insist(actor&&actor.current_principal===actor.session_principal&&!actor.rolsuper&&!actor.rolbypassrls&&!actor.rolcreaterole&&!actor.rolcreatedb&&!actor.rolreplication&&actor.executor&&!actor.owner_member,'RETENTION_RESTRICTED_LOGIN_REQUIRED');
  const access=(await db.query("SELECT has_table_privilege(session_user,'public.dis_federation_transfers','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') OR has_any_column_privilege(session_user,'public.dis_federation_transfers','SELECT,INSERT,UPDATE,REFERENCES') AS data_access")).rows[0];
  insist(access&&!access.data_access,'RETENTION_LOGIN_DATA_ACCESS_DENIED');
  await db.query('SET LOCAL ROLE dis_federation_maintenance');
  await verifyFederationRetentionSchema(db);
  const source=(await db.query("SELECT prosrc FROM pg_proc WHERE oid=to_regprocedure('public.dis_purge_federation_payloads(uuid,integer,text)')")).rows[0];
  insist(source?.prosrc===definition,'RETENTION_FUNCTION_SOURCE_MISMATCH');
  const result=(await db.query('SELECT * FROM public.dis_purge_federation_payloads($1::uuid,$2::integer,$3::text)',[runId,batch,sourceRevision])).rows;
  insist(result.length===1&&result[0].run_id===runId&&['purged_count','expired_count','withdrawn_count','applied_count'].every(k=>Number.isInteger(result[0][k])&&result[0][k]>=0&&result[0][k]<=batch)&&result[0].purged_count===result[0].expired_count+result[0].withdrawn_count+result[0].applied_count,'RETENTION_RECEIPT_INVALID');
  const row=result[0];await db.query('COMMIT');
  return{schema:'dis-federation-retention-v1',status:'COMPLETED',runId,sourceRevision,commitSource:release.commitSource,sourceProvenance:'DECLARED_RUNTIME_ENVIRONMENT',definitionSha256:createHash('sha256').update(definition).digest('hex'),
   executedAt:new Date(row.executed_at).toISOString(),requestedBatch:batch,purged:row.purged_count,expired:row.expired_count,withdrawn:row.withdrawn_count,redundantApplied:row.applied_count,
   replayed:row.replayed===true,globalBacklogVerified:false,patientDataReturned:false};
 }catch(error){await db.query('ROLLBACK').catch(()=>{});throw error;}
}
async function main(){
 const options=retentionArguments(process.argv.slice(2));
 if(options.mode==='plan'){console.log(JSON.stringify({schema:'dis-federation-retention-plan-v1',executed:false,batchDefault:100,batchMaximum:500,command:'node build/purge-federation-payloads.mjs execute 100',required:['DIS_FEDERATION_MAINTENANCE_DATABASE_URL','DIS_FEDERATION_MAINTENANCE_SOURCE_SHA','DIS_DATABASE_APPROVED_HOST'],releaseIdentityOneOf:['RAILWAY_GIT_COMMIT_SHA','DIS_RELEASE_SHA'],scheduleConfigured:false}));return;}
 const{sourceRevision}=retentionReleaseIdentity();
 const runId=process.env.DIS_FEDERATION_MAINTENANCE_RUN_ID||randomUUID();insist(UUID.test(runId),'RETENTION_RUN_ID_INVALID');
 const client=new Client({connectionString:retentionConnection(),connectionTimeoutMillis:5000,query_timeout:10000});
 try{await client.connect();console.log(JSON.stringify(await runFederationRetention(client,{runId,batch:options.batch,sourceRevision})));}finally{await client.end().catch(()=>{});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{const code=error?.code||error?.message;console.error(JSON.stringify({schema:'dis-federation-retention-v1',status:'FAILED',code:/^[A-Z0-9_]{1,100}$/.test(code||'')?code:'RETENTION_OPERATION_FAILED',patientDataReturned:false,credentialValuesReturned:false}));process.exitCode=1;});
