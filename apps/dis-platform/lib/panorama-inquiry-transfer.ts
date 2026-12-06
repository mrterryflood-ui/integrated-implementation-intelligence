import {PLANNING_SCHEMA, PLANNING_SECTIONS, type PlanningReport} from './planning-fields';

/** Interoperable fields only. This receiver does not authenticate another application. */
export const INQUIRY_TRANSFER_VERSION = 'panorama-inquiry-transfer/v1' as const;
export const PANORAMA_INQUIRY_SNAPSHOT_VERSION = 'dis.panorama-inquiry-snapshot.v1' as const;
export const MAX_INQUIRY_BYTES = 750_000;
export const MAX_INQUIRY_PAYLOAD_BYTES = 128_000;
export const PANORAMA_INQUIRY_NOTICE = 'This fixed copy preserves the selected inquiry records and their included dependencies. Fingerprints check retained bytes; they do not authenticate the exporting application, reported authors, source truth, scientific validity or outcomes. Public/aggregate status is the importing author’s declaration. The draft is private; sharing, model-provider transfer, organizational approval and action remain separate decisions.';

export type InquiryOrigin = {application:'betterscience-lab'|'dis'; caseId:string; revision:number};
export type InquiryRecord = {
  id:string; revision:number; at:string; actorReported:string;
  kind:'context'|'source'|'perspective'|'connection'|'intervention'|'review'|'material';
  title:string; summary:string; limitations:string; sourceIds:string[]; inputIds:string[];
  payloadJson:string; payloadSha256:string;
};
export type InquiryTransfer = {
  schema:typeof INQUIRY_TRANSFER_VERSION; bundleId:string; createdAt:string;
  origin:InquiryOrigin; question:string; purpose:string; records:InquiryRecord[];
};
export type PanoramaInquirySnapshot = {
  schemaVersion:typeof PANORAMA_INQUIRY_SNAPSHOT_VERSION;
  bundle:InquiryTransfer;
  custody:{requestId:string; bundleSha256:string; organizationId:string; receivedAt:string; receivedBy:string;
    originVerification:'user-imported'; actionAuthorized:false};
  custodySha256:string;
  confirmedPublicAggregate:true; claimState:'RECORDED_NOT_INDEPENDENTLY_VERIFIED';
  interventionAuthorized:false; externalCommunicationAuthorized:false;
};
export class PanoramaInquiryError extends Error {
  constructor(message:string, readonly status:400|409|413=400) {super(message); this.name='PanoramaInquiryError';}
}

type ObjectValue = Record<string,unknown>;
const bytes = (value:string) => new TextEncoder().encode(value).byteLength;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9_.:@/-]+$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const isObject = (value:unknown):value is ObjectValue => value!==null && typeof value==='object' && !Array.isArray(value);
function exactObject(value:unknown, keys:readonly string[], label:string):asserts value is ObjectValue {
  if (!isObject(value) || Object.keys(value).length!==keys.length || keys.some(key=>!Object.hasOwn(value,key)) || Object.keys(value).some(key=>!keys.includes(key))) {
    throw new PanoramaInquiryError(label+' has missing or unsupported fields. No content was silently discarded.');
  }
}
function boundedText(value:unknown, max:number, label:string):asserts value is string {
  if (typeof value!=='string' || !value.trim() || CONTROL.test(value)) throw new PanoramaInquiryError(label+' must be nonempty text without control characters.');
  if (value.length>max) throw new PanoramaInquiryError(label+' exceeds its field limit. Choose a smaller complete selection.',413);
}
function identifier(value:unknown, label:string):asserts value is string {
  boundedText(value,160,label);
  if (!ID.test(value)) throw new PanoramaInquiryError(label+' is not a supported record identifier.');
}
function uuid(value:unknown, label:string):asserts value is string {
  if (typeof value!=='string' || !UUID.test(value)) throw new PanoramaInquiryError(label+' must be a valid UUID.');
}
function revision(value:unknown, minimum:number, label:string):asserts value is number {
  if (typeof value!=='number' || !Number.isSafeInteger(value) || value<minimum || value>2_000_000_000) throw new PanoramaInquiryError(label+' is not a supported revision.');
}
function timestamp(value:unknown, label:string):asserts value is string {
  if (typeof value!=='string') throw new PanoramaInquiryError(label+' must include an ISO date, seconds and timezone.');
  const match=/^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match) throw new PanoramaInquiryError(label+' must include a valid ISO date, seconds and timezone.');
  const year=Number(match[1]), month=Number(match[2]), day=Number(match[3]);
  const days=[31,year%4===0 && (year%100!==0 || year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  if (month<1 || month>12 || day<1 || day>days[month-1] || !Number.isFinite(Date.parse(value))) throw new PanoramaInquiryError(label+' contains an invalid calendar date.');
}
function referenceList(value:unknown, maximum:number, label:string):asserts value is string[] {
  if (!Array.isArray(value) || value.length>maximum) throw new PanoramaInquiryError(label+' exceeds its reference limit.');
  value.forEach(item=>identifier(item,label));
  if (new Set(value).size!==value.length) throw new PanoramaInquiryError(label+' must contain distinct record identifiers.');
}

/** Object keys are stable; arrays and original payload strings retain their exact order and bytes. */
export function canonicalInquiryJson(value:unknown):string {
  function ordered(item:unknown, depth:number):unknown {
    if (depth>48) throw new PanoramaInquiryError('The inquiry structure exceeds the review boundary.',413);
    if (item===null || typeof item==='string' || typeof item==='boolean') return item;
    if (typeof item==='number' && Number.isFinite(item)) return item;
    if (Array.isArray(item)) return item.map(child=>ordered(child,depth+1));
    if (isObject(item)) return Object.fromEntries(Object.entries(item).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,child])=>[key,ordered(child,depth+1)]));
    throw new PanoramaInquiryError('The inquiry must contain finite JSON values.');
  }
  return JSON.stringify(ordered(value,0));
}
export async function inquiryDigest(value:string):Promise<string> {
  const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}

