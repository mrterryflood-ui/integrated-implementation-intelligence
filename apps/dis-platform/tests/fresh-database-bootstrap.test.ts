import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchemaAsApplication} from '../scripts/execution-schema';

// Owner decision (Dec 8, 2026): start DIS on a fresh database. This proves the
// committed bootstrap order builds a complete schema on an empty database,
// passes the release's own read-only verification as the restricted role, and
// keeps one subject's records invisible to another.
const ORDER=['000_fresh_bootstrap.sql','001_live_schema_baseline.sql','001a_fresh_runtime_tables.sql','002_document_delete_policy.sql','003_organization_workflow.sql','004_verified_email_invites.sql','005_decisions_connections.sql'];

test('a fresh empty database bootstraps completely and passes release schema verification',async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{
  for(const file of ORDER)await db.exec(readFileSync('db/'+file,'utf8'));
  const bundle=executionSchemaBundle();
  assert.equal((await applyExecutionSchema(q,bundle,bundle.sha256,'a'.repeat(40))).applied,true);
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');
  assert.equal((await verifyExecutionSchemaAsApplication(q,bundle)).schemaReady,true);
  await db.exec('COMMIT');
  const used=['dis_subjects','dis_workspaces','dis_knowledge_nodes','dis_knowledge_edges','dis_casework','dis_case_events','dis_documents','dis_consult_sessions','dis_consult_usage'];
  for(const table of used){const row=(await db.query<{forced:boolean}>('SELECT relforcerowsecurity AS forced FROM pg_class WHERE relname=$1',[table])).rows[0];assert.equal(row?.forced,true,table);}
  const as=async(subject:string,sql:string,params:unknown[]=[])=>{await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[subject]);const r=await db.query(sql,params);await db.exec('COMMIT');return r;}catch(e){await db.exec('ROLLBACK');throw e;}};
  await as('user_a','INSERT INTO dis_subjects(subject_id) VALUES($1) ON CONFLICT DO NOTHING',['user_a']);
  const ws=(await as('user_a',"INSERT INTO dis_workspaces(owner_subject,title) VALUES('user_a','A') RETURNING id")).rows[0] as {id:string};
  await as('user_a',"INSERT INTO dis_consult_sessions(workspace_id,owner_subject,title,intake,research,artifacts,slides) VALUES($1,'user_a','Q','{}','{}','[]','[]')",[ws.id]);
  assert.equal((await as('user_a','SELECT id FROM dis_consult_sessions')).rows.length,1);
  assert.equal((await as('user_b','SELECT id FROM dis_consult_sessions')).rows.length,0);
  assert.equal((await as('user_b','SELECT id FROM dis_workspaces')).rows.length,0);
  await assert.rejects(as('user_b',"INSERT INTO dis_consult_sessions(workspace_id,owner_subject,title,intake,research,artifacts,slides) VALUES($1,'user_b','X','{}','{}','[]','[]')",[ws.id]));
 }finally{await db.close();}
});
