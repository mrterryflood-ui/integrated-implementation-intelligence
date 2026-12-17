import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,organizationSnapshot} from '../lib/organizations/service';
test('access review enforces identity, independent approval, scoped permissions and rollback',async()=>{
 const db=new PGlite();await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
 async function as<T>(actor:string,fn:(q:Queryable)=>Promise<T>):Promise<T>{await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await fn(db as Queryable);await db.exec('COMMIT');return result}catch(e){await db.exec('ROLLBACK');throw e;}}
 try{
  const owner=await as('admin',q=>actOnOrganization(q,'admin',{action:'create',name:'Test',displayName:'Reviewer'}));
  const org=owner.id;
  const identity=(id:string,ok=true)=>({id,primaryEmailAddressId:'a',emailAddresses:[{id:'a',emailAddress:'applicant@example.org',verification:{status:ok?'verified':'unverified'}}]});
  const input={organizationId:org,action:'admit-member',subject:'applicant',expectedEmail:'applicant@example.org',method:'directory',reference:'HR-2849',confirmed:true,role:'viewer'};
  const run=(changes:Record<string,unknown>={},actor='admin',user=identity('applicant'))=>as(actor,q=>reviewAccess(q,actor,{...input,...changes},async()=>user));
  await assert.rejects(run(),/Pending/);
  await as('applicant',q=>actOnOrganization(q,'applicant',{action:'request-membership',organizationId:org,displayName:'CEO',role:'admin'}));
  await assert.rejects(run({},'applicant'));
  await assert.rejects(run({subject:'admin'}),/yourself/);
  await assert.rejects(run({role:'admin'}),/permitted/);
  await assert.rejects(run({confirmed:false}),/Independently/);
  await assert.rejects(run({expectedEmail:'forged@example.org'}),/match/);
  await assert.rejects(run({},'admin',identity('other')),/match/);
  await assert.rejects(run({},'admin',identity('applicant',false)),/match/);
  await assert.rejects(run({action:'preapprove-email'}),/review/);
  const other=await as('other',q=>actOnOrganization(q,'other',{action:'create',name:'Other',displayName:'Other admin'}));
  await assert.rejects(run({},'other'));
  await assert.rejects(run({organizationId:other.id},'other'),/Pending/);
  await assert.rejects(as('applicant',q=>organizationSnapshot(q,org,'applicant')));
  await assert.rejects(as('admin',async q=>{await reviewAccess(q,'admin',input,async()=>identity('applicant'));throw Error('rollback');}),/rollback/);
  await assert.rejects(as('applicant',q=>organizationSnapshot(q,org,'applicant')));
  assert.equal((await run()).decisionAuthorityGranted,false);
  await assert.rejects(run(),/Pending/);
  await assert.rejects(as('applicant',q=>actOnOrganization(q,'applicant',{action:'save-capability',organizationId:org,title:'Admin'})),/Read-only/);
  const change={action:'change-member-role',previousRole:'viewer',role:'facilitator'};
  await run(change);
  await assert.rejects(run({...change,role:'contributor'}),/changed/);
  await assert.rejects(run({action:'admit-member',subject:'other'},'applicant'),/administrator/);
  const snapshot=await as('applicant',q=>organizationSnapshot(q,org,'applicant'));
  assert.equal(snapshot.me.role,'facilitator');assert.equal(snapshot.authority.length,0);
  assert.equal(snapshot.records.some((x:any)=>x.title==='Workspace access review'),false);
  await run({action:'revoke-member'});
  await assert.rejects(as('applicant',q=>organizationSnapshot(q,org,'applicant')));
  await as('second',q=>actOnOrganization(q,'second',{action:'request-membership',organizationId:org,displayName:'Second'}));
  await run({action:'decline-member',subject:'second'});
  await assert.rejects(run({subject:'second'}),/Pending/);
  const history=await as('admin',q=>q.query("SELECT body FROM dis_organization_records WHERE kind='evidence'"));
  assert.equal(history.rows.length,4);assert.ok(!JSON.stringify(history.rows).includes('@example.org'));
 }finally{await db.close();}
});
import {reviewAccess} from '../lib/organizations/access-review';
test('canonical organization route applies review before the existing handler',async()=>{
 const config=await import('../next.config.mjs');
 const routes=await config.default.rewrites();
 assert.ok(routes.beforeFiles.some((x:any)=>x.source==='/api/organizations'&&x.destination==='/api/organizations/reviewed'));
});
