import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,getRecord} from '../lib/organizations/service';
import {normalizeReport,PLANNING_SECTIONS} from '../lib/planning-contract';
import {createFederationPeerHandler} from '../lib/organizations/federation-http';
import {saveReferralCheckIn,prepareCareReferral,claimTransferDispatch,dispatchTransfer,finishTransferDispatch,revokeFederationGrant,applyReferralReport,previewReferralReport,federationSnapshot,claimReceiptDeliveries,deliverReceipt,finishReceiptDelivery,receiptDeliverySummary,type FederationRuntime} from '../lib/organizations/federation';
import {ISS_FEDERATION_VERSION,type TransferEnvelope,type TransferReceipt,type ActiveConsentGrant} from '../lib/iss-federation-contract';
import {signFederation,federationDigest,verifyFederationSignature,type FederationSigningIdentity} from '../lib/iss-federation-wire';

// SYNTHETIC protocol test: real SQL/RLS, real request handlers, real Ed25519
// signatures. No patient, partner, production IdP or deployment is represented.
const iso=(n:number)=>new Date(n).toISOString();
function signing(appId:string,tenantId:string){const pair=generateKeyPairSync('ed25519');return{identity:{appId,tenantId,keyId:'test-key',privateKeyPem:pair.privateKey.export({format:'pem',type:'pkcs8'}).toString()} as FederationSigningIdentity,publicKeyPem:pair.publicKey.export({format:'pem',type:'spki'}).toString()};}
const scope=(e:TransferEnvelope)=>({senderAppId:e.senderAppId,senderTenantId:e.senderTenantId,recipientAppId:e.recipientAppId,recipientTenantId:e.recipientTenantId,subjectLinkId:e.subjectLinkId});
function remoteReceipt(e:TransferEnvelope,status:TransferReceipt['status'],previous:string|null,now:number,recordId:string):TransferReceipt{return{schemaVersion:ISS_FEDERATION_VERSION,...scope(e),receiptId:randomUUID(),transferId:e.transferId,correlationId:e.correlationId,payloadSha256:e.payloadSha256,grantId:e.consent.grantId,grantRevision:e.consent.revision,issuerAppId:e.recipientAppId,issuerTenantId:e.recipientTenantId,actorRef:'community-worker',status,issuedAt:iso(now),previousReceiptSha256:previous,evidence:{kind:status==='RECEIVED'?'DELIVERY':status==='ACCEPTED'?'RESPONSIBILITY':status==='APPLIED'?'APPLICATION':'OUTCOME_REPORT',recordId,sha256:'b'.repeat(64),observedAt:iso(now)}};}

