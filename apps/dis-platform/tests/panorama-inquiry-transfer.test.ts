import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {actOnOrganization,getRecord,recordHistory,lockOrganization} from '../lib/organizations/service';
import type {Queryable} from '../lib/organizations/database';
import {canonicalInquiryJson,inquiryDigest,validatePanoramaInquiryTransfer,buildPanoramaInquirySnapshot,validatePanoramaInquirySnapshot,panoramaInquiryPlanningReport,MAX_INQUIRY_BYTES,MAX_INQUIRY_PAYLOAD_BYTES,type InquiryTransfer} from '../lib/panorama-inquiry-transfer';

const fixtureBytes=readFileSync(new URL('./fixtures/bsl-panorama-inquiry-v1.json',import.meta.url),'utf8');
const fixture=JSON.parse(fixtureBytes) as InquiryTransfer;
const producerReceipt=JSON.parse(readFileSync(new URL('./fixtures/bsl-panorama-inquiry-v1.receipt.json',import.meta.url),'utf8'));
const status=(code:number)=>(error:unknown)=>Boolean(error)&&typeof error==='object'&&(error as {status?:number}).status===code;
const copy=()=>structuredClone(fixture);
const reverseKeys=(value:unknown):unknown=>Array.isArray(value)?value.map(reverseKeys):value!==null&&typeof value==='object'?Object.fromEntries(Object.entries(value).reverse().map(([k,v])=>[k,reverseKeys(v)])):value;

test('case-equivalent organization UUIDs acquire the same serialization lock',async()=>{
  const id='abcdefab-cdef-4abc-8def-abcdefabcdef';
  const locks:string[]=[];
  const db:Queryable={query:async(sql,params)=>{
    if(sql.includes('pg_advisory_xact_lock')){locks.push(params![0]);return {rows:[]};}
    if(sql.includes('dis_organization_members'))return {rows:[{role:'contributor'}]};
    throw Error('Unexpected query in serialization-lock test');
  }};
  await lockOrganization(db,id,'synthetic-owner');
  await lockOrganization(db,id.toUpperCase(),'synthetic-owner');
  assert.equal(locks.length,2);
  assert.equal(locks[0],locks[1],'One database organization must not have two independent import locks');
});

test('actual pinned BSL exporter output crosses the receiver with complete originals and dependency closure',async()=>{
  // This fixture was produced by the real exporter, not by this receiver or a
  // hand-written lookalike. Producer source stays outside this public repository.
  assert.equal(producerReceipt.producer.revision,'990927afcf6063b5d879a75e1ed7fab702297e4f');
  assert.equal(producerReceipt.runtime.zod,'4.6.7');
  assert.equal(producerReceipt.producer.sources.find((s:{path:string})=>s.path.endsWith('/panorama-transfer.ts')).gitBlob,'0ca0f598549801d9916415d2178e364ad5f97043');
  assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),producerReceipt.fixtureSha256);
  assert.equal(await inquiryDigest(canonicalInquiryJson(fixture)),producerReceipt.bundleSha256);
  const received=await validatePanoramaInquiryTransfer(fixture);
  assert.deepEqual(received,fixture);assert.notEqual(received,fixture);
  assert.deepEqual(received.records.map(r=>r.id),producerReceipt.includedIds);
  assert.equal(received.records.length,13);assert.equal(received.origin.revision,14);
  for(const id of [producerReceipt.expectedHistoricalContext,producerReceipt.expectedCurrentContext,producerReceipt.expectedApproval])assert.ok(received.records.some(r=>r.id===id));
  for(const id of producerReceipt.omittedIds)assert.ok(!received.records.some(r=>r.id===id));
  assert.ok(!JSON.stringify(received).includes('SYNTHETIC-UNSELECTED-DO-NOT-IMPORT'));
  const originals=received.records.map(r=>r.payloadJson).join('\n');
  assert.match(originals,/Reviewer A/);assert.match(originals,/not a verified reviewer/);assert.match(originals,/Café \/ 高/);
  assert.match(originals,/Exclude individual data/);assert.match(originals,/Staffing, reporting changes and denominator shifts/);
  assert.match(originals,/role not accepted/);assert.match(originals,/No comparative field evidence/);
  for(const record of received.records)assert.equal(record.payloadJson,fixture.records.find(r=>r.id===record.id)!.payloadJson);
});

