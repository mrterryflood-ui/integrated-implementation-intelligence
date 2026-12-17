/** Explicit, additive schema operation for the existing approved PostgreSQL
 * database. Never imported by a request or run automatically at startup. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {basename,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import type {Queryable} from '../lib/organizations/database';
import {approvedDatabaseUrl} from '../lib/database-policy';
import {CONNECTED_TABLES,connectedPolicySnapshot,verifyConnectedSchema,type ConnectedSchemaScope} from './connected-schema';
import {NAVIGATION_TABLES} from './navigation-schema';
import {operatingSchemaScope,verifyOperatingSchema,operatingPolicySnapshot,EMPTY_OPERATING_SCOPE,INTEGRATION_TABLES,DOCUMENT_SCAN_TABLES,PREVIEW_CAPACITY_TABLES,type OperatingSchemaScope} from './operating-schema';

const FILES=['006_ecosystem_runs.sql','007_public_inquiry_quota.sql','008_federation_accountability.sql','009_federation_retention.sql','010_council_usage.sql','011_community_voices.sql','011_governed_contributions.sql','012_family_coverage.sql','013_integration_acceptance.sql','014_contribution_documents.sql','015_coverage_helper_contact.sql','016_marketplace_capacity.sql','017_navigation_episodes.sql'] as const;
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
export function executionSchemaBundle(directory=resolve('db'),includeFederation=true,includeRetention=true,includeCouncilUsage=true,includeCommunityVoices=true,includeConnectedWorkstreams=true,includeOperatingControls=true,includeNavigation=true){
 // Historical prefixes remain byte-identical for receipt-verified upgrades.
 // The CLI and current release always use the complete default bundle.
 const count=!includeFederation?2:!includeRetention?3:!includeCouncilUsage?4:!includeCommunityVoices?5:!includeConnectedWorkstreams?6:!includeOperatingControls?8:!includeNavigation?12:FILES.length;
 const migrations=FILES.slice(0,count).map(name=>{const sql=readFileSync(resolve(directory,name),'utf8');return{name,sha256:digest(sql),sql}});
 return{sha256:digest(JSON.stringify(migrations.map(({name,sha256})=>({name,sha256})))),migrations};
}
export async function verifyExecutionSchema(db:Queryable,bundle:ReturnType<typeof executionSchemaBundle>){
 const councilUsage=bundle.migrations.some(m=>m.name==='010_council_usage.sql');
 const connected:ConnectedSchemaScope={contributions:bundle.migrations.some(m=>m.name==='011_governed_contributions.sql'),familyCoverage:bundle.migrations.some(m=>m.name==='012_family_coverage.sql')};
 const connectedReady=await verifyConnectedSchema(db,connected);
 const operating=operatingSchemaScope(bundle.migrations),operatingReady=await verifyOperatingSchema(db,operating);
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
  const retention=bundle.migrations.some(m=>m.name==='009_federation_retention.sql');
  await verifyFederationSchema(db,retention);
  if(retention)await verifyFederationRetentionSchema(db);
  const retained=(await db.query('SELECT policy_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0];
  insist(retained?.policy_sha256===await currentPolicyDigest(db,retention,connected,operating),'SCHEMA_POLICY_FINGERPRINT_MISMATCH');
 }
 if(councilUsage)await verifyCouncilUsageSchema(db);
 if(bundle.migrations.some(m=>m.name==='011_community_voices.sql'))await verifyCommunityVoicesSchema(db);
 await db.query("SELECT set_config('dis.subject_id','dis:public:quota:v1',true)");
 const control=(await db.query('SELECT singleton FROM dis_public_inquiry_control')).rows;
 insist(control.length===1&&control[0].singleton===true,'QUOTA_CONTROL_ROW_REQUIRED');
 return{schema:'dis-execution-schema-v1',schemaReady:true,privateCouncilQuotaReady:councilUsage,communityVoicesSchemaReady:bundle.migrations.some(m=>m.name==='011_community_voices.sql'),...connectedReady,...operatingReady,sha256:bundle.sha256,migrations:bundle.migrations.map(({name,sha256})=>({name,sha256})),dataRewritten:false,providerActivated:false};
}

/** Catalog-only readiness: no subject records are read or quota calls consumed. */
export async function verifyCommunityVoicesSchema(db:Queryable){
 const tables=(await db.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('dis_community_voices','dis_community_moderators')")).rows;
 insist(tables.length===2&&tables.every(t=>t.relrowsecurity&&t.relforcerowsecurity),'COMMUNITY_VOICES_RLS_REQUIRED');
 const policies=(await db.query("SELECT policyname,roles::text[] AS roles FROM pg_policies WHERE schemaname='public' AND tablename IN ('dis_community_voices','dis_community_moderators')")).rows;
 insist(policies.length===6&&policies.every(p=>p.roles.length===1&&p.roles[0]==='dis_app_safe'),'COMMUNITY_VOICES_POLICY_MISMATCH');
 const grants=(await db.query("SELECT has_table_privilege('dis_app_safe','public.dis_community_voices','DELETE') AS d,has_column_privilege('dis_app_safe','public.dis_community_voices','body','UPDATE') AS b")).rows[0];
 insist(grants&&!grants.d&&!grants.b,'COMMUNITY_VOICES_PRIVILEGE_MISMATCH');
}
export async function verifyCouncilUsageSchema(db:Queryable){
 const table=(await db.query(`SELECT c.relkind,c.relispartition,c.relrowsecurity,c.relforcerowsecurity,
  has_table_privilege('dis_app_safe',c.oid,'SELECT') AS can_read,
  has_table_privilege('dis_app_safe',c.oid,'INSERT') AS can_insert,
  has_table_privilege('dis_app_safe',c.oid,'UPDATE') AS can_update,
  has_table_privilege('dis_app_safe',c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') AS extra_privilege,
  has_table_privilege('dis_app_safe',c.oid,'SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION') AS can_delegate,
  pg_has_role('dis_app_safe',c.relowner,'MEMBER') AS can_become_owner,
  EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
   WHERE a.grantee NOT IN (c.relowner,(SELECT oid FROM pg_roles WHERE rolname='dis_app_safe'))) AS outside_acl
  FROM pg_class c WHERE c.oid=to_regclass('public.dis_council_usage')`)).rows[0];
 insist(table,'COUNCIL_USAGE_TABLE_REQUIRED');
 insist(table.relkind==='r'&&!table.relispartition&&table.relrowsecurity&&table.relforcerowsecurity&&
  table.can_read&&table.can_insert&&table.can_update&&!table.extra_privilege&&!table.can_delegate&&!table.can_become_owner&&!table.outside_acl,'COUNCIL_USAGE_ACCESS_POLICY_MISMATCH');
 const columns=(await db.query(`SELECT a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attidentity,a.attgenerated,a.attacl,
  pg_get_expr(d.adbin,d.adrelid) AS default_value FROM pg_attribute a
  LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
  WHERE a.attrelid='public.dis_council_usage'::regclass AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`)).rows;
 const expected:Record<string,{type:string;defaultValue:string|null}>={
  subject_id:{type:'text',defaultValue:null},usage_day:{type:'date',defaultValue:null},
  calls:{type:'integer',defaultValue:'0'},last_called:{type:'timestamp with time zone',defaultValue:'now()'},
 };
 insist(columns.length===4&&columns.every(column=>{
  const match=expected[column.attname];return match&&column.type===match.type&&column.attnotnull&&
   !column.attidentity&&!column.attgenerated&&column.attacl===null&&column.default_value===match.defaultValue;
 }),'COUNCIL_USAGE_COLUMN_CONTRACT_MISMATCH');
 const constraints=(await db.query(`SELECT conname,contype,convalidated,condeferrable,pg_get_constraintdef(oid) AS definition
  FROM pg_constraint WHERE conrelid='public.dis_council_usage'::regclass AND contype<>'n'`)).rows;
 const normalized=(value:unknown)=>typeof value==='string'?value.replace(/\s+|::text|\(|\)/g,''):'';
 insist(constraints.length===3&&constraints.every(c=>c.convalidated&&!c.condeferrable)&&
  constraints.filter(c=>c.contype==='p'&&normalized(c.definition)==='PRIMARYKEYsubject_id,usage_day').length===1&&
  constraints.some(c=>c.conname==='dis_council_usage_subject_valid'&&c.contype==='c'&&normalized(c.definition)==='CHECKlengthsubject_id>=1ANDlengthsubject_id<=200')&&
  constraints.some(c=>c.conname==='dis_council_usage_calls_nonnegative'&&c.contype==='c'&&normalized(c.definition)==='CHECKcalls>=0'),'COUNCIL_USAGE_CONSTRAINT_MISMATCH');
 const policies=(await db.query("SELECT permissive,roles::text[] AS roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='dis_council_usage'")).rows;
 insist(policies.length>0&&policies.every(p=>p.permissive==='PERMISSIVE'&&p.cmd==='ALL'&&p.roles.length===1&&p.roles[0]==='dis_app_safe'&&
  normalized(p.qual)==="subject_id=current_setting'dis.subject_id',true"&&normalized(p.with_check)==="subject_id=current_setting'dis.subject_id',true"),'COUNCIL_USAGE_ROW_POLICY_MISMATCH');
 const hooks=(await db.query(`SELECT
  (SELECT count(*)::int FROM pg_inherits WHERE inhrelid='public.dis_council_usage'::regclass OR inhparent='public.dis_council_usage'::regclass) AS inheritance,
  (SELECT count(*)::int FROM pg_trigger WHERE tgrelid='public.dis_council_usage'::regclass AND NOT tgisinternal) AS triggers,
  (SELECT count(*)::int FROM pg_rewrite WHERE ev_class='public.dis_council_usage'::regclass) AS rules,
  (SELECT count(*)::int FROM pg_index WHERE indrelid='public.dis_council_usage'::regclass AND (NOT indisvalid OR NOT indisready OR (indisunique AND NOT indisprimary))) AS invalid_indexes`)).rows[0];
 insist(hooks&&hooks.inheritance===0&&hooks.triggers===0&&hooks.rules===0&&hooks.invalid_indexes===0,'COUNCIL_USAGE_UNREVIEWED_BEHAVIOR');
}
async function currentPolicyDigest(db:Queryable,retention=false,connected:ConnectedSchemaScope={contributions:false,familyCoverage:false},operating:OperatingSchemaScope=EMPTY_OPERATING_SCOPE){
 const policies=(await db.query("SELECT tablename,policyname,permissive,roles::text[] AS roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[]) ORDER BY tablename,policyname",[[...TABLES,...FEDERATION_TABLES]])).rows;
 const functions=(await db.query("SELECT pg_get_functiondef(p.oid) AS definition,p.proacl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='dis_federation_lock_link' ORDER BY p.oid")).rows;
 if(!retention)return digest(JSON.stringify({policies,functions})); // Preserve historical 008 receipt semantics.
 const retentionPolicies=(await db.query("SELECT tablename,policyname,permissive,roles::text[] AS roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='dis_federation_retention_runs' ORDER BY policyname")).rows;
 const retentionFunctions=(await db.query("SELECT pg_get_functiondef(p.oid) AS definition,p.proacl,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('dis_purge_federation_payloads','dis_federation_retention_audit_immutable') ORDER BY p.proname")).rows;
 const roles=(await db.query("SELECT rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname IN ('dis_federation_retention_owner','dis_federation_maintenance') ORDER BY rolname")).rows;
 const acl=(await db.query("SELECT c.relname,c.relacl,pg_get_userbyid(c.relowner) AS owner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('dis_federation_transfers','dis_federation_retention_runs') ORDER BY c.relname")).rows;
 const columnAcl=(await db.query("SELECT c.relname,a.attname,a.attacl FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='dis_federation_transfers' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum")).rows;
 const triggers=(await db.query("SELECT tgname,pg_get_triggerdef(oid) AS definition,tgenabled FROM pg_trigger WHERE tgrelid='public.dis_federation_retention_runs'::regclass AND NOT tgisinternal ORDER BY tgname")).rows;
 const retained={policies,functions,retentionPolicies,retentionFunctions,roles,acl,columnAcl,triggers};
 const base=connected.contributions||connected.familyCoverage?{...retained,connected:await connectedPolicySnapshot(db,connected)}:retained;
 return digest(JSON.stringify(Object.values(operating).some(Boolean)?{...base,operating:await operatingPolicySnapshot(db,operating)}:base));
}
async function verifyFederationSchema(db:Queryable,retention=false){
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
 const extras=retention?['dis_federation_retention_read','dis_federation_retention_update']:[];
 insist(policies.length===expected.length+extras.length&&[...expected,...extras].every(name=>policies.some(p=>p.policyname===name)),'FEDERATION_POLICIES_MISSING');
 // Exact catalog definitions are pinned in the migration receipt, while these
 // independent catalog checks catch dangerous privilege/identity drift.
 for(const p of policies.filter(p=>expected.includes(p.policyname))){const rule=[p.qual,p.with_check].filter(Boolean).join(' ');insist(rule.includes('owner_subject')&&rule.includes('dis.subject_id')&&!/\b(?:OR\s+true|true\s+OR)\b/i.test(rule),'FEDERATION_OWNER_POLICY_INVALID');}
 const authority=(await db.query("SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid='dis_organization_authority'::regclass AND conname='dis_organization_authority_scope_check'")).rows[0];
 insist(authority?.definition.includes('verify_outcome'),'OUTCOME_AUTHORITY_SCOPE_MISSING');
 const grants=(await db.query("SELECT has_table_privilege('dis_app_safe','dis_organization_authority','INSERT') AS i,has_table_privilege('dis_app_safe','dis_organization_authority','UPDATE') AS u,has_table_privilege('dis_app_safe','dis_organization_authority','DELETE') AS d")).rows[0];
 insist(grants&&!grants.i&&!grants.u&&!grants.d,'OUTCOME_AUTHORITY_SELF_DELEGATION_DENIED');
}
export async function verifyFederationRetentionSchema(db:Queryable){
 const roles=(await db.query("SELECT rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname IN ('dis_federation_retention_owner','dis_federation_maintenance')")).rows;
 insist(roles.length===2&&roles.every(r=>!r.rolcanlogin&&!r.rolinherit&&!r.rolsuper&&!r.rolcreatedb&&!r.rolcreaterole&&!r.rolreplication&&!r.rolbypassrls),'RETENTION_ROLE_BOUNDARY_INVALID');
 insist((await db.query("SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid OR r.oid=m.member WHERE r.rolname='dis_federation_retention_owner'")).rows.length===0,'RETENTION_OWNER_MEMBERSHIP_DENIED');
 const fn=(await db.query("SELECT p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) AS owner,has_function_privilege('dis_app_safe',p.oid,'EXECUTE') AS app_execute,has_function_privilege('dis_federation_maintenance',p.oid,'EXECUTE') AS maintenance_execute FROM pg_proc p WHERE p.oid=to_regprocedure('public.dis_purge_federation_payloads(uuid,integer,text)')")).rows[0];
 insist(fn?.prosecdef&&fn.owner==='dis_federation_retention_owner'&&fn.maintenance_execute&&!fn.app_execute&&fn.proconfig?.includes('row_security=on')&&fn.proconfig?.includes('search_path=pg_catalog, public'),'RETENTION_FUNCTION_AUTHORITY_INVALID');
 const audit=(await db.query("SELECT relrowsecurity,relforcerowsecurity,has_table_privilege('dis_app_safe',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS app_access FROM pg_class WHERE oid=to_regclass('public.dis_federation_retention_runs')")).rows[0];
 insist(audit?.relrowsecurity&&audit.relforcerowsecurity&&!audit.app_access,'RETENTION_AUDIT_BOUNDARY_INVALID');
 const policies=(await db.query("SELECT policyname,roles::text[] AS roles FROM pg_policies WHERE schemaname='public' AND (tablename='dis_federation_retention_runs' OR policyname IN ('dis_federation_retention_read','dis_federation_retention_update'))")).rows;
 insist(policies.length===4&&policies.every(p=>p.roles.length===1&&p.roles[0]==='dis_federation_retention_owner'),'RETENTION_POLICY_AUTHORITY_INVALID');
 const applicationPolicy=(await db.query("SELECT roles::text[] AS roles FROM pg_policies WHERE schemaname='public' AND policyname='dis_federation_transfer_owner'")).rows[0];
 insist(applicationPolicy?.roles.length===1&&applicationPolicy.roles[0]==='dis_app_safe','RETENTION_APPLICATION_POLICY_INVALID');
 const columns=(await db.query("SELECT attname,has_column_privilege('dis_federation_retention_owner',attrelid,attnum,'SELECT') AS r,has_column_privilege('dis_federation_retention_owner',attrelid,attnum,'UPDATE') AS u,has_column_privilege('dis_federation_retention_owner',attrelid,attnum,'INSERT') AS i FROM pg_attribute WHERE attrelid='public.dis_federation_transfers'::regclass AND attnum>0 AND NOT attisdropped")).rows;
 for(const c of columns)insist(c.r===['id','direction','state','payload','payload_retention_until','payload_purge_reason'].includes(c.attname)&&c.u===['payload','payload_purged_at','payload_purge_reason'].includes(c.attname)&&!c.i,'RETENTION_COLUMN_PRIVILEGE_INVALID');
 const inaccessible=(await db.query("SELECT relname,has_table_privilege('dis_federation_maintenance',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') OR has_any_column_privilege('dis_federation_maintenance',oid,'SELECT,INSERT,UPDATE,REFERENCES') AS access FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[[...FEDERATION_TABLES,'dis_federation_retention_runs','dis_organization_records']])).rows;
 insist(inaccessible.length===8&&inaccessible.every(t=>!t.access),'RETENTION_EXECUTOR_TABLE_ACCESS_DENIED');
 const auditAuthority=(await db.query("SELECT has_table_privilege('dis_federation_retention_owner','public.dis_federation_retention_runs','SELECT') AS r,has_table_privilege('dis_federation_retention_owner','public.dis_federation_retention_runs','INSERT') AS i,has_table_privilege('dis_federation_retention_owner','public.dis_federation_retention_runs','UPDATE,DELETE,TRUNCATE') AS mutable")).rows[0];
 insist(auditAuthority?.r&&auditAuthority.i&&!auditAuthority.mutable,'RETENTION_AUDIT_IMMUTABLE_REQUIRED');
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
   // Upgrade only an exactly recorded, verified prefix; retained receipts and
   // counters are preserved while the new release verifies its complete bundle.
   let legacy:ReturnType<typeof executionSchemaBundle>|null=null;
   for(let n=bundle.migrations.length-1;n>0;n--){const migrations=bundle.migrations.slice(0,n),candidate={migrations,sha256:digest(JSON.stringify(migrations.map(({name,sha256})=>({name,sha256}))))};
    const receipt=(await db.query('SELECT bundle_sha256,migrations FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[candidate.sha256])).rows[0];
    if(receipt){insist(digest(JSON.stringify(receipt.migrations))===candidate.sha256,'LEGACY_MIGRATION_RECEIPT_MISMATCH');legacy=candidate;break;}
   }
   const existing=(await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[TABLES])).rows;
   if(legacy)await verifyExecutionSchema(db,legacy);
   else insist(existing.length===0,'UNRECORDED_SCHEMA_REQUIRES_REVIEW');
   const pending=legacy?bundle.migrations.slice(legacy.migrations.length):bundle.migrations;
   if(pending.some(m=>m.name==='008_federation_accountability.sql')){
    insist((await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[FEDERATION_TABLES])).rows.length===0,'UNRECORDED_FEDERATION_SCHEMA_REQUIRES_REVIEW');
    insist((await db.query("SELECT to_regclass('public.dis_organization_authority') AS authority")).rows[0]?.authority,'EXISTING_ORGANIZATION_SCHEMA_REQUIRED');
   }
   if(pending.some(m=>m.name==='009_federation_retention.sql'))insist(!(await db.query("SELECT to_regclass('public.dis_federation_retention_runs') AS audit,to_regprocedure('public.dis_purge_federation_payloads(uuid,integer,text)') AS sweep")).rows.some(r=>r.audit||r.sweep),'UNRECORDED_RETENTION_SCHEMA_REQUIRES_REVIEW');
   if(pending.some(m=>m.name==='011_governed_contributions.sql'))insist((await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[CONNECTED_TABLES])).rows.length===0,'UNRECORDED_CONNECTED_SCHEMA_REQUIRES_REVIEW');
   const pendingOperations=operatingSchemaScope(pending),unrecorded=[...(pendingOperations.acceptance?INTEGRATION_TABLES:[]),...(pendingOperations.documents?DOCUMENT_SCAN_TABLES:[]),...(pendingOperations.capacity?PREVIEW_CAPACITY_TABLES:[]),...(pendingOperations.navigation?NAVIGATION_TABLES:[])];
   if(unrecorded.length)insist((await db.query("SELECT relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1::text[])",[unrecorded])).rows.length===0,'UNRECORDED_OPERATING_SCHEMA_REQUIRES_REVIEW');
   for(const item of pending){
    // The runner owns the one transaction spanning both reviewed additive files.
    const sql=item.sql.replace(/^\s*(?:BEGIN|COMMIT);\s*$/gm,'');
    await db.query(sql);
   }
   await db.query('INSERT INTO dis_execution_schema_migrations(bundle_sha256,source_revision,migrations,policy_sha256) VALUES($1,$2,$3::jsonb,$4)',[bundle.sha256,sourceRevision,JSON.stringify(bundle.migrations.map(({name,sha256})=>({name,sha256}))),bundle.migrations.some(m=>m.name==='008_federation_accountability.sql')?await currentPolicyDigest(db,bundle.migrations.some(m=>m.name==='009_federation_retention.sql'),{contributions:bundle.migrations.some(m=>m.name==='011_governed_contributions.sql'),familyCoverage:bundle.migrations.some(m=>m.name==='012_family_coverage.sql')},operatingSchemaScope(bundle.migrations)):null]);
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
if(process.argv[1]&&/^execution-schema\.(?:ts|mjs)$/.test(basename(process.argv[1]))&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{const code=error?.code||error?.message;console.error(JSON.stringify({schema:'dis-execution-schema-v1',schemaReady:false,code:/^[A-Z0-9_]{1,100}$/.test(code||'')?code:'SCHEMA_OPERATION_FAILED',credentialValuesReturned:false}));process.exitCode=1});
