import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {pendingFollowUps} from '../lib/organizations/follow-ups';
import {actOnOrganization,digest,getRecord,recordHistory,storeEvidence,taskEvidenceStatus} from '../lib/organizations/service';

/** Executes the actual service and PostgreSQL policies/triggers. All people,
 * delegations, work and outcomes below are synthetic test fixtures. */
test('accountable tasks bind accepted work, current evidence, independent review and persisted history',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'dis-task-accountability-'));
 let db=new PGlite(directory);await db.waitReady;
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');
  await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  await db.exec(readFileSync('db/008_federation_accountability.sql','utf8'));
  async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{
   await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
   try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db as Queryable);await db.exec('COMMIT');return result;}
   catch(error){await db.exec('ROLLBACK');throw error;}
  }
  const act=(actor:string,input:any)=>as(actor,q=>actOnOrganization(q,actor,input));
  const org:any=await act('owner',{action:'create',name:'Synthetic accountable-work study',displayName:'Owner fixture'});
  const outside:any=await act('outsider',{action:'create',name:'Separate synthetic organization',displayName:'Outsider fixture'});
  for(const actor of ['worker','reviewer']){
   await act(actor,{action:'request-membership',organizationId:org.id,displayName:actor,note:'Synthetic membership request'});
   await act('owner',{action:'admit-member',organizationId:org.id,subject:actor,role:'contributor'});
  }
  const evidence=async(label:string,organizationId=org.id,actor='owner'):Promise<any>=>as(actor,q=>storeEvidence(q,organizationId,actor,{query:label,fixtureClassification:'SYNTHETIC_NOT_OBSERVED_EFFECT',records:[{id:label,title:label,summary:'Synthetic capacity and follow-up evidence; no actual public benefit is established.'}]}));
  const source=await evidence('SYNTHETIC_SOURCE');
  const deliveredSource=await evidence('SYNTHETIC_DELIVERY');
  const reviewSource=await evidence('SYNTHETIC_INDEPENDENT_REVIEW');
  const reference=(row:any)=>({recordId:row.id,version:row.version,digest:row.digest});
  const reviseSource=async(row:any):Promise<any>=>{
   const body={...row.body,correction:'Synthetic source revision; historical evidence is retained.'};
   return (await as('owner',q=>q.query('UPDATE dis_organization_records SET body=$1::jsonb,digest=$2,version=version+1,last_editor=$3 WHERE id=$4 RETURNING *',[JSON.stringify(body),digest(body),'owner',row.id]))).rows[0];
  };
  const agreement=(overrides:any={})=>({action:'save-task',organizationId:org.id,title:'Verify accessible follow-up capacity',assignee:'worker',status:'planned',setting:'Synthetic community clinic',method:'Measure baseline access and compare the prespecified follow-up process.',resources:'Two synthetic navigator sessions; no real commitment.',successMeasure:'Completed appropriate follow-up with denominator and burden',baseline:'UNKNOWN',target:'Prespecified pilot target pending baseline review',dueDate:'2027-01-15',maintenanceOwner:'owner',rootCause:'Unmeasured referral capacity',correctiveAction:'Reconcile available slots and access barriers',validationPlan:'Compare source-bound capacity records and participant burden',dependencies:[],sourceIds:[source.id],...overrides});
  const change=(row:any,overrides:any={})=>agreement({...row.body,id:row.id,version:row.version,title:row.title,...overrides});
  const transition=(actor:string,row:any,action:string,extra:any={})=>act(actor,{action,organizationId:org.id,id:row.id,version:row.version,...extra});
  let task:any=await act('owner',agreement());

  const queue=()=>as('worker',q=>pendingFollowUps(q,org.id));
  assert.equal((await queue())[0].reason,'Confirm acceptance');
  assert.deepEqual(await as('outsider',q=>pendingFollowUps(q,org.id)),[]);
  const blocked:any=await act('owner',agreement({status:'blocked',dueDate:'2000-01-01'}));
  assert.equal((await queue())[0].id,blocked.id);
  assert.equal((await queue())[0].reason,'Resolve the reported barrier');
  await t.test('assignment is not acceptance; forged client receipts cannot grant status',async()=>{
   assert.equal(task.body.accountability.acceptance,null);
   await assert.rejects(transition('owner',task,'accept-task'),/assigned member/);
   await assert.rejects(transition('outsider',task,'accept-task'),/not available/);
   const forged={acceptance:{actor:'worker',contractSha256:'a'.repeat(64)},delivery:{actor:'worker'},outcomeReview:{classification:'SUPPORTED'}};
   const ignored:any=await act('owner',agreement({title:'Synthetic forgery probe',accountability:forged}));
   assert.deepEqual(ignored.body.accountability,{acceptance:null,delivery:null,outcomeReview:null});
   await assert.rejects(act('owner',agreement({title:'Forged active status',status:'active',accountability:forged})),/must accept/);
   await assert.rejects(act('owner',agreement({title:'Forged complete status',status:'complete',accountability:forged})),/Report delivery/);
   task=await transition('worker',task,'accept-task');
   assert.equal(task.body.status,'active');
   assert.equal(task.body.accountability.acceptance.actor,'worker');
   assert.equal(task.body.accountability.acceptance.recordVersion,1);
   assert.match(task.body.accountability.acceptance.at,/^\d{4}-/);
   await assert.rejects(transition('worker',task,'accept-task'),/already accepted/);
  });

  await t.test('delivery rejects absent, forged, stale, private and cross-tenant evidence',async()=>{
   const before=task.version;
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Synthetic completion',evidence:[]}),/1–30/);
   for(const invalid of [{...reference(deliveredSource),version:999},{...reference(deliveredSource),digest:'b'.repeat(64)}]){
    await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Synthetic completion',evidence:[invalid]}),/unavailable or changed/);
   }
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Forged passage cannot be treated as verified evidence',evidence:[{...reference(deliveredSource),passage:{startOffset:0,endOffset:8,sha256:'b'.repeat(64)}}]}),/passage|whole/i);
   const foreign=await evidence('SYNTHETIC_FOREIGN',outside.id,'outsider');
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Synthetic completion',evidence:[reference(foreign)]}),/unavailable/);
   const privateRecord:any=await act('owner',{action:'save-capability',organizationId:org.id,title:'Private fixture',description:'Private, not shared task evidence',expertise:[],availability:'Unknown'});
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Synthetic completion',evidence:[reference(privateRecord)]}),/unavailable/);
   assert.equal((await as('worker',q=>getRecord(q,org.id,task.id))).version,before);
   task=await transition('worker',task,'report-task-delivery',{statement:'Synthetic fixture reports completed reconciliation; no observed beneficiary effect.',evidence:[reference(deliveredSource)]});
   assert.equal((await queue()).find(r=>r.id===task.id)?.reason,'Request independent outcome review');
   assert.equal(task.body.status,'complete');
   assert.equal(task.body.accountability.delivery.actor,'worker');
   assert.deepEqual(task.body.accountability.delivery.evidence,[reference(deliveredSource)]);
   assert.equal(task.body.accountability.outcomeReview,null);
   const current=await as('worker',q=>taskEvidenceStatus(q,org.id,task));
   assert.equal(current.agreement,'EXACT_CURRENT_REFERENCES');
   assert.equal(current.delivery,'EXACT_CURRENT_REFERENCES');
   assert.equal(current.outcomeReview,'NOT_RECORDED');
  });

  await t.test('technical administration cannot self-delegate an independent outcome review',async()=>{
   const review={statement:'Synthetic review is inconclusive about beneficiary benefit.',evidence:[reference(reviewSource)],classification:'INCONCLUSIVE',authorityReference:'CLIENT_FORGED_AUTHORITY'};
   await assert.rejects(transition('owner',task,'review-task-outcome',review),/verified delegation/);
   await assert.rejects(transition('reviewer',task,'review-task-outcome',review),/verified delegation/);
   await assert.rejects(as('owner',q=>q.query("INSERT INTO dis_organization_authority(organization_id,subject_id,scope,authority_reference,verified_by,verified_at) VALUES($1,'owner','verify_outcome','FORGED','owner',now())",[org.id])));
   // Fixture owner represents a separately verified delegation; not a live qualification.
   for(const actor of ['worker','reviewer'])await db.query("INSERT INTO dis_organization_authority(organization_id,subject_id,scope,authority_reference,verified_by,verified_at) VALUES($1,$2,'verify_outcome','SYNTHETIC externally verified delegation','synthetic-authority-fixture',now())",[org.id,actor]);
   await assert.rejects(transition('worker',task,'review-task-outcome',review),/independent/);
   task=await transition('reviewer',task,'review-task-outcome',review);
   assert.equal(task.body.accountability.outcomeReview.actor,'reviewer');
   assert.equal(task.body.accountability.outcomeReview.classification,'INCONCLUSIVE');
   assert.equal(task.body.accountability.outcomeReview.authorityReference,'SYNTHETIC externally verified delegation');
   assert.deepEqual(task.body.accountability.outcomeReview.evidence,[reference(reviewSource)]);
  });

  await t.test('outcome review cannot inherit a delivery whose cited evidence changed',async()=>{
   const cited=await evidence('SYNTHETIC_REVIEWED_DELIVERY');
   let candidate:any=await act('owner',agreement({title:'Synthetic evidence freshness review'}));
   candidate=await transition('worker',candidate,'accept-task');
   candidate=await transition('worker',candidate,'report-task-delivery',{statement:'Synthetic delivery bound to its evidence version',evidence:[reference(cited)]});
   await reviseSource(cited);
   await assert.rejects(transition('reviewer',candidate,'review-task-outcome',{statement:'Review must inspect changed delivery evidence first',evidence:[reference(reviewSource)],classification:'INCONCLUSIVE'}),/unavailable or changed/);
   const retained:any=await as('worker',q=>getRecord(q,org.id,candidate.id));
   assert.equal(retained.version,candidate.version);assert.equal(retained.body.accountability.outcomeReview,null);
   assert.deepEqual(retained.body.accountability.delivery.evidence,[reference(cited)]);
   const freshness=await as('worker',q=>taskEvidenceStatus(q,org.id,retained));
   assert.equal(freshness.agreement,'EXACT_CURRENT_REFERENCES');
   assert.equal(freshness.delivery,'CHANGED_OR_UNAVAILABLE');
   assert.equal(freshness.outcomeReview,'NOT_RECORDED');
  });

  await t.test('changed work invalidates receipts while exact prior versions remain readable',async()=>{
   const reviewedVersion=task.version;
   await assert.rejects(act('owner',change(task,{method:'Changed delivery method',status:'complete'})),/Report delivery/);
   task=await act('owner',change(task,{method:'Changed method: measure baseline at the updated site.',status:'planned'}));
   assert.equal(task.body.accountability.acceptance,null);assert.equal(task.body.accountability.delivery,null);assert.equal(task.body.accountability.outcomeReview,null);
   assert.match(task.body.accountability.invalidationReason,/agreement changed/);
   const historic:any=await as('reviewer',q=>recordHistory(q,org.id,task.id,reviewedVersion));
   assert.equal(historic.body.accountability.outcomeReview.classification,'INCONCLUSIVE');
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Old acceptance cannot be reused',evidence:[reference(deliveredSource)]}),/Current acceptance/);
   task=await transition('worker',task,'accept-task');
  });

  await t.test('a source revision invalidates the accepted evidence binding until inspected again',async()=>{
   const updatedBody={...source.body,correction:'Synthetic evidence revision; original remains in version history.'};
   // Authorized source-owner change through the real PostgreSQL policies and version trigger.
   const updated:any=(await as('owner',q=>q.query('UPDATE dis_organization_records SET body=$1::jsonb,digest=$2,version=version+1,last_editor=$3 WHERE id=$4 RETURNING *',[JSON.stringify(updatedBody),digest(updatedBody),'owner',source.id]))).rows[0];
   assert.equal(updated.version,source.version+1);
   assert.equal((await as('worker',q=>taskEvidenceStatus(q,org.id,task))).agreement,'CHANGED_OR_UNAVAILABLE');
   await assert.rejects(transition('worker',task,'report-task-delivery',{statement:'Synthetic report against stale premise',evidence:[reference(deliveredSource)]}),/unavailable or changed/);
   task=await act('owner',change(task,{status:'planned',sourceIds:[source.id]}));
   assert.deepEqual(task.body.sourceReferences,[reference(updated)]);
   assert.equal(task.body.accountability.acceptance,null);
   assert.equal((await as('worker',q=>taskEvidenceStatus(q,org.id,task))).agreement,'EXACT_CURRENT_REFERENCES');
   task=await transition('worker',task,'accept-task');
   task=await transition('worker',task,'report-task-delivery',{statement:'Synthetic report after current-source review',evidence:[reference(deliveredSource)]});
  });

  await t.test('dependency cycles fail and delivery waits for the actual predecessor receipt',async()=>{
   const prerequisiteSource=await evidence('SYNTHETIC_PREREQUISITE_PREMISE');
   const prerequisiteDelivery=await evidence('SYNTHETIC_PREREQUISITE_DELIVERY');
   let prerequisite:any=await act('owner',agreement({title:'Synthetic prerequisite',sourceIds:[prerequisiteSource.id]}));
   let dependent:any=await act('owner',agreement({title:'Synthetic dependent task',dependencies:[prerequisite.id]}));
   await assert.rejects(act('owner',change(prerequisite,{dependencies:[dependent.id]})),/cycle/);
   await assert.rejects(act('owner',change(prerequisite,{dependencies:[prerequisite.id]})),/itself/);
   dependent=await transition('worker',dependent,'accept-task');
   const delivery={statement:'Synthetic dependency-controlled delivery',evidence:[reference(deliveredSource)]};
   await assert.rejects(transition('worker',dependent,'report-task-delivery',delivery),/dependency.*current delivery/);
   prerequisite=await transition('worker',prerequisite,'accept-task');
   prerequisite=await transition('worker',prerequisite,'report-task-delivery',{...delivery,evidence:[reference(prerequisiteDelivery)]});
   // The dependent's own sources remain current; only the prerequisite changes.
   await reviseSource(prerequisiteSource);
   await assert.rejects(transition('worker',dependent,'report-task-delivery',delivery),/unavailable or changed/);
   prerequisite=await act('owner',change(prerequisite,{status:'planned'}));
   prerequisite=await transition('worker',prerequisite,'accept-task');
   prerequisite=await transition('worker',prerequisite,'report-task-delivery',{...delivery,evidence:[reference(prerequisiteDelivery)]});
   dependent=await transition('worker',dependent,'report-task-delivery',delivery);
   assert.equal(dependent.body.accountability.delivery.actor,'worker');
   const currentPrerequisiteDelivery=await reviseSource(prerequisiteDelivery);
   await assert.rejects(transition('worker',dependent,'report-task-delivery',delivery),/unavailable or changed/);
   prerequisite=await transition('worker',prerequisite,'report-task-delivery',{...delivery,evidence:[reference(currentPrerequisiteDelivery)]});
   prerequisite=await act('owner',change(prerequisite,{status:'planned',resources:'Changed prerequisite resources'}));
   await assert.rejects(transition('worker',dependent,'report-task-delivery',delivery),/dependency.*current delivery/);
  });

  await t.test('receipts, version history and tenant protections survive restart',async()=>{
   const finalVersion=task.version,finalDelivery=task.body.accountability.delivery;
   await db.close();db=new PGlite(directory);await db.waitReady;
   const retained:any=await as('worker',q=>getRecord(q,org.id,task.id));
   assert.equal(retained.version,finalVersion);assert.deepEqual(retained.body.accountability.delivery,finalDelivery);
   const history:any=await as('reviewer',q=>recordHistory(q,org.id,task.id));
   assert.ok(history.length>=7);
   await assert.rejects(as('outsider',q=>getRecord(q,org.id,task.id)),/unavailable/);
   assert.equal((await as('outsider',q=>q.query('SELECT * FROM dis_organization_versions WHERE record_id=$1',[task.id]))).rows.length,0);
  });
 }finally{await db.close();rmSync(directory,{recursive:true,force:true});}
});