test('outer key reordering is harmless, while payload bytes and digest changes are detected',async()=>{
  assert.deepEqual(await validatePanoramaInquiryTransfer(reverseKeys(fixture)),fixture);
  assert.equal(canonicalInquiryJson(reverseKeys(fixture)),canonicalInquiryJson(fixture));
  const changed=copy();changed.records[0].payloadJson+=' ';
  await assert.rejects(validatePanoramaInquiryTransfer(changed),status(409));
  changed.records[0].payloadSha256=await inquiryDigest(changed.records[0].payloadJson);
  const retained=await validatePanoramaInquiryTransfer(changed);
  assert.equal(retained.records[0].payloadJson,changed.records[0].payloadJson);
  assert.notEqual(await inquiryDigest(canonicalInquiryJson(retained)),producerReceipt.bundleSha256);
  // Recomputing a checksum can make edited bytes consistent; it cannot make an
  // untrusted import authentic. The persisted labels make that distinction.
  const snapshot=await buildPanoramaInquirySnapshot(changed,{requestId:randomUUID(),organizationId:randomUUID(),receivedBy:'synthetic-recipient'});
  assert.equal(snapshot.custody.originVerification,'user-imported');assert.equal(snapshot.custody.actionAuthorized,false);
});

test('unsupported fields, invalid records, missing references and cycles fail before import',async t=>{
  const mutations:Array<[string,(b:any)=>void]>=[
    ['unknown top-level field',b=>{b.approved=true;}],
    ['unsupported version',b=>{b.schema='panorama-inquiry-transfer/v2';}],
    ['unknown record field',b=>{b.records[0].humanApproval=true;}],
    ['invalid reported application',b=>{b.origin.application={toString:'forged'};}],
    ['invalid calendar date',b=>{b.createdAt='2026-02-30T12:00:00Z';}],
    ['timezone missing',b=>{b.createdAt='2026-12-06T12:00:00';}],
    ['record revision outside source',b=>{b.origin.revision=0;}],
    ['duplicate record',b=>{b.records.push(b.records[0]);}],
    ['missing input',b=>{b.records[0].inputIds=['missing'];}],
    ['non-source cited as source',b=>{b.records[1].sourceIds=[b.records[0].id];}],
    ['duplicate input',b=>{b.records[1].inputIds=[b.records[0].id,b.records[0].id];}],
    ['self-cycle',b=>{b.records[0].inputIds=[b.records[0].id];}],
    ['two-record cycle',b=>{b.records[0].inputIds=[b.records[1].id];b.records[1].inputIds=[b.records[0].id];}],
    ['nonobject original',b=>{b.records[0].payloadJson='[]';}],
    ['invalid JSON original',b=>{b.records[0].payloadJson='{broken}';}],
    ['unsupported kind',b=>{b.records[0].kind='approved';}],
    ['control text',b=>{b.question='Synthetic\u0000question';}],
  ];
  for(const [name,mutate] of mutations)await t.test(name,async()=>{const value=copy();mutate(value);await assert.rejects(validatePanoramaInquiryTransfer(value),status(400));});
  const missing=copy();missing.records=missing.records.filter(r=>r.kind!=='source');await assert.rejects(validatePanoramaInquiryTransfer(missing),/Every cited source/);
});

test('actual UTF-8 limits reject oversized originals and complete bundles without truncation',async()=>{
  const unicode=copy();unicode.records[0].payloadJson=JSON.stringify({text:'é'.repeat(64_000)});
  assert.ok(unicode.records[0].payloadJson.length<MAX_INQUIRY_PAYLOAD_BYTES);
  assert.ok(Buffer.byteLength(unicode.records[0].payloadJson)>MAX_INQUIRY_PAYLOAD_BYTES);
  await assert.rejects(validatePanoramaInquiryTransfer(unicode),status(413));
  const large=copy();large.records=[];
  for(let i=1;i<=7;i++){
    const payloadJson=JSON.stringify({synthetic:'x'.repeat(110_000)});
    large.records.push({...fixture.records[0],id:'synthetic:'+i,revision:i,sourceIds:[],inputIds:[],payloadJson,payloadSha256:await inquiryDigest(payloadJson)});
  }
  assert.ok(Buffer.byteLength(canonicalInquiryJson(large))>MAX_INQUIRY_BYTES);
  await assert.rejects(validatePanoramaInquiryTransfer(large),status(413));
  const untouched=copy();const before=JSON.stringify(untouched);await validatePanoramaInquiryTransfer(untouched);assert.equal(JSON.stringify(untouched),before);
});

