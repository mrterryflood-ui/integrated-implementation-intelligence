import {EXPERIENCE,checkSchema} from '../referral-check-in';
/** Scoped, consented handoffs in the existing organization workflow.
 * A signed remote report is source-reported evidence, never verified benefit.
 * Subject links are provisioned by a separately verified identity process;
 * neither a client field nor an organization administrator can self-link. */
import {randomUUID} from 'node:crypto';
import type {Queryable} from './database';
import {OrganizationError,digest,getRecord,lockOrganization,membership,text,uuid} from './service';
import {
 ISS_FEDERATION_VERSION,canonicalJson,validateTransferEnvelope,authorizeTransferEnvelope,
 validateTransferReceipt,assertReceiptMatchesTransfer,assertReceiptTransition,
 validateConsentCheckRequest,assertConsentCheckMatchesTransfer,assertRetainedTransfer,
 type TransferScope,type TransferEnvelope,type ActiveConsentGrant,type TransferReceipt,
 type ConsentCheckRequest,type ConsentCheckResult,type RetainedTransferProof,
} from '../iss-federation-contract';
import {
 parseFederationPeers,registeredFederationPeer,verifyFederationSignature,signFederation,
 federationDigest,fetchCurrentConsent,sendFederationTransfer,sendFederationReceipt,
 type FederationPeer,type FederationSigningIdentity,type FederationSignature,
} from '../iss-federation-wire';
import {validateCareReferralPayload,validateReferralStatusPayload} from '../iss-referral-payload';

export type FederationRuntime={peers:FederationPeer[];identities:FederationSigningIdentity[];sourceRevision:string;now:()=>number;fetchImpl:typeof fetch};
const APP='dis',TOKEN=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function requireValue(value:unknown,message:string,status=409):asserts value{if(!value)throw new OrganizationError(message,status);}
function object(input:unknown):input is Record<string,any>{return !!input&&typeof input==='object'&&!Array.isArray(input);}
function exact(input:unknown,keys:string[]):asserts input is Record<string,any>{requireValue(object(input)&&Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k)),'Invalid federation request',400);}
const iso=(ms:number)=>new Date(ms).toISOString();
const retentionEnd=(e:TransferEnvelope,link:any,admittedAt:number)=>Math.min(Date.parse(e.consent.expiresAt),new Date(link.expires_at).getTime(),admittedAt+30*86400000);
function retainedPayload(row:any,now:number){requireValue(row.payload!==null&&new Date(row.payload_retention_until).getTime()>now,'This transfer body is no longer retained; request a new consented transfer',410);}
const scope=(e:TransferScope):TransferScope=>({senderAppId:e.senderAppId,senderTenantId:e.senderTenantId,recipientAppId:e.recipientAppId,recipientTenantId:e.recipientTenantId,subjectLinkId:e.subjectLinkId});
function linkScope(row:any):TransferScope{return{senderAppId:row.sender_app,senderTenantId:row.sender_tenant,recipientAppId:row.recipient_app,recipientTenantId:row.recipient_tenant,subjectLinkId:row.id};}
function identity(runtime:FederationRuntime,tenant:string){const id=runtime.identities.find(i=>i.appId===APP&&i.tenantId===tenant);requireValue(id,'This application tenant has no configured signing identity',503);return id;}
export function federationRuntime(env:NodeJS.ProcessEnv=process.env):FederationRuntime{
 requireValue(env.ISS_FEDERATION_PEERS_JSON&&env.ISS_FEDERATION_SIGNING_IDENTITIES_JSON,'Private cross-platform connections are not configured',503);
 let peers,identities;try{peers=parseFederationPeers(JSON.parse(env.ISS_FEDERATION_PEERS_JSON));identities=JSON.parse(env.ISS_FEDERATION_SIGNING_IDENTITIES_JSON);}catch{throw new OrganizationError('Federation configuration is invalid',503);}
 requireValue(Array.isArray(identities)&&identities.length>0&&identities.length<=100&&identities.every(i=>object(i)&&i.appId===APP&&TOKEN.test(i.tenantId)&&TOKEN.test(i.keyId)&&typeof i.privateKeyPem==='string'&&i.privateKeyPem.length<=8192)&&new Set(identities.map(i=>i.tenantId)).size===identities.length,'Federation signing scopes are invalid',503);
 const sourceRevision=env.RAILWAY_GIT_COMMIT_SHA||env.VERCEL_GIT_COMMIT_SHA||env.DIS_SOURCE_REVISION||'';
 requireValue(/^[a-f0-9]{40}$/.test(sourceRevision),'The exact running source revision is required',503);
 return{peers,identities,sourceRevision,now:Date.now,fetchImpl:fetch};
}
async function ownedLink(db:Queryable,org:string,actor:string,id:string,now:number){
 requireValue(TOKEN.test(id),'Invalid subject link',400);
 const row=(await db.query('SELECT * FROM public.dis_federation_lock_link($1,$2,$3)',[id,org,actor])).rows[0];
 requireValue(row&&row.state==='VERIFIED'&&new Date(row.expires_at).getTime()>now,'A current independently verified subject link is required',403);return row;
}
/** Call only after cryptographic peer verification. The link maps a remote
 * scoped identifier to an existing local owner; no supplied local user is used. */
