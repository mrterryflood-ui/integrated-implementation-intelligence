import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,getRecord,recordHistory,organizationSnapshot,storeCouncilReceipt,OrganizationError} from '../lib/organizations/service';
import {organizationCouncilContext} from '../lib/organizations/council';
import {normalizeReport,PLANNING_SECTIONS} from '../lib/planning-contract';

const unavailable=(error:unknown)=>error instanceof OrganizationError&&error.status===404&&/^(Record|Revision) unavailable$/.test(error.message);
const report=(title:string)=>normalizeReport({schemaVersion:'dis.planning.report.v1',title,sections:Object.fromEntries(PLANNING_SECTIONS.map(([key])=>[key,key==='question'?'How should this synthetic team compare service coordination options?':key==='recommendation'?'Inspect the source and agree who should decide.':'UNKNOWN']))});
const result={state:'PRELIMINARY_DELIBERATION',release:{state:'DRAFT_REVIEW_REQUIRED',independentlyVerified:false},modelProvenance:{multiModelVerified:true,independentSystemsVerified:false},deliberation:{synthesis:'SYNTHETIC_DERIVED_ADVICE: inspect competing explanations; no benefit is established.'}};

test('completed derived receipts enforce current ancestry and consent on real RLS reads, history and lists without deleting audit records',async t=>{
 const db=new PGlite(),originalFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('Network is forbidden in this synthetic read-authorization test.');};
 try{
  await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  async function as<T>(actor:string,work:(query:Queryable)=>Promise<T>):Promise<T>{
   await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
   try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const value=await work(db as Queryable);await db.exec('COMMIT');return value;}
   catch(error){await db.exec('ROLLBACK');throw error;}
  }
  const act=(actor:string,input:any)=>as(actor,q=>actOnOrganization(q,actor,input));
  const org:any=await act('alice',{action:'create',name:'Synthetic receipt-read test',displayName:'Alice'});
  for(const subject of ['bob','viewer']){
   await act(subject,{action:'request-membership',organizationId:org.id,displayName:subject,note:'Synthetic fixture'});
   await act('alice',{action:'admit-member',organizationId:org.id,subject,role:subject==='viewer'?'viewer':'contributor'});
  }
  async function fixture(marker:string){
   const draft:any=await act('bob',{action:'save-draft',organizationId:org.id,report:report(marker)});
   const source:any=await act('bob',{action:'submit',organizationId:org.id,id:draft.id,version:draft.version});
   const target:any=await act('alice',{action:'reconcile',organizationId:org.id,selected:[{id:source.id,version:source.version}],title:marker+' proposal'});
   for(const row of [source,target])for(const subject of new Set<string>([row.owner_subject,...(row.body.contributors||[])]))await act(subject,{action:'consent',organizationId:org.id,id:row.id,version:row.version,allowed:true});
   const context=await as('alice',q=>organizationCouncilContext(q,'alice',org.id,target.id,target.version));
   const body={targetId:target.id,targetVersion:target.version,targetDigest:target.digest,targetTitle:marker,request:context.payload,sourceManifest:context.sourceManifest,result,stale:false,approvalGranted:false};
   const receipt:any=await as('alice',q=>storeCouncilReceipt(q,org.id,'alice',body));
   return{draft,source,target,body,receipt};
  }
  async function deniedEverywhere(receipt:any,marker:string){
   for(const actor of ['alice','bob','viewer']){
    await assert.rejects(as(actor,q=>getRecord(q,org.id,receipt.id)),unavailable);
    await assert.rejects(as(actor,q=>recordHistory(q,org.id,receipt.id)),unavailable);
    await assert.rejects(as(actor,q=>recordHistory(q,org.id,receipt.id,1)),unavailable);
    const listed=await as(actor,q=>organizationSnapshot(q,org.id,actor,{kind:'council',q:marker}));
    assert.equal(listed.records.length,0);
    assert.ok(!JSON.stringify(listed).includes(marker));
   }
   // Privileged fixture inspection proves immutability and retention; it is not
   // an application read or a permission given to ordinary organization members.
   const retained=(await db.query('SELECT body,digest FROM dis_organization_records WHERE id=$1',[receipt.id])).rows[0] as any;
   assert.equal(retained.digest,receipt.digest);assert.deepEqual(retained.body,receipt.body);
   assert.ok((await db.query('SELECT version FROM dis_organization_versions WHERE record_id=$1',[receipt.id])).rows.length>0);
  }

  const positive=await fixture('POSITIVE_READ');
  await t.test('valid shared Council reads and exact history work for contributors and viewers; non-Council privacy is unchanged',async()=>{
   for(const actor of ['alice','bob','viewer']){
    assert.equal((await as(actor,q=>getRecord(q,org.id,positive.receipt.id))).digest,positive.receipt.digest);
    assert.equal((await as(actor,q=>recordHistory(q,org.id,positive.receipt.id,1))).body.result.deliberation.synthesis,result.deliberation.synthesis);
    assert.equal((await as(actor,q=>recordHistory(q,org.id,positive.receipt.id))).length,1);
    assert.equal((await as(actor,q=>organizationSnapshot(q,org.id,actor,{kind:'council',q:'POSITIVE_READ'}))).records[0].id,positive.receipt.id);
   }
   assert.equal((await as('alice',q=>getRecord(q,org.id.toUpperCase(),positive.receipt.id))).id,positive.receipt.id);
   await assert.rejects(as('outside',q=>getRecord(q,org.id,positive.receipt.id)),unavailable);
   assert.equal((await as('bob',q=>getRecord(q,org.id,positive.draft.id))).kind,'draft');
   await assert.rejects(as('alice',q=>getRecord(q,org.id,positive.draft.id)),unavailable);
   assert.equal((await as('viewer',q=>getRecord(q,org.id,positive.source.id))).kind,'submission');
  });

  await t.test('revoked contributor consent hides derived text and titles; renewed exact-version consent can restore access',async()=>{
   const f=await fixture('CONSENT_REVOKED');
   await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:false});
   await deniedEverywhere(f.receipt,'CONSENT_REVOKED');
   await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:true});
   assert.equal((await as('viewer',q=>getRecord(q,org.id,f.receipt.id))).digest,f.receipt.digest);
  });

  await t.test('withdrawal blocks the source author too and cannot be bypassed through older Council revisions',async()=>{
   const f=await fixture('WITHDRAWN_SOURCE');
   await as('alice',q=>q.query('UPDATE dis_organization_records SET version=version+1,last_editor=$1 WHERE id=$2',['alice',f.receipt.id]));
   assert.equal((await as('alice',q=>recordHistory(q,org.id,f.receipt.id))).length,2);
   await act('bob',{action:'withdraw',organizationId:org.id,id:f.source.id,version:f.source.version});
   await deniedEverywhere(f.receipt,'WITHDRAWN_SOURCE');
   assert.equal((await db.query('SELECT version FROM dis_organization_versions WHERE record_id=$1',[f.receipt.id])).rows.length,2);
   assert.equal((await as('bob',q=>getRecord(q,org.id,f.source.id))).visibility,'private','the author retains their original private record');
  });

  await t.test('a changed plan version and a mismatched source fingerprint each invalidate derived reads',async()=>{
   const f=await fixture('SOURCE_CHANGED');
   const changed:any=await act('alice',{action:'save-proposal',organizationId:org.id,id:f.target.id,version:f.target.version,report:report('SOURCE_CHANGED next revision')});
   for(const subject of ['alice','bob'])await act(subject,{action:'consent',organizationId:org.id,id:changed.id,version:changed.version,allowed:true});
   await deniedEverywhere(f.receipt,'SOURCE_CHANGED');
   const other=await fixture('FINGERPRINT_CHANGED');
   const badBody={...other.body,targetTitle:'FINGERPRINT_MISMATCH',sourceManifest:other.body.sourceManifest.map((ref:any)=>ref.id===other.source.id?{...ref,digest:'0'.repeat(64)}:ref)};
   const bad:any=await as('alice',q=>storeCouncilReceipt(q,org.id,'alice',badBody));
   await deniedEverywhere(bad,'FINGERPRINT_MISMATCH');
  });

  await t.test('legacy prior-advice chains inherit current ancestry checks even when the new manifest omitted that older ancestry',async()=>{
   const previous=await fixture('EARLIER_PRIVATE_ANCESTRY'),current=await fixture('LATER_DERIVED_REVIEW');
   const previousAdvice=[{id:previous.receipt.id,version:previous.receipt.version,digest:previous.receipt.digest,text:result.deliberation.synthesis}];
   const body={...current.body,targetTitle:'LATER_CHAINED_REVIEW',request:{...current.body.request,previousAdvice}};
   const receipt:any=await as('alice',q=>storeCouncilReceipt(q,org.id,'alice',body));
   assert.equal((await as('viewer',q=>getRecord(q,org.id,receipt.id))).id,receipt.id);
   await act('bob',{action:'consent',organizationId:org.id,id:previous.source.id,version:previous.source.version,allowed:false});
   await deniedEverywhere(receipt,'LATER_CHAINED_REVIEW');
   assert.equal((await as('viewer',q=>getRecord(q,org.id,current.receipt.id))).id,current.receipt.id,'unrelated current advice remains readable');
  });

  await t.test('incomplete, invalid-citation, legacy and incomplete-manifest records remain internal audit evidence',async()=>{
   const f=await fixture('RELEASE_GUARD');
   for(const [index,change] of [
    {result:{...result,state:'CITATION_IDS_INVALID'}},
    {result:{...result,state:'INCOMPLETE'}},
    {result:{...result,release:{state:'INCOMPLETE'}}},
    {result:{...result,modelProvenance:{multiModelVerified:false}}},
    {sourceManifest:[]},
    {sourceManifest:f.body.sourceManifest.filter((ref:any)=>ref.id!==f.source.id)}
   ].entries()){
    const marker='UNRELEASED_'+index,body={...f.body,...change,targetTitle:marker};
    const receipt:any=await as('alice',q=>storeCouncilReceipt(q,org.id,'alice',body));
    await deniedEverywhere(receipt,marker);
   }
  });

  await t.test('removing a contributing member blocks every remaining reader; removing a reader still enforces RLS',async()=>{
   const f=await fixture('REMOVED_CONTRIBUTOR');
   await act('alice',{action:'revoke-member',organizationId:org.id,subject:'bob'});
   for(const actor of ['alice','viewer']){
    await assert.rejects(as(actor,q=>getRecord(q,org.id,f.receipt.id)),unavailable);
    assert.equal((await as(actor,q=>organizationSnapshot(q,org.id,actor,{kind:'council',q:'REMOVED_CONTRIBUTOR'}))).records.length,0);
   }
   await assert.rejects(as('bob',q=>getRecord(q,org.id,f.receipt.id)),unavailable);
   await act('alice',{action:'revoke-member',organizationId:org.id,subject:'viewer'});
   await assert.rejects(as('viewer',q=>recordHistory(q,org.id,f.receipt.id,1)),unavailable);
   assert.equal((await as('viewer',q=>q.query('SELECT id FROM dis_organization_records WHERE id=$1',[f.receipt.id]))).rows.length,0);
  });
  assert.equal(calls,0);
 }finally{await db.close();globalThis.fetch=originalFetch;}
});