test('local custody binds destination, time, importer and original content without claiming source authentication',async()=>{
  const snapshot=await buildPanoramaInquirySnapshot(fixture,{requestId:randomUUID(),organizationId:randomUUID(),receivedBy:'synthetic-recipient',receivedAt:'2026-12-06T20:00:00Z'});
  assert.deepEqual(await validatePanoramaInquirySnapshot(reverseKeys(snapshot)),snapshot);
  assert.equal(snapshot.claimState,'RECORDED_NOT_INDEPENDENTLY_VERIFIED');assert.equal(snapshot.interventionAuthorized,false);assert.equal(snapshot.externalCommunicationAuthorized,false);
  const report=panoramaInquiryPlanningReport(snapshot);assert.equal(report.sections.question,fixture.question);assert.equal(report.sections.recommendation,'UNKNOWN');assert.match(report.sections.risks,/do not authenticate/);
  for(const field of ['receivedBy','receivedAt','organizationId','requestId'] as const){const changed=structuredClone(snapshot);changed.custody[field]=field==='receivedBy'?'someone-else':field==='receivedAt'?'2026-12-06T21:00:00Z':randomUUID();await assert.rejects(validatePanoramaInquirySnapshot(changed),status(409));}
  await assert.rejects(validatePanoramaInquirySnapshot({...snapshot,interventionAuthorized:true}),status(409));
  await assert.rejects(validatePanoramaInquirySnapshot({...snapshot,custody:{...snapshot.custody,originVerification:'authenticated'}}),status(409));
});