async function peerLink(db:Queryable,e:TransferScope,peer:FederationPeer,now:number){
 await db.query("SELECT set_config('dis.federation.peer_app',$1,true),set_config('dis.federation.peer_tenant',$2,true)",[peer.appId,peer.tenantId]);
 let row=(await db.query('SELECT * FROM dis_federation_links WHERE id=$1',[e.subjectLinkId])).rows[0];
 requireValue(row&&Object.entries(scope(e)).every(([key,value])=>linkScope(row)[key as keyof TransferScope]===value),'This peer has no matching verified subject link',403);
 requireValue(row.state==='VERIFIED'&&new Date(row.expires_at).getTime()>now,'Subject link is revoked or expired',403);
 await db.query("SELECT set_config('dis.subject_id',$1,true)",[row.owner_subject]);
 await lockOrganization(db,row.organization_id,row.owner_subject);
 row=await ownedLink(db,row.organization_id,row.owner_subject,row.id,now);
 requireValue(Object.entries(scope(e)).every(([key,value])=>linkScope(row)[key as keyof TransferScope]===value),'The verified subject scope changed while waiting',403);return row;
}
async function transferRow(db:Queryable,org:string,actor:string,id:string){
 const row=(await db.query('SELECT * FROM dis_federation_transfers WHERE id=$1 AND organization_id=$2 AND owner_subject=$3',[uuid(id),org,actor])).rows[0];
 requireValue(row,'Transfer unavailable',404);return row;
}
async function boundSource(db:Queryable,org:string,actor:string,id:string,version:number,hash:string){
 const row=await getRecord(db,org,uuid(id));
 requireValue(row.owner_subject===actor&&row.version===version&&row.digest===hash,'Only your exact current source record can authorize this transfer',403);
 requireValue(!(row.body?.contributors||[]).some((s:string)=>s!==actor),'A jointly authored source requires a separate contributor-approved disclosure workflow',403);return row;
}
async function currentGrant(db:Queryable,row:any,link:any,now:number):Promise<ActiveConsentGrant|null>{
 const grant=(await db.query('SELECT * FROM dis_federation_grants WHERE id=$1 AND organization_id=$2 AND owner_subject=$3 FOR SHARE',[row.envelope.consent.grantId,row.organization_id,row.owner_subject])).rows[0];
 if(!grant||grant.state!=='ACTIVE'||grant.revision!==row.envelope.consent.revision||grant.payload_sha256!==row.envelope.payloadSha256||grant.link_id!==link.id||new Date(grant.expires_at).getTime()<=now)return null;
 try{await boundSource(db,row.organization_id,row.owner_subject,grant.source_record_id,grant.source_version,grant.source_digest);}catch{return null;}
 return grant.grant_body;
}
async function rateLimit(db:Queryable,org:string,actor:string){
 const row=(await db.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE created_at>now()-interval '1 minute')::int AS recent FROM dis_federation_transfers WHERE organization_id=$1 AND owner_subject=$2 AND created_at>now()-interval '1 day'",[org,actor])).rows[0];
 requireValue(row.total<100&&row.recent<10,'The bounded handoff limit has been reached; review existing transfers',429);
}
async function lastReceipt(db:Queryable,row:any){return row.last_receipt_sha256?(await db.query('SELECT * FROM dis_federation_receipts WHERE transfer_id=$1 AND sha256=$2',[row.id,row.last_receipt_sha256])).rows[0]:null;}
async function persistReceipt(db:Queryable,row:any,receipt:TransferReceipt,signature:FederationSignature,queue:boolean){
 const hash=federationDigest(receipt),prior=(await db.query('SELECT * FROM dis_federation_receipts WHERE id=$1',[receipt.receiptId])).rows[0];
 if(prior){requireValue(prior.sha256===hash&&prior.transfer_id===row.id,'Receipt identifier already binds different content');return{received:true,receiptId:receipt.receiptId,sha256:hash,replayed:true};}
 assertReceiptMatchesTransfer(receipt,row.envelope);
 const revocationBranch=receipt.status==='REVOKED'||row.state==='REVOKED';
 const previous=revocationBranch?(receipt.previousReceiptSha256?(await db.query('SELECT * FROM dis_federation_receipts WHERE transfer_id=$1 AND sha256=$2',[row.id,receipt.previousReceiptSha256])).rows[0]:null):await lastReceipt(db,row);
 requireValue(!receipt.previousReceiptSha256||previous,'Receipt predecessor has not been retained');
 // A remote signature establishes source authenticity, not local qualified
 // outcome verification. That transition requires its own reviewed evidence.
 requireValue(receipt.status!=='OUTCOME_VERIFIED','Independent qualified outcome evidence has not been established',403);
 assertReceiptTransition(previous?.receipt||null,receipt,{previousReceiptSha256:revocationBranch?receipt.previousReceiptSha256:row.last_receipt_sha256||null});
 await db.query('INSERT INTO dis_federation_receipts(id,transfer_id,organization_id,owner_subject,receipt,signature,sha256) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7)',[receipt.receiptId,row.id,row.organization_id,row.owner_subject,JSON.stringify(receipt),JSON.stringify(signature),hash]);
 const terminal=row.state==='REVOKED'&&receipt.status!=='REVOKED';
 if(!terminal)await db.query('UPDATE dis_federation_transfers SET state=$1,last_receipt_sha256=$2,version=version+1,updated_at=now(),last_error_code=NULL,dispatch_lease_id=NULL,dispatch_lease_until=NULL WHERE id=$3',[receipt.status,hash,row.id]);
 if(queue)await db.query('INSERT INTO dis_federation_receipt_deliveries(receipt_id,organization_id,owner_subject) VALUES($1,$2,$3)',[receipt.receiptId,row.organization_id,row.owner_subject]);
 if(!terminal){row.state=receipt.status;row.last_receipt_sha256=hash;row.version++;}
 return{received:true,receiptId:receipt.receiptId,sha256:hash,replayed:false};
}
async function issueReceipt(db:Queryable,row:any,runtime:FederationRuntime,status:TransferReceipt['status'],actorRef:string,evidence:TransferReceipt['evidence'],senderRevocation=false){
 const e=row.envelope as TransferEnvelope,id=identity(runtime,senderRevocation?e.senderTenantId:e.recipientTenantId);
 const receipt:TransferReceipt={schemaVersion:ISS_FEDERATION_VERSION,...scope(e),receiptId:randomUUID(),transferId:e.transferId,correlationId:e.correlationId,payloadSha256:e.payloadSha256,grantId:e.consent.grantId,grantRevision:e.consent.revision,issuerAppId:id.appId,issuerTenantId:id.tenantId,actorRef,status,issuedAt:iso(runtime.now()),previousReceiptSha256:row.last_receipt_sha256||null,evidence};
 requireValue(validateTransferReceipt(receipt,{nowMs:runtime.now()}).ok,'Receipt evidence is invalid');
 const signature=signFederation('receipt',receipt,id);await persistReceipt(db,row,receipt,signature,true);return{receipt,signature,replayed:false};
}
async function ownerCheckIns(db:Queryable,org:string,actor:string,ids:string[]){
 if(!ids.length)return [];
 return (await db.query(`SELECT id,version,body->>'transferId' AS transfer_id,body->>'experience' AS experience,updated_at
 FROM dis_organization_records WHERE organization_id=$1 AND owner_subject=$2 AND visibility='private'
 AND kind='evidence' AND body->>'schemaVersion'=$3 AND body->>'transferId'=ANY($4::text[])`,[org,actor,checkSchema,ids])).rows;
}

