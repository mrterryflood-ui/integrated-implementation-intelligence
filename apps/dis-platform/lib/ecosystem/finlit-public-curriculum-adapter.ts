/** Fixed first-party public metadata reads. No learner, progress, query text,
 * credential, model invocation or curriculum mutation crosses this boundary. */
import {createHash} from 'node:crypto';
import {looksLikePrivateRecord} from '../answer-release-policy';
import {strictTimestamp} from '../evidence-action-input-integrity';
import {NetworkBudget,asRecord,type WireResponse} from './transport';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';

const ORIGIN='https://finlitspark.com';
const SOURCE_REVISION='825addee7f68af5b9f50dc52f7abc2d93ee806f7';
export const FINLIT_CURRICULUM_SERVICE={capabilityId:'finlit-public-curriculum',platformId:'education',
 endpoint:ORIGIN+'/api/fn/query',functionName:'curriculum:listModules',scope:'public-curriculum:read',sourceRevision:SOURCE_REVISION,maximumRecords:250} as const;
export const FINLIT_MANIFEST_SERVICE={capabilityId:'finlit-public-knowledge-manifest',platformId:'education',
 endpoint:ORIGIN+'/api/knowledge/manifest',scope:'public-knowledge-metadata:read',sourceRevision:SOURCE_REVISION,maximumRecords:5000} as const;
type Service=typeof FINLIT_CURRICULUM_SERVICE|typeof FINLIT_MANIFEST_SERVICE;
const MODULE_KEYS=['_id','_creationTime','topicId','level','title','description','estimatedMinutes','lessonCount','quizCount','order','isSeeded','videoIds','keyConcepts'];
const DOCUMENT_KEYS=['id','title','source_url','publisher','retrieved_at','content_sha256','tier'];
const DISCLAIMER='FinLitSpark first-party curriculum metadata; educational quality, local suitability, independent scientific support and learning outcomes have not been verified.';
const LINEAGE='finlitspark:first-party-curated';
const COMMON_LIMITS=[DISCLAIMER,
 'Curriculum and manifest entries share one first-party publisher. Multiple records, URLs and hashes are not independent scientific confirmations.',
 'The source revision was reviewed; the revision currently serving this origin is not attested. Response and corpus hashes establish byte consistency only, not a signature or content validity.',
 'No question, geography, learner identity, progress, answers, private note, credential or model request was sent. No seed, enrollment, inference, assessment or other mutation was invoked.',
 'All admitted records are retained without shortening text; the shared 256 KiB response budget rejects oversized responses. Council excerpts have their own disclosed record and character limits.'];