test('real organization SQL/RLS imports privately, preserves edits on retry and requires separate sharing',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'panorama-inquiry-'));
  let db=new PGlite(directory);await db.waitReady;
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN NOSUPERUSER NOBYPASSRLS;');
  await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db as Queryable);await db.exec('COMMIT');return result;}catch(error){await db.exec('ROLLBACK');throw error;}}
  const act=(actor:string,input:unknown)=>as(actor,q=>actOnOrganization(q,actor,input));
  try{
    const org:any=await act('administrator',{action:'create',name:'Synthetic inquiry organization',displayName:'Synthetic administrator'});
    const other:any=await act('outsider',{action:'create',name:'Synthetic separate organization',displayName:'Synthetic outside owner'});
    for(const actor of ['investigator','viewer']){await act(actor,{action:'request-membership',organizationId:org.id,displayName:actor,note:'Synthetic test'});await act('administrator',{action:'admit-member',organizationId:org.id,subject:actor,role:actor==='viewer'?'viewer':'contributor'});}
    const request={action:'import-panorama-inquiry',organizationId:org.id,requestId:randomUUID(),confirmedPublicAggregate:true,bundle:copy()};
    const count=async()=>Number((await db.query<{n:number}>("SELECT count(*)::int AS n FROM dis_organization_records WHERE kind='draft'")).rows[0].n);
    await t.test('current membership, write role and explicit complete-copy confirmation are mandatory',async()=>{
      await assert.rejects(act('outsider',request),status(404));
      await assert.rejects(act('viewer',request),status(403));
      await assert.rejects(act('investigator',{...request,organizationId:other.id}),status(404));
      await assert.rejects(act('investigator',{...request,confirmedPublicAggregate:false}),status(400));
      await assert.rejects(act('investigator',{...request,owner_subject:'administrator'}),status(400));
      const tampered=copy();tampered.records[0].payloadJson+=' ';await assert.rejects(act('investigator',{...request,bundle:tampered}),status(409));
      assert.equal(await count(),0);
    });
    const draft:any=await act('investigator',request);
    await t.test('server import creates only one owner-private draft with the complete fixed bundle',async()=>{
      assert.equal(draft.kind,'draft');assert.equal(draft.visibility,'private');assert.equal(draft.owner_subject,'investigator');assert.equal(draft.version,1);
      assert.deepEqual(draft.body.panoramaInquiry.bundle,fixture);assert.equal(draft.body.panoramaInquiry.custody.receivedBy,'investigator');assert.equal(draft.body.panoramaInquiry.custody.organizationId,org.id);
      assert.equal(await count(),1);
      await assert.rejects(as('administrator',q=>getRecord(q,org.id,draft.id)),status(404));
      await assert.rejects(as('outsider',q=>getRecord(q,org.id,draft.id)),status(404));
      assert.equal((await as('administrator',q=>q.query('SELECT * FROM dis_organization_versions WHERE record_id=$1',[draft.id]))).rows.length,0);
      assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_organization_consents')).rows[0].n,0);
      assert.equal((await db.query<{n:number}>("SELECT count(*)::int AS n FROM dis_organization_records WHERE kind IN ('submission','council','baseline')")).rows[0].n,0);
    });
    const report=structuredClone(draft.body.report);report.sections.question='SYNTHETIC locally adapted planning question';report.sections.recommendation='Compare the preserved sources and invite actual local feedback before choosing a study.';
    const edited:any=await act('investigator',{action:'save-draft',organizationId:org.id,id:draft.id,version:draft.version,report,panoramaInquiry:{forged:true}});
    await t.test('ambiguous retry returns the existing edited draft and does not replace source, history or custody',async()=>{
      const retry:any=await act('investigator',request);assert.equal(retry.id,edited.id);assert.equal(retry.version,2);assert.deepEqual(retry.body.report,report);assert.deepEqual(retry.body.panoramaInquiry,draft.body.panoramaInquiry);
      const sameDestination:any=await act('investigator',{...request,organizationId:org.id.toUpperCase(),requestId:request.requestId.toUpperCase()});assert.equal(sameDestination.id,edited.id);assert.equal(sameDestination.version,2);
      const newRequestSameBundle:any=await act('investigator',{...request,requestId:randomUUID()});assert.equal(newRequestSameBundle.id,edited.id);assert.equal(newRequestSameBundle.body.panoramaInquiry.custody.requestId,request.requestId);
      assert.equal((await as('investigator',q=>recordHistory(q,org.id,draft.id))).length,2);assert.equal(await count(),1);
      await assert.rejects(act('administrator',{action:'save-draft',organizationId:org.id,id:draft.id,version:2,report}),status(404));
      await assert.rejects(act('investigator',{action:'save-draft',organizationId:org.id,id:draft.id,version:1,report}),status(409));
    });
    await t.test('request and origin-bundle identity collisions fail without overwriting saved work',async()=>{
      const changed=copy();changed.purpose='SYNTHETIC altered scope under a reused identity';
      await assert.rejects(act('investigator',{...request,bundle:changed}),status(409));
      await assert.rejects(act('investigator',{...request,requestId:randomUUID(),bundle:changed}),status(409));
      const differentBundle=copy();differentBundle.bundleId=randomUUID();await assert.rejects(act('investigator',{...request,bundle:differentBundle}),status(409));
      assert.equal(await count(),1);assert.deepEqual((await as('investigator',q=>getRecord(q,org.id,draft.id))).body.report,report);
    });
    await t.test('sharing requires a current version and explicit exact-bundle confirmation',async()=>{
      const submit={action:'submit',organizationId:org.id,id:draft.id,version:2};
      await assert.rejects(act('investigator',submit),/explicitly confirm/);
      await assert.rejects(act('investigator',{...submit,confirmedInquirySharing:true,confirmedInquirySha256:'0'.repeat(64)}),/explicitly confirm/);
      await assert.rejects(act('investigator',{...submit,version:1,confirmedInquirySharing:true,confirmedInquirySha256:producerReceipt.bundleSha256}),status(409));
      assert.equal((await as('investigator',q=>getRecord(q,org.id,draft.id))).visibility,'private');
      const submitted:any=await act('investigator',{...submit,confirmedInquirySharing:true,confirmedInquirySha256:producerReceipt.bundleSha256});
      assert.equal(submitted.visibility,'organization');assert.deepEqual(submitted.body.panoramaInquiry,draft.body.panoramaInquiry);
      assert.equal((await as('administrator',q=>getRecord(q,org.id,submitted.id))).id,submitted.id);
      await assert.rejects(as('administrator',q=>getRecord(q,org.id,draft.id)),status(404));
      const proposal:any=await act('administrator',{action:'reconcile',organizationId:org.id,selected:[{id:submitted.id,version:submitted.version}],title:'Synthetic comparison'});
      assert.deepEqual(proposal.body.sourceIds,[submitted.id]);assert.equal(proposal.body.manifest.chatIncluded,false);
      assert.deepEqual((await as('administrator',q=>getRecord(q,org.id,submitted.id))).body.panoramaInquiry.bundle,fixture);
    });
    await t.test('failed durable version write rolls back the import and retry is safe',async()=>{
      const next={...request,requestId:randomUUID(),bundle:{...copy(),bundleId:randomUUID()}};
      await db.exec("CREATE FUNCTION fail_inquiry_version() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Synthetic version write failure'; END $$; CREATE TRIGGER fail_inquiry_version BEFORE INSERT ON dis_organization_versions FOR EACH ROW EXECUTE FUNCTION fail_inquiry_version();");
      await assert.rejects(act('investigator',next),/Synthetic version write failure/);assert.equal(await count(),1);
      await db.exec('DROP TRIGGER fail_inquiry_version ON dis_organization_versions; DROP FUNCTION fail_inquiry_version();');
      const result:any=await act('investigator',next);assert.equal(result.version,1);assert.equal(await count(),2);
    });
    await t.test('full records and original custody survive close/reopen; revoked membership blocks retry',async()=>{
      await db.close();db=new PGlite(directory);await db.waitReady;
      const restored:any=await as('investigator',q=>getRecord(q,org.id,draft.id));assert.deepEqual(restored.body.panoramaInquiry,draft.body.panoramaInquiry);await validatePanoramaInquirySnapshot(restored.body.panoramaInquiry);
      assert.equal((await act('investigator',request)).id,draft.id);
      await act('administrator',{action:'revoke-member',organizationId:org.id,subject:'investigator'});
      await assert.rejects(act('investigator',request),status(404));await assert.rejects(as('investigator',q=>getRecord(q,org.id,draft.id)),status(404));
    });
  }finally{await db.close();rmSync(directory,{recursive:true,force:true});}
});