/** Validates the actual producer contract and every retained payload; performs no network requests. */
export async function validatePanoramaInquiryTransfer(value:unknown):Promise<InquiryTransfer> {
  exactObject(value,['schema','bundleId','createdAt','origin','question','purpose','records'],'The inquiry');
  if (value.schema!==INQUIRY_TRANSFER_VERSION) throw new PanoramaInquiryError('Unsupported inquiry version. Export a panorama-inquiry-transfer/v1 bundle.');
  uuid(value.bundleId,'Bundle identity'); timestamp(value.createdAt,'Export time');
  exactObject(value.origin,['application','caseId','revision'],'The reported origin');
  if (typeof value.origin.application!=='string' || !['betterscience-lab','dis'].includes(value.origin.application)) throw new PanoramaInquiryError('Unsupported reported origin application.');
  identifier(value.origin.caseId,'Origin case'); revision(value.origin.revision,0,'Origin revision');
  boundedText(value.question,6000,'Original question'); boundedText(value.purpose,1800,'Transfer purpose');
  if (!Array.isArray(value.records) || value.records.length<1 || value.records.length>40) throw new PanoramaInquiryError('Select between one and forty complete inquiry records.');
  for (const item of value.records) {
    exactObject(item,['id','revision','at','actorReported','kind','title','summary','limitations','sourceIds','inputIds','payloadJson','payloadSha256'],'An inquiry record');
    identifier(item.id,'Record identity'); revision(item.revision,1,'Record revision'); timestamp(item.at,'Record time');
    boundedText(item.actorReported,160,'Reported author'); boundedText(item.title,600,'Record title');
    boundedText(item.summary,6000,'Record summary'); boundedText(item.limitations,3000,'Record limitations');
    if (typeof item.kind!=='string' || !['context','source','perspective','connection','intervention','review','material'].includes(item.kind)) throw new PanoramaInquiryError('Unsupported inquiry record kind.');
    referenceList(item.sourceIds,30,'Source references'); referenceList(item.inputIds,40,'Input references');
    if (typeof item.payloadJson!=='string' || item.payloadJson.length<2) throw new PanoramaInquiryError('Retain the complete original record as a JSON object.');
    if (item.payloadJson.length>MAX_INQUIRY_PAYLOAD_BYTES || bytes(item.payloadJson)>MAX_INQUIRY_PAYLOAD_BYTES) throw new PanoramaInquiryError('An original record exceeds 128,000 UTF-8 bytes. No original was shortened.',413);
    try {if (!isObject(JSON.parse(item.payloadJson))) throw Error();} catch {throw new PanoramaInquiryError('An original record is not a valid JSON object.');}
    if (typeof item.payloadSha256!=='string' || !SHA256.test(item.payloadSha256)) throw new PanoramaInquiryError('An original record fingerprint is missing or invalid.');
  }
  const bundle=value as unknown as InquiryTransfer;
  if (bytes(canonicalInquiryJson(bundle))>MAX_INQUIRY_BYTES) throw new PanoramaInquiryError('The complete inquiry exceeds 750,000 UTF-8 bytes. Choose a smaller complete selection.',413);
  const records=new Map(bundle.records.map(record=>[record.id,record]));
  if (records.size!==bundle.records.length) throw new PanoramaInquiryError('Inquiry records must have distinct identities.');
  for (const record of bundle.records) {
    if (record.revision>bundle.origin.revision) throw new PanoramaInquiryError('A record revision exceeds the exported case revision.');
    if (record.sourceIds.some(id=>records.get(id)?.kind!=='source')) throw new PanoramaInquiryError('Every cited source must be included as a source record. Nothing was imported.');
    if (record.inputIds.some(id=>!records.has(id))) throw new PanoramaInquiryError('Every dependency must be included in this inquiry. Nothing was imported.');
  }
  const visiting=new Set<string>(), complete=new Set<string>();
  function visit(id:string):void {
    if (complete.has(id)) return;
    if (visiting.has(id)) throw new PanoramaInquiryError('Inquiry dependencies contain a cycle. Nothing was imported.');
    visiting.add(id);
    const record=records.get(id)!;
    [...record.inputIds,...record.sourceIds].forEach(visit);
    visiting.delete(id); complete.add(id);
  }
  bundle.records.forEach(record=>visit(record.id));
  for (const record of bundle.records) if (await inquiryDigest(record.payloadJson)!==record.payloadSha256) throw new PanoramaInquiryError('An original record fingerprint does not match its retained bytes. Export the complete inquiry again.',409);
  return structuredClone(bundle);
}

