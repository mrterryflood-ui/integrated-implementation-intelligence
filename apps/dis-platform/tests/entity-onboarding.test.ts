import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,organizationSnapshot} from '../lib/organizations/service';
import {createEntityWorkspace,entityWorkspaceProfile} from '../lib/organizations/entity-onboarding-service';
test('guided organization onboarding uses existing real tenant policies, no authority grant or forged profile',async()=>{
 const db=new PGlite();await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
 async function as<T>(actor:string,fn:(q:Queryable)=>Promise<T>):Promise<T>{await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await fn(db as Queryable);await db.exec('COMMIT');return result}catch(e){await db.exec('ROLLBACK');throw e;}}
 try{
  const input={name:'Synthetic Austin organization',displayName:'Test owner',onboarding:{type:'government',echelon:'municipal',jurisdiction:'Austin, Texas',purpose:'Coordinate public services',authorityStatus:'VERIFIED'}};
  await assert.rejects(as('owner',q=>createEntityWorkspace(q,'owner',{...input,onboarding:{...input.onboarding,echelon:'forged'}})),/echelon/);
  const created=await as('owner',q=>createEntityWorkspace(q,'owner',input));
  assert.equal(created.decisionAuthority,'NOT_GRANTED');
  const profile=await as('owner',q=>entityWorkspaceProfile(q,'owner',created.id));
  assert.equal(profile?.echelon,'municipal');assert.equal(profile?.jurisdiction,'Austin, Texas');assert.equal(profile?.authorityStatus,'SELF_DECLARED_UNVERIFIED');
  assert.equal((await as('owner',q=>organizationSnapshot(q,created.id,'owner'))).authority.length,0);
  await assert.rejects(as('outsider',q=>entityWorkspaceProfile(q,'outsider',created.id)));
  await as('member',q=>actOnOrganization(q,'member',{action:'request-membership',organizationId:created.id,displayName:'Member'}));
  await as('owner',q=>actOnOrganization(q,'owner',{action:'admit-member',organizationId:created.id,subject:'member',role:'contributor'}));
  await as('member',q=>actOnOrganization(q,'member',{action:'save-capability',organizationId:created.id,title:'Organization onboarding profile',description:'Forged profile',expertise:['government','federal','Nationwide'],share:true}));
  assert.equal((await as('member',q=>entityWorkspaceProfile(q,'member',created.id)))?.echelon,'municipal');
  await as('owner',q=>actOnOrganization(q,'owner',{action:'revoke-member',organizationId:created.id,subject:'member'}));
  await assert.rejects(as('member',q=>entityWorkspaceProfile(q,'member',created.id)));
 }finally{await db.close();}
});
