/** Synthetic PostgreSQL engine fixtures; no hosted database or live inference. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchemaAsApplication} from '../scripts/execution-schema';
import type {Queryable} from '../lib/organizations/database';

const source='a'.repeat(40);
const reservation=`INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES($1,CURRENT_DATE,1)
 ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_council_usage.calls+1,last_called=now()
 WHERE dis_council_usage.calls<20 RETURNING calls`;
async function fixture(){
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');
 await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
 const asActor=async<T>(actor:string,work:()=>Promise<T>)=>{
  await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');
  try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work();await db.exec('COMMIT');return result;}
  catch(error){await db.exec('ROLLBACK');throw error;}
 };
 return{db,q,asActor};
}

test('current schema creates the real quota table and preserves the twenty-request and subject boundaries',async()=>{
 const {db,q,asActor}=await fixture();
 try{
  const current=executionSchemaBundle();
  const receipt=await applyExecutionSchema(q,current,current.sha256,source);
  assert.equal(receipt.privateCouncilQuotaReady,true);
  await db.query("INSERT INTO dis_council_usage(subject_id,usage_day,calls,last_called) VALUES('alice',CURRENT_DATE,19,'2026-01-02T03:04:05Z'),('alice',CURRENT_DATE-1,17,'2026-01-01T03:04:05Z'),('bob',CURRENT_DATE,4,'2026-01-02T04:04:05Z')");
  const before=await db.query('SELECT * FROM dis_council_usage ORDER BY subject_id,usage_day');
  await asActor('alice',async()=>{
   assert.equal((await verifyExecutionSchemaAsApplication(q,current)).privateCouncilQuotaReady,true);
  });
  assert.deepEqual((await db.query('SELECT * FROM dis_council_usage ORDER BY subject_id,usage_day')).rows,before.rows,'read-only readiness must neither read by subject nor consume quota');
  assert.deepEqual((await asActor('alice',()=>db.query(reservation,['alice']))).rows,[{calls:20}]);
  for(let n=0;n<3;n++)assert.deepEqual((await asActor('alice',()=>db.query(reservation,['alice']))).rows,[]);
  assert.deepEqual((await asActor('bob',()=>db.query(reservation,['bob']))).rows,[{calls:5}]);
  assert.equal((await db.query<{calls:number}>("SELECT calls FROM dis_council_usage WHERE subject_id='alice' AND usage_day=CURRENT_DATE-1")).rows[0].calls,17);
  assert.deepEqual((await asActor('alice',()=>db.query('SELECT DISTINCT subject_id FROM dis_council_usage'))).rows,[{subject_id:'alice'}]);
  assert.deepEqual((await asActor('',()=>db.query('SELECT * FROM dis_council_usage'))).rows,[]);
  await assert.rejects(asActor('alice',()=>db.query(reservation,['bob'])),/row-level security/);
  await assert.rejects(asActor('',()=>db.query(reservation,['alice'])),/row-level security/);
  await assert.rejects(asActor('alice',()=>db.query("INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES('alice',CURRENT_DATE+1,-1)")),/check constraint/);
  await assert.rejects(asActor('alice',()=>db.query('DELETE FROM dis_council_usage')),/permission denied/);
  await assert.rejects(asActor('alice',()=>db.query('TRUNCATE dis_council_usage')),/permission denied/);
  await assert.rejects(verifyExecutionSchemaAsApplication(q,current),/RESTRICTED_APPLICATION_CONNECTION_REQUIRED/);
 }finally{await db.close();}
});

test('the exact four-migration receipt upgrades without resetting retained usage or granting a new daily allowance',async()=>{
 const {db,q,asActor}=await fixture();
 try{
  const previous=executionSchemaBundle(undefined,true,true,false),current=executionSchemaBundle();
  assert.equal(previous.sha256,'c8a11ef3042fb47ffa90a1ab38e421ab69675be38d76fe4f74d6f128fcc40f92');
  await applyExecutionSchema(q,previous,previous.sha256,source);
  const priorReceipt=(await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[previous.sha256])).rows;
  assert.equal((await asActor('alice',()=>verifyExecutionSchemaAsApplication(q,previous))).privateCouncilQuotaReady,false);
  // Current release names its missing workstream before checking the bundle receipt.
  await assert.rejects(asActor('alice',()=>verifyExecutionSchemaAsApplication(q,current)),/CONTRIBUTION_SCHEMA_TABLE_MISSING/);
  // This is the untracked legacy contract used by the prior route tests. Its
  // compatible rows survive stronger null/check/role metadata without coercion.
  await db.exec(`CREATE TABLE dis_council_usage(subject_id text,usage_day date,calls int,last_called timestamptz DEFAULT now(),PRIMARY KEY(subject_id,usage_day));
   ALTER TABLE dis_council_usage ENABLE ROW LEVEL SECURITY;ALTER TABLE dis_council_usage FORCE ROW LEVEL SECURITY;
   CREATE POLICY legacy_subject_usage ON dis_council_usage USING(subject_id=current_setting('dis.subject_id',true)) WITH CHECK(subject_id=current_setting('dis.subject_id',true));
   GRANT SELECT,INSERT,UPDATE ON dis_council_usage TO dis_app_safe;
   INSERT INTO dis_council_usage VALUES('alice',CURRENT_DATE,20,'2026-01-02T03:04:05Z'),('alice',CURRENT_DATE-1,24,'2026-01-01T03:04:05Z'),('bob',CURRENT_DATE,7,'2026-01-02T04:04:05Z');`);
  const before=(await db.query('SELECT * FROM dis_council_usage ORDER BY subject_id,usage_day')).rows;
  const first=await applyExecutionSchema(q,current,current.sha256,source);assert.equal(first.applied,true);assert.equal(first.privateCouncilQuotaReady,true);
  assert.deepEqual((await db.query('SELECT * FROM dis_council_usage ORDER BY subject_id,usage_day')).rows,before);
  assert.deepEqual((await db.query('SELECT * FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[previous.sha256])).rows,priorReceipt);
  assert.equal((await applyExecutionSchema(q,current,current.sha256,source)).applied,false);
  assert.deepEqual((await db.query('SELECT * FROM dis_council_usage ORDER BY subject_id,usage_day')).rows,before);
  assert.equal((await asActor('alice',()=>verifyExecutionSchemaAsApplication(q,current))).privateCouncilQuotaReady,true);
  assert.deepEqual((await asActor('alice',()=>db.query(reservation,['alice']))).rows,[]);
  assert.deepEqual((await asActor('bob',()=>db.query(reservation,['bob']))).rows,[{calls:8}]);
  assert.deepEqual((await db.query("SELECT roles FROM pg_policies WHERE tablename='dis_council_usage'")).rows,[{roles:['dis_app_safe']}]);
 }finally{await db.close();}
});

test('incompatible retained usage fails atomically without coercion, record loss, or a new migration receipt',async t=>{
 for(const scenario of [
  {name:'missing historical count',column:'calls integer',value:'NULL',error:/null values/},
  {name:'negative historical count',column:'calls integer',value:'-2',error:/check constraint/},
  {name:'unreviewed count type',column:'calls text',value:"'19'",error:/RETAINED_COUNCIL_USAGE_SCHEMA_REQUIRES_REVIEW/},
  {name:'unreviewed broad policy',column:'calls integer',value:'19',policy:'CREATE POLICY unexpected_all ON dis_council_usage USING(true) WITH CHECK(true)',error:/RETAINED_COUNCIL_USAGE_POLICY_REQUIRES_REVIEW/},
 ])await t.test(scenario.name,async()=>{
  const {db,q}=await fixture();
  try{
   const previous=executionSchemaBundle(undefined,true,true,false),current=executionSchemaBundle();
   await applyExecutionSchema(q,previous,previous.sha256,source);
   await db.exec(`CREATE TABLE dis_council_usage(subject_id text,usage_day date,${scenario.column},last_called timestamptz DEFAULT now(),PRIMARY KEY(subject_id,usage_day));
    INSERT INTO dis_council_usage VALUES('alice',CURRENT_DATE,${scenario.value},'2026-01-02T03:04:05Z');${scenario.policy||''}`);
   const rows=(await db.query('SELECT * FROM dis_council_usage')).rows;
   const schema=(await db.query("SELECT attname,attnotnull FROM pg_attribute WHERE attrelid='dis_council_usage'::regclass AND attnum>0 ORDER BY attnum")).rows;
   await assert.rejects(applyExecutionSchema(q,current,current.sha256,source),scenario.error);
   assert.deepEqual((await db.query('SELECT * FROM dis_council_usage')).rows,rows);
   assert.deepEqual((await db.query("SELECT attname,attnotnull FROM pg_attribute WHERE attrelid='dis_council_usage'::regclass AND attnum>0 ORDER BY attnum")).rows,schema);
   assert.equal((await db.query('SELECT bundle_sha256 FROM dis_execution_schema_migrations WHERE bundle_sha256=$1',[current.sha256])).rows.length,0);
  }finally{await db.close();}
 });
});

test('read-only release verification detects private quota schema, authority and behavioral drift',async t=>{
 const {db,q}=await fixture();
 try{
  const current=executionSchemaBundle();await applyExecutionSchema(q,current,current.sha256,source);
  for(const scenario of [
   {name:'missing table',sql:'DROP TABLE dis_council_usage',error:/COUNCIL_USAGE_TABLE_REQUIRED/},
   {name:'disabled row isolation',sql:'ALTER TABLE dis_council_usage DISABLE ROW LEVEL SECURITY',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'unforced row isolation',sql:'ALTER TABLE dis_council_usage NO FORCE ROW LEVEL SECURITY',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'application owns its quota',sql:'ALTER TABLE dis_council_usage OWNER TO dis_app_safe',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'application can delete history',sql:'GRANT DELETE ON dis_council_usage TO dis_app_safe',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'public table access',sql:'GRANT SELECT ON dis_council_usage TO PUBLIC',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'application can delegate access',sql:'GRANT SELECT ON dis_council_usage TO dis_app_safe WITH GRANT OPTION',error:/COUNCIL_USAGE_ACCESS_POLICY_MISMATCH/},
   {name:'missing count',sql:'ALTER TABLE dis_council_usage ALTER COLUMN calls DROP NOT NULL',error:/COUNCIL_USAGE_COLUMN_CONTRACT_MISMATCH/},
   {name:'changed count default',sql:'ALTER TABLE dis_council_usage ALTER COLUMN calls SET DEFAULT 12',error:/COUNCIL_USAGE_COLUMN_CONTRACT_MISMATCH/},
   {name:'wrong daily conflict key',sql:'ALTER TABLE dis_council_usage DROP CONSTRAINT dis_council_usage_pkey;ALTER TABLE dis_council_usage ADD PRIMARY KEY(subject_id)',error:/COUNCIL_USAGE_CONSTRAINT_MISMATCH/},
   {name:'weakened nonnegative check',sql:'ALTER TABLE dis_council_usage DROP CONSTRAINT dis_council_usage_calls_nonnegative;ALTER TABLE dis_council_usage ADD CONSTRAINT dis_council_usage_calls_nonnegative CHECK(calls>=-1)',error:/COUNCIL_USAGE_CONSTRAINT_MISMATCH/},
   {name:'cross-subject policy',sql:'ALTER POLICY dis_council_usage_owner ON dis_council_usage USING(true) WITH CHECK(true)',error:/COUNCIL_USAGE_ROW_POLICY_MISMATCH/},
   {name:'quota can be bypassed by a trigger',sql:`CREATE FUNCTION synthetic_quota_reset() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN NEW.calls:=0;RETURN NEW;END$$;CREATE TRIGGER synthetic_reset BEFORE INSERT OR UPDATE ON dis_council_usage FOR EACH ROW EXECUTE FUNCTION synthetic_quota_reset()`,error:/COUNCIL_USAGE_UNREVIEWED_BEHAVIOR/},
   {name:'unreviewed extra uniqueness',sql:'CREATE UNIQUE INDEX synthetic_other_key ON dis_council_usage(subject_id)',error:/COUNCIL_USAGE_UNREVIEWED_BEHAVIOR/},
  ])await t.test(scenario.name,async()=>{
   await db.exec('BEGIN');
   try{await db.exec(scenario.sql);await db.exec('SET LOCAL ROLE dis_app_safe');await assert.rejects(verifyExecutionSchemaAsApplication(q,current),scenario.error);}
   finally{await db.exec('ROLLBACK');}
  });
 }finally{await db.close();}
});