test('actual private handoff: source consent, peer signatures, retained receipts, RLS, review and revocation survive failures and restart',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'dis-federation-'));let db=new PGlite(directory);await db.waitReady;
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/008_federation_accountability.sql','utf8'));
 const transaction=async<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>=>{await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db as Queryable);await db.exec('COMMIT');return result;}catch(e){await db.exec('ROLLBACK');throw e;}};
 const act=(actor:string,body:any)=>transaction(actor,q=>actOnOrganization(q,actor,body));
 let now=Date.now();const local=signing('dis','iss-a'),remote=signing('thriveup','cbo-a'),expiry=iso(now+7*86400000);
 let incomingGrant:ActiveConsentGrant|null=null,allowIncoming=true,dropNext=false,admission:TransferReceipt|null=null;
 let sourceConsentHandler:ReturnType<typeof createFederationPeerHandler>;
 const runtime:FederationRuntime={identities:[local.identity],sourceRevision:'a'.repeat(40),now:()=>now,peers:[{...remote.identity,privateKeyPem:undefined,publicKeyPem:remote.publicKeyPem,origin:'https://thrive.example',enabled:true,expiresAt:expiry} as any],fetchImpl:async(url:any,init:any)=>{
  const input=JSON.parse(init.body);
  if(String(url).endsWith('/consents/introspect')){
   const req=input.request;assert.equal(req.recipientAppId,'dis');assert.equal(req.senderAppId,'thriveup');
   verifyFederationSignature('consent-check',req,input.signature,[{appId:local.identity.appId,tenantId:local.identity.tenantId,keyId:local.identity.keyId,publicKeyPem:local.publicKeyPem,origin:'https://dis.example',enabled:true,expiresAt:expiry}],{expectedAppId:'dis',expectedTenantId:'iss-a',nowMs:now});
   const result={schemaVersion:ISS_FEDERATION_VERSION,active:allowIncoming,currentRevision:allowIncoming?incomingGrant!.revision:null,evaluatedAt:iso(now),expiresAt:iso(Math.min(now+30000,Date.parse(req.expiresAt))),requestDigest:federationDigest(req),...(allowIncoming?{grant:incomingGrant}:{})};
   return Response.json({result,signature:signFederation('consent-result',result,remote.identity)});
  }
  if(String(url).endsWith('/receipts'))return Response.json({received:true,receiptId:input.receipt.receiptId,sha256:federationDigest(input.receipt)});
  assert.ok(String(url).endsWith('/transfers'));const e=input.envelope as TransferEnvelope;
  const req={schemaVersion:ISS_FEDERATION_VERSION,phase:'ADMISSION',...scope(e),transferId:e.transferId,envelopeSha256:federationDigest(e),grantId:e.consent.grantId,revision:e.consent.revision,nonce:randomBytes(32).toString('hex'),issuedAt:iso(now),expiresAt:iso(Math.min(now+60000,Date.parse(e.expiresAt)))};
  const response=await sourceConsentHandler(new Request('https://dis.example/api/federation/v1/consents/introspect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({request:req,signature:signFederation('consent-check',req,remote.identity)})}));
  assert.equal(response.status,200);const consent:any=await response.json();assert.equal(consent.result.active,true);
  admission=admission||remoteReceipt(e,'RECEIVED',null,now,e.transferId);
  if(dropNext){dropNext=false;throw Error('Synthetic lost response after remote admission');}
  return Response.json({receipt:admission,signature:signFederation('receipt',admission,remote.identity),replayed:false});
 }};
 // Public registry configuration contains only public keys, never the test signing private key.
 delete (runtime.peers[0] as any).privateKeyPem;
 sourceConsentHandler=createFederationPeerHandler('consent-check',{runtime:()=>runtime,transaction});
 const transferHandler=createFederationPeerHandler('transfer',{runtime:()=>runtime,transaction}),receiptHandler=createFederationPeerHandler('receipt',{runtime:()=>runtime,transaction});
 const post=(handler:ReturnType<typeof createFederationPeerHandler>,body:any)=>handler(new Request('https://dis.example/api/federation/v1/endpoint',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
 const org:any=await act('alice',{action:'create',name:'Synthetic ISS organization',displayName:'Alice'}),other:any=await act('outside',{action:'create',name:'Other tenant',displayName:'Outside'});
 const report=normalizeReport({schemaVersion:'dis.planning.report.v1',title:'Synthetic referral request source',sections:Object.fromEntries(PLANNING_SECTIONS.map(([key])=>[key,'Synthetic protocol evidence only']))});
 const source:any=await act('alice',{action:'save-draft',organizationId:org.id,report});
 for(const reverse of [false,true])await db.query("INSERT INTO dis_federation_links(id,organization_id,owner_subject,sender_app,sender_tenant,recipient_app,recipient_tenant,recipient_subject_ref,state,authority_reference,verified_by,verified_at,expires_at) VALUES($1,$2,'alice',$3,$4,$5,$6,$7,'VERIFIED','SYNTHETIC independently-provisioned test mapping','fixture-operator',now(),$8)",[reverse?'reverse-alice':'forward-alice',org.id,reverse?'thriveup':'dis',reverse?'cbo-a':'iss-a',reverse?'dis':'thriveup',reverse?'iss-a':'cbo-a',reverse?'alice':'member-alice',expiry]);
 const disclosure={requestId:randomUUID(),linkId:'forward-alice',confirmed:true,consentExpiresAt:iso(now+86400000),payload:{schemaVersion:'iss.care-referral.v1',serviceProgramId:'transport-a',requestSummary:'Synthetic referral, no actual person or transport request',reviewBy:iso(now+3600000),sourceRecord:{id:source.id,version:source.version,sha256:source.digest}}};
 const prepared=await transaction('alice',q=>prepareCareReferral(q,org.id,'alice',disclosure,runtime)),e=prepared.envelope;
 await t.test('preparation is private, idempotent and does not imply sending or self-provision identity',async()=>{
  assert.equal(prepared.sent,false);assert.equal((await transaction('alice',q=>prepareCareReferral(q,org.id,'alice',disclosure,runtime))).transferId,prepared.transferId);
  await assert.rejects(transaction('alice',q=>prepareCareReferral(q,org.id,'alice',{...disclosure,payload:{...disclosure.payload,requestSummary:'Changed request'}},runtime)),/different transfer/);
  assert.equal((await transaction('outside',q=>q.query('SELECT * FROM dis_federation_transfers'))).rows.length,0);
  await assert.rejects(transaction('alice',q=>q.query("UPDATE dis_federation_links SET recipient_subject_ref='outsider' WHERE id='forward-alice'")),/permission denied/);
  await assert.rejects(transaction('outside',q=>prepareCareReferral(q,other.id,'outside',{...disclosure,requestId:randomUUID()},runtime)),/verified subject link/);
 });
 let claimed=await transaction('alice',q=>claimTransferDispatch(q,org.id,'alice',e.transferId,1,runtime));
 await t.test('a process death after claim has bounded lease recovery with the same transfer and payload',async()=>{
  await assert.rejects(transaction('alice',q=>claimTransferDispatch(q,org.id,'alice',e.transferId,2,runtime)),/Refresh/);
  now+=31000;const recovered=await transaction('alice',q=>claimTransferDispatch(q,org.id,'alice',e.transferId,2,runtime));assert.equal(recovered.id,e.transferId);assert.notEqual(recovered.dispatch_lease_id,claimed.dispatch_lease_id);
  await transaction('alice',q=>finishTransferDispatch(q,org.id,'alice',e.transferId,null,runtime,claimed.dispatch_lease_id));
  assert.equal((await transaction('alice',q=>federationSnapshot(q,org.id,'alice'))).transfers[0].state,'DISPATCHING');claimed=recovered;
 });
 await t.test('lost transport response stays unconfirmed; replay records the original signed admission',async()=>{
  dropNext=true;await assert.rejects(dispatchTransfer(claimed,runtime),/lost response/);await transaction('alice',q=>finishTransferDispatch(q,org.id,'alice',e.transferId,null,runtime,claimed.dispatch_lease_id));
  const snap=await transaction('alice',q=>federationSnapshot(q,org.id,'alice'));assert.equal(snap.transfers[0].state,'UNCONFIRMED');
  claimed=await transaction('alice',q=>claimTransferDispatch(q,org.id,'alice',e.transferId,snap.transfers[0].version,runtime));const result=await dispatchTransfer(claimed,runtime);await transaction('alice',q=>finishTransferDispatch(q,org.id,'alice',e.transferId,result,runtime,claimed.dispatch_lease_id));
  assert.equal((await transaction('alice',q=>federationSnapshot(q,org.id,'alice'))).transfers[0].state,'RECEIVED');
 });
 let previous=federationDigest(admission!);const accepted=remoteReceipt(e,'ACCEPTED',previous,now,e.transferId);previous=federationDigest(accepted);const applied=remoteReceipt(e,'APPLIED',previous,now,'referral-test-1');
 for(const receipt of [accepted,applied])assert.equal((await post(receiptHandler,{receipt,signature:signFederation('receipt',receipt,remote.identity)})).status,200);
 await t.test('tampering, cross-tenant signatures and fabricated outcome verification cannot change state',async()=>{
  const altered={...applied,payloadSha256:'c'.repeat(64)};assert.equal((await post(receiptHandler,{receipt:altered,signature:signFederation('receipt',applied,remote.identity)})).status,403);
  const fake={...applied,receiptId:randomUUID(),status:'OUTCOME_VERIFIED',previousReceiptSha256:federationDigest(applied),evidence:{...applied.evidence,kind:'QUALIFIED_OUTCOME_REVIEW'}};
  assert.equal((await post(receiptHandler,{receipt:fake,signature:signFederation('receipt',fake,remote.identity)})).status,403);
  assert.equal((await transaction('alice',q=>federationSnapshot(q,org.id,'alice'))).transfers[0].state,'APPLIED');
 });
 const payload={schemaVersion:'iss.referral-status.v1',referralId:'referral-test-1',status:'accepted',evidence:{recordId:'community-evidence-1',sha256:'c'.repeat(64)},observedAt:iso(now),note:'Synthetic status report; benefit remains unverified'};
 const incoming:TransferEnvelope={...e,...{senderAppId:'thriveup',senderTenantId:'cbo-a',recipientAppId:'dis',recipientTenantId:'iss-a',subjectLinkId:'reverse-alice'},transferId:randomUUID(),idempotencyKey:randomUUID(),correlationId:randomUUID(),dataCategories:['referral_status'],payloadSha256:federationDigest(payload),issuedAt:iso(now),expiresAt:iso(now+300000),consent:{grantId:randomUUID(),revision:1,expiresAt:iso(now+86400000)}};
 incomingGrant={...scope(incoming),grantId:incoming.consent.grantId,revision:1,status:'ACTIVE',purpose:'care_coordination',dataCategories:['referral_status'],expiresAt:incoming.consent.expiresAt};
 const incomingBody={envelope:incoming,payload,signature:signFederation('transfer',incoming,remote.identity)};
 const admittedResponse=await post(transferHandler,incomingBody);assert.equal(admittedResponse.status,200);const admitted:any=await admittedResponse.json();assert.equal(admitted.receipt.status,'RECEIVED');
 await t.test('inbound admission is replay-safe and does not apply a reported outcome',async()=>{
  const replay:any=await (await post(transferHandler,incomingBody)).json();assert.equal(replay.receipt.receiptId,admitted.receipt.receiptId);assert.equal(replay.replayed,true);
  const records=await transaction('alice',q=>q.query("SELECT * FROM dis_organization_records WHERE kind='evidence'"));assert.equal(records.rows.length,0);
  const list=await transaction('alice',q=>federationSnapshot(q,org.id,'alice'));assert.equal(list.transfers.find(x=>x.id===incoming.transferId)!.payload,null);
  const preview=await transaction('alice',q=>previewReferralReport(q,org.id,'alice',incoming.transferId,2,runtime));assert.equal(preview.payloadSha256,incoming.payloadSha256);
  // Fixture operator shortens local body custody independently of source consent.
  await db.query('UPDATE dis_federation_transfers SET payload_retention_until=$1 WHERE id=$2',[iso(now+5000),incoming.transferId]);
  assert.equal((await transaction('alice',q=>previewReferralReport(q,org.id,'alice',incoming.transferId,2,runtime))).expiresAt,iso(now+5000));
  await db.query('UPDATE dis_federation_transfers SET payload_retention_until=$1 WHERE id=$2',[incoming.consent.expiresAt,incoming.transferId]);
  const beforeExpiry=now;now=Date.parse(incoming.consent.expiresAt)+1;await assert.rejects(transaction('alice',q=>previewReferralReport(q,org.id,'alice',incoming.transferId,2,runtime)),/no longer retained/);now=beforeExpiry;
  allowIncoming=false;await assert.rejects(transaction('alice',q=>previewReferralReport(q,org.id,'alice',incoming.transferId,2,runtime)),/no longer permits/);allowIncoming=true;
  const unknown={...payload,referralId:'someone-elses-referral'};const env={...incoming,transferId:randomUUID(),idempotencyKey:randomUUID(),payloadSha256:federationDigest(unknown)};
  assert.equal((await post(transferHandler,{envelope:env,payload:unknown,signature:signFederation('transfer',env,remote.identity)})).status,403);
 });
 await t.test('delayed human application rechecks current source consent, preserving history across restart',async()=>{
  now+=360000;allowIncoming=false;await assert.rejects(transaction('alice',q=>applyReferralReport(q,org.id,'alice',incoming.transferId,2,runtime,incoming.payloadSha256)),/no longer permits/);
  await db.close();db=new PGlite(directory);await db.waitReady;
  allowIncoming=true;const result=await transaction('alice',q=>applyReferralReport(q,org.id,'alice',incoming.transferId,2,runtime,incoming.payloadSha256));assert.equal(result.benefitVerified,false);assert.equal(result.receipt.status,'APPLIED');
  const retained=await transaction('alice',q=>getRecord(q,org.id,result.recordId));assert.equal(retained.visibility,'private');assert.equal(retained.body.claimValidation,'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED');assert.equal(retained.body.federation.relatedTransferId,e.transferId);
  const bodyRow=(await transaction('alice',q=>q.query('SELECT payload,payload_purge_reason FROM dis_federation_transfers WHERE id=$1',[incoming.transferId]))).rows[0];assert.equal(bodyRow.payload,null);assert.equal(bodyRow.payload_purge_reason,'APPLIED_PRIVATE_EVIDENCE_RETAINED');
  assert.equal((await post(transferHandler,incomingBody)).status,400,'expired admission cannot be reintroduced as a fresh transfer');
 });
 await t.test('signed receipt delivery is leased, acknowledged by exact hash and retained after failure',async()=>{
  const pending=await transaction('alice',q=>claimReceiptDeliveries(q,org.id,'alice',runtime));assert.equal(pending.length,1);assert.equal(pending[0].receipt.status,'RECEIVED');
  assert.equal((await transaction('alice',q=>claimReceiptDeliveries(q,org.id,'alice',runtime))).length,0);
  const stale=await transaction('alice',q=>finishReceiptDelivery(q,org.id,'alice',{...pending[0],lease_id:randomUUID()},true));assert.equal(stale.delivered,false);assert.equal(stale.leaseAccepted,false);assert.equal(stale.state,'IN_FLIGHT');
  for(const stage of ['RECEIVED','ACCEPTED','APPLIED']){const batch=stage==='RECEIVED'?pending:await transaction('alice',q=>claimReceiptDeliveries(q,org.id,'alice',runtime));assert.equal(batch.length,1);assert.equal(batch[0].receipt.status,stage);for(const row of batch){await deliverReceipt(row,runtime);await transaction('alice',q=>finishReceiptDelivery(q,org.id,'alice',row,true));}}
  const snap=await transaction('alice',q=>federationSnapshot(q,org.id,'alice'));assert.equal(snap.receipts.filter(r=>r.delivery_state==='DELIVERED').length,3);const exported=snap.receipts.find(r=>r.receipt.receiptId===admission!.receiptId)!;assert.ok(exported.signature);verifyFederationSignature('receipt',exported.receipt,exported.signature,runtime.peers,{expectedAppId:'thriveup',expectedTenantId:'cbo-a',nowMs:now});
 });
 const checkIn=(experience:string,expectedVersion:number,actor='alice',organizationId=org.id)=>transaction(actor,q=>saveReferralCheckIn(q,organizationId,actor,{transferId:e.transferId,experience,expectedVersion,confirmed:true}));
 await t.test('synthetic partner acknowledgment, service claim and resident experience remain independent across sessions and restart',async()=>{
  const initial=await checkIn('waiting',0);
  assert.equal(initial.sent,false);assert.equal(initial.benefitVerified,false);
  await assert.rejects(checkIn('received_met',0),/Refresh/);
  await assert.rejects(checkIn('verified',1),/listed personal experience/);
  await assert.rejects(checkIn('received_met',1,'outside',other.id),/Transfer unavailable/);
  await assert.rejects(transaction('alice',q=>saveReferralCheckIn(q,org.id,'alice',{transferId:e.transferId,experience:'scheduled',expectedVersion:1,confirmed:false})),/Confirm/);
  const scheduled=await checkIn('scheduled',1);
  assert.equal(scheduled.recordId,initial.recordId);
  assert.equal((await checkIn('scheduled',2)).version,2);
  for(const status of ['acknowledged','resolved','participant_confirmed']){
   now+=1000;
   const update={...payload,status,observedAt:iso(now),evidence:{recordId:'fixture-'+status,sha256:'e'.repeat(64)}};
   const env={...incoming,transferId:randomUUID(),idempotencyKey:randomUUID(),issuedAt:iso(now),expiresAt:iso(now+300000),payloadSha256:federationDigest(update)};
   const wire={envelope:env,payload:update,signature:signFederation('transfer',env,remote.identity)};
   assert.equal((await post(transferHandler,wire)).status,200);
   const preview=await transaction('alice',q=>previewReferralReport(q,org.id,'alice',env.transferId,2,runtime));
   assert.equal(preview.payload.status,status);
   const result=await transaction('alice',q=>applyReferralReport(q,org.id,'alice',env.transferId,2,runtime,preview.payloadSha256));
   assert.equal(result.benefitVerified,false);
   assert.equal((await (await post(transferHandler,wire)).json()).replayed,true);
   await assert.rejects(transaction('alice',q=>applyReferralReport(q,org.id,'alice',env.transferId,2,runtime,preview.payloadSha256)),/Review this exact/);
   const evidence=await transaction('alice',q=>getRecord(q,org.id,result.recordId));
   assert.equal(evidence.body.referralReport.status,status);
   assert.equal(evidence.body.federation.relatedTransferId,e.transferId);
   assert.equal(evidence.body.claimValidation,'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED');
   for(const stage of ['RECEIVED','ACCEPTED','APPLIED']){
    const [receipt]=await transaction('alice',q=>claimReceiptDeliveries(q,org.id,'alice',runtime));
    assert.equal(receipt.receipt.status,stage);
    await deliverReceipt(receipt,runtime);
    await transaction('alice',q=>finishReceiptDelivery(q,org.id,'alice',receipt,true));
   }
  }
  const read=async()=> (await transaction('alice',q=>federationSnapshot(q,org.id,'alice'))).transfers.find(row=>row.id===e.transferId)!;
  assert.equal((await read()).checkIn.experience,'scheduled','partner reports cannot overwrite resident experience');
  await checkIn('received_open',2);
  await db.close();db=new PGlite(directory);await db.waitReady;
  assert.equal((await read()).checkIn.experience,'received_open');
  await assert.rejects(transaction('outside',q=>getRecord(q,org.id,initial.recordId)),/unavailable/);
  const last=await checkIn('received_met',3);
  assert.equal(last.version,4);assert.equal(last.benefitVerified,false);
  assert.equal((await read()).state,'APPLIED');
  assert.equal((await transaction('alice',q=>receiptDeliverySummary(q,org.id,'alice'))).pending,0);
  const history=await transaction('alice',q=>q.query("SELECT body->>'experience' AS value FROM dis_organization_versions WHERE record_id=$1 ORDER BY version",[initial.recordId]));
  assert.deepEqual(history.rows.map(r=>r.value),['waiting','scheduled','received_open','received_met']);
 });
 await t.test('source revocation dominates a late valid receipt without destroying either chain',async()=>{
  const row=(await transaction('alice',q=>federationSnapshot(q,org.id,'alice'))).transfers.find(t=>t.id===e.transferId)!;
  await transaction('alice',q=>revokeFederationGrant(q,org.id,'alice',e.transferId,row.version,runtime));
  await assert.rejects(checkIn('blocked',4),/active outgoing referral/);
  const late=remoteReceipt(e,'OUTCOME_REPORTED',federationDigest(applied),now,'source-report-late');assert.equal((await post(receiptHandler,{receipt:late,signature:signFederation('receipt',late,remote.identity)})).status,200);
  const snap=await transaction('alice',q=>federationSnapshot(q,org.id,'alice'));assert.equal(snap.transfers.find(t=>t.id===e.transferId)!.state,'REVOKED');assert.ok(snap.receipts.some(r=>r.receipt.receiptId===late.receiptId));
  await assert.rejects(transaction('alice',q=>q.query("DELETE FROM dis_federation_receipts WHERE transfer_id=$1",[e.transferId])),/permission denied/);
  const fresh={...incoming,transferId:randomUUID(),idempotencyKey:randomUUID(),issuedAt:iso(now),expiresAt:iso(now+300000)};assert.equal((await post(transferHandler,{envelope:fresh,payload,signature:signFederation('transfer',fresh,remote.identity)})).status,403,'a withdrawn original referral cannot authorize a new return report');
  await db.query("UPDATE dis_federation_receipt_deliveries SET state='UNCONFIRMED',attempts=5 WHERE state<>'DELIVERED'");
  assert.equal((await transaction('alice',q=>claimReceiptDeliveries(q,org.id,'alice',runtime))).length,0);
  const summary=await transaction('alice',q=>receiptDeliverySummary(q,org.id,'alice'));assert.equal(summary.queueState,'PENDING');assert.equal(summary.exhausted,1);assert.equal(summary.pending,1);
 });
 await t.test('expired unused transfer bodies are purged without changing historical state or other tenants',async()=>{
  const fresh=await transaction('alice',q=>prepareCareReferral(q,org.id,'alice',{...disclosure,requestId:randomUUID()},runtime));
  await db.query("UPDATE dis_federation_transfers SET payload_retention_until=now()-interval '1 second' WHERE id=$1",[fresh.transferId]);
  await assert.rejects(transaction('alice',q=>claimTransferDispatch(q,org.id,'alice',fresh.transferId,1,runtime)),/no longer retained/);
  const snap=await transaction('alice',q=>federationSnapshot(q,org.id,'alice')),expired=snap.transfers.find(r=>r.id===fresh.transferId)!;assert.equal(expired.bodyRetained,false);assert.equal(expired.payload,null);assert.equal(expired.state,'PREPARED');assert.equal(expired.payload_purge_reason,'RETENTION_EXPIRED');
  assert.equal((await transaction('alice',q=>q.query('SELECT payload FROM dis_federation_transfers WHERE id=$1',[fresh.transferId]))).rows[0].payload,null);
  assert.ok(snap.receipts.some(r=>r.receipt.receiptId===admission!.receiptId));assert.equal((await transaction('outside',q=>federationSnapshot(q,other.id,'outside'))).transfers.length,0);
 });
 await db.close();rmSync(directory,{recursive:true,force:true});
});
