/** Public directory leads only. No question, person, tenant, record or credential
 * is sent; a returned listing is not eligibility, availability or care delivery. */
import {looksLikePrivateRecord} from '../answer-release-policy';
import {strictTimestamp} from '../evidence-action-input-integrity';
import {businessGeography} from './business-contract';
import {NetworkBudget,asRecord} from './transport';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';

export const VETERAN_RESOURCE_SERVICE={capabilityId:'veteran-public-resource-directory',platformId:'veterans',
 endpoint:'https://vetmissiontransition.com/api/resources',sourceRevision:'d7d85f69a674bb7170cf9b97a77d182ed544bc2a',maximumRecords:1000} as const;
export const MENTAL_HEALTH_RESOURCE_SERVICE={capabilityId:'mental-health-public-resource-directory',platformId:'health',
 endpoint:'https://mentalwellnesssupport.net/api/resources/search',sourceRevision:'7e2e753ce1654a9080329c701f66e1450e25f1ff',pageSize:20} as const;
const DISCLAIMER='Public directory lead; eligibility, current availability, clinical suitability and service delivery have not been verified.';
const VETERAN_KEYS=['id','title','description','category','url','isFeatured'];
const HEALTH_KEYS=['id','name','organizationType','serviceTypes','address','city','state','zip','county','phone','website',
 'virtualAvailable','ageGroupsServed','populationsServed','veteranRelevant','neurodiversityRelevant','sudRelevant','crisisRelevant',
 'familySupportRelevant','description','acceptsInsurance','slidingScale','languages','ruralFriendly','latitude','longitude',
 'sourceConfidence','isActive','lastVerifiedAt','verificationStatus','verificationNotes','createdAt','updatedAt','distanceMiles'];
function invalid(message:string):never{throw new ContractError('INVALID_RESOURCE_RESPONSE',message)}
function keys(row:Record<string,unknown>,allowed:readonly string[]){if(Object.keys(row).some(key=>!allowed.includes(key)))invalid('The public directory returned fields outside its reviewed projection.');}
function text(value:unknown,maximum:number,nullable=false):string|null{
 if(nullable&&value===null)return null;
 if(typeof value!=='string'||!value.trim()||value.length>maximum||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))invalid('A directory text field is missing, malformed or too large; no text was shortened.');
 if(looksLikePrivateRecord(value)||/(?:sk_live_|sk_test_|Bearer\s+[a-z0-9._-]{20}|-----BEGIN[^\n]*PRIVATE KEY)/i.test(value))throw new ContractError('SENSITIVE_RESOURCE_RESPONSE','Possible private or credential content was withheld.');
 return value;
}
function id(value:unknown):number{if(typeof value!=='number'||!Number.isSafeInteger(value)||value<1)invalid('The directory resource identity is invalid.');return value;}
function boolean(value:unknown,nullable=false):boolean|null{if(nullable&&value===null)return null;if(typeof value!=='boolean')invalid('A directory flag is missing or malformed.');return value;}
function list(value:unknown):string[]{if(!Array.isArray(value)||value.length>40)invalid('A directory classification list exceeds its reviewed contract.');return value.map(v=>text(v,200)!);}
function timestamp(value:unknown,nullable=false):string|null{if(nullable&&value===null)return null;if(strictTimestamp(value)===null)invalid('A directory timestamp is invalid.');return value as string;}
function link(value:unknown,nullable=false):string|null{
 if(nullable&&value===null)return null;
 const raw=text(value,2000)!;let url:URL;try{url=new URL(raw)}catch{return invalid('A directory link is invalid.');}
 if(raw!==raw.trim()||url.protocol!=='https:'||url.username||url.password||url.port||
  /(?:token|secret|password|credential|api[-_]?key|authorization|signature)/i.test([...url.searchParams.keys(),...new URLSearchParams(url.hash.slice(1)).keys()].join(' ')))invalid('A directory link is not a credential-free HTTPS public link.');
 return raw;
}
function binding(cap:Capability,service:typeof VETERAN_RESOURCE_SERVICE|typeof MENTAL_HEALTH_RESOURCE_SERVICE){
 if(cap.id!==service.capabilityId||cap.platformId!==service.platformId||cap.endpoint!==service.endpoint||cap.transport!=='PUBLIC_JSON')throw new ContractError('UNREVIEWED_RESOURCE_BINDING','The capability has no exact reviewed public directory binding.');
}
function status(status:number){if(status!==200)throw new ContractError(status===401?'AUTHENTICATION_REQUIRED':status===403?'SCOPE_DENIED':'RESOURCE_HTTP_'+status,'The public directory returned HTTP '+status+'; no records were admitted.');}
function json(contentType:string){if(!/application\/(?:json|[^;]+\+json)/i.test(contentType))throw new ContractError('RESOURCE_CONTENT_TYPE','The public directory response was not JSON.');}