export async function buildPanoramaInquirySnapshot(bundle:unknown, custody:{requestId:string; organizationId:string; receivedBy:string; receivedAt?:string}):Promise<PanoramaInquirySnapshot> {
  const retained=await validatePanoramaInquiryTransfer(bundle);
  uuid(custody.requestId,'Import request'); uuid(custody.organizationId,'Destination organization');
  boundedText(custody.receivedBy,160,'Importing account');
  const receivedAt=custody.receivedAt??new Date().toISOString(); timestamp(receivedAt,'Import time');
  const receipt={requestId:custody.requestId,bundleSha256:await inquiryDigest(canonicalInquiryJson(retained)),organizationId:custody.organizationId,receivedAt,receivedBy:custody.receivedBy,originVerification:'user-imported' as const,actionAuthorized:false as const};
  return {schemaVersion:PANORAMA_INQUIRY_SNAPSHOT_VERSION,bundle:retained,custody:receipt,
    custodySha256:await inquiryDigest(canonicalInquiryJson({schemaVersion:PANORAMA_INQUIRY_SNAPSHOT_VERSION,custody:receipt})),
    confirmedPublicAggregate:true,claimState:'RECORDED_NOT_INDEPENDENTLY_VERIFIED',interventionAuthorized:false,externalCommunicationAuthorized:false};
}
export async function validatePanoramaInquirySnapshot(value:unknown):Promise<PanoramaInquirySnapshot> {
  exactObject(value,['schemaVersion','bundle','custody','custodySha256','confirmedPublicAggregate','claimState','interventionAuthorized','externalCommunicationAuthorized'],'The retained inquiry');
  if (value.schemaVersion!==PANORAMA_INQUIRY_SNAPSHOT_VERSION || value.confirmedPublicAggregate!==true || value.claimState!=='RECORDED_NOT_INDEPENDENTLY_VERIFIED' || value.interventionAuthorized!==false || value.externalCommunicationAuthorized!==false) throw new PanoramaInquiryError('The retained inquiry has invalid evidence or authority labels.',409);
  exactObject(value.custody,['requestId','bundleSha256','organizationId','receivedAt','receivedBy','originVerification','actionAuthorized'],'The import record');
  if (value.custody.originVerification!=='user-imported' || value.custody.actionAuthorized!==false) throw new PanoramaInquiryError('The import record cannot grant action authority or authenticate the origin.',409);
  const expected=await buildPanoramaInquirySnapshot(value.bundle,{requestId:value.custody.requestId as string,organizationId:value.custody.organizationId as string,receivedBy:value.custody.receivedBy as string,receivedAt:value.custody.receivedAt as string});
  if (value.custody.bundleSha256!==expected.custody.bundleSha256 || value.custodySha256!==expected.custodySha256) throw new PanoramaInquiryError('The retained inquiry or import record fingerprint does not match its content.',409);
  return expected;
}

/** A small editable starting point. Complete originals remain attached, never silently summarized away. */
export function panoramaInquiryPlanningReport(snapshot:PanoramaInquirySnapshot):PlanningReport {
  const {bundle,custody}=snapshot;
  const sections=Object.fromEntries(PLANNING_SECTIONS.map(([key])=>[key,'UNKNOWN'])) as PlanningReport['sections'];
  sections.question=bundle.question;
  sections.scope='Import purpose:\n'+bundle.purpose+'\n\nReview the full attached context, populations, roles and exclusions before defining a local plan. Import does not establish their suitability here.';
  sections.evidence=`Selected inquiry from reported ${bundle.origin.application} case ${bundle.origin.caseId}, revision ${bundle.origin.revision}.\nBundle fingerprint: ${custody.bundleSha256}.\nAll ${bundle.records.length} original records and their included dependencies are retained in the inquiry appendix. Sources and findings remain unappraised by this transfer.`;
  sections.gaps='Review the attached limitations, missing voices, alternative explanations and proposed tests. Assign owners and closure criteria before adopting findings.';
  sections.implementation='Review the original roles, dependencies, approvals and proposed actions in the attachment. Those reported decisions grant no authority in this organization.';
  sections.risks=PANORAMA_INQUIRY_NOTICE;
  return {schemaVersion:PLANNING_SCHEMA,title:'Imported inquiry — '+bundle.origin.application,sections};
}