function invalid(message:string):never{throw new ContractError('INVALID_FINLIT_RESPONSE',message);}
function keys(row:Record<string,unknown>,allowed:readonly string[]){
 if(Object.keys(row).some(key=>!allowed.includes(key)))invalid('FinLitSpark returned fields outside the reviewed public projection.');
}
function text(value:unknown,maximum:number):string{
 if(typeof value!=='string'||!value.trim()||value.length>maximum||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))invalid('A public curriculum text field is missing, malformed or too large; no text was shortened.');
 const normalized=value.normalize('NFKC');
 if(looksLikePrivateRecord(normalized)||/\b(?:child|student|family|parent)[ _-]*(?:id|dob|date of birth)\s*[:#=]\s*[\w-]{3,}/i.test(normalized)||
  /(?:sk_live_|sk_test_|Bearer\s+[a-z0-9._-]{20}|-----BEGIN[^\n]*PRIVATE KEY|\bssn\s*[:#=]|(?:[?&#]|\b)(?:access[_-]?token|token|api[_-]?key|secret|password|credential|authorization|signature)\s*[:=]\s*\S+)/i.test(normalized))
  throw new ContractError('SENSITIVE_FINLIT_RESPONSE','Possible private or credential content was withheld.');
 for(const rawUrl of normalized.match(/https?:\/\/[^\s<>]+/gi)||[]){
  let url:URL;try{url=new URL(rawUrl)}catch{continue}
  if(url.username||url.password||/(?:token|secret|password|credential|api[-_]?key|authorization|signature)/i.test([...url.searchParams.keys(),...new URLSearchParams(url.hash.slice(1)).keys()].join(' ')))
   throw new ContractError('SENSITIVE_FINLIT_RESPONSE','A credential-bearing public text field was withheld.');
 }
 return value;
}
function identity(value:unknown):string{
 const result=text(value,180);
 if(!/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(result))invalid('A public curriculum record identity is malformed.');
 return result;
}
function integer(value:unknown,maximum=1000000):number{
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>maximum)invalid('A public curriculum count or estimate is invalid.');
 return value;
}
function timestamp(value:unknown,latest:string):string{
 if(strictTimestamp(value)===null||Date.parse(value as string)>Date.parse(latest)+300000)invalid('A public curriculum timestamp is invalid or in the future.');
 return value as string;
}
function digest(value:unknown):string{
 if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))invalid('A public manifest digest is missing or malformed.');
 return value;
}
function texts(value:unknown,maximum:number,itemMaximum:number):string[]{
 if(!Array.isArray(value)||value.length>maximum)invalid('A public curriculum classification list exceeds the reviewed capacity.');
 return value.map(v=>text(v,itemMaximum));
}
function provenance(service:Service){return{
 originalPublisher:'FinLitSpark',sharedLineageIds:[LINEAGE],sourceKind:'FIRST_PARTY_CURATED_METADATA',
 reviewedReceiverRevision:service.sourceRevision,receiverDeploymentVerified:false,independentScientificEvidence:false,
 learningEffectivenessEstablished:false,learnerDataIncluded:false,projectionTruncated:false,
};}
function binding(cap:Capability,service:Service){
 if(cap.id!==service.capabilityId||cap.platformId!==service.platformId||cap.endpoint!==service.endpoint||
  cap.transport!=='PUBLIC_JSON'||cap.dataClass!=='PUBLIC'||cap.scope!==service.scope)
  throw new ContractError('UNREVIEWED_FINLIT_BINDING','The capability has no exact reviewed public FinLitSpark binding.');
}
function response(wire:WireResponse){
 if(wire.status!==200)throw new ContractError(wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'FINLIT_HTTP_'+wire.status,'FinLitSpark returned HTTP '+wire.status+'; no public records were admitted.');
 if(!/application\/(?:json|[^;]+\+json)/i.test(wire.contentType))throw new ContractError('FINLIT_CONTENT_TYPE','The public FinLitSpark response was not JSON.');
}

