/** Read-only catalog verification for the connected workstreams' operating
 * controls. These checks never record provider or participant acceptance. */
import {navigationSchemaSnapshot} from './navigation-schema';
import type {Queryable} from '../lib/organizations/database';
export const INTEGRATION_TABLES=['dis_integration_observations','dis_integration_acceptances','dis_integration_revocations'];
const SCANNER_TABLES=['dis_document_scan_requests','dis_document_scan_receipts'];
export const DOCUMENT_SCAN_TABLES=[...SCANNER_TABLES,'dis_document_drive_sources'];
export const PREVIEW_CAPACITY_TABLES=['dis_marketplace_preview_usage','dis_marketplace_preview_leases'];
export type OperatingSchemaScope={acceptance:boolean;documents:boolean;helper:boolean;capacity:boolean;navigation?:boolean};
export const EMPTY_OPERATING_SCOPE:OperatingSchemaScope={acceptance:false,documents:false,helper:false,capacity:false};
export function operatingSchemaScope(migrations:readonly {name:string}[]):OperatingSchemaScope{const has=(name:string)=>migrations.some(m=>m.name===name);return{acceptance:has('013_integration_acceptance.sql'),documents:has('014_contribution_documents.sql'),helper:has('015_coverage_helper_contact.sql'),capacity:has('016_marketplace_capacity.sql'),navigation:has('017_navigation_episodes.sql')};}
const tablesFor=(s:OperatingSchemaScope)=>[...(s.acceptance?INTEGRATION_TABLES:[]),...(s.documents?DOCUMENT_SCAN_TABLES:[]),...(s.capacity?PREVIEW_CAPACITY_TABLES:[])];
const insist=(value:unknown,code:string)=>{if(!value)throw Error(code);};
export async function verifyOperatingSchema(db:Queryable,scope:OperatingSchemaScope){
 const names=tablesFor(scope);
 const tables=names.length?(await db.query(`SELECT c.relname,c.relkind,c.relispartition,c.relrowsecurity,c.relforcerowsecurity,
  has_table_privilege('dis_app_safe',c.oid,'SELECT') AS r,has_table_privilege('dis_app_safe',c.oid,'INSERT') AS i,
  has_table_privilege('dis_app_safe',c.oid,'UPDATE') AS u,has_table_privilege('dis_app_safe',c.oid,'DELETE') AS d,
  has_table_privilege('dis_app_safe',c.oid,'TRUNCATE,REFERENCES,TRIGGER') AS extra,
  has_table_privilege('dis_app_safe',c.oid,'SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION,DELETE WITH GRANT OPTION') AS delegate,
  pg_has_role('dis_app_safe',c.relowner,'MEMBER') AS owns
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[])`,[names])).rows:[];
 const present=new Set(tables.map(t=>t.relname));
 if(scope.acceptance)insist(INTEGRATION_TABLES.every(t=>present.has(t)),'INTEGRATION_ACCEPTANCE_SCHEMA_MISSING');
 if(scope.documents)insist(DOCUMENT_SCAN_TABLES.every(t=>present.has(t)),'DOCUMENT_SCAN_SCHEMA_MISSING');
 if(scope.capacity)insist(PREVIEW_CAPACITY_TABLES.every(t=>present.has(t)),'MARKETPLACE_CAPACITY_SCHEMA_MISSING');
 for(const t of tables){
  const capacity=PREVIEW_CAPACITY_TABLES.includes(t.relname),receipt=t.relname==='dis_document_scan_receipts';
  insist(t.relkind==='r'&&!t.relispartition&&t.relrowsecurity&&t.relforcerowsecurity&&t.r&&t.i===!receipt&&t.u===(t.relname==='dis_marketplace_preview_usage')&&t.d===capacity&&!t.extra&&!t.delegate&&!t.owns,'OPERATING_SCHEMA_PRIVILEGES_INVALID');
 }
 if(names.length){
  const extras=(await db.query(`SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace,
   LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
   WHERE n.nspname='public' AND c.relname=ANY($1::text[])
   AND a.grantee NOT IN(c.relowner,(SELECT oid FROM pg_roles WHERE rolname='dis_app_safe'))
   AND NOT($2::boolean AND c.relname=ANY($3::text[]) AND a.grantee=(SELECT oid FROM pg_roles WHERE rolname='dis_document_scanner'))`,[names,scope.documents,SCANNER_TABLES])).rows;
  insist(extras.length===0,'OPERATING_SCHEMA_UNREVIEWED_GRANT');
  const columns=(await db.query(`SELECT c.relname,a.attname,has_column_privilege('dis_app_safe',c.oid,a.attnum,'UPDATE') AS u,
   has_column_privilege('dis_app_safe',c.oid,a.attnum,'UPDATE WITH GRANT OPTION') AS delegate
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
   WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped`,[names])).rows;
  insist(columns.every(c=>c.u===(c.relname==='dis_marketplace_preview_usage')&&!c.delegate),'OPERATING_SCHEMA_COLUMN_PRIVILEGES_INVALID');
  const hooks=(await db.query(`SELECT (SELECT count(*)::int FROM pg_inherits i JOIN pg_class c ON c.oid=i.inhrelid OR c.oid=i.inhparent WHERE c.relname=ANY($1::text[])) AS inheritance,
   (SELECT count(*)::int FROM pg_rewrite r JOIN pg_class c ON c.oid=r.ev_class WHERE c.relname=ANY($1::text[])) AS rules`,[names])).rows[0];
  insist(hooks?.inheritance===0&&hooks.rules===0,'OPERATING_SCHEMA_UNREVIEWED_BEHAVIOR');
 }
 if(scope.documents){
  const role=(await db.query("SELECT rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,pg_has_role('dis_app_safe',oid,'MEMBER') AS app_member FROM pg_roles WHERE rolname='dis_document_scanner'")).rows[0];
  insist(role&&!role.rolcanlogin&&!role.rolinherit&&!role.rolsuper&&!role.rolcreatedb&&!role.rolcreaterole&&!role.rolreplication&&!role.rolbypassrls&&!role.app_member,'DOCUMENT_SCANNER_ROLE_INVALID');
  // NOINHERIT does not prevent SET ROLE. The scanner is a terminal capability,
  // never a member of another role through which a worker could gain authority.
  const upward=(await db.query("SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname='dis_document_scanner'")).rows;
  insist(upward.length===0,'DOCUMENT_SCANNER_ROLE_MEMBERSHIP_INVALID');
  const rights=(await db.query(`SELECT c.relname,has_table_privilege('dis_document_scanner',c.oid,'SELECT') AS r,
   has_table_privilege('dis_document_scanner',c.oid,'INSERT') AS i,has_table_privilege('dis_document_scanner',c.oid,'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS extra,
   has_table_privilege('dis_document_scanner',c.oid,'SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION') AS delegate
   FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[])`,[[...SCANNER_TABLES,'dis_organization_uploads']])).rows;
  insist(rights.length===3&&rights.every(r=>r.r&&r.i===(r.relname==='dis_document_scan_receipts')&&!r.extra&&!r.delegate),'DOCUMENT_SCANNER_PRIVILEGES_INVALID');
  const columns=(await db.query(`SELECT c.relname,a.attname,has_column_privilege('dis_document_scanner',c.oid,a.attnum,'UPDATE') AS u,
   has_column_privilege('dis_document_scanner',c.oid,a.attnum,'UPDATE WITH GRANT OPTION') AS delegate
   FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped`,[[...SCANNER_TABLES,'dis_organization_uploads']])).rows;
  insist(columns.every(c=>c.u===(c.relname==='dis_document_scan_requests'&&['state','claimed_at','finished_at'].includes(c.attname))&&!c.delegate),'DOCUMENT_SCANNER_COLUMN_PRIVILEGES_INVALID');
 }
 if(scope.helper){const helpers=(await db.query("SELECT p.proname,p.prosecdef,has_function_privilege('dis_app_safe',p.oid,'EXECUTE') AS can_execute FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.oid IN(to_regprocedure('public.dis_family_helper_valid(jsonb)'),to_regprocedure('public.dis_family_coverage_valid(jsonb)'))")).rows;insist(helpers.length===2&&helpers.every(f=>!f.prosecdef&&f.can_execute),'FAMILY_HELPER_SCHEMA_MISSING');}
 if(scope.navigation)await navigationSchemaSnapshot(db);
 return{navigationEpisodesSchemaReady:!!scope.navigation,integrationAcceptanceSchemaReady:scope.acceptance,documentScanSchemaReady:scope.documents,coverageHandoffSchemaReady:scope.helper,marketplaceCapacitySchemaReady:scope.capacity};
}
export async function operatingPolicySnapshot(db:Queryable,scope:OperatingSchemaScope){
 const names=[...tablesFor(scope),...(scope.documents?['dis_organization_uploads']:[])];
 const tables=(await db.query(`SELECT c.relname,c.relkind,c.relispartition,c.relrowsecurity,c.relforcerowsecurity,c.relacl,pg_get_userbyid(c.relowner) AS owner
  FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[]) ORDER BY c.relname`,[names])).rows;
 const columns=(await db.query(`SELECT c.relname,a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attacl,pg_get_expr(d.adbin,d.adrelid) AS default_value
  FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
  WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,[names])).rows;
 const policies=(await db.query("SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[]) ORDER BY tablename,policyname",[names])).rows;
 const functions=(await db.query(`SELECT p.proname,pg_get_functiondef(p.oid) AS definition,p.proacl,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (($1::boolean AND left(p.proname,16)='dis_integration_') OR ($2::boolean AND left(p.proname,13)='dis_document_') OR ($3::boolean AND left(p.proname,18)='dis_family_helper_')) ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)`,[scope.acceptance,scope.documents,scope.helper])).rows;
 const constraints=(await db.query(`SELECT c.relname,k.conname,k.convalidated,pg_get_constraintdef(k.oid) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
  WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[]) ORDER BY c.relname,k.conname`,[names])).rows;
 const triggers=(await db.query(`SELECT c.relname,t.tgname,pg_get_triggerdef(t.oid) AS definition,t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY($1::text[]) AND NOT t.tgisinternal ORDER BY c.relname,t.tgname`,[names])).rows;
 const indexes=(await db.query('SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname=\'public\' AND tablename=ANY($1::text[]) ORDER BY tablename,indexname',[names])).rows;
 const roles=scope.documents?(await db.query(`WITH RECURSIVE scanner_grantees(oid) AS (
  SELECT oid FROM pg_roles WHERE rolname='dis_document_scanner'
  UNION SELECT m.member FROM pg_auth_members m JOIN scanner_grantees g ON g.oid=m.roleid
 ) SELECT r.rolname,r.rolcanlogin,r.rolinherit,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolbypassrls
 FROM pg_roles r JOIN scanner_grantees g ON g.oid=r.oid ORDER BY r.rolname`)).rows:[];
 // Pin the complete incoming membership graph, not only the direct worker.
 // A new member of a worker group can also SET ROLE to the scanner. Role names
 // and grantor names are durable across an approved dump/restore; catalog OIDs
 // are not. JSON lookup keeps older catalogs readable while preserving explicit
 // null for unavailable membership-option fields rather than assuming a value.
 const scannerMemberships=scope.documents?(await db.query(`WITH RECURSIVE scanner_grantees(oid) AS (
  SELECT oid FROM pg_roles WHERE rolname='dis_document_scanner'
  UNION SELECT m.member FROM pg_auth_members m JOIN scanner_grantees g ON g.oid=m.roleid
 ) SELECT granted.rolname AS granted_role,member.rolname AS member_role,grantor.rolname AS grantor,m.admin_option,
 (to_jsonb(m)->>'inherit_option')::boolean AS inherit_option,(to_jsonb(m)->>'set_option')::boolean AS set_option
 FROM pg_auth_members m JOIN scanner_grantees g ON g.oid=m.roleid
 JOIN pg_roles granted ON granted.oid=m.roleid JOIN pg_roles member ON member.oid=m.member JOIN pg_roles grantor ON grantor.oid=m.grantor
 ORDER BY granted.rolname,member.rolname,grantor.rolname`)).rows:[];
 return{tables,columns,policies,functions,constraints,triggers,indexes,roles,scannerMemberships,...(scope.navigation?{navigation:await navigationSchemaSnapshot(db)}:{})};
}
