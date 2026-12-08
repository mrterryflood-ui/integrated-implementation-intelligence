import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {applyExecutionSchema,executionSchemaBundle,verifyExecutionSchemaAsApplication} from '../scripts/execution-schema';
import {OWNER_SUBJECT,PUBLIC_SUBJECT,addModerator,decide,isOwnerEmail,listApproved,parseSubmission,reviewQueue,submit,VoiceInputError} from '../lib/community-voices';

const ORDER=['000_fresh_bootstrap.sql','001_live_schema_baseline.sql','001a_fresh_runtime_tables.sql','002_document_delete_policy.sql','003_organization_workflow.sql','004_verified_email_invites.sql','005_decisions_connections.sql'];
async function database(){
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,params)=>params?db.query(sql,params):(await db.exec(sql)).at(-1)||{rows:[]}};
 for(const f of ORDER)await db.exec(readFileSync('db/'+f,'utf8'));
 // Production holds the five-file receipt; the six-file release upgrades it additively.
 const prior=executionSchemaBundle(undefined,true,true,true,false),current=executionSchemaBundle();
 await applyExecutionSchema(q,prior,prior.sha256,'a'.repeat(40));
 assert.equal((await applyExecutionSchema(q,current,current.sha256,'b'.repeat(40))).applied,true);
 await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');assert.equal((await verifyExecutionSchemaAsApplication(q,current)).schemaReady,true);await db.exec('COMMIT');
 const as=async<T>(subject:string,work:(q:Queryable)=>Promise<T>)=>{await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[subject]);const r=await work(q);await db.exec('COMMIT');return r;}catch(e){await db.exec('ROLLBACK');throw e;}};
 return{db,as};
}

test('posts wait for review; only the owner or an approved moderator publishes; the public sees only approved posts',async()=>{
 const {db,as}=await database();
 try{
  const post=await as('user_author0000001',q=>submit(q,'user_author0000001',{body:'The ride program got me to every appointment this month.',topic:'Getting help',displayName:'D.',place:'Wichita, KS'}));
  assert.equal(post.status,'PENDING');
  assert.equal((await as(PUBLIC_SUBJECT,q=>listApproved(q))).length,0);
  await assert.rejects(as('user_stranger00001',q=>decide(q,'user_stranger00001',post.id,'APPROVED')),VoiceInputError);
  await assert.rejects(as('user_stranger00001',q=>addModerator(q,'user_stranger00001','Self')));
  await as(OWNER_SUBJECT,q=>addModerator(q,'user_moderator0001','Approved Moderator'));
  assert.equal((await as('user_moderator0001',q=>reviewQueue(q))).length,1);
  await as('user_moderator0001',q=>decide(q,'user_moderator0001',post.id,'APPROVED'));
  const pub=await as(PUBLIC_SUBJECT,q=>listApproved(q));
  assert.equal(pub.length,1);assert.equal(pub[0].body,'The ride program got me to every appointment this month.');
  await assert.rejects(as('user_author0000001',q=>q.query("INSERT INTO dis_community_voices(author_subject,topic,body,status,reviewed_by,reviewed_at) VALUES('user_author0000001','Other','Trying to publish myself directly here.','APPROVED','user_author0000001',now())")));
  await assert.rejects(as('user_author0000001',q=>q.query("INSERT INTO dis_community_voices(author_subject,topic,body) VALUES('user_other00000001','Other','Posting as somebody else is refused.')")));
  await assert.rejects(as(OWNER_SUBJECT,q=>q.query('DELETE FROM dis_community_voices')));
 }finally{await db.close();}
});

test('submission rules and owner identity',()=>{
 assert.throws(()=>parseSubmission({body:'too short',topic:'Other'}),VoiceInputError);
 assert.throws(()=>parseSubmission({body:'My number is 123-45-6789 and I need help now.',topic:'Other'}),VoiceInputError);
 assert.throws(()=>parseSubmission({body:'A long enough story about getting help.',topic:'Not a topic'}),VoiceInputError);
 assert.equal(isOwnerEmail(['Owner@Example.com'],{DIS_COMMUNITY_OWNER_EMAILS:'owner@example.com'}),true);
 assert.equal(isOwnerEmail(['other@example.com'],{DIS_COMMUNITY_OWNER_EMAILS:'owner@example.com'}),false);
 assert.equal(isOwnerEmail(['owner@example.com'],{}),false);
});
