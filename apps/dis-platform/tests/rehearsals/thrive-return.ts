/** Consume the exact synthetic wire emitted by ThriveUp's actual referral
 * transition/outbox rehearsal. Input contains ephemeral TEST keys; never commit
 * it or supply patient data. This exercises the DIS receiver and its SQL/RLS,
 * not live partner consent, sign-in, source-document validity or clinical benefit.
 * Run: node --import tsx tests/rehearsals/thrive-return.ts <fixture.json>
 */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {PGlite} from '@electric-sql/pglite';
import {actOnOrganization,getRecord} from '../../lib/organizations/service';
import type {Queryable} from '../../lib/organizations/database';
import {createFederationPeerHandler} from '../../lib/organizations/federation-http';
import {applyReferralReport,previewReferralReport,type FederationRuntime} from '../../lib/organizations/federation';
import {assertReceiptMatchesTransfer,assertReceiptTransition,validateTransferEnvelope,ISS_FEDERATION_VERSION} from '../../lib/iss-federation-contract';
import {federationDigest,signFederation,verifyFederationSignature} from '../../lib/iss-federation-wire';

async function main(){
const path=process.argv[2];assert.ok(path,'Supply the synthetic producer fixture');
const bytes=readFileSync(path);assert.ok(bytes.length<65536,'Fixture exceeds its bound');
const f=JSON.parse(bytes.toString('utf8'));assert.equal(f.testOnly,true);
assert.equal(f.wire.envelope.senderAppId,'thriveup');assert.equal(f.wire.envelope.recipientAppId,'dis');
const now=f.nowMs;assert.ok(Number.isFinite(now));
const original=f.originalEnvelope,wire=f.wire,originalClock=Date.parse(original.issuedAt);
assert.equal(validateTransferEnvelope(original,{nowMs:originalClock}).ok,true);
assert.equal(federationDigest(f.originalCarePayload),original.payloadSha256);
verifyFederationSignature('transfer',original,f.originalSenderSignature,[f.recipientPeer],{expectedAppId:'dis',expectedTenantId:original.senderTenantId,nowMs:originalClock});
let previous:any=null,previousHash:string|null=null;
assert.deepEqual(f.originalReceiptChain.map((x:any)=>x.receipt.status),['RECEIVED','ACCEPTED','APPLIED']);
for(const entry of f.originalReceiptChain){
 verifyFederationSignature('receipt',entry.receipt,entry.signature,[f.sourcePeer],{expectedAppId:'thriveup',expectedTenantId:original.recipientTenantId,nowMs:originalClock});
 assertReceiptMatchesTransfer(entry.receipt,original);assertReceiptTransition(previous,entry.receipt,{previousReceiptSha256:previousHash});previous=entry.receipt;previousHash=federationDigest(previous);
}
assert.equal(wire.payload.referralId,previous.evidence.recordId);assert.equal(wire.envelope.correlationId,original.correlationId);
verifyFederationSignature('transfer',wire.envelope,wire.signature,[f.sourcePeer],{expectedAppId:'thriveup',expectedTenantId:wire.envelope.senderTenantId,nowMs:now});
const directory=mkdtempSync(join(tmpdir(),'dis-thrive-return-'));let db=new PGlite(directory);await db.waitReady;
const tx=async<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>=>{await db.exec('BEGIN;SET LOCAL ROLE dis_app_safe');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const value=await work(db);await db.exec('COMMIT');return value;}catch(error){await db.exec('ROLLBACK');throw error;}};
let consentActive=true,checks=0;
const runtime:FederationRuntime={identities:[f.recipientIdentity],peers:[f.sourcePeer],sourceRevision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),now:()=>now,fetchImpl:async(input:any,init:any)=>{
 assert.equal(String(input),f.sourcePeer.origin+'/api/federation/v1/consents/introspect');checks++;
 const message=JSON.parse(init.body);verifyFederationSignature('consent-check',message.request,message.signature,[f.recipientPeer],{expectedAppId:'dis',expectedTenantId:original.senderTenantId,nowMs:now});
 const result={schemaVersion:ISS_FEDERATION_VERSION,active:consentActive,currentRevision:consentActive?f.currentGrant.revision:null,evaluatedAt:new Date(now).toISOString(),expiresAt:new Date(now+30000).toISOString(),requestDigest:federationDigest(message.request),...(consentActive?{grant:f.currentGrant}:{})};
 return Response.json({result,signature:signFederation('consent-result',result,f.sourceIdentity)});
}};
try{
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/008_federation_accountability.sql','utf8'));await db.exec(readFileSync('db/009_federation_retention.sql','utf8'));
 const actor='synthetic-dis-owner',org:any=await tx(actor,q=>actOnOrganization(q,actor,{action:'create',name:'Synthetic captured return rehearsal',displayName:'Fixture participant'}));
 for(const e of [original,wire.envelope])await db.query("INSERT INTO dis_federation_links(id,organization_id,owner_subject,sender_app,sender_tenant,recipient_app,recipient_tenant,recipient_subject_ref,state,authority_reference,verified_by,verified_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'VERIFIED','SYNTHETIC fixture provisioning, not actual account verification','fixture-operator',$9,$10)",[e.subjectLinkId,org.id,actor,e.senderAppId,e.senderTenantId,e.recipientAppId,e.recipientTenantId,e.recipientAppId==='dis'?actor:'synthetic-thrive-member',new Date(now).toISOString(),original.consent.expiresAt]);
 const source=f.originalCarePayload.sourceRecord;
 await db.query("INSERT INTO dis_organization_records(id,organization_id,owner_subject,last_editor,kind,title,body,digest) VALUES($1,$2,$3,$3,'draft','Opaque synthetic source reference',$4::jsonb,$5)",[source.id,org.id,actor,JSON.stringify({testOnly:true,sourceDocumentValidityNotEvaluated:true}),source.sha256]);
 const grant={...Object.fromEntries(['senderAppId','senderTenantId','recipientAppId','recipientTenantId','subjectLinkId'].map(k=>[k,original[k]])),grantId:original.consent.grantId,revision:1,status:'ACTIVE',purpose:original.purpose,dataCategories:original.dataCategories,expiresAt:original.consent.expiresAt};
 await db.query("INSERT INTO dis_federation_grants(id,organization_id,owner_subject,link_id,revision,state,grant_body,payload_sha256,source_record_id,source_version,source_digest,expires_at) VALUES($1,$2,$3,$4,1,'ACTIVE',$5::jsonb,$6,$7,$8,$9,$10)",[grant.grantId,org.id,actor,original.subjectLinkId,JSON.stringify(grant),original.payloadSha256,source.id,source.version,source.sha256,grant.expiresAt]);
 await db.query("INSERT INTO dis_federation_transfers(id,organization_id,owner_subject,link_id,direction,sender_app,sender_tenant,idempotency_key,envelope,payload,signature,envelope_sha256,state,last_receipt_sha256,payload_retention_until) VALUES($1,$2,$3,$4,'OUTBOUND','dis',$5,$6,$7::jsonb,$8::jsonb,$9::jsonb,$10,'APPLIED',$11,$12)",[original.transferId,org.id,actor,original.subjectLinkId,original.senderTenantId,original.idempotencyKey,JSON.stringify(original),JSON.stringify(f.originalCarePayload),JSON.stringify(f.originalSenderSignature),federationDigest(original),previousHash,grant.expiresAt]);
 for(const entry of f.originalReceiptChain)await db.query('INSERT INTO dis_federation_receipts(id,transfer_id,organization_id,owner_subject,receipt,signature,sha256) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7)',[entry.receipt.receiptId,original.transferId,org.id,actor,JSON.stringify(entry.receipt),JSON.stringify(entry.signature),federationDigest(entry.receipt)]);
 const handler=createFederationPeerHandler('transfer',{runtime:()=>runtime,transaction:tx});
 const post=(body:any)=>handler(new Request('https://dis.example/api/federation/v1/transfers',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
 const response=await post(wire);assert.equal(response.status,200,await response.clone().text());const received:any=await response.json();assert.equal(received.receipt.status,'RECEIVED');
 verifyFederationSignature('receipt',received.receipt,received.signature,[f.recipientPeer],{expectedAppId:'dis',expectedTenantId:original.senderTenantId,nowMs:now});assertReceiptMatchesTransfer(received.receipt,wire.envelope);
 const replay:any=await (await post(wire)).json();assert.equal(replay.receipt.receiptId,received.receipt.receiptId);assert.equal(replay.replayed,true);
 const tampered={...wire,payload:{...wire.payload,note:'Changed after signing'}};assert.notEqual((await post(tampered)).status,200);
 const preview=await tx(actor,q=>previewReferralReport(q,org.id,actor,wire.envelope.transferId,2,runtime));assert.deepEqual(preview.payload,wire.payload);
 consentActive=false;await assert.rejects(tx(actor,q=>applyReferralReport(q,org.id,actor,wire.envelope.transferId,2,runtime,wire.envelope.payloadSha256)),/no longer permits/);consentActive=true;
 await db.close();db=new PGlite(directory);await db.waitReady;
 const applied=await tx(actor,q=>applyReferralReport(q,org.id,actor,wire.envelope.transferId,2,runtime,wire.envelope.payloadSha256));assert.equal(applied.benefitVerified,false);
 const record=await tx(actor,q=>getRecord(q,org.id,applied.recordId));assert.equal(record.visibility,'private');assert.deepEqual(record.body.referralReport,wire.payload);assert.equal(record.body.federation.relatedTransferId,original.transferId);assert.equal(record.body.claimValidation,'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED');
 const files=['tests/rehearsals/thrive-return.ts','lib/organizations/service.ts','lib/organizations/federation.ts','lib/organizations/federation-http.ts','lib/iss-federation-contract.ts','lib/iss-federation-wire.ts','lib/iss-referral-payload.ts','db/003_organization_workflow.sql','db/008_federation_accountability.sql','db/009_federation_retention.sql'];
 console.log(JSON.stringify({schema:'dis-thrive-return-rehearsal-v1',status:'PASS',testOnly:true,observedAt:new Date().toISOString(),fixtureClock:new Date(now).toISOString(),clockBasis:'CAPTURED_SYNTHETIC_PRODUCER_CLOCK',fixtureSha256:createHash('sha256').update(bytes).digest('hex'),sourceRevision:runtime.sourceRevision,sourceTree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),dirtyWorkingTree:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim().length>0,workingTreeInputs:Object.fromEntries(files.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),sourceConsentChecks:checks,sourceConsentTransport:'SIMULATED_FRESH_SIGNED_RESPONSES',actualDisRequestHandler:true,actualPersistentSqlAndRls:true,originalSignedReceiptChainVerified:true,exactProducedWireAccepted:true,replayTamperRevocationAndRestartPassed:true,sourceDocumentValidityNotEvaluated:true,liveAccountLinking:false,liveDeployment:false,clinicalBenefitEstablished:false},null,2));
}finally{await db.close();rmSync(directory,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
