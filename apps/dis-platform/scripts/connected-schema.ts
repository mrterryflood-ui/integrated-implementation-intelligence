/** Catalog inspection only. A ready schema does not provision owner authority,
 * authenticate a provider, or accept the experience on behalf of real users. */
import type {Queryable} from '../lib/organizations/database';

export const CONTRIBUTION_TABLES=[
 'dis_contribution_roots','dis_contribution_delegations','dis_contribution_drafts',
 'dis_contribution_draft_versions','dis_contribution_snapshots','dis_contribution_reviews',
 'dis_contribution_approvals','dis_contribution_releases','dis_contribution_events',
 'dis_contribution_feedback','dis_contribution_source_checks',
] as const;
export const FAMILY_COVERAGE_TABLES=['dis_family_coverage_plans','dis_family_coverage_versions'] as const;
export const CONNECTED_TABLES=[...CONTRIBUTION_TABLES,...FAMILY_COVERAGE_TABLES] as const;
export type ConnectedSchemaScope={contributions:boolean;familyCoverage:boolean};
const FULL_SCOPE:ConnectedSchemaScope={contributions:true,familyCoverage:true};
const scopedTables=(scope:ConnectedSchemaScope)=>[
 ...(scope.contributions?CONTRIBUTION_TABLES:[]),...(scope.familyCoverage?FAMILY_COVERAGE_TABLES:[]),
];
const ROOT_TABLES=['dis_contribution_roots','dis_contribution_delegations'];
const READ_ONLY=['dis_contribution_roots','dis_contribution_draft_versions','dis_contribution_events','dis_family_coverage_versions'];
const MUTABLE_COLUMNS:Record<string,string[]>={
 dis_contribution_delegations:['revoked_at','revoked_by','revocation_reason'],
 dis_contribution_drafts:['payload','version'],
 dis_contribution_snapshots:['state','state_version','reason','last_actor'],
 dis_family_coverage_plans:['body','digest','version','last_mutation_id','updated_at'],
};
function insist(condition:unknown,code:string):asserts condition{if(!condition)throw Error(code);}

export async function verifyConnectedSchema(db:Queryable,scope:ConnectedSchemaScope=FULL_SCOPE){
 const requested=scopedTables(scope);
 if(requested.length===0)return{contributionSchemaReady:false,familyCoverageSchemaReady:false};
 const tables=(await db.query(`SELECT c.relname,c.relkind,c.relispartition,c.relrowsecurity,c.relforcerowsecurity,
  has_table_privilege('dis_app_safe',c.oid,'SELECT') AS can_read,
  has_table_privilege('dis_app_safe',c.oid,'INSERT') AS can_insert,
  has_table_privilege('dis_app_safe',c.oid,'UPDATE') AS table_update,
  has_table_privilege('dis_app_safe',c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') AS extra_privilege,
  has_table_privilege('dis_app_safe',c.oid,'SELECT WITH GRANT OPTION,INSERT WITH GRANT OPTION,UPDATE WITH GRANT OPTION') AS can_delegate,
  pg_has_role('dis_app_safe',c.relowner,'MEMBER') AS can_become_owner,
  EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
   WHERE a.grantee NOT IN (c.relowner,(SELECT oid FROM pg_roles WHERE rolname='dis_app_safe'))) AS outside_acl
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=ANY($1::text[])`,[requested])).rows;
 const present=new Set(tables.map(t=>t.relname));
 if(scope.contributions)insist(CONTRIBUTION_TABLES.every(name=>present.has(name)),'CONTRIBUTION_SCHEMA_TABLE_MISSING');
 if(scope.familyCoverage)insist(FAMILY_COVERAGE_TABLES.every(name=>present.has(name)),'FAMILY_COVERAGE_SCHEMA_TABLE_MISSING');
 for(const t of tables)insist(t.relkind==='r'&&!t.relispartition&&t.relrowsecurity&&
  (ROOT_TABLES.includes(t.relname)||t.relforcerowsecurity)&&t.can_read&&
  t.can_insert===!READ_ONLY.includes(t.relname)&&!t.table_update&&!t.extra_privilege&&!t.can_delegate&&!t.can_become_owner&&!t.outside_acl,'CONNECTED_SCHEMA_PRIVILEGES_INVALID');
 const columns=(await db.query(`SELECT c.relname,a.attname,
  has_column_privilege('dis_app_safe',a.attrelid,a.attnum,'UPDATE') AS can_update,
  has_column_privilege('dis_app_safe',a.attrelid,a.attnum,'UPDATE WITH GRANT OPTION') AS can_delegate
  FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped`,[requested])).rows;
 insist(columns.length>0&&columns.every(c=>!c.can_delegate&&c.can_update===(MUTABLE_COLUMNS[c.relname]||[]).includes(c.attname)),'CONNECTED_SCHEMA_COLUMN_PRIVILEGES_INVALID');
 const hooks=(await db.query(`SELECT
  (SELECT count(*)::int FROM pg_inherits i JOIN pg_class c ON c.oid=i.inhrelid OR c.oid=i.inhparent WHERE c.relname=ANY($1::text[])) AS inheritance,
  (SELECT count(*)::int FROM pg_rewrite r JOIN pg_class c ON c.oid=r.ev_class WHERE c.relname=ANY($1::text[])) AS rules`,[requested])).rows[0];
 insist(hooks?.inheritance===0&&hooks.rules===0,'CONNECTED_SCHEMA_UNREVIEWED_BEHAVIOR');
 // Full definitions, trigger state, constraints and ACLs are also pinned in the
 // receipt. Privilege checks above independently reject self-delegation and
 // broad updates even if an operator has edited the schema receipt.
 return{contributionSchemaReady:scope.contributions,familyCoverageSchemaReady:scope.familyCoverage};
}

export async function connectedPolicySnapshot(db:Queryable,scope:ConnectedSchemaScope=FULL_SCOPE){
 const requested=scopedTables(scope);
 const tables=(await db.query(`SELECT c.relname,c.relkind,c.relispartition,c.relrowsecurity,c.relforcerowsecurity,c.relacl,
  pg_get_userbyid(c.relowner) AS owner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=ANY($1::text[]) ORDER BY c.relname`,[requested])).rows;
 const columns=(await db.query(`SELECT c.relname,a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attacl,
  pg_get_expr(d.adbin,d.adrelid) AS default_value FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
  WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,[requested])).rows;
 const policies=(await db.query(`SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies
  WHERE schemaname='public' AND tablename=ANY($1::text[]) ORDER BY tablename,policyname`,[requested])).rows;
 const functions=(await db.query(`SELECT p.proname,pg_get_functiondef(p.oid) AS definition,p.proacl,pg_get_userbyid(p.proowner) AS owner
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
  AND (($1::boolean AND left(p.proname,17)='dis_contribution_') OR ($2::boolean AND left(p.proname,20)='dis_family_coverage_')) ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)`,[scope.contributions,scope.familyCoverage])).rows;
 const constraints=(await db.query(`SELECT c.relname,k.conname,k.convalidated,pg_get_constraintdef(k.oid) AS definition
  FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=ANY($1::text[]) ORDER BY c.relname,k.conname`,[requested])).rows;
 const triggers=(await db.query(`SELECT c.relname,t.tgname,pg_get_triggerdef(t.oid) AS definition,t.tgenabled
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND NOT t.tgisinternal ORDER BY c.relname,t.tgname`,[requested])).rows;
 return{tables,columns,policies,functions,constraints,triggers};
}
