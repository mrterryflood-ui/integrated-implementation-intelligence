import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchema} from '../scripts/execution-schema';
import type {Queryable} from '../lib/organizations/database';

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
  const first=await applyExecutionSchema(q,bundle,bundle.sha256,source);assert.equal(first.schemaReady,true);assert.equal(first.applied,true);
  const second=await applyExecutionSchema(q,bundle,bundle.sha256,source);assert.equal(second.applied,false);
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchema(q,bundle)).schemaReady,true);await db.exec('COMMIT;SET ROLE dis_app_safe');
  await assert.rejects(q.query('UPDATE dis_execution_schema_migrations SET source_revision=$1',[source]),/permission denied/);
  await db.exec("RESET ROLE;ALTER POLICY dis_ecosystem_owner ON dis_ecosystem_runs USING(owner_subject=current_setting('dis.subject_id',true) OR true)");
  await assert.rejects(verifyExecutionSchema(q,bundle),/SCHEMA_ROW_POLICY_MISMATCH/);
 }finally{await db.close()}
});
