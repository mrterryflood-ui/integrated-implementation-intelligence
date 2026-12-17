import type {Queryable} from "../lib/organizations/database";
export const NAVIGATION_TABLES=["dis_navigation_partners","dis_navigation_staff","dis_navigation_episodes","dis_navigation_grants","dis_navigation_operations"];
const functions=["dis_navigation_staff_ok","dis_navigation_dashboard","dis_navigation_apply","dis_navigation_measures","dis_navigation_measurement_organizations"];
export async function navigationSchemaSnapshot(db:Queryable){
 const tables=(await db.query(`SELECT c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,c.relacl,pg_get_userbyid(c.relowner) owner,
 pg_has_role('dis_app_safe',c.relowner,'MEMBER') app_owner,
 has_table_privilege('dis_app_safe',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') app_table,
 EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL) column_grant,
 EXISTS(SELECT 1 FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE a.grantee<>c.relowner) other_grant
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) ORDER BY c.relname`,[NAVIGATION_TABLES])).rows;
 const procedures=(await db.query(`SELECT p.proname,p.prosecdef,p.proconfig,pg_get_functiondef(p.oid) definition,p.proacl,
 pg_get_userbyid(p.proowner) owner,pg_has_role('dis_app_safe',p.proowner,'MEMBER') app_owner,
 has_function_privilege('dis_app_safe',p.oid,'EXECUTE') app_execute,
 EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee NOT IN(p.proowner,(SELECT oid FROM pg_roles WHERE rolname='dis_app_safe'))
 OR (a.grantee=(SELECT oid FROM pg_roles WHERE rolname='dis_app_safe') AND a.is_grantable)) unexpected_grant
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=ANY($1::text[]) ORDER BY p.proname`,[functions])).rows;
 const constraints=(await db.query(`SELECT c.relname,k.conname,pg_get_constraintdef(k.oid) definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
 JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) ORDER BY c.relname,k.conname`,[NAVIGATION_TABLES])).rows;
 const extra=(await db.query(`SELECT (SELECT count(*)::int FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1::text[])) policies,
 (SELECT count(*)::int FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND NOT t.tgisinternal) triggers`,[NAVIGATION_TABLES])).rows[0];
 if(tables.length!==NAVIGATION_TABLES.length||tables.some(t=>t.relkind!=="r"||!t.relrowsecurity||t.app_owner||t.app_table||t.column_grant||t.other_grant)
   ||procedures.length!==functions.length||procedures.some(f=>!f.prosecdef||f.app_owner||f.unexpected_grant||f.app_execute!==(f.proname!=="dis_navigation_staff_ok")||
       !f.proconfig?.some((s:string)=>s==='search_path=""'||s==="search_path=")||!tables.every(t=>t.owner===f.owner))
   ||extra?.policies!==0||extra?.triggers!==0)throw Error("NAVIGATION_SCHEMA_AUTHORITY_INVALID");
 return {tables,procedures,constraints,extra};
}
