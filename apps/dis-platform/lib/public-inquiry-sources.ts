/** Bounded public source selection. A source record is never an eligibility,
 * legal applicability, local availability or independently verified claim. */
import {publicInquiryIntent,publicInquiryCapacity,publicSourceLeads,type PublicInquiryIntent} from './public-inquiry';
import {searchGrantOpportunities,type IntelligenceRecord} from './consultation-research';
import {searchFederal} from './federal-sources';
import {detail as grantDetail} from '../app/api/consultation/opportunity/opportunity-detail';
import {ECOSYSTEM_CAPABILITIES} from './ecosystem/catalog';
import {NetworkBudget,asRecord} from './ecosystem/transport';
import {readVeteranResources,readMentalHealthResources,VETERAN_RESOURCE_SERVICE,MENTAL_HEALTH_RESOURCE_SERVICE} from './ecosystem/public-resource-adapters';
import {readChildcoreDirectory,CHILDCORE_DIRECTORY_SERVICE} from './ecosystem/childcore-public-directory-adapter';
import type {EngagementInput} from './ecosystem/contracts';

export type PublicSourceCandidate={id:string;title:string;url:string;passages:readonly string[];kind:'FEDERAL_WEB_EXCERPT'|'SCHOLARLY_ABSTRACT'|'OFFICIAL_FUNDING_RECORD'|'OFFICIAL_RULE_NOTICE'|'DIRECTORY_LEAD';population:string|null;geography:string|null;referencePeriod:string|null;outcome:string|null;retrievedAt:string|null;year?:number|null;truncated?:boolean;exclusionReason?:string};
export type PublicSourceAudit={intent:PublicInquiryIntent;requestedScope:{jurisdiction:'US_FEDERAL_EXPLICIT'|'UNRESOLVED'|'NOT_REQUIRED';geography:string|null;population:string|null;referencePeriod:string|null;outcome:string|null};searchedScopes:{provider:string;query:string;scope:string;status:'RETURNED'|'NO_RESULTS'|'UNAVAILABLE'}[];scopeStatus:'DISCOVERY_ONLY'|'NEEDS_CONTEXT'|'ADAPTER_UNAVAILABLE';limitations:string[];candidates:{id:string;title:string;url:string;decision:'ADMITTED'|'EXCLUDED';reasons:string[];matchedTerms:string[]}[]};
export type PublicSourcePlan={route:'SCHOLARLY'|'GRANTS_GOV'|'FEDERAL_REGISTER'|'DIRECTORY'|'BLOCKED';audit:PublicSourceAudit;notice?:string;directoryId?:string};
const federalScope=/\b(?:u\.?s\.?|united states)\s+federal\b|\bgrants\.gov\b|\bfederal register\b/i;
const directoryWords=new Set('find locate list browse show search read a an the public unfiltered national nationwide directory directories directory-wide resources resource providers provider for of mental mental-health health veteran veterans childcare child care childcore'.split(' '));
const topicNoise=new Set('a an and are as at about be by can could do does for from how i if in into is it its may me my of on or our should that the their them these they this to us u s we what when where which who will with would you your find identify discover list locate search browse show read gov current currently available open opportunity opportunities grant grants federal funding pay cover support finance nonprofit organization organisation business research evidence study studies literature review scientific according recent latest public resource resources directory directories provider providers services service notice notices record records document documents apply registration register eligibility requirements please question compare ideal feasible keep consent human authority name owners needed fictional'.split(' '));
const tokenize=(text:string)=>(text.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g)||[]);
const stem=(word:string)=>word.length>4&&word.endsWith('s')?word.slice(0,-1):word;
export function publicSourceTopicTerms(question:string):string[]{return [...new Set(tokenize(question).filter(word=>!topicNoise.has(word)).map(stem))].slice(0,30);}
function sourceQuery(question:string):string{return publicSourceTopicTerms(question).slice(0,7).join(' ').slice(0,100);}
export function publicSourcePlan(question:string):PublicSourcePlan{
 const intent=publicInquiryIntent(question),official=intent==='OFFICIAL_FUNDING'||intent==='OFFICIAL_RULES';
 const audit:PublicSourceAudit={intent,requestedScope:{jurisdiction:official?(federalScope.test(question)?'US_FEDERAL_EXPLICIT':'UNRESOLVED'):'NOT_REQUIRED',geography:null,population:null,referencePeriod:null,outcome:null},searchedScopes:[],scopeStatus:'DISCOVERY_ONLY',limitations:['Discovery classification is bounded, not a universal intent router.','Topic overlap screens candidates; it does not establish semantic relevance, applicability or claim support.','Unspecified population, geography, time and outcomes remain unknown; source origin and retrieval time do not establish applicability or freshness.'],candidates:[]};
 const blocked=(scopeStatus:'NEEDS_CONTEXT'|'ADAPTER_UNAVAILABLE',notice:string):PublicSourcePlan=>({route:'BLOCKED',audit:{...audit,scopeStatus},notice});
 if(official){
  if(!federalScope.test(question))return blocked('NEEDS_CONTEXT','This question needs official funding or governing-rule sources. Specify the funder and jurisdiction, or explicitly request U.S. federal Grants.gov or Federal Register discovery. A place name alone is not resolved into a jurisdiction. No source search or model request was made.');
  if(/\b(?:state|local|municipal|county|private|foundation|non-federal)\s+(?:grants?|funding|laws?|rules|regulations?)\b/i.test(question))return blocked('ADAPTER_UNAVAILABLE','The available official adapter covers U.S. federal records only. It cannot establish the requested state, local or private requirements. Narrow the request to the federal source or consult the responsible authority. No source search or model request was made.');
  if(!sourceQuery(question))return blocked('NEEDS_CONTEXT','Name the funding topic or governing-rule subject so the bounded official-source search can be relevant. No source search or model request was made.');
  audit.limitations.push(intent==='OFFICIAL_FUNDING'?'Grants.gov posted and forecast records are candidates. Applicant eligibility, current openness, allowable costs and attached instructions require separate official-notice review.':'Federal Register abstracts include notices and proposed/final rules. Effective dates, current governing text and applicability are not determined by an index hit.');
  return {route:intent==='OFFICIAL_FUNDING'?'GRANTS_GOV':'FEDERAL_REGISTER',audit};
 }
 if(intent==='SERVICE_DISCOVERY'){
  const words=tokenize(question);
  if(words.some(word=>!directoryWords.has(word)))return blocked('ADAPTER_UNAVAILABLE','The available public directories cannot establish a local provider match, Medicaid or other plan acceptance, current capacity or individual eligibility for this request. Use Find help and the relevant insurer or public-program provider directory, then confirm the stated location and acceptance with the provider. No source search or model request was made.');
  const directoryId=/\b(?:veteran|veterans)\b/i.test(question)?VETERAN_RESOURCE_SERVICE.capabilityId:/\bmental[- ]health\b/i.test(question)?MENTAL_HEALTH_RESOURCE_SERVICE.capabilityId:/\b(?:childcare|child care|childcore)\b/i.test(question)?CHILDCORE_DIRECTORY_SERVICE.capabilityId:undefined;
  if(!directoryId)return blocked('ADAPTER_UNAVAILABLE','No reviewed public directory is bound for this service type. Name the service and location in Find help or consult the responsible provider directory; current availability and eligibility remain unknown. No source search or model request was made.');
  audit.limitations.push('This is a bounded unfiltered directory browse, not a nearby-provider search. No geographic match, insurance acceptance or availability is verified.');
  return {route:'DIRECTORY',directoryId,audit};
 }
 return {route:'SCHOLARLY',audit};
}
export function scholarlyCandidates(records:Parameters<typeof publicSourceLeads>[0]):PublicSourceCandidate[]{
 return records.map(source=>({id:source.id,title:source.title,url:source.url,passages:source.abstract?[source.abstract]:[],kind:'SCHOLARLY_ABSTRACT',population:null,geography:null,referencePeriod:source.year===null?null:String(source.year),outcome:null,retrievedAt:null,year:source.year,truncated:source.abstractTruncated}));
}
export function appointmentReminderInquiry(question:string):boolean{
 return /\breminders?\b/i.test(question) && /\b(?:appointment|visit)s?\b/i.test(question);
}

