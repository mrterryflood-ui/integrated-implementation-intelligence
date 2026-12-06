import {createHmac} from 'node:crypto';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';
import type {ExecutionContext} from './orchestrator';
import {NetworkBudget} from './transport';
import {evidenceUrl,sourceDate,sourceText,strictObject} from './partner-read-contract';

/** Active PWA receiver, not the retired Grants2 source or a new database. */
export const FUNDING_PUBLIC_SERVICE={
 capabilityId:'funding-public-opportunities',origin:'https://calm-opossum-727.convex.site',
 endpoint:'https://calm-opossum-727.convex.site/integrations/node/opportunities/query',
 sourceRevision:'d64318c7283bc1c23075d03e08e38f74a1241140',
 approvalVersion:'d64318c7283bc1c23075d03e08e38f74a1241140:public-notice-projection-v1',
 limit:20,
} as const;
type Options={env?:Record<string,string|undefined>;now?:number};
function configuration(env:Record<string,string|undefined>){
 if(env.DIS_FUNDING_PUBLIC_READ_ENABLED!=='true'||env.DIS_FUNDING_PUBLIC_PROJECTION_APPROVAL!==FUNDING_PUBLIC_SERVICE.approvalVersion)return null;
 const integrationId=env.DIS_FUNDING_NODE_INTEGRATION_ID??'',secret=env.DIS_FUNDING_NODE_SECRET??'';
 if(!/^[a-z0-9]{16,64}$/.test(integrationId)||!/^[a-f0-9]{64}$/.test(secret))return null;
 return{integrationId,secret};
}
function nullableText(value:unknown,max:number):string|null{return value===undefined?null:sourceText(value,max,true);}
function nullableAmount(value:unknown):number|null{if(value===null)return null;if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new ContractError('INVALID_PARTNER_RESPONSE','Funding amount is not a valid public estimate.');return value;}
function project(data:unknown,now:number):{items:EvidenceItem[];moreAvailable:boolean;excluded:number}{
 const response=strictObject(data,['ok','items','continueCursor','isDone']);
 if(response.ok!==true||!Array.isArray(response.items)||response.items.length>FUNDING_PUBLIC_SERVICE.limit||typeof response.isDone!=='boolean'||response.continueCursor!==null&&(typeof response.continueCursor!=='string'||response.continueCursor.length>12000)||!response.isDone&&!response.continueCursor)throw new ContractError('INVALID_PARTNER_RESPONSE','Funding did not return its bounded public-opportunity envelope.');
 const seen=new Set<string>(),items:EvidenceItem[]=[];let excluded=0;
 for(const raw of response.items){
  const r=strictObject(raw,['publicNoticeId','title','funder','source','sourceLabel','officialNoticeUrl','closingDate','amountMin','amountMax','opportunityType','evidenceStatus','capturedAtIso','lastVerifiedAtIso']);
  const id=sourceText(r.publicNoticeId,1000)!,title=sourceText(r.title,1000)!,source=sourceText(r.source,100)!,label=nullableText(r.sourceLabel,240),funder=nullableText(r.funder,240),kind=nullableText(r.opportunityType,100);
  if(!['verified','corroborated'].includes(String(r.evidenceStatus)))throw new ContractError('INVALID_PARTNER_RESPONSE','Funding returned a notice outside its reviewed source-evidence gate.');
  const captured=sourceDate(r.capturedAtIso,now)!,verified=sourceDate(r.lastVerifiedAtIso,now,true),min=nullableAmount(r.amountMin),max=nullableAmount(r.amountMax);
  if(min!==null&&max!==null&&min>max)throw new ContractError('INVALID_PARTNER_RESPONSE','Funding amount bounds conflict.');
  const deadline=nullableText(r.closingDate,80);
  if(deadline!==null&&!Number.isFinite(Date.parse(deadline)))throw new ContractError('INVALID_PARTNER_RESPONSE','Funding deadline is invalid.');
  // No official notice or an already elapsed reported deadline is not actionable
  // evidence. Withhold it explicitly; missing dates never mean rolling eligibility.
  if(r.officialNoticeUrl===null||deadline!==null&&Date.parse(deadline)<now){excluded++;continue;}
  const url=evidenceUrl(r.officialNoticeUrl);
  if(seen.has(url)){excluded++;continue;}seen.add(url);
  items.push({id:'funding-'+items.length,title,summary:`${title}${funder?' — '+funder:''}. ${deadline?'Source-reported closing date: '+deadline+'.':'No closing date was supplied; rolling status and eligibility require official-notice review.'} ${min!==null||max!==null?'Source-reported amount range: '+(min??'unspecified')+' to '+(max??'unspecified')+'. Currency is not supplied by this interface.':''} Funding source evidence status: ${r.evidenceStatus}; no entity qualification or award is established.`,url,source:'Funding Path Pro / '+(label??source),retrievedAt:new Date(now).toISOString(),referencePeriod:null,geography:'Not supplied by this public notice projection; local eligibility is unverified',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',data:{publicNoticeId:id,opportunityType:kind,funder,source,capturedAtIso:captured,lastVerifiedAtIso:verified,closingDate:deadline,amountMin:min,amountMax:max,currency:null,sourceEvidenceStatus:r.evidenceStatus,eligibilityVerified:false,organizationReadinessAssessed:false,reviewedReceiverRevision:FUNDING_PUBLIC_SERVICE.sourceRevision,receiverDeploymentVerified:false}});
 }
 return{items,moreAvailable:!response.isDone,excluded};
}
export async function readFundingPublicOpportunities(cap:Capability,input:EngagementInput,budget:NetworkBudget,context:ExecutionContext,options:Options={}):Promise<CapabilityReceipt>{
 if(cap.id!==FUNDING_PUBLIC_SERVICE.capabilityId)throw new ContractError('INVALID_PARTNER_RESPONSE','Wrong capability for the Funding public reader.');
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve the external public-notice request before retrieval.');
 if(context.kind!=='AUTHENTICATED_AGGREGATE'||!context.subjectId)return emptyReceipt(cap,'AUTHENTICATION_REQUIRED','The registered Funding bridge requires the existing authenticated DIS session.');
 const config=configuration(options.env??process.env);
 if(!config)return emptyReceipt(cap,'NOT_CONNECTED','The active PWA public-notice caller is implemented. A dedicated registered integration and approval to share that workspace’s public notice projection with DIS are not configured; no request was sent.');
 const now=options.now??Date.now(),timestamp=String(now),body=JSON.stringify({limit:FUNDING_PUBLIC_SERVICE.limit,cursor:null}),before=budget.requests;
 const wire=await budget.request(FUNDING_PUBLIC_SERVICE.endpoint,{method:'POST',headers:{'content-type':'application/json',accept:'application/json','X-Integration-Id':config.integrationId,'X-Timestamp':timestamp,'X-Signature':createHmac('sha256',config.secret).update(timestamp+'.'+body).digest('hex')},body},FUNDING_PUBLIC_SERVICE.origin);
 const receipt={...emptyReceipt(cap,'UPSTREAM_ERROR','Funding did not return usable public notices.'),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:FUNDING_PUBLIC_SERVICE.endpoint,responseSha256:wire.sha256};
 if(wire.status!==200)return{...receipt,state:wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'UPSTREAM_ERROR',reason:'The active Funding receiver returned HTTP '+wire.status+'; no successful exchange or automatic retry is inferred.'};
 const result=project(wire.data,now);
 return{...receipt,state:result.items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items:result.items,reason:'The active PWA returned '+result.items.length+' public notice candidates. This is a bounded source projection, not organization qualification or funding readiness.',limitations:[
  'The receiver binds its integration to the approved Funding workspace. No DIS subject, tenant, organization profile, user question or private record was transferred.',
  'Only the reviewed read endpoint is invoked. The receiver-issued Node secret also supports a separate event endpoint; it must remain a dedicated server secret and does not authorize DIS to write events.',
  result.moreAvailable?'The receiver reports more records beyond this first '+FUNDING_PUBLIC_SERVICE.limit+'-record page. Coverage is incomplete; no exhaustive search is claimed.':'The receiver reports the end of its current filtered page sequence; this does not establish complete market coverage.',
  result.excluded+' records were withheld because a source URL was absent, a reported deadline had elapsed, or an official notice was repeated.',
  'Official notice currency, amendments, deadlines, entity eligibility, readiness and application authority require independent review. No application or commitment was made.',
  'Receiver source was reviewed; deployed revision and an enrolled production round trip remain separate evidence.',
 ]};
}
