/** Aggregate calendar-year comparison only; never request public incident rows. */
import {strictTimestamp} from '../evidence-action-input-integrity';
import {looksLikePrivateRecord} from '../answer-release-policy';
import {NetworkBudget,asRecord} from './transport';
import {ContractError,emptyReceipt,type Capability,type CapabilityReceipt,type EngagementInput,type EvidenceItem} from './contracts';
export const COMMUNITY_SCORECARD_SERVICE={capabilityId:'community-firearm-count-comparison',platformId:'safety',
 endpoint:'https://thecommunityvioleneceregister.org/api/public/v1/scorecard',sourceRevision:'2a39a0d3cce2ebe2144129a7391edc6cdf69db4a'} as const;
const STATES='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const SOURCE='https://data.cdc.gov/d/fpsi-y8tj';
const WARNING='Official firearm deaths include suicides; register deaths exclude suicides. This ratio is not reporting completeness, a prevention effect or a risk rate. State records use their own available calendar-year sets. National totals sum only states with official data; this is not a separate national feed or a common national observation window. Residence and incident-location definitions can differ.';
type Row={state:string;ourCount:number|null;officialCount:number|null;ratio:number|null;latestOfficialYear:number|null;lastOfficialMonth:null;overlappingYears:number[];status:'available'|'no official data yet'};
function invalid(message:string):never{throw new ContractError('INVALID_SCORECARD_RESPONSE',message)}
function only(row:Record<string,unknown>,keys:readonly string[]){if(Object.keys(row).some(k=>!keys.includes(k)))invalid('The aggregate scorecard returned fields outside its reviewed public contract.');}
function row(value:unknown,national=false):Row{
 const r=asRecord(value);only(r,['state','ourCount','officialCount','ratio','latestOfficialYear','lastOfficialMonth','overlappingYears','status']);
 if(typeof r.state!=='string'||(national?r.state!=='US':!STATES.includes(r.state))||r.lastOfficialMonth!==null||!Array.isArray(r.overlappingYears)||r.overlappingYears.length>150)invalid('Scorecard geography or calendar-year metadata is invalid.');
 const years=r.overlappingYears as unknown[];
 if(years.some((y,i)=>typeof y!=='number'||!Number.isInteger(y)||y<1900||y>new Date().getUTCFullYear()||i>0&&Number(years[i-1])>=y))invalid('The scorecard calendar years are missing, duplicated or invalid.');
 if(r.status==='no official data yet'){
  if(r.ourCount!==null||r.officialCount!==null||r.ratio!==null||r.latestOfficialYear!==null||years.length)invalid('Missing official data was converted into an apparent measurement.');
 }else if(r.status==='available'){
  if(!years.length||r.latestOfficialYear!==years.at(-1)||typeof r.ourCount!=='number'||!Number.isSafeInteger(r.ourCount)||r.ourCount<0||typeof r.officialCount!=='number'||!Number.isSafeInteger(r.officialCount)||r.officialCount<0)invalid('The scorecard counts or latest calendar year do not reconcile.');
  const expected=r.officialCount===0?null:r.ourCount/r.officialCount;
  if(expected===null?r.ratio!==null:typeof r.ratio!=='number'||!Number.isFinite(r.ratio)||Math.abs(r.ratio-expected)>Math.max(1,Math.abs(expected))*1e-12)invalid('The source-reported count ratio does not reconcile with its denominator.');
 }else invalid('The scorecard evidence state is not recognized.');
 return{state:r.state,ourCount:r.ourCount as number|null,officialCount:r.officialCount as number|null,ratio:r.ratio as number|null,latestOfficialYear:r.latestOfficialYear as number|null,lastOfficialMonth:null,overlappingYears:years as number[],status:r.status as Row['status']};
}
export function projectCommunityScorecard(value:unknown,retrievedAt=new Date().toISOString()){
 const root=asRecord(value);only(root,['generatedAt','sourceUrl','granularity','note','states','national']);
 const generated=strictTimestamp(root.generatedAt);
 if(generated===null||generated>Date.parse(retrievedAt)+300000||root.sourceUrl!==SOURCE||root.granularity!=='calendar-year'||typeof root.note!=='string'||!root.note.trim()||root.note.length>4000||!Array.isArray(root.states)||root.states.length!==STATES.length)invalid('The public aggregate scorecard identity, source or annual structure is invalid.');
 if(looksLikePrivateRecord(root.note)||/(?:Bearer\s+[a-z0-9._-]{20}|-----BEGIN[^\n]*PRIVATE KEY|sk_live_|sk_test_)/i.test(root.note))throw new ContractError('SENSITIVE_SCORECARD_RESPONSE','Possible private or credential content was withheld from the public aggregate note.');
 const states=root.states.map(r=>row(r)),national=row(root.national,true);
 if(new Set(states.map(r=>r.state)).size!==STATES.length)invalid('The scorecard repeats or omits a state jurisdiction.');
 const available=states.filter(r=>r.status==='available'),years=[...new Set(available.flatMap(r=>r.overlappingYears))].sort((a,b)=>a-b);
 if(available.length){
  if(national.status!=='available'||national.ourCount!==available.reduce((n,r)=>n+r.ourCount!,0)||national.officialCount!==available.reduce((n,r)=>n+r.officialCount!,0)||JSON.stringify(national.overlappingYears)!==JSON.stringify(years))invalid('The national source sum does not reconcile with the available state records.');
 }else if(national.status!=='no official data yet')invalid('The national scorecard invents data when every state is unknown.');
 // The complete bounded annual comparison is kept as one source item. The
 // summary is a readable, full record ledger, not a truncated selected-state claim.
 const ledger=[...states,national].map(r=>r.state+': '+(r.status==='available'?'register '+r.ourCount+'; official all-intent firearm deaths '+r.officialCount+'; source ratio '+(r.ratio===null?'undefined (zero denominator)':r.ratio)+'; calendar years '+r.overlappingYears.join(', '):'no official data yet; counts and ratio unknown')).join('\n');
 const items:EvidenceItem[]=available.length?[{id:'community-firearm-count-comparison',title:'Community Violence Register — aggregate annual count comparison',
  summary:WARNING+'\n\n'+ledger+'\n\nSource note: '+root.note,url:COMMUNITY_SCORECARD_SERVICE.endpoint,source:'Community Violence Register / public aggregate scorecard',retrievedAt,referencePeriod:years.join(', '),
  geography:'US states and District of Columbia; national row sums available state records. No city, county, postal/ZCTA or individual observation is supplied.',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
  data:{states,national,sourceUrl:SOURCE,sourceGeneratedAt:root.generatedAt,sourceObservationUpdatedAt:null,granularity:'calendar-year',sourceNote:root.note,
   sourceStateCount:states.length,statesWithOfficialData:available.length,reviewedReceiverRevision:COMMUNITY_SCORECARD_SERVICE.sourceRevision,receiverDeploymentVerified:false,
   independentClaimVerification:false,reportingCompletenessEstablished:false,preventionEffectEstablished:false,projectionTruncated:false}}]:[];
 return{items,statesWithOfficialData:available.length};
}
export async function readCommunityScorecard(cap:Capability,input:EngagementInput,budget:NetworkBudget):Promise<CapabilityReceipt>{
 const service=COMMUNITY_SCORECARD_SERVICE;
 if(cap.id!==service.capabilityId||cap.platformId!==service.platformId||cap.endpoint!==service.endpoint||cap.transport!=='PUBLIC_JSON')throw new ContractError('UNREVIEWED_SCORECARD_BINDING','This capability has no exact reviewed public aggregate binding.');
 if(!input.externalConsent)return emptyReceipt(cap,'CONSENT_REQUIRED','Approve this aggregate public scorecard read before retrieval.');
 const receipt=emptyReceipt(cap,'EMPTY_SOURCE_RESULT','No official state count comparison is available; unknown counts are not zero.'),before=budget.requests;
 const wire=await budget.request(service.endpoint,{method:'GET',headers:{Accept:'application/json'},credentials:'omit'},new URL(service.endpoint).origin);
 if(wire.status!==200)throw new ContractError(wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'SCORECARD_HTTP_'+wire.status,'The aggregate scorecard returned HTTP '+wire.status+'; no measurement was admitted.');
 if(!/application\/(?:json|[^;]+\+json)/i.test(wire.contentType))throw new ContractError('SCORECARD_CONTENT_TYPE','The aggregate scorecard was not JSON.');
 const projected=projectCommunityScorecard(wire.data);
 return{...receipt,state:projected.items.length?'RETURNED':'EMPTY_SOURCE_RESULT',items:projected.items,finishedAt:new Date().toISOString(),requestCount:budget.requests-before,httpStatus:wire.status,sourceUrl:service.endpoint,responseSha256:wire.sha256,
  reason:projected.items.length?'The public aggregate scorecard returned source-reported count comparisons for '+projected.statesWithOfficialData+' state jurisdictions.':receipt.reason,
  limitations:[WARNING,'The endpoint does not supply CDC ingestion freshness, suppression details or individual record provenance. Generation time is not observation freshness.','No private question, identity, location or credential was sent. No incident, victim, participant or operational dispatch record was requested.']};
}
