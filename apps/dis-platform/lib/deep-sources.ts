/** Wider source reading for the search bar's deep research. Server-chosen public reads only: the visitor's
 * words go to public search services, never to a connected site, which receives a fixed request or a place code. */
import {planEngagement} from './ecosystem/planner';
import {executeEngagementPlan} from './ecosystem/orchestrator';
import {PLATFORM_CATALOG} from './ecosystem/catalog';
import type {Domain,Geography} from './ecosystem/contracts';
import {publicBiomedicalEvidence} from './public-biomedical-evidence';
import {publicSourceTopicTerms,publicSourcePlan,retrievePublicSources,scholarlyCandidates,type PublicSourceAudit,type PublicSourceCandidate} from './public-inquiry-sources';

type Scope=PublicSourceAudit['searchedScopes'][number];
export type WiderSources={candidates:PublicSourceCandidate[];scopes:Scope[]};
const names:Record<string,string>={'official-census':'U.S. Census Bureau',community:'Thriving Communities',education:'FinLitSpark and ChildCORE',veterans:'Mission Transition',health:'Whole-Person Mental Health',safety:'Community Violence Register',hazards:'HazardAware'};
export const connectedName=(id:string)=>names[id]??PLATFORM_CATALOG.find(platform=>platform.id===id)?.name??id;
/** Only cities this platform serves. Another Austin needs its own state; nothing is guessed from a bare place name elsewhere. */
export function servedPlace(question:string):Geography{
 const other=/\baustin\s*,?\s*(?:minnesota|mn|indiana|in|arkansas|ar|pennsylvania|pa|nevada|nv)\b/i.test(question);
 if(!other&&/\baustin\b/i.test(question)||/\btravis county\b/i.test(question))return {kind:'city',label:'Austin, Texas',stateFips:'48',placeFips:'05000',countyFips:'48453'};
 if(/\bsan antonio\b|\bbexar\b/i.test(question))return {kind:'city',label:'San Antonio, Texas',stateFips:'48',placeFips:'65000',countyFips:'48029'};
 return {kind:'unspecified'};
}
const DOMAIN_WORDS:readonly [Domain,RegExp][]=[
 ['education',/\b(?:child ?care|daycare|preschool|financial literacy|budgeting)\b/i],['veterans',/\b(?:veterans?|military)\b/i],
 ['health',/\b(?:mental health|depression|anxiety|counsel(?:ing|or))\b/i],['safety',/\b(?:gun|firearms?|violence)\b/i],
 ['hazards',/\b(?:flood\w*|wildfires?|heat ?waves?|hurricanes?|disasters?|smoke)\b/i],
];
async function connectedSources(question:string):Promise<WiderSources>{
 const geography=servedPlace(question),domains=DOMAIN_WORDS.filter(([,pattern])=>pattern.test(question)).map(([domain])=>domain);
 if(geography.kind!=='unspecified')domains.push('community');
 if(!domains.length)return {candidates:[],scopes:[]};
 const plan=planEngagement({problem:question.slice(0,1200),geography,domains,externalConsent:true});
 // Public reads that have what they need. A place is never requested from, or invented for, the visitor here.
 const selected=plan.selected.filter(cap=>cap.transport==='PUBLIC_JSON'&&cap.platformId!=='defense'&&(!cap.requiresGeography||geography.kind!=='unspecified')&&cap.domains.some(domain=>domains.includes(domain)));
 if(!selected.length)return {candidates:[],scopes:[]};
 const result=await executeEngagementPlan({...plan,selected,question:null,deferred:[]},{kind:'PUBLIC_ONLY'});
 const terms=publicSourceTopicTerms(question),candidates:PublicSourceCandidate[]=[];
 for(const receipt of result.receipts){
  const ranked=receipt.items.map(item=>{const text=(item.title+' '+item.summary).toLowerCase();return {item,hits:terms.filter(term=>text.includes(term)).length};}).filter(row=>row.hits>0).sort((a,b)=>b.hits-a.hits).slice(0,2);
  for(const {item} of ranked)candidates.push({id:'',title:connectedName(receipt.platformId)+' • '+item.title,url:item.url,passages:[item.summary.slice(0,1800)],kind:'CONNECTED_SITE_RECORD',population:null,geography:item.geography||null,referencePeriod:item.referencePeriod,outcome:null,retrievedAt:item.retrievedAt});
 }
 const scopes=result.receipts.map((receipt):Scope=>({provider:connectedName(receipt.platformId),query:geography.label??'general listing',scope:'Public record reported by the connected site. Not independently checked.',
  status:receipt.state==='RETURNED'?'RETURNED':['EMPTY_SOURCE_RESULT','NEEDS_CONTEXT'].includes(receipt.state)?'NO_RESULTS':'UNAVAILABLE'}));
 return {candidates:candidates.slice(0,4),scopes};
}
async function biomedicalSources(question:string):Promise<WiderSources>{
 const found=await publicBiomedicalEvidence(question);
 if(!found.query)return {candidates:[],scopes:[]};
 return {candidates:scholarlyCandidates(found.sources).slice(0,4),scopes:[{provider:'Europe PMC / PubMed',query:found.query,scope:'Biomedical metadata and available abstracts',status:found.status==='UNAVAILABLE'?'UNAVAILABLE':found.sources.length?'RETURNED':'NO_RESULTS'}]};
}
async function officialSources(question:string):Promise<WiderSources>{
 const route=/\b(?:grants?|funding|nofo)\b/i.test(question)?'GRANTS_GOV' as const:/\b(?:polic(?:y|ies)|regulations?|rules?|laws?|medicaid|medicare|federal)\b/i.test(question)?'FEDERAL_REGISTER' as const:null;
 if(!route)return {candidates:[],scopes:[]};
 const found=await retrievePublicSources(question,{...publicSourcePlan(question),route},'Standard');
 return {candidates:found.candidates.slice(0,2),scopes:found.sourceAudit.searchedScopes};
}
/** Each reader has its own limit. One that is slow or fails is reported and cannot stop the others. */
export async function widerSources(question:string,limitMs=14000):Promise<WiderSources>{
 const readers:[string,Promise<WiderSources>][]=[['Connected sites',connectedSources(question)],['Europe PMC / PubMed',biomedicalSources(question)],['Federal records',officialSources(question)]];
 const results=await Promise.all(readers.map(async([provider,work])=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const late:WiderSources={candidates:[],scopes:[{provider,query:'',scope:'No answer in time',status:'UNAVAILABLE'}]};
  try{return await Promise.race([work.catch(()=>late),new Promise<WiderSources>(resolve=>{timer=setTimeout(()=>resolve(late),limitMs);})]);}finally{clearTimeout(timer);}
 }));
 return {candidates:results.flatMap(result=>result.candidates),scopes:results.flatMap(result=>result.scopes)};
}
const places=/(?:\b(?:in|near|around|for)\s+)?(?:\b(?:east|west|north|south|central)\s+)?\b(?:austin|san antonio|travis county|bexar county|texas|tx)\b,?/gi;
/** Papers are matched on the subject. A served place steers local records instead of pulling in any paper about Texas. */
export function subjectOnly(question:string):string{
 const subject=question.replace(places,' ').replace(/\s+/g,' ').trim();
 return publicSourceTopicTerms(subject).length>=3?subject:question;
}
export function onSubject(question:string,candidates:PublicSourceCandidate[]):PublicSourceCandidate[]{
 const terms=publicSourceTopicTerms(subjectOnly(question)),needed=Math.max(2,Math.ceil(terms.length*0.5));
 if(terms.length<3)return candidates;
 const fits=candidates.filter(source=>{if(source.kind!=='SCHOLARLY_ABSTRACT')return true;const text=(source.title+' '+source.passages.join(' ')).toLowerCase();return terms.filter(term=>text.includes(term)).length>=needed;});
 return fits.length?fits:candidates;
}
