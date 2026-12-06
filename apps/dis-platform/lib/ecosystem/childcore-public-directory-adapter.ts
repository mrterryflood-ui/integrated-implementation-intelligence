/** Fixed public directory query only. No child/family records, aggregate
 * outcomes, partner grants, member identity or publication actions. */
import {looksLikePrivateRecord} from '../answer-release-policy';
import {NetworkBudget,asRecord} from './transport';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';

export const CHILDCORE_DIRECTORY_SERVICE={
 capabilityId:'childcore-public-provider-directory',platformId:'education',
 endpoint:'https://acoustic-gull-63.convex.cloud/api/query',publicWebsite:'https://childcorelearning.com',
 functionPath:'public:browseProviders',sourceRevision:'c4c4c59fa6deb628a5e26f36ad490fd152266052',
 limit:100,sourceScanLimit:500,
} as const;
const SOURCE_FIELDS=['_id','name','providerType','address','city','state','zipCode','lat','lng','capacity',
 'currentEnrollment','agesServed','qualityRating','fundingSources','phone','acceptsSubsidy','capacityInfant',
 'capacityToddler','capacityPreschool','scheduleEarliestDropoff','scheduleLatestPickup','scheduleWeekends','languagesServed','source'];
const EXCLUDED_FIELDS=['address','phone','lat','lng','capacity','currentEnrollment','capacityInfant','capacityToddler',
 'capacityPreschool','scheduleEarliestDropoff','scheduleLatestPickup','scheduleWeekends'];
const DISCLAIMER='Public directory lead only. Individual eligibility, licensing or quality, current availability and service delivery have not been independently verified.';