/** Local, explicit, private self-report. No partner dispatch or outcome attestation. */
export async function saveReferralCheckIn(db:Queryable,org:string,actor:string,input:unknown){
 exact(input,['transferId','expectedVersion','experience','confirmed']);
 requireValue(input.confirmed===true&&typeof input.experience==='string'&&Object.hasOwn(EXPERIENCE,input.experience),'Confirm a listed personal experience',400);
 await lockOrganization(db,org,actor);
 const transfer=await transferRow(db,org,actor,input.transferId);
 requireValue(transfer.direction==='OUTBOUND'&&['RECEIVED','ACCEPTED','APPLIED','OUTCOME_REPORTED','OUTCOME_VERIFIED'].includes(transfer.state),'A received, active outgoing referral is required');
 const grant=await db.query("SELECT id FROM dis_federation_grants WHERE id=$1 AND state='ACTIVE' AND expires_at>clock_timestamp() AND organization_id=$2 AND owner_subject=$3",[transfer.envelope.consent.grantId,org,actor]);
 requireValue(grant.rows.length===1,'The referral authorization is no longer active',403);
 const rows=await ownerCheckIns(db,org,actor,[transfer.id]);
 requireValue(rows.length<=1,'Conflicting follow-up records require review');
 const current=rows[0];
 requireValue(input.expectedVersion===(current?.version??0),'Refresh the current private check-in before saving');
 if(current?.experience===input.experience)return {recordId:current.id,version:current.version,benefitVerified:false,sent:false};
 const body={schemaVersion:checkSchema,transferId:transfer.id,experience:input.experience,classification:'OWNER_REPORTED_NOT_INDEPENDENTLY_VERIFIED'};
 const id=current?.id??randomUUID();
 const values=[id,org,actor,JSON.stringify(body),digest(body)];
 const saved=current?
  await db.query("UPDATE dis_organization_records SET body=$4::jsonb,digest=$5,version=version+1,updated_at=now(),last_editor=$3 WHERE id=$1 AND organization_id=$2 AND owner_subject=$3 AND version=$6 AND kind='evidence' AND visibility='private' RETURNING version",[...values,current.version]):
  await db.query("INSERT INTO dis_organization_records(id,organization_id,owner_subject,last_editor,kind,title,body,digest,visibility) VALUES($1,$2,$3,$3,'evidence','Private referral check-in',$4::jsonb,$5,'private') RETURNING version",values);
 requireValue(saved.rows.length===1,'Refresh the current private check-in before saving');
 return {recordId:id,version:saved.rows[0].version,benefitVerified:false,sent:false};
}
export async function federationSnapshot(db:Queryable,org:string,actor:string){
 await membership(db,org,actor);
 await purgeFederationPayloads(db,org,actor);
 const links=(await db.query('SELECT id,sender_app,sender_tenant,recipient_app,recipient_tenant,state,expires_at,authority_reference FROM dis_federation_links WHERE organization_id=$1 AND owner_subject=$2 ORDER BY id LIMIT 100',[org,actor])).rows;
 const transfers=(await db.query("SELECT id,direction,state,version,envelope,CASE WHEN payload_retention_until>now() AND state NOT IN ('REVOKED','REJECTED') THEN payload ELSE NULL END AS payload,payload_retention_until,payload_purged_at,payload_purge_reason,last_error_code,dispatch_lease_until,created_at,updated_at FROM dis_federation_transfers WHERE organization_id=$1 AND owner_subject=$2 ORDER BY created_at DESC,id LIMIT 100",[org,actor])).rows;
 const receipts=(await db.query('SELECT r.transfer_id,r.receipt,r.signature,r.sha256,d.state AS delivery_state,d.attempts FROM dis_federation_receipts r LEFT JOIN dis_federation_receipt_deliveries d ON d.receipt_id=r.id WHERE r.organization_id=$1 AND r.owner_subject=$2 ORDER BY r.created_at DESC,r.id LIMIT 300',[org,actor])).rows;
 const checks=await ownerCheckIns(db,org,actor,transfers.filter(row=>row.direction==='OUTBOUND').map(row=>row.id));
 return{links,transfers:transfers.map(row=>({...row,checkIn:checks.find(c=>c.transfer_id===row.id)??null,bodyRetained:row.payload!==null,...(row.direction==='INBOUND'?{payload:null,previewRequired:row.state==='RECEIVED'&&row.payload!==null}:{})})),receipts,receiptDelivery:await receiptDeliverySummary(db,org,actor),limit:100,notice:'Records stay with their custodians. Every transfer requires an exact subject link, purpose, consent, source and receipt. Receipt status does not establish health or social benefit.'};
}
/** Consumed by authenticated snapshot and action boundaries. A periodic operator
 * sweep is still required to remove bodies in accounts with no later activity. */