const careSetting=/\b(clinics?|clinical|healthcare|health care|outpatients?|patients?|medical|hospitals?|practices?|primary care|dental|pediatrics?|mental health)\b/i;
export function clinicReminderInquiry(question:string):boolean{
 return appointmentReminderInquiry(question)&&careSetting.test(question);
}
export function admitPublicSources(question:string,candidates:readonly PublicSourceCandidate[],depth:unknown,audit:PublicSourceAudit,allowDirectoryBrowse=false){
 const maximum=publicInquiryCapacity(depth).maxSources,terms=publicSourceTopicTerms(question),seen=new Set<string>();
 const selected:PublicSourceCandidate[]=[],rows:PublicSourceAudit['candidates']=[];
 for(const [index,raw] of candidates.entries()){
  const source={...raw,id:'S'+(index+1)},reasons:string[]=[];
  let validUrl=false,authorityMatches=true;try{const u=new URL(source.url);validUrl=u.protocol==='https:'&&!u.username&&!u.password;
   if(source.kind==='OFFICIAL_FUNDING_RECORD')authorityMatches=['grants.gov','www.grants.gov'].includes(u.hostname);
   if(source.kind==='OFFICIAL_RULE_NOTICE')authorityMatches=['federalregister.gov','www.federalregister.gov'].includes(u.hostname);
  }catch{}
  const body=source.passages.join('\n'),words=new Set(tokenize(source.title+' '+body).map(stem)),matchedTerms=terms.filter(term=>words.has(term));
  const key=source.kind==='DIRECTORY_LEAD'?source.url+'\n'+source.title+'\n'+body:source.url;
  if(!validUrl)reasons.push('INVALID_PUBLIC_SOURCE_URL');
  if(!authorityMatches)reasons.push('SOURCE_AUTHORITY_MISMATCH');
  if(!source.title.trim()||!body.trim())reasons.push('NO_RETRIEVED_PASSAGE');
  if(source.exclusionReason)reasons.push(source.exclusionReason);
  if(seen.has(key))reasons.push('DUPLICATE_SOURCE');else seen.add(key);
  if(!matchedTerms.length&&!(allowDirectoryBrowse&&source.kind==='DIRECTORY_LEAD'))reasons.push('NO_TOPIC_OVERLAP');
  if(appointmentReminderInquiry(question)&&!/\b(remind\w*|notification\w*|telephone outreach|text messag\w*|sms)\b/i.test(source.title+' '+body))reasons.push('REQUESTED_REMINDER_INTERVENTION_ABSENT');
  if(clinicReminderInquiry(question)&&source.kind==='SCHOLARLY_ABSTRACT'&&!careSetting.test(source.title+' '+body))reasons.push('REQUESTED_CARE_SETTING_ABSENT');
  if(selected.length>=maximum)reasons.push('DEPTH_SOURCE_LIMIT');
  const admitted=reasons.length===0;
  rows.push({id:source.id,title:source.title,url:source.url,decision:admitted?'ADMITTED':'EXCLUDED',reasons:admitted?[allowDirectoryBrowse&&source.kind==='DIRECTORY_LEAD'?'BOUNDED_DIRECTORY_LEAD_NOT_LOCAL_MATCH':'LEXICAL_OVERLAP_NOT_SEMANTIC_VERIFICATION']:reasons,matchedTerms});
  if(admitted)selected.push(source);
 }
 const displays=publicSourceLeads(selected.map(source=>({id:source.id,title:source.title,url:source.url,abstract:source.passages.join('\n'),year:source.year??null,abstractTruncated:source.truncated})),depth);
 const retained=selected.map(source=>{const display=displays.find(record=>record.id===source.id)!;return {...source,passages:[display.abstract],truncated:display.abstractTruncated};});
 return {sources:displays,candidates:retained,sourceAudit:{...audit,candidates:rows}};
}
function officialCandidate(record:IntelligenceRecord,index:number,kind:PublicSourceCandidate['kind']):PublicSourceCandidate{
 const exclusionReason=kind==='OFFICIAL_FUNDING_RECORD'?!/^https:\/\/www\.grants\.gov\/search-results-detail\/[1-9]\d{0,10}$/.test(record.url)?'NO_NOTICE_IDENTIFIER':!['posted','forecasted'].includes(record.opportunityStatus||'')?'NOT_POSTED_OR_FORECAST_RECORD':undefined:undefined;
 return {id:'S'+(index+1),title:record.title,url:record.url,passages:[record.summary],kind,population:null,geography:null,referencePeriod:null,outcome:null,retrievedAt:record.retrievedAt,exclusionReason};
}
/** Reuse existing official parsers through a stricter public-read transport.
 * No redirects, credentials, arbitrary endpoints or unbounded JSON bodies are
 * introduced by exposing these reads in the consented public inquiry lane. */