export function projectVeteranResources(value:unknown,retrievedAt=new Date().toISOString()):EvidenceItem[]{
 if(!Array.isArray(value)||value.length>VETERAN_RESOURCE_SERVICE.maximumRecords)invalid('The complete veteran directory exceeds its reviewed record capacity; no partial directory was admitted.');
 const seen=new Set<number>();
 return value.map(raw=>{
  const r=asRecord(raw);keys(r,VETERAN_KEYS);const resourceId=id(r.id);
  if(seen.has(resourceId))invalid('The veteran directory contains repeated resource identities.');seen.add(resourceId);
  const title=text(r.title,300)!,description=text(r.description,16000)!,category=text(r.category,200)!,resourceUrl=link(r.url)!,featured=boolean(r.isFeatured,true);
  return{id:'veteran-directory-'+resourceId,title,summary:description+'\nCategory: '+category+'\nPublic resource link: '+resourceUrl+'\n'+DISCLAIMER,
   url:VETERAN_RESOURCE_SERVICE.endpoint,source:'Mission Transition / public resource directory',retrievedAt,referencePeriod:null,
   geography:'Directory-wide resource lead; service area and local availability are not supplied by this interface',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
   data:{resourceId,title,description,category,resourceUrl,sourceFeatured:featured,sourceUpdatedAt:null,sourceVerifiedAt:null,
    reviewedReceiverRevision:VETERAN_RESOURCE_SERVICE.sourceRevision,receiverDeploymentVerified:false,listingIndependentlyVerified:false,eligibilityVerified:false,serviceDeliveryVerified:false,projectionTruncated:false}};
 });
}
export async function readVeteranResources(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 binding(cap,VETERAN_RESOURCE_SERVICE);if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this public directory read before retrieval.');
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','No directory records were returned; this does not establish absence of services.'),before=budget.requests;
 const wire=await budget.request(VETERAN_RESOURCE_SERVICE.endpoint,{method:'GET',headers:{Accept:'application/json'},credentials:'omit'},new URL(VETERAN_RESOURCE_SERVICE.endpoint).origin);
 status(wire.status);json(wire.contentType);const items=projectVeteranResources(wire.data);
 return{...receipt,state:items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:VETERAN_RESOURCE_SERVICE.endpoint,responseSha256:wire.sha256,
  reason:items.length?'The public directory returned '+items.length+' resource leads. Every admitted record is retained; this is one directory source, not independent verification of each link.':receipt.reason,
  limitations:[DISCLAIMER,'The receiver supplies no resource verification dates or service-area fields. Retrieval time is not resource freshness.','All returned directory records are retained up to 1,000 records and the shared 256 KiB response budget; oversized responses fail explicitly. Council excerpts have separately disclosed size/record limits.','No question, identity, geography, private record or credential was sent. No referral, enrollment or VA system exchange occurred.']};
}