export async function purgeFederationPayloads(db:Queryable,org:string,actor:string){
 const member=await lockOrganization(db,org,actor,false);if(member.role==='viewer')return{purged:0,cleanupState:'WRITE_OWNER_REQUIRED'};
 const result=await db.query("UPDATE dis_federation_transfers SET payload=NULL,payload_purged_at=now(),payload_purge_reason=CASE WHEN state IN ('REVOKED','REJECTED') THEN 'PERMISSION_WITHDRAWN' WHEN direction='INBOUND' AND state='APPLIED' THEN 'APPLIED_PRIVATE_EVIDENCE_RETAINED' ELSE 'RETENTION_EXPIRED' END WHERE organization_id=$1 AND owner_subject=$2 AND payload IS NOT NULL AND (state IN ('REVOKED','REJECTED') OR (direction='INBOUND' AND state='APPLIED') OR payload_retention_until<=now()) RETURNING id",[org,actor]);return{purged:result.rows.length};
}
export async function prepareCareReferral(db:Queryable,org:string,actor:string,input:any,runtime:FederationRuntime){
 exact(input,['requestId','linkId','payload','consentExpiresAt','confirmed']);uuid(input.requestId);requireValue(input.confirmed===true,'Review and confirm this exact disclosure before preparing it',400);await lockOrganization(db,org,actor);
 const now=runtime.now(),link=await ownedLink(db,org,actor,text(input.linkId,128,true),now),id=identity(runtime,link.sender_tenant);
 requireValue(link.sender_app===APP,'Choose an outbound subject link');registeredFederationPeer(runtime.peers,link.recipient_app,link.recipient_tenant,now);
 const parsed=validateCareReferralPayload(input.payload,{nowMs:now});requireValue(parsed.ok,'A bounded care referral with a current source reference is required',400);const payload=parsed.value;
 await boundSource(db,org,actor,payload.sourceRecord.id,payload.sourceRecord.version,payload.sourceRecord.sha256);
 const prior=(await db.query('SELECT * FROM dis_federation_transfers WHERE id=$1',[input.requestId])).rows[0];
 if(prior){requireValue(prior.organization_id===org&&prior.owner_subject===actor&&prior.direction==='OUTBOUND'&&prior.link_id===link.id&&prior.envelope.payloadSha256===federationDigest(payload)&&prior.envelope.consent.expiresAt===input.consentExpiresAt,'This request already identifies a different transfer');return{transferId:prior.id,envelope:prior.envelope,payload:prior.payload,version:prior.version,state:prior.state,sent:!['PREPARED'].includes(prior.state)};}
 await rateLimit(db,org,actor);
 const expires=Date.parse(input.consentExpiresAt);requireValue(Number.isFinite(expires)&&iso(expires)===input.consentExpiresAt&&expires>now+60000&&expires<=now+30*86400000&&expires<=new Date(link.expires_at).getTime(),'Consent must expire within 30 days and before the subject link',400);
 const grant:ActiveConsentGrant={...linkScope(link),grantId:randomUUID(),revision:1,status:'ACTIVE',purpose:'care_coordination',dataCategories:['referral'],expiresAt:iso(expires)};
 const hash=federationDigest(payload),envelope:TransferEnvelope={schemaVersion:ISS_FEDERATION_VERSION,...linkScope(link),transferId:input.requestId,correlationId:randomUUID(),idempotencyKey:input.requestId,purpose:grant.purpose,dataCategories:grant.dataCategories,consent:{grantId:grant.grantId,revision:1,expiresAt:grant.expiresAt},issuedAt:iso(now),expiresAt:iso(Math.min(now+300000,expires)),payloadSha256:hash,sourceRevision:runtime.sourceRevision,provenance:{evidenceClass:'SOURCE_REPORTED',sourceRecordIds:[payload.sourceRecord.id],capturedAt:iso(now)}};
 requireValue(validateTransferEnvelope(envelope,{nowMs:now}).ok,'The prepared handoff violates its boundary');
 await db.query('INSERT INTO dis_federation_grants(id,organization_id,owner_subject,link_id,revision,state,grant_body,payload_sha256,source_record_id,source_version,source_digest,expires_at) VALUES($1,$2,$3,$4,1,\'ACTIVE\',$5::jsonb,$6,$7,$8,$9,$10)',[grant.grantId,org,actor,link.id,JSON.stringify(grant),hash,payload.sourceRecord.id,payload.sourceRecord.version,payload.sourceRecord.sha256,grant.expiresAt]);
 const signature=signFederation('transfer',envelope,id);
 await db.query('INSERT INTO dis_federation_transfers(id,organization_id,owner_subject,link_id,direction,sender_app,sender_tenant,idempotency_key,envelope,payload,signature,envelope_sha256,state,payload_retention_until) VALUES($1,$2,$3,$4,\'OUTBOUND\',$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11,\'PREPARED\',$12)',[envelope.transferId,org,actor,link.id,envelope.senderAppId,envelope.senderTenantId,envelope.idempotencyKey,JSON.stringify(envelope),JSON.stringify(payload),JSON.stringify(signature),federationDigest(envelope),iso(retentionEnd(envelope,link,now))]);
 return{transferId:envelope.transferId,envelope,payload,version:1,state:'PREPARED',sent:false};
}
export async function claimTransferDispatch(db:Queryable,org:string,actor:string,id:string,version:number,runtime:FederationRuntime){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id),now=runtime.now();
 const abandoned=row.state==='DISPATCHING'&&row.dispatch_lease_until&&new Date(row.dispatch_lease_until).getTime()<=now;
 requireValue(row.direction==='OUTBOUND'&&row.version===version&&(['PREPARED','UNCONFIRMED'].includes(row.state)||abandoned),'Refresh this transfer before dispatching');
 retainedPayload(row,now);const link=await ownedLink(db,org,actor,row.link_id,now);requireValue(await currentGrant(db,row,link,now),'Consent or the bound source is no longer current',403);
 requireValue(validateTransferEnvelope(row.envelope,{nowMs:now}).ok,'The dispatch window expired. Prepare a fresh handoff after checking prior receipts.');
 const lease=randomUUID();await db.query("UPDATE dis_federation_transfers SET state='DISPATCHING',version=version+1,updated_at=now(),dispatch_lease_id=$2,dispatch_lease_until=$3 WHERE id=$1",[row.id,lease,iso(now+30000)]);return{...row,dispatch_lease_id:lease};
}
export async function dispatchTransfer(row:any,runtime:FederationRuntime){return sendFederationTransfer({envelope:row.envelope,payload:row.payload,senderIdentity:identity(runtime,row.envelope.senderTenantId),peers:runtime.peers,fetchImpl:runtime.fetchImpl,now:runtime.now});}
export async function finishTransferDispatch(db:Queryable,org:string,actor:string,id:string,result:any|null,runtime:FederationRuntime,leaseId?:string){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id);
 if(!result){if(row.state==='DISPATCHING'&&leaseId&&row.dispatch_lease_id===leaseId)await db.query("UPDATE dis_federation_transfers SET state='UNCONFIRMED',last_error_code='DELIVERY_NOT_CONFIRMED',dispatch_lease_id=NULL,dispatch_lease_until=NULL,version=version+1,updated_at=now() WHERE id=$1",[id]);return{state:row.last_receipt_sha256?row.state:'UNCONFIRMED',delivered:false};}
 verifyFederationSignature('receipt',result.receipt,result.signature,runtime.peers,{expectedAppId:row.envelope.recipientAppId,expectedTenantId:row.envelope.recipientTenantId,nowMs:runtime.now()});
 requireValue(validateTransferReceipt(result.receipt,{nowMs:runtime.now()}).ok,'The receiver returned an invalid receipt');return persistReceipt(db,row,result.receipt,result.signature,false);
}
function retainedProof(row:any,receipt:any):RetainedTransferProof{return{envelopeSha256:row.envelope_sha256,payloadSha256:row.envelope.payloadSha256,grantRevision:row.envelope.consent.revision,receiptId:receipt.receipt.receiptId,admittedAt:receipt.receipt.issuedAt,signatureVerified:true};}
export async function introspectFederationConsent(db:Queryable,input:unknown,runtime:FederationRuntime){
 exact(input,['request','signature']);let now=runtime.now();const parsed=validateConsentCheckRequest(input.request,{nowMs:now});requireValue(parsed.ok,'Invalid consent check',400);const request=parsed.value;
 requireValue(request.senderAppId===APP,'Wrong consent custodian',403);const signer=identity(runtime,request.senderTenantId);
 const peer=verifyFederationSignature('consent-check',request,input.signature,runtime.peers,{expectedAppId:request.recipientAppId,expectedTenantId:request.recipientTenantId,nowMs:now});
 const link=await peerLink(db,request,peer,now),row=await transferRow(db,link.organization_id,link.owner_subject,request.transferId);
 now=runtime.now();requireValue(validateConsentCheckRequest(request,{nowMs:now}).ok&&new Date(link.expires_at).getTime()>now,'The consent check expired while waiting',403);
 requireValue(row.direction==='OUTBOUND','Wrong consent direction',403);assertConsentCheckMatchesTransfer(request,row.envelope,row.envelope_sha256);
 requireValue(!(await db.query('SELECT nonce FROM dis_federation_consent_checks WHERE nonce=$1',[request.nonce])).rows.length,'Consent check was already consumed');
 let active=['DISPATCHING','UNCONFIRMED','RECEIVED','ACCEPTED','APPLIED','OUTCOME_REPORTED'].includes(row.state);
 if(request.phase==='ADMISSION')active=active&&validateTransferEnvelope(row.envelope,{nowMs:now}).ok;
 else{
  const prior=(await db.query("SELECT * FROM dis_federation_receipts WHERE transfer_id=$1 AND receipt->>'status'='RECEIVED' ORDER BY created_at LIMIT 1",[row.id])).rows[0];
  if(!prior)active=false;else{verifyFederationSignature('receipt',prior.receipt,prior.signature,runtime.peers,{expectedAppId:row.envelope.recipientAppId,expectedTenantId:row.envelope.recipientTenantId,nowMs:now});assertRetainedTransfer(row.envelope,retainedProof(row,prior),row.envelope_sha256,now);}
 }
 const grant=active?await currentGrant(db,row,link,now):null;
 now=runtime.now();requireValue(validateConsentCheckRequest(request,{nowMs:now}).ok&&new Date(link.expires_at).getTime()>now&&(!grant||Date.parse(grant.expiresAt)>now),'The consent check is no longer current',403);
 const result:ConsentCheckResult={schemaVersion:ISS_FEDERATION_VERSION,active:!!grant,currentRevision:grant?.revision??null,evaluatedAt:iso(now),expiresAt:iso(Math.min(now+30000,Date.parse(request.expiresAt))),requestDigest:federationDigest(request),...(grant?{grant}:{})};
 const signature=signFederation('consent-result',result,signer);
 await db.query('INSERT INTO dis_federation_consent_checks(nonce,organization_id,owner_subject,request_sha256,transfer_id,result,signature) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)',[request.nonce,row.organization_id,row.owner_subject,result.requestDigest,row.id,JSON.stringify(result),JSON.stringify(signature)]);return{result,signature};
}
export async function receiveFederationReceipt(db:Queryable,input:unknown,runtime:FederationRuntime){
 exact(input,['receipt','signature']);const parsed=validateTransferReceipt(input.receipt,{nowMs:runtime.now()});requireValue(parsed.ok,'Invalid transfer receipt',400);const r=parsed.value;
 const peer=verifyFederationSignature('receipt',r,input.signature,runtime.peers,{expectedAppId:r.issuerAppId,expectedTenantId:r.issuerTenantId,nowMs:runtime.now()});
 const link=await peerLink(db,r,peer,runtime.now()),row=await transferRow(db,link.organization_id,link.owner_subject,r.transferId);
 requireValue((row.direction==='OUTBOUND'&&r.issuerAppId===row.envelope.recipientAppId&&r.issuerTenantId===row.envelope.recipientTenantId)||(row.direction==='INBOUND'&&r.status==='REVOKED'&&r.issuerAppId===row.envelope.senderAppId&&r.issuerTenantId===row.envelope.senderTenantId),'Receipt issuer cannot change this transfer',403);
 const result=await persistReceipt(db,row,r,input.signature,false);if(r.status==='REVOKED')await purgeFederationPayloads(db,row.organization_id,row.owner_subject);return{received:true,receiptId:result.receiptId,sha256:result.sha256};
}
async function matchedReferral(db:Queryable,row:any,payload:any){
 const matches=(await db.query("SELECT t.id FROM dis_federation_transfers t JOIN dis_federation_receipts r ON r.transfer_id=t.id JOIN dis_federation_grants g ON g.id=(t.envelope->'consent'->>'grantId')::uuid WHERE t.organization_id=$1 AND t.owner_subject=$2 AND t.direction='OUTBOUND' AND t.state NOT IN ('REVOKED','REJECTED') AND g.state='ACTIVE' AND g.expires_at>now() AND t.envelope->>'recipientAppId'=$3 AND t.envelope->>'recipientTenantId'=$4 AND t.envelope->>'senderTenantId'=$5 AND r.receipt->>'status'='APPLIED' AND r.receipt->'evidence'->>'recordId'=$6",[row.organization_id,row.owner_subject,row.envelope.senderAppId,row.envelope.senderTenantId,row.envelope.recipientTenantId,payload.referralId])).rows;
 requireValue(matches.length===1,'The status report does not match an established referral for this person',403);return matches[0].id;
}
export async function receiveFederationTransfer(db:Queryable,input:unknown,runtime:FederationRuntime){
 exact(input,['envelope','payload','signature']);const parsed=validateTransferEnvelope(input.envelope,{nowMs:runtime.now()});requireValue(parsed.ok,'Invalid or expired transfer envelope',400);const e=parsed.value;
 requireValue(e.recipientAppId===APP&&e.purpose==='care_coordination'&&e.dataCategories.length===1&&e.dataCategories[0]==='referral_status'&&e.provenance.evidenceClass==='SOURCE_REPORTED','This recipient accepts matched referral reports only',403);
 const payload=validateReferralStatusPayload(input.payload,{nowMs:runtime.now()});requireValue(payload.ok,'Invalid referral report',400);
 const peer=verifyFederationSignature('transfer',e,input.signature,runtime.peers,{expectedAppId:e.senderAppId,expectedTenantId:e.senderTenantId,nowMs:runtime.now()}),link=await peerLink(db,e,peer,runtime.now());
 requireValue(link.recipient_subject_ref===link.owner_subject,'The recipient identity mapping is not established',403);
 const prior=(await db.query('SELECT * FROM dis_federation_transfers WHERE sender_app=$1 AND sender_tenant=$2 AND idempotency_key=$3',[e.senderAppId,e.senderTenantId,e.idempotencyKey])).rows[0];
 if(prior){requireValue(prior.envelope_sha256===federationDigest(e)&&federationDigest(input.payload)===e.payloadSha256,'A replay attempted to change the retained transfer');requireValue(prior.state!=='REVOKED','This transfer has been revoked',403);const r=(await db.query("SELECT * FROM dis_federation_receipts WHERE transfer_id=$1 AND receipt->>'status'='RECEIVED' ORDER BY created_at LIMIT 1",[prior.id])).rows[0];requireValue(r,'The retained admission has no receipt');return{receipt:r.receipt,signature:r.signature,replayed:true};}
 const row:any={id:e.transferId,organization_id:link.organization_id,owner_subject:link.owner_subject,envelope:e,payload:payload.value,envelope_sha256:federationDigest(e),last_receipt_sha256:null,version:1};
 await matchedReferral(db,row,payload.value);await rateLimit(db,row.organization_id,row.owner_subject);
 const check=await fetchCurrentConsent({envelope:e,recipientIdentity:identity(runtime,e.recipientTenantId),peers:runtime.peers,fetchImpl:runtime.fetchImpl,now:runtime.now});
 const authorization=authorizeTransferEnvelope(e,{nowMs:runtime.now(),authenticatedPeer:{...peer,signatureVerified:true},recipientAppId:APP,recipientTenantId:e.recipientTenantId,grant:check.result.grant||null,subjectLink:{...linkScope(link),status:link.state,recipientSubjectRef:link.recipient_subject_ref,expiresAt:iso(new Date(link.expires_at).getTime())},payloadSha256:federationDigest(input.payload),payloadByteLength:Buffer.byteLength(canonicalJson(input.payload))});
 requireValue(authorization.ok,'Current source consent and recipient scope did not authorize this transfer',403);
 await db.query('INSERT INTO dis_federation_transfers(id,organization_id,owner_subject,link_id,direction,sender_app,sender_tenant,idempotency_key,envelope,payload,signature,consent_check,envelope_sha256,state,payload_retention_until) VALUES($1,$2,$3,$4,\'INBOUND\',$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12,\'RECEIVED\',$13)',[row.id,row.organization_id,row.owner_subject,link.id,e.senderAppId,e.senderTenantId,e.idempotencyKey,JSON.stringify(e),JSON.stringify(payload.value),JSON.stringify(input.signature),JSON.stringify(check),row.envelope_sha256,iso(retentionEnd(e,link,runtime.now()))]);
 const result=await issueReceipt(db,row,runtime,'RECEIVED','dis:inbox',{kind:'DELIVERY',recordId:row.id,sha256:row.envelope_sha256,observedAt:iso(runtime.now())});assertFreshConsent(check.result,runtime.now(),link);return result;
}
async function authorizePendingReport(db:Queryable,row:any,runtime:FederationRuntime){
 const org=row.organization_id,actor=row.owner_subject,e=row.envelope as TransferEnvelope;
 requireValue(row.direction==='INBOUND'&&row.state==='RECEIVED','A current pending report is required');retainedPayload(row,runtime.now());
 const link=await ownedLink(db,org,actor,row.link_id,runtime.now()),previous=await lastReceipt(db,row);requireValue(previous?.receipt.status==='RECEIVED','Original signed admission is missing');
 const peer=verifyFederationSignature('transfer',e,row.signature,runtime.peers,{expectedAppId:e.senderAppId,expectedTenantId:e.senderTenantId,nowMs:runtime.now()}),proof=retainedProof(row,previous);
 const check=await fetchCurrentConsent({envelope:e,recipientIdentity:identity(runtime,e.recipientTenantId),peers:runtime.peers,fetchImpl:runtime.fetchImpl,now:runtime.now,phase:'APPLY',retainedTransfer:proof});
 const authorization=authorizeTransferEnvelope(e,{nowMs:runtime.now(),phase:'APPLY',retainedTransfer:proof,envelopeSha256:row.envelope_sha256,authenticatedPeer:{...peer,signatureVerified:true},recipientAppId:APP,recipientTenantId:e.recipientTenantId,grant:check.result.grant||null,subjectLink:{...linkScope(link),status:link.state,recipientSubjectRef:link.recipient_subject_ref,expiresAt:iso(new Date(link.expires_at).getTime())},payloadSha256:federationDigest(row.payload),payloadByteLength:Buffer.byteLength(canonicalJson(row.payload))});
 requireValue(authorization.ok,'The source consent or subject link no longer permits application',403);const related=await matchedReferral(db,row,row.payload);assertFreshConsent(check.result,runtime.now(),link);retainedPayload(row,runtime.now());return{link,check,related};
}
export async function previewReferralReport(db:Queryable,org:string,actor:string,id:string,version:number,runtime:FederationRuntime){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id);requireValue(row.version===version,'Refresh the received report before previewing');
 const {link,check}=await authorizePendingReport(db,row,runtime);const expiresAt=iso(Math.min(Date.parse(check.result.expiresAt),Date.parse(check.result.grant!.expiresAt),new Date(link.expires_at).getTime(),new Date(row.payload_retention_until).getTime()));return{transferId:row.id,payload:row.payload,payloadSha256:row.envelope.payloadSha256,expiresAt,claimValidation:'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED'};
}
export async function applyReferralReport(db:Queryable,org:string,actor:string,id:string,version:number,runtime:FederationRuntime,reviewedPayloadSha256:string){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id),e=row.envelope as TransferEnvelope;
 requireValue(row.version===version&&reviewedPayloadSha256===e.payloadSha256,'Review this exact received payload before accepting responsibility');
 const {link,check,related}=await authorizePendingReport(db,row,runtime);
 await issueReceipt(db,row,runtime,'ACCEPTED',actor,{kind:'RESPONSIBILITY',recordId:row.id,sha256:row.envelope_sha256,observedAt:iso(runtime.now())});
 const recordId=randomUUID(),body={federation:{transferId:row.id,correlationId:e.correlationId,relatedTransferId:related,sourceAppId:e.senderAppId,sourceTenantId:e.senderTenantId,envelopeSha256:row.envelope_sha256,payloadSha256:e.payloadSha256},referralReport:row.payload,claimValidation:'SOURCE_REPORTED_NOT_INDEPENDENTLY_VERIFIED',acceptedBy:actor,acceptedAt:iso(runtime.now())};
 await db.query("INSERT INTO dis_organization_records(id,organization_id,owner_subject,last_editor,kind,title,body,digest,visibility) VALUES($1,$2,$3,$3,'evidence','Referral status received',$4::jsonb,$5,'private')",[recordId,org,actor,JSON.stringify(body),digest(body)]);
 await db.query('UPDATE dis_federation_transfers SET consent_check=$1::jsonb WHERE id=$2',[JSON.stringify(check),row.id]);
 const result=await issueReceipt(db,row,runtime,'APPLIED',actor,{kind:'APPLICATION',recordId,sha256:digest(body),observedAt:iso(runtime.now())});assertFreshConsent(check.result,runtime.now(),link);retainedPayload(row,runtime.now());await purgeFederationPayloads(db,org,actor);return{...result,recordId,benefitVerified:false};
}
export async function revokeFederationGrant(db:Queryable,org:string,actor:string,id:string,version:number,runtime:FederationRuntime){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id);requireValue(row.direction==='OUTBOUND'&&row.version===version&&row.state!=='REVOKED','Refresh the current outgoing transfer');
 const grant=(await db.query('SELECT * FROM dis_federation_grants WHERE id=$1',[row.envelope.consent.grantId])).rows[0];requireValue(grant,'Source consent unavailable');
 const updated={...grant.grant_body,status:'REVOKED',revision:grant.revision+1};
 await db.query("UPDATE dis_federation_grants SET state='REVOKED',revision=revision+1,grant_body=$1::jsonb,updated_at=now() WHERE id=$2",[JSON.stringify(updated),grant.id]);
 const result=await issueReceipt(db,row,runtime,'REVOKED',actor,{kind:'REVOCATION',recordId:grant.id,sha256:federationDigest(updated),observedAt:iso(runtime.now())},true);await purgeFederationPayloads(db,org,actor);return result;
}
function assertFreshConsent(result:ConsentCheckResult,now:number,link:any){requireValue(result.active&&Date.parse(result.expiresAt)>now&&result.grant&&Date.parse(result.grant.expiresAt)>now&&new Date(link.expires_at).getTime()>now,'The consent response or subject link expired before application',403);}
export async function receiptDeliverySummary(db:Queryable,org:string,actor:string){
 await membership(db,org,actor);const row=(await db.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE state='DELIVERED')::int AS acknowledged,count(*) FILTER(WHERE state<>'DELIVERED')::int AS pending,count(*) FILTER(WHERE state<>'DELIVERED' AND attempts>=5)::int AS exhausted FROM dis_federation_receipt_deliveries WHERE organization_id=$1 AND owner_subject=$2",[org,actor])).rows[0];
 return{...row,queueState:row.total===0?'EMPTY':row.pending===0?'DRAINED':'PENDING'};
}
export async function recoverDispatchLease(db:Queryable,org:string,actor:string,id:string,version:number,runtime:FederationRuntime){
 await lockOrganization(db,org,actor);const row=await transferRow(db,org,actor,id);requireValue(row.version===version&&row.state==='DISPATCHING'&&row.dispatch_lease_until&&new Date(row.dispatch_lease_until).getTime()<=runtime.now(),'There is no expired dispatch lease to recover');
 await db.query("UPDATE dis_federation_transfers SET state='UNCONFIRMED',dispatch_lease_id=NULL,dispatch_lease_until=NULL,last_error_code='SENDER_INTERRUPTED_RECEIPT_PENDING',version=version+1,updated_at=now() WHERE id=$1",[id]);return{state:'UNCONFIRMED',deliveryEstablished:false};
}
export async function claimReceiptDeliveries(db:Queryable,org:string,actor:string,runtime:FederationRuntime,limit=5){
 requireValue(Number.isInteger(limit)&&limit>=1&&limit<=5,'Receipt batch is outside its bound',400);
 await lockOrganization(db,org,actor);
 const rows=(await db.query("SELECT d.*,r.receipt,r.signature FROM dis_federation_receipt_deliveries d JOIN dis_federation_receipts r ON r.id=d.receipt_id WHERE d.organization_id=$1 AND d.owner_subject=$2 AND d.attempts<5 AND d.state<>'DELIVERED' AND (d.lease_until IS NULL OR d.lease_until<=now()) AND d.next_attempt_at<=now() AND (r.receipt->>'status'='REVOKED' OR r.receipt->>'previousReceiptSha256' IS NULL OR EXISTS(SELECT 1 FROM dis_federation_receipts p JOIN dis_federation_receipt_deliveries pd ON pd.receipt_id=p.id WHERE p.transfer_id=r.transfer_id AND p.sha256=r.receipt->>'previousReceiptSha256' AND pd.state='DELIVERED')) ORDER BY r.created_at,r.id LIMIT $3",[org,actor,limit])).rows;
 for(const row of rows){row.lease_id=randomUUID();await db.query("UPDATE dis_federation_receipt_deliveries SET state='IN_FLIGHT',attempts=attempts+1,lease_id=$1,lease_until=$2 WHERE receipt_id=$3",[row.lease_id,iso(runtime.now()+60000),row.receipt_id]);}return rows;
}
export async function deliverReceipt(row:any,runtime:FederationRuntime){return sendFederationReceipt({receipt:row.receipt,signature:row.signature,peers:runtime.peers,fetchImpl:runtime.fetchImpl,now:runtime.now});}
export async function finishReceiptDelivery(db:Queryable,org:string,actor:string,row:any,delivered:boolean){
 await lockOrganization(db,org,actor);
 const changed=await db.query("UPDATE dis_federation_receipt_deliveries SET state=$1,delivered_at=CASE WHEN $2 THEN now() ELSE NULL END,lease_id=NULL,lease_until=NULL,next_attempt_at=now()+interval '1 minute',last_error_code=CASE WHEN $2 THEN NULL ELSE 'RECEIPT_DELIVERY_UNCONFIRMED' END WHERE receipt_id=$3 AND organization_id=$4 AND owner_subject=$5 AND lease_id=$6 RETURNING state",[delivered?'DELIVERED':'UNCONFIRMED',delivered,row.receipt_id,org,actor,row.lease_id]);
 const retained=changed.rows[0]||(await db.query('SELECT state FROM dis_federation_receipt_deliveries WHERE receipt_id=$1 AND organization_id=$2 AND owner_subject=$3',[row.receipt_id,org,actor])).rows[0];requireValue(retained,'Receipt delivery unavailable',404);return{receiptId:row.receipt_id,delivered:retained.state==='DELIVERED',state:retained.state,leaseAccepted:changed.rows.length===1};
}
