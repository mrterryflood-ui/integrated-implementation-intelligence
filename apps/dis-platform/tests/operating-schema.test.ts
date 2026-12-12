import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchema} from '../scripts/execution-schema';
import {operatingPolicySnapshot,operatingSchemaScope} from '../scripts/operating-schema';

test('scanner role boundary detects SET ROLE escalation and every incoming membership change',async t=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,p)=>p?db.query(sql,p):(await db.exec(sql)).at(-1)||{rows:[]}};
 t.after(async()=>{await db.close();});
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
 // Approved synthetic worker-role graph exists before the receipt is pinned.
 // No real login, password, operator identity or scanner service is provisioned.
 await db.exec('CREATE ROLE dis_document_scanner NOLOGIN NOINHERIT;CREATE ROLE synthetic_scan_group NOLOGIN NOINHERIT;CREATE ROLE synthetic_scan_worker NOLOGIN NOINHERIT;GRANT dis_document_scanner TO synthetic_scan_group;GRANT synthetic_scan_group TO synthetic_scan_worker');
 const bundle=executionSchemaBundle(),scope=operatingSchemaScope(bundle.migrations);
 await applyExecutionSchema(q,bundle,bundle.sha256,'a'.repeat(40));
 const original=(await db.query<{policy_sha256:string}>('SELECT policy_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0].policy_sha256;
 await t.test('reviewed worker graph and grant options are represented without password or catalog OIDs',async()=>{
  const snapshot=await operatingPolicySnapshot(q,scope),edges=snapshot.scannerMemberships;
  assert.equal(edges.length,2);
  assert.deepEqual(edges.map((e:any)=>[e.granted_role,e.member_role]),[['dis_document_scanner','synthetic_scan_group'],['synthetic_scan_group','synthetic_scan_worker']]);
  assert.ok(edges.every((e:any)=>typeof e.grantor==='string'&&e.admin_option===false&&typeof e.inherit_option==='boolean'&&e.set_option===true));
  assert.deepEqual(snapshot.roles.map((r:any)=>r.rolname),['dis_document_scanner','synthetic_scan_group','synthetic_scan_worker']);
  assert.ok(!JSON.stringify(snapshot.roles).includes('rolpassword'));
  assert.equal((await verifyExecutionSchema(q,bundle)).documentScanSchemaReady,true);
 });
 async function changed(sql:string,expected:RegExp){
  await db.exec('BEGIN');try{await db.exec(sql);await assert.rejects(verifyExecutionSchema(q,bundle),expected);}finally{await db.exec('ROLLBACK');}
  assert.equal((await verifyExecutionSchema(q,bundle)).documentScanSchemaReady,true);
 }
 await t.test('NOINHERIT scanner cannot silently gain SET ROLE to a more privileged role',async()=>{
  await db.exec('CREATE ROLE synthetic_escalation NOLOGIN NOINHERIT CREATEROLE');
  await db.exec('BEGIN');try{
   await db.exec('GRANT synthetic_escalation TO dis_document_scanner');
   const ability:any=(await db.query("SELECT pg_has_role('dis_document_scanner','synthetic_escalation','SET') AS can_set")).rows[0];assert.equal(ability.can_set,true);
   await assert.rejects(verifyExecutionSchema(q,bundle),/DOCUMENT_SCANNER_ROLE_MEMBERSHIP_INVALID/);
  }finally{await db.exec('ROLLBACK');}
 });
 await t.test('new direct scanner grantee changes the pinned authority graph',async()=>{
  await changed('CREATE ROLE synthetic_direct_worker NOLOGIN;GRANT dis_document_scanner TO synthetic_direct_worker',/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
 });
 await t.test('new transitive worker-group member changes the pinned authority graph',async()=>{
  await changed('CREATE ROLE synthetic_indirect_worker NOLOGIN;GRANT synthetic_scan_group TO synthetic_indirect_worker',/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
 });
 await t.test('changed grant options and worker-role attributes cannot silently retain acceptance',async()=>{
  await changed('GRANT dis_document_scanner TO synthetic_scan_group WITH ADMIN OPTION',/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
  await changed('ALTER ROLE synthetic_scan_worker CREATEROLE',/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
 });
 await t.test('removing a previously reviewed worker grant also changes the pinned scope',async()=>{
  await changed('REVOKE synthetic_scan_group FROM synthetic_scan_worker',/SCHEMA_POLICY_FINGERPRINT_MISMATCH/);
 });
 assert.equal((await db.query<{policy_sha256:string}>('SELECT policy_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[bundle.sha256])).rows[0].policy_sha256,original);
});