export function projectFinlitCurriculum(value:unknown,retrievedAt=new Date().toISOString()):EvidenceItem[]{
 timestamp(retrievedAt,new Date().toISOString());
 const envelope=asRecord(value);keys(envelope,['status','value']);
 if(envelope.status!=='success'||!Array.isArray(envelope.value)||envelope.value.length>FINLIT_CURRICULUM_SERVICE.maximumRecords)
  invalid('The complete curriculum catalog did not match its successful bounded query contract; no partial catalog was admitted.');
 const modules=envelope.value,seen=new Set<string>();let priorOrder=-1;
 return modules.map(raw=>{
  const row=asRecord(raw);keys(row,MODULE_KEYS);
  const moduleId=identity(row._id);if(seen.has(moduleId))invalid('The curriculum catalog contains repeated module identities.');seen.add(moduleId);
  const topicId=identity(row.topicId),title=text(row.title,300),description=text(row.description,16000);
  if(row.level!=='middle'&&row.level!=='high')invalid('The curriculum level is outside its reviewed schema.');
  const estimatedMinutes=integer(row.estimatedMinutes),lessonCount=integer(row.lessonCount),quizCount=integer(row.quizCount,1),order=integer(row.order);
  if(order<priorOrder)invalid('The curriculum catalog did not preserve its source-defined order.');priorOrder=order;
  if(typeof row._creationTime!=='number'||!Number.isFinite(row._creationTime)||row._creationTime<0||row._creationTime>Date.parse(retrievedAt)+300000)
   invalid('The curriculum record creation time is invalid or in the future.');
  const sourceCreatedAt=new Date(row._creationTime).toISOString();
  if(row.isSeeded!==undefined&&typeof row.isSeeded!=='boolean')invalid('The curriculum seed flag is malformed.');
  // These known public fields are validated but excluded from the narrow
  // projection. No video URL is constructed, opened or treated as a citation.
  if(row.videoIds!==undefined)texts(row.videoIds,100,100);
  if(row.keyConcepts!==undefined)texts(row.keyConcepts,100,1000);
  return{id:'finlit-curriculum-'+moduleId,title,
   summary:description+'\nSource-assigned level: '+row.level+'; topic: '+topicId+'.\nSource estimates '+estimatedMinutes+' minutes, '+lessonCount+' lessons and '+quizCount+' assigned quiz sets. These are catalog properties, not observed learner time, completion or scores.\n'+DISCLAIMER,
   url:FINLIT_CURRICULUM_SERVICE.endpoint,source:'FinLitSpark / first-party public curriculum catalog',retrievedAt,referencePeriod:null,
   geography:'Source curriculum catalog; local applicability and population coverage are not established',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
   data:{moduleId,topicId,level:row.level,title,description,estimatedMinutes,lessonCount,quizCount,order,
    sourceCreatedAt,sourceCreationTimeMs:row._creationTime,sourceUpdatedAt:null,excludedFields:['isSeeded','videoIds','keyConcepts'],
    catalogCount:modules.length,sourceCompleteness:'SOURCE_QUERY_RETURNED_ALL_MODULES_WITHOUT_SNAPSHOT_ATTESTATION',
    ...provenance(FINLIT_CURRICULUM_SERVICE)}};
 });
}

export function projectFinlitManifest(value:unknown,retrievedAt=new Date().toISOString()){
 timestamp(retrievedAt,new Date().toISOString());
 const manifest=asRecord(value);keys(manifest,['platform','schema','corpus_version','generated_at','truncated','documents']);
 if(manifest.platform!=='finlitspark'||manifest.schema!=='iss-knowledge-manifest/1'||typeof manifest.truncated!=='boolean'||
  !Array.isArray(manifest.documents)||manifest.documents.length>FINLIT_MANIFEST_SERVICE.maximumRecords)
  invalid('The public knowledge manifest did not match its reviewed schema or capacity.');
 const generatedAt=timestamp(manifest.generated_at,retrievedAt),corpusVersion=digest(manifest.corpus_version);
 const seen=new Set<string>();
 const documents=manifest.documents.map(raw=>{
  const row=asRecord(raw);keys(row,DOCUMENT_KEYS);
  const id=identity(row.id),title=text(row.title,300);
  if(seen.has(id))invalid('The knowledge manifest contains ambiguous repeated document identities.');seen.add(id);
  const expectedPublisher=id.startsWith('node:')?'FinLitSpark knowledge graph (internal, curated)':id.startsWith('chunk:lesson:')?'FinLitSpark curriculum (internal)':null;
  if(!expectedPublisher||row.publisher!==expectedPublisher||row.source_url!==null||row.tier!=='INTERNAL')
   invalid('The manifest no longer describes the reviewed first-party curated corpus; external or private records were not admitted.');
  return{id,title,source_url:null,publisher:expectedPublisher,retrieved_at:timestamp(row.retrieved_at,generatedAt),content_sha256:digest(row.content_sha256),tier:'INTERNAL' as const};
 });
 const calculated=createHash('sha256').update(documents.map(d=>`${d.id}:${d.content_sha256}`).join('\n')).digest('hex');
 if(calculated!==corpusVersion)invalid('The source-reported corpus digest does not match its public document metadata.');
 const items:EvidenceItem[]=documents.map(document=>({
  id:'finlit-manifest-'+document.id,title:document.title,
  summary:'First-party curated metadata for '+document.title+'. Publisher: '+document.publisher+'. Source corpus timestamp: '+document.retrieved_at+'. Content digest: '+document.content_sha256+'. No source URL or document text is supplied. The content digest has not been checked against document content.\n'+(manifest.truncated?'The source reports a truncated corpus; omitted document count is unknown.':'The source reports its bounded corpus listing is not truncated; this is not a completeness audit.')+'\n'+DISCLAIMER,
  url:FINLIT_MANIFEST_SERVICE.endpoint,source:'FinLitSpark / first-party public knowledge manifest',retrievedAt,referencePeriod:null,
  geography:'Curated corpus metadata; geographic and population scope are not supplied',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
  data:{...document,sourceReportedRetrievedAt:document.retrieved_at,manifestGeneratedAt:generatedAt,sourceCorpusVersion:corpusVersion,
   corpusMetadataDigestMatched:true,documentContentDigestVerified:false,sourceTruncated:manifest.truncated,sourceOmittedRecordCount:null,
   sourceDocumentCount:documents.length,...provenance(FINLIT_MANIFEST_SERVICE)},
 }));
 return{items,sourceTruncated:manifest.truncated,generatedAt,corpusVersion};
}