export function projectMentalHealthResources(value:unknown,stateCode?:string,retrievedAt=new Date().toISOString()){
 const page=asRecord(value);keys(page,['total','resources','searchExpanded','expansionNote']);
 if(typeof page.total!=='number'||!Number.isSafeInteger(page.total)||page.total<0||!Array.isArray(page.resources)||page.resources.length>MENTAL_HEALTH_RESOURCE_SERVICE.pageSize||page.resources.length!==Math.min(page.total,MENTAL_HEALTH_RESOURCE_SERVICE.pageSize)||page.searchExpanded!==false||page.expansionNote!==null)invalid('The fixed public directory page or its coverage metadata did not match the reviewed contract.');
 const seen=new Set<number>(),resources=page.resources;
 const items:EvidenceItem[]=resources.map(raw=>{
  const r=asRecord(raw);keys(r,HEALTH_KEYS);const resourceId=id(r.id);
  if(seen.has(resourceId))invalid('The mental-health directory contains repeated resource identities.');seen.add(resourceId);
  if(r.isActive!==true||r.distanceMiles!==null)invalid('The public directory returned an inactive listing or an unrequested distance claim.');
  const name=text(r.name,300)!,description=text(r.description,16000,true),organizationType=text(r.organizationType,200)!;
  const city=text(r.city,200,true),state=text(r.state,2,true),website=link(r.website,true);
  if(state!==null&&!/^[A-Z]{2}$/.test(state)||stateCode&&state!==stateCode)throw new ContractError('GEOGRAPHY_CONFLICT','The public directory listing does not match the requested state filter.');
  const services=list(r.serviceTypes),ageGroups=list(r.ageGroupsServed),populations=list(r.populationsServed),languages=list(r.languages);
  const verificationStatus=text(r.verificationStatus,100)!,sourceConfidence=text(r.sourceConfidence,100)!;
  const sourceUpdatedAt=timestamp(r.updatedAt),sourceCreatedAt=timestamp(r.createdAt),sourceVerifiedAt=timestamp(r.lastVerifiedAt,true);
  if(sourceVerifiedAt&&Date.parse(sourceVerifiedAt)>Date.parse(retrievedAt)+300000||sourceUpdatedAt&&Date.parse(sourceUpdatedAt)>Date.parse(retrievedAt)+300000)invalid('The directory returned a future verification or update timestamp.');
  const flags=Object.fromEntries(['virtualAvailable','veteranRelevant','neurodiversityRelevant','sudRelevant','crisisRelevant','familySupportRelevant','ruralFriendly'].map(key=>[key,boolean(r[key])]));
  const acceptsInsurance=boolean(r.acceptsInsurance,true),slidingScale=boolean(r.slidingScale,true);
  const descriptionText=description??'No description supplied by the directory.';
  return{id:'mental-health-directory-'+resourceId,title:name,summary:descriptionText+'\nOrganization type: '+organizationType+'\nListed services: '+(services.join('; ')||'not supplied')+'\nResource website: '+(website??'not supplied')+'\nSource verification status: '+verificationStatus+'; last verification: '+(sourceVerifiedAt??'not supplied')+'\n'+DISCLAIMER,
   url:MENTAL_HEALTH_RESOURCE_SERVICE.endpoint,source:'Whole-Person Mental Health / public resource directory',retrievedAt,referencePeriod:null,
   geography:'Listing location: '+[city,state].filter(Boolean).join(', ')+(stateCode?'; '+stateCode+' state-filtered directory':' ; unfiltered directory')+'. This is not verified city, county, ZCTA or travel-distance coverage.',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
   data:{resourceId,name,description,organizationType,serviceTypes:services,city,state,website,ageGroupsServed:ageGroups,populationsServed:populations,languages,
    ...flags,acceptsInsurance,slidingScale,sourceVerificationStatus:verificationStatus,sourceConfidence,sourceUpdatedAt,sourceCreatedAt,sourceVerifiedAt,
    sourceTotal:page.total,pageOffset:0,pageLimit:MENTAL_HEALTH_RESOURCE_SERVICE.pageSize,additionalRecordsNotRetrieved:Number(page.total)-resources.length,
    excludedFields:['address','zip','county','phone','latitude','longitude','verificationNotes'],reviewedReceiverRevision:MENTAL_HEALTH_RESOURCE_SERVICE.sourceRevision,
    receiverDeploymentVerified:false,listingIndependentlyVerified:false,eligibilityVerified:false,serviceDeliveryVerified:false,projectionTruncated:false}};
 });
 return{items,total:page.total as number,additionalRecordsNotRetrieved:page.total-items.length};
}
export async function readMentalHealthResources(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 binding(cap,MENTAL_HEALTH_RESOURCE_SERVICE);if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this public directory read before retrieval.');
 // Reuse the already-reviewed FIPS-to-US-state mapping. Never infer a city,
 // postal area, address, diagnosis or service choice from the free-text question.
 let stateCode:string|undefined;try{stateCode=businessGeography(input).stateCode}catch{return emptyReceipt(cap,'NEEDS_CONTEXT','The reviewed public directory supports US states and DC. Supply a supported state code or explicitly choose an unfiltered directory inquiry.');}
 const url=new URL(MENTAL_HEALTH_RESOURCE_SERVICE.endpoint);url.searchParams.set('limit',String(MENTAL_HEALTH_RESOURCE_SERVICE.pageSize));url.searchParams.set('offset','0');if(stateCode)url.searchParams.set('state',stateCode);
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','No directory records were returned; service need and service availability remain unknown.'),before=budget.requests;
 const wire=await budget.request(url.href,{method:'GET',headers:{Accept:'application/json'},credentials:'omit'},url.origin);
 status(wire.status);json(wire.contentType);const result=projectMentalHealthResources(wire.data,stateCode);
 return{...receipt,state:result.items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items:result.items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:url.href,responseSha256:wire.sha256,
  reason:result.items.length?'The public directory returned '+result.items.length+' of '+result.total+' source-reported listings. '+result.additionalRecordsNotRetrieved+' additional records were not retrieved.':receipt.reason,
  limitations:[DISCLAIMER,'Only the first 20-record page is requested; '+result.additionalRecordsNotRetrieved+' additional source records remain outside this request. The source does not provide a stable snapshot or sort contract.','The optional filter is a state only. City, county, postal/ZCTA and distance coverage are not inferred.','Source verification labels and dates are preserved as source reports; DIS has not verified them. Operator verification notes, street addresses, precise coordinates and phone numbers are excluded.','No question, identity, tenant, diagnosis, private record or credential was sent. No referral or clinical action occurred.']};
}