function publicOfficialFetcher(fetcher:typeof fetch):typeof fetch{
 const budget=new NetworkBudget(3,20000,262144,fetcher);
 return (async(input,init={})=>{
  const target=new URL(typeof input==='string'||input instanceof URL?String(input):input.url);
  const grants=target.origin==='https://api.grants.gov'&&['/v1/api/search2','/v1/api/fetchOpportunity'].includes(target.pathname)&&!target.search;
  const federal=target.origin==='https://www.federalregister.gov'&&target.pathname==='/api/v1/documents.json';
  if((!grants&&!federal)||(init.method||'GET')!==(grants?'POST':'GET'))throw Error('Unreviewed official endpoint');
  const headers=new Headers(init.headers);
  if(headers.has('authorization')||headers.has('cookie'))throw Error('Credentials are not permitted in public official reads');
  const wire=await budget.request(target.href,{...init,credentials:'omit'},target.origin);
  if(wire.status!==200||!/application\/(?:json|[^;]+\+json)/i.test(wire.contentType))throw Error('Official source response unavailable');
  const value=asRecord(wire.data);
  if(federal){
   if(!Array.isArray(value.results)||value.results.length>6)throw Error('Official notice index schema unavailable');
   for(const item of value.results){
    const row=asRecord(item);
    if(['document_number','title','html_url','type','publication_date'].some(key=>typeof row[key]!=='string'||!(row[key] as string).trim())||(row.abstract!==null&&typeof row.abstract!=='string'))throw Error('Official notice record schema unavailable');
   }
  }
  if(grants&&target.pathname.endsWith('/fetchOpportunity')){
   const record=asRecord(value.data);asRecord(record.synopsis);
  }
  return new Response(wire.text,{status:200,headers:{'Content-Type':'application/json'}});
 }) as typeof fetch;
}
export async function retrievePublicSources(question:string,plan:PublicSourcePlan,depth:unknown,fetcher:typeof fetch=fetch){
 const audit:PublicSourceAudit={...plan.audit,searchedScopes:[],candidates:[]},providerErrors:string[]=[];
 let candidates:PublicSourceCandidate[]=[],sourceProvider='',retrieval='NO_RESULTS';
 const query=sourceQuery(question);
 const officialFetch=publicOfficialFetcher(fetcher);
 const observe=(provider:string,query:string,scope:string,status:'RETURNED'|'NO_RESULTS'|'UNAVAILABLE')=>audit.searchedScopes.push({provider,query,scope,status});
 try{
  if(plan.route==='GRANTS_GOV'){
   sourceProvider='Grants.gov';const records=await searchGrantOpportunities(query,officialFetch);
   candidates=records.map((record,i)=>officialCandidate(record,i,'OFFICIAL_FUNDING_RECORD'));
   observe(sourceProvider,query,'U.S. federal posted/forecast opportunity index; first eight returned records',records.length?'RETURNED':'NO_RESULTS');
   const preliminary=admitPublicSources(question,candidates,depth,audit).candidates.slice(0,2);
   await Promise.all(preliminary.map(async candidate=>{
    const match=candidate.url.match(/^https:\/\/www\.grants\.gov\/search-results-detail\/(\d+)$/);if(!match)return;
    try{const record=await grantDetail(Number(match[1]),officialFetch);const at=candidates.findIndex(item=>item.url===candidate.url);
     const passages=[candidates[at].passages.join('\n'),record.description,record.closingDescription?'Source closing description: '+record.closingDescription:'',record.eligibleTypes.length?'Source-listed applicant types: '+record.eligibleTypes.join('; '):''].filter(Boolean);
     candidates[at]={...candidates[at],passages,population:record.eligibleTypes.length?record.eligibleTypes.join('; '):null};
     observe(sourceProvider,'opportunityId='+match[1],'Official synopsis; attached documents and applicant fit not checked','RETURNED');
    }catch{providerErrors.push('Grants.gov detail unavailable; retained index record only.');observe(sourceProvider,'opportunityId='+match[1],'Official synopsis','UNAVAILABLE');}
   }));
  }else if(plan.route==='FEDERAL_REGISTER'){
   sourceProvider='Federal Register';const found=await searchFederal(query,officialFetch,new Date(),['federalregister']);
   candidates=found.records.map((record,i)=>officialCandidate(record,i,'OFFICIAL_RULE_NOTICE'));
   const unavailable=found.coverage.federalregister==='UNAVAILABLE';
   observe(sourceProvider,query,'U.S. federal notice/rule index; newest six records, not governing-law verification',unavailable?'UNAVAILABLE':candidates.length?'RETURNED':'NO_RESULTS');
   if(unavailable)providerErrors.push('Federal Register unavailable.');
  }else if(plan.route==='DIRECTORY'){
   const cap=ECOSYSTEM_CAPABILITIES.find(item=>item.id===plan.directoryId);if(!cap)throw Error('No reviewed directory binding');
   const input:EngagementInput={problem:'Read the explicitly requested public directory.',audience:'Public directory visitor',geography:{kind:'unspecified'},domains:[],externalConsent:true};
   const budget=new NetworkBudget(1,10000,262144,fetcher);
   const receipt=plan.directoryId===VETERAN_RESOURCE_SERVICE.capabilityId?await readVeteranResources(cap,input,budget):plan.directoryId===MENTAL_HEALTH_RESOURCE_SERVICE.capabilityId?await readMentalHealthResources(cap,input,budget):await readChildcoreDirectory(cap,input,budget);
   sourceProvider=cap.label;audit.limitations.push(...receipt.limitations);
   observe(sourceProvider,'Fixed unfiltered public browse; question not transferred',cap.purpose,receipt.state==='RETURNED'?'RETURNED':receipt.state==='EMPTY_SOURCE_RESULT'?'NO_RESULTS':'UNAVAILABLE');
   if(!['RETURNED','EMPTY_SOURCE_RESULT'].includes(receipt.state))providerErrors.push(receipt.reason);
   candidates=receipt.items.map((item,i)=>({id:'S'+(i+1),title:item.title,url:item.url,passages:[item.summary],kind:'DIRECTORY_LEAD',population:null,geography:item.geography,referencePeriod:item.referencePeriod,outcome:null,retrievedAt:item.retrievedAt}));
  }else throw Error('No source retrieval bound to this plan');
 }catch{providerErrors.push('The selected public source did not return an admissible response.');observe(sourceProvider||plan.route,plan.route==='DIRECTORY'?'Fixed public browse':query,plan.route==='DIRECTORY'?'Public directory leads':'Official source records','UNAVAILABLE');}
 if(candidates.length)retrieval='SOURCE_RECORDS_RETRIEVED';else if(providerErrors.length)retrieval='UNAVAILABLE';
 return {...admitPublicSources(question,candidates,depth,audit,plan.route==='DIRECTORY'),sourceProvider,retrieval,providerErrors,queries:audit.searchedScopes.map(scope=>scope.query)};
}