export async function readFinlitCurriculum(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 binding(cap,FINLIT_CURRICULUM_SERVICE);
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this public curriculum catalog read before retrieval.');
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','The public curriculum query returned no modules; learning resources and learner activity remain unknown.'),before=budget.requests;
 const wire=await budget.request(FINLIT_CURRICULUM_SERVICE.endpoint,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},
  body:JSON.stringify({name:FINLIT_CURRICULUM_SERVICE.functionName,args:{}}),credentials:'omit'},ORIGIN);
 response(wire);const items=projectFinlitCurriculum(wire.data);
 return{...receipt,state:items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,
  httpStatus:wire.status,sourceUrl:FINLIT_CURRICULUM_SERVICE.endpoint,responseSha256:wire.sha256,
  reason:items.length?'The public curriculum query returned '+items.length+' first-party module listings; learning outcomes are not established.':receipt.reason,
  limitations:[...COMMON_LIMITS,'The fixed query returns the entire source module collection, capped by DIS at 250 records. Larger responses fail explicitly. No stable snapshot or content update date is supplied.','Source estimates, lesson counts and assigned quiz-set counts are catalog metadata, not measurements or verified completion.']};
}

export async function readFinlitManifest(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 binding(cap,FINLIT_MANIFEST_SERVICE);
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this public curriculum metadata read before retrieval.');
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','The public knowledge manifest returned no documents; corpus coverage remains unknown.'),before=budget.requests;
 const wire=await budget.request(FINLIT_MANIFEST_SERVICE.endpoint,{method:'GET',headers:{Accept:'application/json'},credentials:'omit'},ORIGIN);
 response(wire);const result=projectFinlitManifest(wire.data);
 const coverage=result.sourceTruncated?'The source reports truncation; the omitted document count is unknown.':'The source reports no truncation; completeness is not independently established.';
 return{...receipt,state:result.items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items:result.items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,
  httpStatus:wire.status,sourceUrl:FINLIT_MANIFEST_SERVICE.endpoint,responseSha256:wire.sha256,
  reason:(result.items.length?'The public manifest returned '+result.items.length+' first-party document metadata records.':receipt.reason)+' '+coverage,
  limitations:[...COMMON_LIMITS,coverage,
   'The source caps its corpus at 2,000 knowledge nodes and 3,000 lesson chunks. Private notes and past answers are outside this interface. Metadata generation time is not a content update, retrieval, scientific validation or deployment timestamp.',
   'Corpus metadata digest: '+result.corpusVersion+'; generated at '+result.generatedAt+'. The digest was recomputed over the supplied document IDs and hashes. Original document contents and external citations were not retrieved or verified.']};
}
