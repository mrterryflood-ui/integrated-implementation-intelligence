import {createHash,createHmac,randomUUID} from 'node:crypto';
import {businessGeography} from './business-contract';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';
import type {ExecutionContext} from './orchestrator';
import {NetworkBudget} from './transport';
import {evidenceUrl,sourceDate,sourceText,stablePartnerJson,strictObject} from './partner-read-contract';

/** Receiver source reviewed; this is not an attestation of its deployed revision. */
export const CIVIC_CONTEXT_SERVICE={
 capabilityId:'civic-geographic-context',origin:'https://power2thepeople.net',
 path:'/api/partner-exchange/v1/civic-context',
 endpoint:'https://power2thepeople.net/api/partner-exchange/v1/civic-context',
 partnerId:'dis_authenticated_platform',scope:'civic-context:read',
 sourceRevision:'5758e3b8b6a0dffd66abfc0a1d4ba492c626c205',
} as const;
type RequestGeography={type:'county';countyFips:string;state:string;userApproved:true}|{type:'zip';zip:string;userApproved:true};
type Options={env?:Record<string,string|undefined>;now?:number};

export function civicRequestGeography(input:EngagementInput):RequestGeography|null{
 const g=input.geography;
 if(g.kind==='county'&&g.countyFips){
  let state:string|undefined;
  try{state=businessGeography(input).stateCode;}catch{return null;}
  return state?{type:'county',countyFips:g.countyFips,state,userApproved:true}:null;
 }
 // The engagement planner still asks users to resolve a postal-code study
 // boundary. A ZCTA or city is never silently converted into this ZIP request.
 if(g.kind==='postal-code'&&g.zcta)return{type:'zip',zip:g.zcta,userApproved:true};
 return null;
}
function configuration(env:Record<string,string|undefined>){
 if(env.DIS_CIVIC_CONTEXT_ENABLED!=='true'||env.DIS_CIVIC_CONTEXT_PARTNER_ID!==CIVIC_CONTEXT_SERVICE.partnerId)return null;
 const keyId=env.DIS_CIVIC_CONTEXT_KEY_ID??'',token=env.DIS_CIVIC_CONTEXT_TOKEN??'',origin=env.DIS_CIVIC_PARTNER_ORIGIN??'';
 if(!/^cshx_[a-f0-9]{16}$/.test(keyId)||!/^[A-Za-z0-9_-]{32,200}$/.test(token))return null;
 try{const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.port)return null;}catch{return null;}
 return{keyId,token,origin};
}
export function civicSignedHeaders(body:unknown,config:{keyId:string;token:string;origin:string},now:number,nonce=randomUUID()):Record<string,string>{
 const timestamp=new Date(now).toISOString();
 const canonical=[timestamp,nonce,config.origin,'POST',CIVIC_CONTEXT_SERVICE.path,createHash('sha256').update(stablePartnerJson(body)).digest('hex')].join('\n');
 return{'content-type':'application/json',accept:'application/json',Authorization:'Bearer '+config.token,Origin:config.origin,'X-Civic-Key-Id':config.keyId,'X-Civic-Timestamp':timestamp,'X-Civic-Nonce':nonce,'X-Civic-Partner-Origin':config.origin,'X-Civic-Signature':createHmac('sha256',config.token).update(canonical).digest('hex')};
}
function factGeography(value:unknown,requested:RequestGeography):{label:string;value:Record<string,unknown>}{
 const g=strictObject(value,['type','countyFips','state','countyName','zip','zcta','country']);
 if(requested.type==='county'){
  if(g.type!=='county'||g.countyFips!==requested.countyFips||g.state!==requested.state||Object.keys(g).some(k=>!['type','countyFips','state','countyName'].includes(k)))throw new ContractError('GEOGRAPHY_CONFLICT','Civic returned evidence outside the requested county boundary.');
  if(g.countyName!==undefined)sourceText(g.countyName,100);
  return{label:'County '+requested.countyFips+' / '+requested.state,value:g};
 }
 if(g.type==='zip'&&g.zip===requested.zip&&Object.keys(g).length===2)return{label:'Postal ZIP '+g.zip,value:g};
 if(g.type==='zcta'&&g.zcta===requested.zip&&Object.keys(g).length===2)return{label:'Census ZCTA '+g.zcta+' (source-reported ZCTA, not the postal boundary)',value:g};
 if(g.type==='state'&&typeof g.state==='string'&&/^[A-Z]{2}$/.test(g.state)&&Object.keys(g).length===2)return{label:g.state+' state context (source-reported association, not ZIP-level data)',value:g};
 if(g.type==='national'&&g.country==='US'&&Object.keys(g).length===2)return{label:'United States (national context, not ZIP-level data)',value:g};
 throw new ContractError('GEOGRAPHY_CONFLICT','Civic evidence has no supported, explicit geographic relationship to the request.');
}
function project(data:unknown,requested:RequestGeography,categories:readonly string[],now:number):{items:EvidenceItem[];limitations:string[];status:string}{
 const e=strictObject(data,['contractVersion','traceId','generatedAt','status','requestedGeography','resolvedGeography','resolution','facts','unavailable','navigation','privacy']);
 if(e.contractVersion!=='1.0'||typeof e.traceId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.traceId)||!['complete','partial','unavailable'].includes(String(e.status)))throw new ContractError('INVALID_PARTNER_RESPONSE','Civic returned an unsupported context envelope.');
 sourceDate(e.generatedAt,now);
 const privacy=strictObject(e.privacy,['containsPersonalData','containsHealthAssessment','identityShared']);
 if(privacy.containsPersonalData!==false||privacy.containsHealthAssessment!==false||privacy.identityShared!==false)throw new ContractError('SENSITIVE_RESPONSE','Civic did not affirm the reviewed public-data boundary.');
 if(stablePartnerJson(e.requestedGeography)!==stablePartnerJson(requested)||e.resolvedGeography!==null&&stablePartnerJson(e.resolvedGeography)!==stablePartnerJson(requested))throw new ContractError('GEOGRAPHY_CONFLICT','Civic did not preserve the requested geographic boundary.');
 const resolution=strictObject(e.resolution,['method','substituted']);
 const expected=requested.type==='county'?'exact_county_fips':'exact_zip_cache';
 if(resolution.substituted!==false||resolution.method!==(e.resolvedGeography===null?'unresolved':expected))throw new ContractError('GEOGRAPHY_CONFLICT','Civic reported a substituted or inconsistent geographic resolution.');
 if(!Array.isArray(e.facts)||e.facts.length>50||!Array.isArray(e.unavailable)||e.unavailable.length>20||!Array.isArray(e.navigation)||e.navigation.length>10)throw new ContractError('INVALID_PARTNER_RESPONSE','Civic response arrays exceed the reviewed contract.');
 if(e.resolvedGeography===null&&e.facts.length||e.status==='unavailable'&&e.facts.length)throw new ContractError('INVALID_PARTNER_RESPONSE','Unavailable Civic context cannot contain admitted facts.');
 const limitations=e.unavailable.map(raw=>{const u=strictObject(raw,['category','reason']);return sourceText(u.category,80)+': '+sourceText(u.reason,300);});
 for(const raw of e.navigation){const n=strictObject(raw,['label','url','geographyPreserved']);sourceText(n.label,100);evidenceUrl(n.url);if(typeof n.geographyPreserved!=='boolean')throw new ContractError('INVALID_PARTNER_RESPONSE','Civic navigation scope is missing.');}
 const seen=new Set<string>();
 const items=e.facts.map(raw=>{
  const f=strictObject(raw,['id','category','label','value','unit','geography','freshness','provenance']);
  const id=sourceText(f.id,120)!,category=sourceText(f.category,80)!;
  if(seen.has(id)||!categories.includes(category)||!['current','stale','unknown'].includes(String(f.freshness)))throw new ContractError('INVALID_PARTNER_RESPONSE','Civic returned duplicated or out-of-scope facts.');seen.add(id);
  if(typeof f.value==='string')sourceText(f.value,500);else if(typeof f.value!=='boolean'&&(typeof f.value!=='number'||!Number.isFinite(f.value)))throw new ContractError('INVALID_PARTNER_RESPONSE','Civic fact value is invalid.');
  const title=sourceText(f.label,160)!,unit=sourceText(f.unit,40,true),geo=factGeography(f.geography,requested);
  if(!Array.isArray(f.provenance)||!f.provenance.length||f.provenance.length>10)throw new ContractError('INVALID_PARTNER_RESPONSE','Civic fact provenance is missing.');
  const provenance=f.provenance.map(rawSource=>{
   const p=strictObject(rawSource,['publisher','sourceUrl','retrievedAt','sourcePublishedAt','vintage','measuredOrEstimated']);
   if(!['measured','estimated','computed','unknown'].includes(String(p.measuredOrEstimated)))throw new ContractError('INVALID_PARTNER_RESPONSE','Civic source measurement status is missing.');
   return{publisher:sourceText(p.publisher,160)!,sourceUrl:evidenceUrl(p.sourceUrl),retrievedAt:sourceDate(p.retrievedAt,now)!,sourcePublishedAt:sourceDate(p.sourcePublishedAt,now,true),vintage:sourceText(p.vintage,80,true),measuredOrEstimated:p.measuredOrEstimated};
  });
  return{id:'civic-'+id,title,summary:`${geo.label}: ${title}: ${f.value}${unit?' '+unit:''}. Source freshness: ${f.freshness}. ${provenance[0].vintage?'Source vintage: '+provenance[0].vintage+'.':'Source vintage is not supplied; retrieval time is not measurement time.'}`,url:provenance[0].sourceUrl,source:'Civic Signal / '+provenance[0].publisher,retrievedAt:new Date(now).toISOString(),referencePeriod:provenance[0].vintage,geography:geo.label,status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED' as const,data:{value:f.value,unit,sourceGeography:geo.value,requestedGeography:requested,sourceFreshness:f.freshness,provenance,sourceGeneratedAt:e.generatedAt,sourceTraceId:e.traceId,reviewedReceiverRevision:CIVIC_CONTEXT_SERVICE.sourceRevision,receiverDeploymentVerified:false,marginOfError:null}};
 });
 return{items,limitations,status:String(e.status)};
}
export async function readCivicContext(cap:Capability,input:EngagementInput,budget:NetworkBudget,context:ExecutionContext,options:Options={}):Promise<CapabilityReceipt>{
 if(cap.id!==CIVIC_CONTEXT_SERVICE.capabilityId)throw new ContractError('INVALID_PARTNER_RESPONSE','Wrong capability for the Civic reader.');
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve the external public-context request before retrieval.');
 if(context.kind!=='AUTHENTICATED_AGGREGATE'||!context.subjectId)return emptyReceipt(cap,'AUTHENTICATION_REQUIRED','Civic partner access requires the existing authenticated DIS session.');
 const geography=civicRequestGeography(input);
 if(!geography)return emptyReceipt(cap,'NEEDS_CONTEXT','Civic v1 supports explicit county or postal ZIP context. It does not accept city or Census-ZCTA requests; no county substitution was made.');
 const config=configuration(options.env??process.env);
 if(!config)return emptyReceipt(cap,'NOT_CONNECTED','The reviewed Civic caller is implemented. Its dedicated DIS partner registration, exact approved origin, enabled capability and credential are not configured; no request was sent.');
 const categories=geography.type==='county'?['civic_participation']:['demographics','economy','environment','civic_participation','active_signals','navigation'];
 const body={contractVersion:'1.0',geography,requestedCategories:categories},now=options.now??Date.now(),before=budget.requests;
 const result=emptyReceipt(cap,'UPSTREAM_ERROR','Civic did not return a usable public context envelope.');
 const wire=await budget.request(CIVIC_CONTEXT_SERVICE.endpoint,{method:'POST',headers:civicSignedHeaders(body,config,now),body:JSON.stringify(body)},CIVIC_CONTEXT_SERVICE.origin);
 const receipt={...result,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:CIVIC_CONTEXT_SERVICE.endpoint,responseSha256:wire.sha256};
 if(wire.status!==200)return{...receipt,state:wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'UPSTREAM_ERROR',reason:'Civic returned HTTP '+wire.status+'. No successful exchange, automatic retry or capability enablement is inferred.'};
 const projected=project(wire.data,geography,categories,now);
 if(projected.status==='unavailable')return{...receipt,reason:'Civic reported unavailable context; this is not an empty successful retrieval.',limitations:projected.limitations};
 return{...receipt,state:projected.items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items:projected.items,reason:'The signed Civic public-context request returned '+projected.items.length+' source-reported facts ('+projected.status+').',limitations:[...projected.limitations,'Partner scope, expiry, replay and enablement are enforced by the Civic receiver; source review alone does not prove deployed receiver revision.','City coverage, ZCTA equivalence, sampling margins and causal effects are not inferred.','Only typed geography and fixed categories were transferred. No question, user ID, tenant or private record was sent.']};
}