function invalid(message:string):never{throw new ContractError('INVALID_CHILDCORE_RESPONSE',message);}
function only(row:Record<string,unknown>,allowed:readonly string[]){
 if(Object.keys(row).some(key=>!allowed.includes(key)))invalid('The ChildCORE public directory returned fields outside its reviewed projection.');
}
function text(value:unknown,maximum:number,allowEmpty=false):string{
 if(typeof value!=='string'||value.length>maximum||!allowEmpty&&!value.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))invalid('A public directory text field is missing, malformed or oversized; no text was shortened.');
 const normalized=value.normalize('NFKC');
 if(looksLikePrivateRecord(normalized)||/\b(?:child|student|family|parent)[ _-]*(?:id|dob|date of birth)\s*[:#=]\s*[\w-]{3,}/i.test(normalized)||
  /(?:sk_live_|sk_test_|Bearer\s+[a-z0-9._-]{20}|-----BEGIN[^\n]*PRIVATE KEY|\bssn\s*[:#=]|(?:[?&#]|\b)(?:access[_-]?token|api[_-]?key|secret|password|authorization|signature)\s*=\s*\S+)/i.test(normalized))
  throw new ContractError('SENSITIVE_CHILDCORE_RESPONSE','Possible private or credential content was withheld from the public directory.');
 for(const rawUrl of normalized.match(/https?:\/\/[^\s<>]+/gi)||[]){
  let url:URL;try{url=new URL(rawUrl)}catch{continue}
  if(url.username||url.password||/(?:token|secret|password|credential|api[-_]?key|authorization|signature)/i.test([...url.searchParams.keys(),...new URLSearchParams(url.hash.slice(1)).keys()].join(' ')))
   throw new ContractError('SENSITIVE_CHILDCORE_RESPONSE','A credential-bearing source label was withheld from the public directory.');
 }
 return value;
}
function optionalText(value:unknown,maximum:number):string|null{return value===undefined?null:text(value,maximum,true);}
function list(value:unknown):string[]{
 if(!Array.isArray(value)||value.length>40)invalid('A directory classification list is missing or exceeds its reviewed capacity.');
 return value.map(v=>text(v,200));
}
function optionalFlag(value:unknown):boolean|null{
 if(value===undefined)return null;
 if(typeof value!=='boolean')invalid('A source-reported public directory flag is malformed.');
 return value;
}

export function projectChildcoreDirectory(value:unknown,retrievedAt=new Date().toISOString()):EvidenceItem[]{
 const envelope=asRecord(value);
 if(envelope.status!=='success')throw new ContractError('CHILDCORE_QUERY_ERROR','The public directory query did not succeed; no source error details or records were admitted.');
 only(envelope,['status','value','logLines']);
 if(envelope.logLines!==undefined&&(!Array.isArray(envelope.logLines)||envelope.logLines.length!==0))invalid('Unexpected query log output was withheld from the public directory response.');
 if(!Array.isArray(envelope.value)||envelope.value.length>CHILDCORE_DIRECTORY_SERVICE.limit)invalid('The public directory exceeded its requested record limit or returned the wrong shape; no partial list was admitted.');
 const seen=new Set<string>(),returnedRecords=envelope.value.length;
 return envelope.value.map(raw=>{
  const r=asRecord(raw);only(r,SOURCE_FIELDS);
  const resourceId=text(r._id,120);
  if(!/^[a-zA-Z0-9_-]+$/.test(resourceId)||seen.has(resourceId))invalid('The public directory resource identity is malformed or repeated.');
  seen.add(resourceId);
  const name=text(r.name,300),providerType=text(r.providerType,200),city=text(r.city,200,true),state=text(r.state,100,true),postalCode=text(r.zipCode,20,true);
  const agesServed=text(r.agesServed,2000,true),fundingSources=list(r.fundingSources);
  const qualityRating=optionalText(r.qualityRating,500),sourceLabel=optionalText(r.source,4000);
  const acceptsSubsidy=optionalFlag(r.acceptsSubsidy),languages=r.languagesServed===undefined?null:list(r.languagesServed);
  const location=[city,state,postalCode].filter(v=>v.trim()).join(', ')||'not supplied';
  return{
   id:'childcore-directory-'+resourceId,title:name,
   summary:'Provider type: '+providerType+'\nSource-reported listing location: '+location+'\nListed ages served: '+(agesServed||'not supplied')+
    '\nFunding labels: '+(fundingSources.join('; ')||'not supplied')+'\nLanguages: '+(languages?.join('; ')||'not supplied')+
    '\nSource-reported subsidy acceptance: '+(acceptsSubsidy===null?'not supplied':acceptsSubsidy?'yes':'no')+
    '\nSource-reported quality label: '+(qualityRating||'not supplied')+'\nSource label: '+(sourceLabel||'not supplied')+'\n'+DISCLAIMER,
   url:CHILDCORE_DIRECTORY_SERVICE.publicWebsite,source:'ChildCORE / public community-provider directory',retrievedAt,referencePeriod:null,
   geography:'Source-reported listing location: '+location+'. Unfiltered directory browse; this is not a match to the requested city, county, postal ZIP, Census ZCTA or travel distance.',
   status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
   data:{resourceId,name,providerType,sourceCity:city,sourceState:state,sourcePostalCode:postalCode,agesServed,fundingSources,
    sourceQualityRating:qualityRating,sourceAcceptsSubsidy:acceptsSubsidy,languagesServed:languages,sourceLabel,
    queryFunction:CHILDCORE_DIRECTORY_SERVICE.functionPath,requestLimit:CHILDCORE_DIRECTORY_SERVICE.limit,sourceScanLimit:CHILDCORE_DIRECTORY_SERVICE.sourceScanLimit,returnedRecords,
    sourceTotal:null,additionalRecordsNotRetrieved:null,sourceCursor:null,directoryCoverage:'BOUNDED_UNFILTERED_NO_TOTAL_OR_CURSOR',geographicMatchPerformed:false,
    sourceUpdatedAt:null,sourceVerifiedAt:null,recordSpecificPublicUrl:null,excludedFields:EXCLUDED_FIELDS,
    reviewedReceiverRevision:CHILDCORE_DIRECTORY_SERVICE.sourceRevision,receiverDeploymentVerified:false,
    listingIndependentlyVerified:false,eligibilityVerified:false,availabilityVerified:false,serviceDeliveryVerified:false,projectionTruncated:false},
  };
 });
}

export async function readChildcoreDirectory(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 const service=CHILDCORE_DIRECTORY_SERVICE;
 if(cap.id!==service.capabilityId||cap.platformId!==service.platformId||cap.endpoint!==service.endpoint||cap.transport!=='PUBLIC_JSON')
  throw new ContractError('UNREVIEWED_CHILDCORE_BINDING','The capability has no exact reviewed ChildCORE public directory binding.');
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this unfiltered public directory read before retrieval.');
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','The bounded unfiltered browse returned no public provider listings; local service availability and total directory coverage remain unknown.'),before=budget.requests;
 // A Convex query uses POST transport but invokes only this fixed read function.
 // No free-text question, geography, identity or service credential enters it.
 const wire=await budget.request(service.endpoint,{method:'POST',credentials:'omit',headers:{Accept:'application/json','Content-Type':'application/json'},
  body:JSON.stringify({path:service.functionPath,args:{limit:service.limit},format:'json'})},new URL(service.endpoint).origin);
 if(wire.status!==200)throw new ContractError(wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'CHILDCORE_HTTP_'+wire.status,'The public directory returned HTTP '+wire.status+'; no records were admitted.');
 if(!/application\/(?:json|[^;]+\+json)/i.test(wire.contentType))throw new ContractError('CHILDCORE_CONTENT_TYPE','The public directory response was not JSON.');
 const items=projectChildcoreDirectory(wire.data);
 return{...receipt,state:items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:service.endpoint,responseSha256:wire.sha256,
  reason:items.length?'The unfiltered public directory returned '+items.length+' provider leads. All admitted records are retained; the total and additional records are unknown.':receipt.reason,
  limitations:[DISCLAIMER,
   'One unfiltered browse requests at most 100 records from a source scan capped at 500 rows before public filtering. The source supplies no total, continuation cursor, stable sort or snapshot; this is not complete national or local coverage.',
   'No geographic filter is applied. Provider location labels are source reports, not a match to the requested boundary; postal ZIPs, Census ZCTAs and county FIPS are not substituted.',
   'Source dates and individual public listing URLs are not supplied. Subsidy and quality labels are unverified source reports. Contact fields, precise coordinates, enrollment, capacity and schedules are excluded.',
   'This is one directory source. No private question, identity, geography, credential, child or family record, aggregate outcome or member action was requested. No referral, enrollment or publication occurred.']};
}
