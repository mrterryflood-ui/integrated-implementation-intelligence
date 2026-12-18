"use client";
import PublicResourceSearch from './public-resource-search';
import LocalOfficeHelp from './local-office-help';
import {supportingPassages} from '../lib/research-fallback';
import {shelterQuestion} from '../lib/shelter-question';
import ResidentHelp,{Recovery,SafetyHelp,spanishHelp} from './resident-help';
import {urgentHelp} from '../lib/resident-safety';
import {serviceGuidance} from '../lib/service-guidance';
import FairHousingHelp from './fair-housing-help';
import {fairHousing} from '../lib/fair-housing';
import {offersAustinConfirmation,publicQuestion,publicInquiryCapacity,publicInquiryIntent,publicTransitGuidance,PANORAMA_INQUIRY_PREFIX,readPublicPanoramaHandoff} from "../lib/public-inquiry";
import {readPublicInquiryConfiguration,type PublicInquiryConfiguration} from "../lib/public-review-providers";
import {DISCIPLINE_ASSURANCE_PROFILES,buildDisciplineAssurancePlan} from "../lib/consultation-focus";
import CouncilReadiness from './council-readiness';
import CouncilStakeholderGuide from './council-stakeholder-guide';
import CouncilExecutionSummary, {type CouncilExecutionReceipt} from './council-execution-summary';
import {councilEvidenceCapacity} from '../lib/council-evidence-capacity';
import type {CouncilEngagementAssurance} from '../lib/council-engagement-assurance';
import CouncilFollowup,{ReadableAnswer} from './council-followup';
import {useEffect,useLayoutEffect,useState,useRef} from "react";
import {lensProfile} from "../lib/council-lens-profiles";
import {publicGrantGuidance,type ReviewedGuidance} from "../lib/public-grant-guidance";
import {isPublicClaimAudit,PUBLIC_CLAIM_CHECK_LABEL,type PublicClaimAudit} from "../lib/public-inquiry-claim-audit";
import type {PublicSourceAudit} from "../lib/public-inquiry-sources";
type Member={id:string,name:string,domain:string,lens:string,group:string};
type Result={modelAttempts?:{model:string;outcome:string;ms:number}[];pilotAvailable?:boolean;nextChoice?:number;alternateAvailable?:boolean;guidance?:ReviewedGuidance;sourceAudit?:PublicSourceAudit;claimAudit?:PublicClaimAudit}&Omit<CouncilExecutionReceipt,'sources'|'deliberation'> & {capacity?:{depth:string;sourceCount:number;maxSources:number;maxOutputTokens:number;truncatedAbstracts:string[]},quota?:{requestId:string;state?:string;accounting?:string;callerRemainingAtReservation?:number},routing?:{primary:string;primaryReason:string;backup:string;backupAnswered:boolean},handoff?:{from:string,to:string,requestId:string,state:string,responseId?:string},engagementAssurance?:CouncilEngagementAssurance,selection?:{primaryMode:string,redMode:string,reasons:Record<string,string>,ancientPair:string,focusGroups?:string[]},actionPlan?:{status:string,tasks:{title:string,why:string,success:string}[],metrics:{label:string,baseline:string,target:string,unit:string}[]}|null,primary:{id:string,name:string,perspective:string,question:string}[],red:{id:string,name:string,challenge:string}[],stages:string[],assurance:string,state:string,notice?:string,error?:string,limitations?:string,deliberation?:{primaryA:string,primaryB:string,challenge:string,synthesis:string},sources?:{id:string,title:string,url:string,year:number|null,abstract:string|null}[],citations?:{citedIds:string[],unknownIds:string[],checked:string,claimSupport:string},retrieval?:string};
function isRecord(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==="object"&&!Array.isArray(value);}
function stringFields(value:unknown,fields:string[]){return isRecord(value)&&fields.every(field=>typeof value[field]==="string");}
function stringList(value:unknown){return Array.isArray(value)&&value.every(item=>typeof item==="string");}
function optionalFields(value:Record<string,unknown>,fields:string[],check:(field:unknown)=>boolean){return fields.every(field=>value[field]===undefined||check(value[field]));}
const stringValue=(value:unknown)=>typeof value==="string";
const nullableString=(value:unknown)=>value===null||stringValue(value);
const finiteNumber=(value:unknown)=>typeof value==="number"&&Number.isFinite(value);
const booleanValue=(value:unknown)=>typeof value==="boolean";
function publicSourceAuditDisplay(value:unknown){
 if(!isRecord(value)||!['GENERAL_EXPLANATION','SCIENTIFIC_RESEARCH','DECISION_PLANNING','OFFICIAL_FUNDING','OFFICIAL_RULES','SERVICE_DISCOVERY'].includes(String(value.intent))||!['DISCOVERY_ONLY','NEEDS_CONTEXT','ADAPTER_UNAVAILABLE'].includes(String(value.scopeStatus))||!stringList(value.limitations))return false;
 const scope=value.requestedScope;
 if(!isRecord(scope)||!['US_FEDERAL_EXPLICIT','UNRESOLVED','NOT_REQUIRED'].includes(String(scope.jurisdiction))||!['geography','population','referencePeriod','outcome'].every(key=>nullableString(scope[key])))return false;
 if(!Array.isArray(value.searchedScopes)||!value.searchedScopes.every(s=>stringFields(s,['provider','query','scope'])&&isRecord(s)&&['RETURNED','NO_RESULTS','UNAVAILABLE'].includes(String(s.status))))return false;
 return Array.isArray(value.candidates)&&value.candidates.every(c=>stringFields(c,['id','title','url'])&&isRecord(c)&&['ADMITTED','EXCLUDED'].includes(String(c.decision))&&stringList(c.reasons)&&stringList(c.matchedTerms)&&(c.decision==='EXCLUDED'||safeSourceUrl(c.url as string)));
}
function safeSourceUrl(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}}
function sourceScreeningReason(reason:string){return ({INVALID_PUBLIC_SOURCE_URL:'No safe public source link was supplied.',NO_RETRIEVED_PASSAGE:'No usable source passage was returned.',DUPLICATE_SOURCE:'This duplicates another source record.',NO_TOPIC_OVERLAP:'The bounded screen found no matching topic terms.',DEPTH_SOURCE_LIMIT:'The selected depth limit was reached.',NOT_POSTED_OR_FORECAST_RECORD:'This was not a posted or forecast opportunity record.',BOUNDED_DIRECTORY_LEAD_NOT_LOCAL_MATCH:'Kept as a directory lead; no local match was established.',LEXICAL_OVERLAP_NOT_SEMANTIC_VERIFICATION:'Topic terms match; substantive relevance still needs review.'} as Record<string,string>)[reason]||reason.replace(/_/g,' ').toLowerCase();}
function SourceScopeDetails({audit}:{audit:PublicSourceAudit}){
 const intents:Record<PublicSourceAudit['intent'],string>={GENERAL_EXPLANATION:'General explanation',SCIENTIFIC_RESEARCH:'Scientific research',DECISION_PLANNING:'Decision and implementation planning',OFFICIAL_FUNDING:'Official funding information',OFFICIAL_RULES:'Official governing rules',SERVICE_DISCOVERY:'Local service discovery'};
 return <details className="selection-help" data-testid="public-source-scope"><summary>Search scope and source selection</summary><p><strong>{intents[audit.intent]}.</strong> {audit.scopeStatus==='NEEDS_CONTEXT'?'More context is needed before choosing the responsible source.':audit.scopeStatus==='ADAPTER_UNAVAILABLE'?'A suitable source connection is not available for this request.':'These records are discovery leads; admission is not proof that they answer the question.'}</p><dl>{([['Population',audit.requestedScope.population],['Place',audit.requestedScope.geography],['Reference period',audit.requestedScope.referencePeriod],['Outcome',audit.requestedScope.outcome]] as const).map(([label,value])=><div key={label}><dt><strong>{label}</strong></dt><dd>{value||'Not specified or not established'}</dd></div>)}</dl><p>Jurisdiction: {audit.requestedScope.jurisdiction==='US_FEDERAL_EXPLICIT'?'The question explicitly requests U.S. federal information.':audit.requestedScope.jurisdiction==='UNRESOLVED'?'Not established; no jurisdiction was inferred.':'No official jurisdiction selected for this search.'}</p><h4>Searches actually attempted</h4>{audit.searchedScopes.length?<ul>{audit.searchedScopes.map((search,index)=><li key={index}><strong>{search.provider}</strong>: {search.scope}<p style={{overflowWrap:'anywhere'}}>Query: {search.query}</p><small>{search.status==='UNAVAILABLE'?'The search did not complete.':search.status==='NO_RESULTS'?'No records returned by this search.':'Records returned for screening.'}</small></li>)}</ul>:<p>No external source search was attempted.</p>}<h4>Source screening record</h4>{audit.candidates.length?<ul>{audit.candidates.map((candidate,index)=><li key={candidate.id+'-'+index}>{safeSourceUrl(candidate.url)?<a href={candidate.url} target="_blank" rel="noopener noreferrer">{candidate.title}</a>:<span>{candidate.title}</span>} — {candidate.decision==='ADMITTED'?'kept for review':'excluded from supporting evidence'}. <span>{candidate.reasons.map(sourceScreeningReason).join(' ')}</span>{candidate.matchedTerms.length>0&&<small> Topic terms found: {candidate.matchedTerms.join(', ')}. Term overlap is not semantic verification.</small>}</li>)}</ul>:<p>No source candidates were screened.</p>}<ul>{audit.limitations.map((limit,index)=><li key={index}>{limit}</li>)}</ul></details>;
}
export function ClaimEvidenceDetails({audit,sources,answerVisible}:{audit:PublicClaimAudit;sources:NonNullable<Result['sources']>;answerVisible:boolean}){
 const visible=answerVisible&&['PASSAGE_CHECKED_DRAFT','QUALIFIED_DRAFT'].includes(audit.state);
 return <details className="selection-help" data-testid="public-claim-evidence"><summary>Inspect claim support and unresolved evidence</summary><p>Claim support has not been independently verified. {audit.omittedCount} response {audit.omittedCount===1?'unit was':'units were'} withheld. {audit.format==='legacy'?'This provider returned prose; the audit checks bounded response units and does not assume a quotation format.':'This response supplied separate claims and quoted passages.'}</p>{visible&&<ol>{audit.claims.map(claim=><li key={claim.id}>{claim.disposition==='WITHHELD'?<p><strong>Withheld claim.</strong> {claim.reasons.join(', ').replace(/_/g,' ').toLowerCase()}.</p>:<><p>{claim.text}</p>{claim.disposition==='QUOTED_PASSAGE'?<p>Its wording matches a retained source passage. Truth, context and applicability still need review.</p>:<p><strong>{claim.disposition==='PROPOSED_ACTION'?'Proposed action; confirm authority and feasibility.':claim.disposition==='MODEL_LIMITATION'?'Model-stated limitation; independent review pending.':claim.disposition==='UNRESOLVED_CONFLICT'?'Potential conflict; independent resolution required.':'Unverified interpretation; a source ID or quotation does not establish this conclusion.'}</strong></p>}{claim.citations.map((citation,index)=>{const source=sources.find(item=>item.id===citation.sourceId);return <div key={citation.sourceId+'-'+index}>{source&&safeSourceUrl(source.url)?<a href={source.url} target="_blank" rel="noopener noreferrer">[{source.id}] {source.title}</a>:<span>{citation.sourceId}: source link unavailable</span>}{citation.passageMatched?<blockquote style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{citation.quote}</blockquote>:<p>No matching passage was supplied for this interpretation.</p>}</div>})}</>}</li>)}</ol>}<ul>{audit.limitations.map((limit,index)=><li key={index}>{limit}</li>)}</ul></details>;
}
function readinessDisplay(value:unknown){
 if(!isRecord(value)||!stringFields(value,["nextAction","limits"])||!booleanValue(value.readyToPropose)||!stringList(value.blockers)||!stringList(value.executionBlockers))return false;
 const inquiry=value.inquiryMethod,mesh=value.evidenceMesh;
 if(!isRecord(inquiry)||!stringFields(inquiry,["explanation"])||!stringList(inquiry.sourceLeadIds))return false;
 const assessment=inquiry.assessment;
 if(!stringFields(assessment,["state"])||!isRecord(assessment)||!Array.isArray(assessment.findings)||!stringList(assessment.methodologicalQuestions))return false;
 if(!isRecord(mesh)||!stringFields(mesh,["operatingRule","nextDecision"])||!finiteNumber(mesh.reviewedRecordCount))return false;
 if(!Array.isArray(mesh.repeatedReferenceGroups)||!mesh.repeatedReferenceGroups.every(stringList))return false;
 if(!Array.isArray(mesh.issues)||!mesh.issues.every(issue=>stringFields(issue,["code","explanation","nextCheck"])&&isRecord(issue)&&stringList(issue.sourceIds)))return false;
 return Array.isArray(mesh.sources)&&mesh.sources.every(source=>stringFields(source,["id","kind","retrievalState"])&&isRecord(source)&&["declaredScope","referencePeriod","retrievalTime"].every(field=>nullableString(source[field])));
}
// Reject a missing/malformed response envelope before rendering or accepting an
// answer. This checks display structure, not scientific validity or model provenance.
export function isCouncilResult(value:unknown):value is Result{
 if(!isRecord(value)||!stringFields(value,["state","assurance"])||!stringList(value.stages))return false;
 if(!optionalFields(value,["notice","error","limitations","retrieval"],stringValue))return false;
 if(!Array.isArray(value.primary)||!value.primary.every(member=>stringFields(member,["id","name","perspective","question"])))return false;
 if(!Array.isArray(value.red)||!value.red.every(member=>stringFields(member,["id","name","challenge"])))return false;
 if(value.deliberation!==undefined&&!stringFields(value.deliberation,["primaryA","primaryB","challenge","synthesis"]))return false;
 if(value.guidance!==undefined){
  const g=value.guidance;
  if(value.state!=="REVIEWED_GENERAL_GUIDANCE"||!isRecord(g)||g.kind!=="REVIEWED_GENERAL_GUIDANCE"||!stringFields(g,["scope","answer","limits"]))return false;
  if(!Array.isArray(g.sources)||!g.sources.length||!g.sources.every(source=>stringFields(source,["title","url","checkedOn"])&&isRecord(source)&&safeSourceUrl(source.url as string)))return false;
  if(!Array.isArray(g.steps)||!g.steps.every(step=>stringFields(step,["title","description","measure"])&&isRecord(step)&&Number.isInteger(step.source)&&Number(step.source)>=0&&Number(step.source)<(g.sources as unknown[]).length))return false;
 }
 if(value.sources!==undefined&&(!Array.isArray(value.sources)||!value.sources.every(source=>stringFields(source,["id","title","url"])&&isRecord(source)&&optionalFields(source,["year"],year=>year===null||finiteNumber(year))&&optionalFields(source,["abstract"],nullableString)&&safeSourceUrl(source.url as string))))return false;
 if(value.citations!==undefined&&(!isRecord(value.citations)||!stringList(value.citations.citedIds)||!stringList(value.citations.unknownIds)||!stringFields(value.citations,["checked","claimSupport"])))return false;
 if(value.sourceAudit!==undefined&&!publicSourceAuditDisplay(value.sourceAudit))return false;
 if(value.claimAudit!==undefined&&!isPublicClaimAudit(value.claimAudit))return false;
 if(value.state==='PUBLIC_AI_DRAFT_REVIEW_REQUIRED'){
  if(!isPublicClaimAudit(value.claimAudit)||!['PASSAGE_CHECKED_DRAFT','QUALIFIED_DRAFT'].includes(value.claimAudit.state)||!isRecord(value.deliberation)||value.deliberation.synthesis!==value.claimAudit.renderedAnswer||value.deliberation.primaryA!==value.claimAudit.renderedAnswer)return false;
  if(!isRecord(value.citations)||value.citations.checked!==PUBLIC_CLAIM_CHECK_LABEL||value.citations.claimSupport!==value.claimAudit.claimSupport||JSON.stringify(value.citations.citedIds)!==JSON.stringify(value.claimAudit.citedIds)||JSON.stringify(value.citations.unknownIds)!==JSON.stringify(value.claimAudit.unknownIds))return false;
  if(!Array.isArray(value.sources)||value.claimAudit.citedIds.some(id=>!(value.sources as Record<string,unknown>[]).some(source=>source.id===id)))return false;
  if(new Set(value.sources.map(source=>source.id)).size!==value.sources.length)return false;
  for(const claim of value.claimAudit.claims){
   if(claim.kind==='conflict'&&claim.disposition!=='WITHHELD'&&new Set(claim.citations.map(citation=>(value.sources as Record<string,unknown>[]).find(source=>source.id===citation.sourceId)?.url)).size<2)return false;
   for(const citation of claim.citations){
   const source=value.sources.find(item=>item.id===citation.sourceId);
   if(!source||!safeSourceUrl(source.url))return false;
   if(citation.passageMatched&&(typeof source.abstract!=='string'||!source.abstract.replace(/\s+/g,' ').trim().includes(citation.quote.replace(/\s+/g,' ').trim())))return false;
   }
  }
 }
 if(value.actionPlan!=null&&(!isRecord(value.actionPlan)||!Array.isArray(value.actionPlan.tasks)||!value.actionPlan.tasks.every(task=>stringFields(task,["title","why","success"]))||!Array.isArray(value.actionPlan.metrics)||!value.actionPlan.metrics.every(metric=>stringFields(metric,["label","baseline","target","unit"]))))return false;
 if(value.release!==undefined&&(!isRecord(value.release)||!optionalFields(value.release,["state"],stringValue)))return false;
 if(value.selection!==undefined){
  const s=value.selection;
  if(!isRecord(s)||!stringFields(s,["primaryMode","redMode","ancientPair"])||!isRecord(s.reasons)||!Object.values(s.reasons).every(stringValue)||!optionalFields(s,["focusGroups"],stringList))return false;
  const reasons=s.reasons;
  if([...value.primary,...value.red].some(member=>reasons[member.id]!==undefined&&!stringValue(reasons[member.id])))return false;
 }
 if(value.capacity!==undefined){
  const c=value.capacity;
  if(!isRecord(c)||!stringFields(c,["depth"])||![c.sourceCount,c.maxSources,c.maxOutputTokens].every(finiteNumber)||!stringList(c.truncatedAbstracts))return false;
 }
 if(value.quota!==undefined&&(!isRecord(value.quota)||!stringFields(value.quota,["requestId"])||!optionalFields(value.quota,["state","accounting"],stringValue)||!optionalFields(value.quota,["callerRemainingAtReservation"],finiteNumber)))return false;
 if(value.modelAttempts!==undefined&&(!Array.isArray(value.modelAttempts)||!value.modelAttempts.every(attempt=>stringFields(attempt,["model","outcome"])&&isRecord(attempt)&&finiteNumber(attempt.ms))))return false;
 if(value.routing!==undefined&&(!isRecord(value.routing)||!stringFields(value.routing,["primary","primaryReason","backup"])||!booleanValue(value.routing.backupAnswered)))return false;
 if(value.handoff!==undefined&&(!isRecord(value.handoff)||!stringFields(value.handoff,["from","to","requestId","state"])||!optionalFields(value.handoff,["responseId"],stringValue)))return false;
 if(value.modelProvenance!==undefined){
  const p=value.modelProvenance;
  if(!isRecord(p)||!optionalFields(p,["models"],models=>Array.isArray(models)&&models.every(nullableString))||!optionalFields(p,["verifiedModelCount","verifiedProviderCount"],finiteNumber)||!optionalFields(p,["multiModelVerified","separatelyExecutedChallenge","independentSystemsVerified"],booleanValue)||!optionalFields(p,["executionMode"],stringValue))return false;
 }
 if(value.callStatuses!==undefined&&(!Array.isArray(value.callStatuses)||!value.callStatuses.every(call=>isRecord(call)&&optionalFields(call,["stage","status"],stringValue)&&optionalFields(call,["configuredModel","model","responseId","error"],nullableString)&&optionalFields(call,["ok","modelVerified"],booleanValue)&&!Object.prototype.hasOwnProperty.call(Object.prototype,String(call.stage||"")))))return false;
 if(value.engagementAssurance!==undefined&&!readinessDisplay(value.engagementAssurance))return false;
 return true;
}
/** Only recipient-bearing fields determine whether a public transfer consent remains valid.
 * Order matters because the first listed provider may be the default fallback.
 * Unknown configuration is never a confirmed recipient set. */
function publicRecipientSignature(config:PublicInquiryConfiguration|null):string|null {
 return config===null?null:JSON.stringify([config.defaultProvider,config.reviewProviders,config.peerReviewConfigured]);
}
export default function CouncilLab({privateReady=false,authenticated=false,publicInquiry}:{publicInquiry?:PublicInquiryConfiguration;privateReady?:boolean;authenticated?:boolean}){
 const usePrivate=privateReady&&authenticated;
 const [publicConfiguration,setPublicConfiguration]=useState(()=>readPublicInquiryConfiguration(publicInquiry));
 const [registryPending,setRegistryPending]=useState(!usePrivate);
 const [consentNotice,setConsentNotice]=useState("");
 const reviewProviders=publicConfiguration?.reviewProviders||[];
 const peerReviewConfigured=publicConfiguration?.peerReviewConfigured===true;
 const defaultProvider=publicConfiguration?.defaultProvider;
 const [peerFallback,setPeerFallback]=useState("");
 const [reviewProvider,setReviewProvider]=useState("");
 const [backupChoice,setBackupChoice]=useState("");
 const backupProvider=reviewProviders.find(provider=>provider===backupChoice)||reviewProviders[0];
 const [depth,setDepth]=useState("Standard"),[allowExternalResearch,setAllowExternalResearch]=useState(false);
 const [allowRpliceReview,setAllowRpliceReview]=useState(false);
 const capacity=publicInquiryCapacity(depth);
 const pendingPublicRequest=useRef<{body:string;id:string}|null>(null);
 const [selectionMode,setSelectionMode]=useState<"auto"|"custom">("auto");
 const [soloMode,setSoloMode]=useState(false);
 const [redMode,setRedMode]=useState<"auto"|"manual">("auto");
 const [focusGroups,setFocusGroups]=useState<string[]|null>(null);
 const [assuranceProfileIds,setAssuranceProfileIds]=useState<string[]|null>(null);
 const assurancePlan=buildDisciplineAssurancePlan(assuranceProfileIds);
 const [groupFilter,setGroupFilter]=useState("All"),[memberSearch,setMemberSearch]=useState("");
 const [challengeEnabled,setChallengeEnabled]=useState(true);
 const [workspaces,setWorkspaces]=useState<{id:string,title:string}[]>([]);
 const [workspaceId,setWorkspaceId]=useState("");
 const [workspaceName,setWorkspaceName]=useState("");
 const [savedCase,setSavedCase]=useState("");
 const [saveMessage,setSaveMessage]=useState("");
 const [saving,setSaving]=useState(false);
 const [submittedQuestion,setSubmittedQuestion]=useState("");
 const [requestFailure,setRequestFailure]=useState("");
 const [members,setMembers]=useState<Member[]>([]),[prompt,setPrompt]=useState("How could a small organization find, win, and sustainably deliver more competitive grant opportunities?"),[count,setCount]=useState(6),[redCount,setRedCount]=useState(4),[chosen,setChosen]=useState<string[]>([]),[redChosen,setRedChosen]=useState<string[]>([]),[result,setResult]=useState<Result|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(""),[manual,setManual]=useState(false);
 const localGuidanceAvailable=!usePrivate&&!reviewProvider&&!allowRpliceReview&&Boolean(serviceGuidance(prompt)||fairHousing(prompt)||publicGrantGuidance(prompt));
 const publicSourceFocus={GENERAL_EXPLANATION:"general explanation",SCIENTIFIC_RESEARCH:"scientific research",DECISION_PLANNING:"decision and implementation planning",OFFICIAL_FUNDING:"official funding information",OFFICIAL_RULES:"official governing rules",SERVICE_DISCOVERY:"local service discovery"}[publicInquiryIntent(prompt)];
 const request=useRef<AbortController|null>(null),requestRevision=useRef(0);
 const contextSignature=JSON.stringify([prompt,depth,reviewProvider,peerFallback,backupChoice,selectionMode,soloMode,redMode,focusGroups,challengeEnabled,count,redCount,chosen,redChosen,usePrivate]);
 const latestContext=useRef(contextSignature);latestContext.current=contextSignature;
 // Invalidate the previous context before paint, not in a passive effect that
 // can race a visitor checking consent for the newly displayed question.
 useLayoutEffect(()=>{requestRevision.current++;request.current?.abort();setLoading(false);setResult(null);setRequestFailure("");setError("");setAllowExternalResearch(false);setAllowRpliceReview(false)},[contextSignature]);
 useEffect(()=>()=>{requestRevision.current++;request.current?.abort()},[]);
 // A question typed in the site-wide bar ("Ask now, no sign-in") arrives here.
 // It only fills the question box; nothing is sent until the person convenes.
 useEffect(()=>{const receive=(event:Event)=>{const detail=(event as CustomEvent).detail;if(!detail||typeof detail.question!=="string")return;const targetDepth=["Quick","Standard","Deep","Research"].includes(detail.depth)?detail.depth:"Standard";const checked=publicQuestion(detail.question,targetDepth);if(!checked.ok){setError(checked.message);return;}setPrompt(checked.question);setDepth(targetDepth);setAllowExternalResearch(false);setAllowRpliceReview(false);};window.addEventListener("panorama:public-question",receive);return()=>window.removeEventListener("panorama:public-question",receive);},[]);
 useEffect(()=>{const take=(value:unknown)=>{if(typeof value==="string"&&value.trim())setPrompt(value.trim().slice(0,10000));};
  try{const pending=sessionStorage.getItem("dis:public-question");if(pending){sessionStorage.removeItem("dis:public-question");take(pending);}}catch{}
  const listen=(event:Event)=>{take((event as CustomEvent).detail);try{sessionStorage.removeItem("dis:public-question");}catch{}};
  window.addEventListener("dis:public-question",listen);return()=>window.removeEventListener("dis:public-question",listen);},[]);
 const groups=[...new Set(members.map(m=>m.group))].sort();
 useEffect(()=>{
  if(window.location.hash.startsWith(PANORAMA_INQUIRY_PREFIX)){
   const handoff=readPublicPanoramaHandoff(window.location.hash);
   window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#council");
   if(handoff.ok){setPrompt(handoff.question);setDepth(handoff.depth);}else setError(handoff.message);
   document.getElementById("mission")?.focus();
   return;
  }
  const prefix="#community-research=";
  if(!window.location.hash.startsWith(prefix))return;
  const encoded=window.location.hash.slice(prefix.length);
  window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search+"#council");
  try{
   const imported=publicQuestion(decodeURIComponent(encoded));
   if(imported.ok)setPrompt(imported.question);
   else setError(imported.message);
  }catch{setError("The shared question could not be read. Enter your public research question below.");}
  document.getElementById("mission")?.focus();
 },[]);
 useEffect(()=>{let active=true;
  function applyConfiguration(next:PublicInquiryConfiguration|null){
   if(!usePrivate&&(!next||publicRecipientSignature(next)!==publicRecipientSignature(publicConfiguration))){
    // A genuine recipient change or failed confirmation invalidates the old
    // choice and any in-flight result. Explain the reset rather than silently
    // changing a visitor's selected permission.
    requestRevision.current++;request.current?.abort();setLoading(false);setResult(null);setRequestFailure("");
    pendingPublicRequest.current=null;
    setReviewProvider("");setPeerFallback("");setBackupChoice("");setAllowExternalResearch(false);setAllowRpliceReview(false);
    setConsentNotice(next?"Research provider options changed. Review the current options and choose whether to allow external research again.":"Research provider options could not be confirmed. Your earlier permission was cleared; choose again before requesting external research.");
   }
   setPublicConfiguration(next);
  }
  fetch("/api/council",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
   if(!active)return;
   setMembers(Array.isArray(d.members)?d.members:[]);
   applyConfiguration(readPublicInquiryConfiguration(d.publicInquiry));
  }).catch(()=>{if(active){applyConfiguration(null);setError("Council registry unavailable")}}).finally(()=>{if(active)setRegistryPending(false)});
  return()=>{active=false}
 },[]);
 async function loadWorkspaces(){try{const r=await fetch("/api/workspaces");if(!r.ok)return;const j=await r.json();setWorkspaces(j.workspaces||[]);if(j.workspaces?.length)setWorkspaceId((old:string)=>old||j.workspaces[0].id)}catch{}}
 useEffect(()=>{void loadWorkspaces()},[]);
 async function saveCurrentCase(){if(!usePrivate||!result||!answerVisible)return;setSaving(true);setSaveMessage("");try{
  let id=workspaceId;
  if(!id&&workspaceName.trim()){
   const w=await fetch("/api/workspaces",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title:workspaceName.trim().slice(0,120)})});
   const j=await w.json();if(!w.ok)throw Error(j.error||"Sign in and create a workspace first");id=j.workspace.id;setWorkspaceId(id);await loadWorkspaces();
  }
  if(!id)throw Error("Sign in and choose or create a workspace to retain this case.");
  const request=await fetch("/api/cases",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({workspaceId:id,title:submittedQuestion.slice(0,120),question:submittedQuestion,report:result})});
  const body=await request.json();if(!request.ok)throw Error(body.error||"Unable to save case");
  setSavedCase(body.case.id);setSaveMessage("Saved to your private decision workspace. Review the checklist, evidence requirements and outcome metrics.");
 }catch(e){setSaveMessage(e instanceof Error?e.message:"Save failed")}finally{setSaving(false)}}
 const toggle=(id:string,red:boolean)=>{
 if(soloMode){setChosen([id]);setError("");return;}
 if(id==="socrates"||id==="hypatia"){setError("The two ancient perspectives are included automatically for full councils.");return}
 const current=red?redChosen:chosen;
 const limit=red?12:10;
 if(!current.includes(id)&&current.length>=limit){setError("Selection limit reached; use 12 or fewer per council.");return}
 if(red){setRedMode("manual");setRedChosen(current.includes(id)?current.filter(x=>x!==id):[...current,id]);setChosen(previous=>previous.filter(x=>x!==id))}
 else{setChosen(current.includes(id)?current.filter(x=>x!==id):[...current,id]);setRedChosen(previous=>previous.filter(x=>x!==id))}
 setError("");
};
 async function assemble(tryAlternate?:number,pilot=false,sourcesOnly=false){
  if(!usePrivate&&(urgentHelp(prompt)||shelterQuestion(prompt)||fairHousing(prompt)||serviceGuidance(prompt))){document.getElementById('resident-safety')?.focus();return;}
  if(!usePrivate&&registryPending&&allowExternalResearch)return;
  const revision=++requestRevision.current,submittedContext=contextSignature,controller=new AbortController();request.current?.abort();request.current=controller;
  setLoading(true);setError("");setRequestFailure("");setSavedCase("");setSaveMessage("");setResult(null);setSubmittedQuestion(prompt);
  try{
   const payload={...(!usePrivate&&!pilot&&!reviewProvider&&!allowRpliceReview&&tryAlternate===undefined&&(sourcesOnly||allowExternalResearch)?{freeWeb:true,sourcesOnly}:{}),...(pilot&&!usePrivate?{openaiPilot:true}:{}),...(!sourcesOnly&&!pilot&&!usePrivate&&allowExternalResearch&&!reviewProvider&&!allowRpliceReview&&tryAlternate===undefined?{routeAroundOutages:true,allowVerifiedModelFallbacks:true}:{}),...(tryAlternate!==undefined?{tryAlternate}:{}),prompt,count,redCount,focusGroups:selectionMode==="auto"&&focusGroups?focusGroups:undefined,selected:chosen,redSelected:selectionMode==="custom"&&challengeEnabled?redChosen:[],selectionMode:soloMode?"custom":selectionMode,primaryMode:soloMode?"solo":selectionMode==="custom"?"manual":"auto",redMode,challengeEnabled:!soloMode&&(usePrivate||challengeEnabled),depth,allowExternalResearch:sourcesOnly||allowExternalResearch,reviewProvider:!usePrivate && reviewProvider ? reviewProvider : undefined,fallbackProvider:!usePrivate && reviewProvider && allowRpliceReview && peerFallback ? peerFallback : undefined,backupProvider:!usePrivate && defaultProvider && !reviewProvider && allowExternalResearch && allowRpliceReview ? backupProvider : undefined,allowRpliceReview:peerReviewConfigured && !usePrivate && allowExternalResearch && allowRpliceReview};
   let body=JSON.stringify(payload);
   if(!usePrivate){
    if(pendingPublicRequest.current?.body!==body)pendingPublicRequest.current={body,id:crypto.randomUUID()};
    body=JSON.stringify({...payload,requestId:pendingPublicRequest.current.id});
   }
   const response=await fetch(usePrivate?"/api/council":"/api/public-inquiry",{method:"POST",signal:controller.signal,headers:{"content-type":"application/json"},body});
   let data:unknown;
   try{data=await response.json();}catch{throw Error("The service returned a response that could not be read. Your question is still here; no answer was accepted.");}
   if(revision!==requestRevision.current||submittedContext!==latestContext.current)return;
   if(!usePrivate)pendingPublicRequest.current=null;
   if(!response.ok){
    if(isCouncilResult(data))setResult(data);
    const message=isRecord(data)&&typeof (data.notice||data.error)==="string"?String(data.notice||data.error):"The service could not complete this request. Your question is still here.";
    throw Error(message);
   }
   if(!isCouncilResult(data))throw Error("The service returned an incomplete response. Your question is still here; no answer was accepted.");
   setResult(data);setSubmittedQuestion(prompt);
  }catch(error){if(revision===requestRevision.current&&submittedContext===latestContext.current){const message=error instanceof Error?error.message:"The request could not be completed.";setError(message);setRequestFailure(message);}}
  finally{if(revision===requestRevision.current)setLoading(false);}
 }
 // Move focus to the result of the explicit submit, not the roster or settings.
 useEffect(()=>{if((!result&&!requestFailure)||loading)return;const frame=requestAnimationFrame(()=>{const node=document.getElementById("council-answer");node?.focus({preventScroll:true});node?.scrollIntoView({block:"start",behavior:"instant"});});return()=>cancelAnimationFrame(frame)},[result,requestFailure,loading]);
 const lensCard=(id:string,name:string,fallback:string,reason:string)=>{const p=lensProfile(id);const discipline=p?.discipline||members.find(m=>m.id===id)?.domain||"Analytical lens";return <article className="voice" key={id}><strong>{discipline}</strong><span>{fallback}</span><p>{reason}</p>{p?<details><summary>Who is {p.name}?</summary><p>{p.bio}</p><p><strong>Method used here:</strong> {p.method}</p><p>{p.methodLimit}</p><p><a href={p.methodSource} target="_blank" rel="noopener noreferrer">{p.methodSourceLabel}</a></p><a href={p.source} target="_blank" rel="noopener noreferrer">Biographical source</a><small> · reviewed {p.checkedOn}. Educational reference only; no personal consultation.</small></details>:<small>Named reference not yet source-reviewed; showing the discipline only.</small>}</article>};
 const answerVisible=Boolean(result?.deliberation?.synthesis?.trim()&&(result.state==='PUBLIC_AI_DRAFT_REVIEW_REQUIRED'||(['PRELIMINARY_DELIBERATION','SINGLE_PERSPECTIVE_DRAFT','REVISED_DRAFT_REVIEW_REQUIRED'].includes(result.state)&&result.release?.state==='DRAFT_REVIEW_REQUIRED')));
 const citedIds = new Set(answerVisible?result?.citations?.citedIds || []:[]);
 const passages=!usePrivate&&!answerVisible&&!result?.guidance&&result?.sources? supportingPassages(submittedQuestion,result.sources):[];
 const citedSources = result?.sources?.filter(source => citedIds.has(source.id)) || [];
 const otherSources = result?.sources?.filter(source => !citedIds.has(source.id)) || [];
 return <section id="council" className="lab-section"><div className="section-heading"><span className="eyebrow">PANORAMA · THE COUNCIL STUDIO</span><h2>One question. Many ways to see it.</h2><p>Start with the decision and the people affected. Public exploration offers sources and at most one model review. An authenticated multi-model Council adds separately executed analyses and challenge; its execution record shows what actually ran.</p></div><div className="lab-card"><details className="selection-help"><summary>Follow a household and see what the Council could do for your role</summary><CouncilStakeholderGuide currentQuestion={prompt} disabled={loading} onUseQuestion={question=>{setPrompt(question);setSavedCase("");setSaveMessage("");requestAnimationFrame(()=>{const field=document.getElementById("mission");field?.focus();field?.scrollIntoView({behavior:"instant",block:"center"});});}}/></details><div className="lab-top"><div><span className="step-label">01 / THE MISSION</span><label htmlFor="mission">What are you trying to understand, decide, or improve?</label></div><span className="lab-note">No question is too small.</span></div><textarea id="mission" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={capacity.questionCharacters} placeholder="Describe a question, problem, opportunity or goal…"/>{!usePrivate&&<p className="truth-note" data-testid="public-source-intent">Source focus for this question: {publicSourceFocus}. The search may need a jurisdiction or return a specific limit when a suitable source is unavailable.</p>}
 {!usePrivate&&<div id="resident-safety" tabIndex={-1}><SafetyHelp question={prompt}/>
 <FairHousingHelp question={prompt}/><ResidentHelp question={prompt}/><LocalOfficeHelp question={prompt}/></div>}
 {!usePrivate&&publicTransitGuidance(prompt)==="AUSTIN_TEXAS"&&<AustinTripOptions />}
 {!usePrivate&&offersAustinConfirmation(prompt)&&
 <details key={prompt}><summary>Do you mean Austin, Texas? Show local transit options</summary>
 <AustinTripOptions /></details>}
 {!usePrivate&&publicTransitGuidance(prompt)==="LOCAL_UNCONFIRMED"&&<section aria-label="Transportation options"><h3>Find transportation that fits your location</h3><p>{offersAustinConfirmation(prompt) ? "For another Austin, add the state to your question. Confirm" : "Specify the city and state where you need the ride, then confirm"} both ends of the trip, operating hours, cost and accessibility. For a US community, <a href="https://211.org/about-us/your-local-211" target="_blank" rel="noopener noreferrer">find local 211 navigation</a>. No local provider or ride has been verified.</p></section>}
 <div className="selection-mode" role="group" aria-label="Council selection">
 <button type="button" aria-pressed={selectionMode==="auto"} onClick={()=>{setSelectionMode("auto");setSoloMode(false)}}>Automatic selection</button>
 <button type="button" aria-pressed={selectionMode==="custom"} onClick={()=>{setSelectionMode("custom");setManual(true);setSoloMode(false)}}>Choose my council (optional)</button>
 <button type="button" aria-pressed={soloMode} onClick={()=>{setSoloMode(!soloMode);setSelectionMode(soloMode?"auto":"custom");setManual(true);setChosen([]);setRedChosen([])}}>Explore one analytical lens</button></div><p className="selection-help">{selectionMode==="auto"?"DIS selects relevant perspectives from all available or your chosen disciplines. No setup required.":"Choose the individual perspectives you want; inquiry anchors remain included in a full council."}</p>
 <details className="selection-help"><summary>Discipline planning and assurance — {assuranceProfileIds?assuranceProfileIds.length+" selected":"All disciplines considered"}</summary>
 <p>Apply the same rigorous implementation lifecycle across industries. Choose relevant planning profiles; required safety, evidence, privacy and verification controls always remain. The authorized owner may be the sole human reviewer and approver; standing merge authorization does not establish actual review. Software retains its full IRON/ISS-EBEAS requirements. Plans below are proposed controls, not completed tests or specialist-tool results.</p>
 <div className="member-filters" role="group" aria-label="Discipline planning profiles">{DISCIPLINE_ASSURANCE_PROFILES.map(profile=><label key={profile.id}><input type="checkbox" checked={assuranceProfileIds===null||assuranceProfileIds.includes(profile.id)} disabled={assuranceProfileIds?.length===1&&assuranceProfileIds.includes(profile.id)} onChange={e=>{const checked=e.target.checked;setAssuranceProfileIds(old=>{const current=old??DISCIPLINE_ASSURANCE_PROFILES.map(p=>p.id);const next=checked?[...new Set([...current,profile.id])]:current.filter(id=>id!==profile.id);return next.length===DISCIPLINE_ASSURANCE_PROFILES.length?null:next.length?next:old})}}/>{profile.title}</label>)}</div>
 <button type="button" onClick={()=>setAssuranceProfileIds(null)}>Consider all planning profiles</button>
 <button type="button" disabled={!groups.length||!assurancePlan.councilGroups.some(g=>groups.includes(g))} onClick={()=>{const available=assurancePlan.councilGroups.filter(g=>groups.includes(g));if(!available.length)return;setSelectionMode("auto");setSoloMode(false);setRedMode("auto");setChallengeEnabled(true);setFocusGroups(available.length===groups.length?null:available);setManual(false);setError("")}}>Apply selected profiles to automatic Council focus</button>
 <p>Candidate Council expertise: {assurancePlan.councilGroups.join(", ")}. Overlapping expertise is shared across disciplines; profile selection does not itself run analysis or call a specialist.</p>
 <details><summary>Mandatory controls for every discipline</summary><ul>{assurancePlan.mandatoryControls.map(control=><li key={control}>{control}</li>)}</ul></details>
 {assurancePlan.profiles.map(profile=><details key={profile.id}><summary>{profile.title}: planning and acceptance</summary><dl>
 <dt>Stakeholders and decision roles</dt><dd>{profile.stakeholders}</dd><dt>Evidence and governing requirements</dt><dd>{profile.evidence}</dd><dt>Methods and instruments</dt><dd>{profile.methods}</dd><dt>Plan, resource, rehearse and implement</dt><dd>{profile.execution}</dd><dt>Pressure testing and counteractions</dt><dd>{profile.pressure}</dd><dt>Acceptance and owner or authorized review</dt><dd>{profile.acceptance}</dd><dt>Sustainment and adaptation</dt><dd>{profile.sustainment}</dd></dl></details>)}
 </details>
 {selectionMode==="auto"&&<details className="selection-help"><summary>Choose disciplines (optional) — {focusGroups?focusGroups.length+" selected":"All available"}</summary><p>Automatic selection considers every available discipline by default, then picks relevant perspectives. Focus changes the primary council; independent challenge can draw from other disciplines. Required inquiry anchors remain included.</p><button type="button" onClick={()=>setFocusGroups(null)}>All disciplines / automatic</button><div className="member-filters" role="group" aria-label="Disciplines for automatic selection">{groups.map(g=><label key={g}><input type="checkbox" checked={focusGroups===null||focusGroups.includes(g)} disabled={focusGroups?.length===1&&focusGroups.includes(g)} onChange={e=>{const checked=e.target.checked;setFocusGroups(old=>{const current=old??groups;const next=checked?[...new Set([...current,g])]:current.filter(x=>x!==g);return next.length===groups.length?null:next.length?next:old})}}/>{g}</label>)}</div><p>Selected disciplines are analytical focus, not proof every specialist or tool ran.</p></details>}
 <p className="truth-note" aria-label={usePrivate?"Council inquiry capacity":"Public inquiry capacity"}>{depth} accepts up to {capacity.questionCharacters.toLocaleString()} question characters and examines up to {usePrivate?councilEvidenceCapacity(depth).scholarlyRecords:capacity.maxSources} {usePrivate?"retrieved abstracts":"source excerpts"}. Longer answers use a larger bounded allowance; this remains bounded source discovery. {prompt.length>capacity.questionCharacters&&"This question is longer than the selected depth permits. Choose a deeper level or shorten it."}</p>
 <div className="lab-controls"><label htmlFor="depth">Answer depth</label><select id="depth" value={depth} onChange={e=>setDepth(e.target.value)}><option value="Quick">Simple</option><option value="Standard">Moderate</option><option value="Deep">Deep</option><option value="Research">Research</option></select>{selectionMode==="custom"&&<><label htmlFor="count">Council members <strong>{count}</strong></label><input id="count" type="range" min="2" max="12" value={Math.min(count,12)} onChange={e=>setCount(Number(e.target.value))}/><label htmlFor="redcount">Challenge council <strong>{redCount}</strong></label><input id="redcount" type="range" min="2" max="12" value={Math.min(redCount,12)} onChange={e=>setRedCount(Number(e.target.value))}/><button type="button" className="text-button" onClick={()=>setManual(!manual)} aria-expanded={manual}>{manual?"Hide individual perspectives":"Select individual perspectives"} <span aria-hidden="true">↗</span></button></>}</div>
 {!usePrivate&&(depth==="Deep"||depth==="Research")&&<p className="truth-note">Consider a second provider if competing explanations would lead you to different actions. Ask what evidence would distinguish them. This public inquiry can return one model answer at most.</p>}
 {!soloMode&&<><label className="challenge-toggle"><input type="checkbox" checked={usePrivate||challengeEnabled} disabled={usePrivate} onChange={e=>setChallengeEnabled(e.target.checked)}/> {usePrivate?"Separate challenge is required for the multi-model Council":"Include challenge perspectives in the public draft (one model at most)"}</label>{challengeEnabled&&selectionMode==="custom"&&<div role="group" aria-label="Challenge team selection"><button type="button" aria-pressed={redMode==="auto"} onClick={()=>setRedMode("auto")}>Auto-select red team</button><button type="button" aria-pressed={redMode==="manual"} onClick={()=>{setRedMode("manual");setManual(true)}}>Choose red team</button></div>}</>}{selectionMode==="custom"&&manual&&<div className="member-picker"><p>Manual choice is optional. Full councils include critical inquiry and mathematical reasoning; you may choose up to 10 additional primary and 12 different challenge perspectives. These are educational lenses, not participating people.</p>
 <div className="member-filters"><label htmlFor="member-group">Discipline</label><select id="member-group" value={groupFilter} onChange={e=>setGroupFilter(e.target.value)}><option>All</option>{[...new Set(members.map(m=>m.group))].sort().map(g=><option key={g}>{g}</option>)}</select>
 <label htmlFor="member-search">Find a perspective</label><input id="member-search" value={memberSearch} placeholder="Search disciplines or reviewed names" onChange={e=>setMemberSearch(e.target.value)}/><button type="button" onClick={()=>{setChosen([]);setRedChosen([]);setGroupFilter("All");setMemberSearch("")}}>Reset selections</button></div>
 <div className="member-grid">{members.filter(m=>(groupFilter==="All"||m.group===groupFilter)&&(!memberSearch||[lensProfile(m.id)?.name||m.domain,m.domain,m.group,m.lens].join(" ").toLowerCase().includes(memberSearch.toLowerCase()))).map(m=><div className="member-choice" key={m.id} data-lens-id={m.id}><strong>{lensProfile(m.id)?.discipline||m.domain}</strong><small>{m.group}</small><p style={{fontSize:12}}>{m.lens}. A proposed analytical approach; no person is participating or endorsing it.</p>{lensProfile(m.id)?<details><summary>Who is {lensProfile(m.id)!.name}?</summary><p>{lensProfile(m.id)!.bio}</p><p><strong>Method used here:</strong> {lensProfile(m.id)!.method}</p><p>{lensProfile(m.id)!.methodLimit}</p><p><a href={lensProfile(m.id)!.methodSource} target="_blank" rel="noopener noreferrer">{lensProfile(m.id)!.methodSourceLabel}</a></p><a href={lensProfile(m.id)!.source} target="_blank" rel="noopener noreferrer">Biographical source</a><small> · reviewed {lensProfile(m.id)!.checkedOn}.</small></details>:<small>No named biography has been verified for this lens.</small>}<div className="choice-actions"><label><input type="checkbox" disabled={!soloMode&&(m.id==="socrates"||m.id==="hypatia"||redChosen.includes(m.id))} checked={chosen.includes(m.id)||(!soloMode&&(m.id==="socrates"||m.id==="hypatia"))} onChange={()=>toggle(m.id,false)}/> Main</label>{challengeEnabled&&!soloMode&&<label><input type="checkbox" disabled={m.id==="socrates"||m.id==="hypatia"||chosen.includes(m.id)||redMode==="auto"} checked={redChosen.includes(m.id)} onChange={()=>toggle(m.id,true)}/> Challenge</label>}</div></div>)}</div></div>}{!usePrivate&&<p role="status" aria-label="Public inquiry configuration" className="truth-note">Public inquiry: no sign-in required. {publicConfiguration ? defaultProvider ? "OpenRouter is configured as the default AI route. Provider availability and pricing have not been checked." : reviewProviders.length ? "No default AI provider is configured. You can search public sources or choose a listed provider to request an AI review. Provider availability has not been checked." : "No AI provider is configured for this public inquiry. You can still search public sources with your consent." : "Provider configuration has not been confirmed. You can request public sources, but an AI answer is not assured."} {(defaultProvider||reviewProviders.length>0||!publicConfiguration)&&"With your consent, DIS selects public sources for the question and requests at most one model answer when a suitable route is available. Your daily allowance, shared server limits and provider availability can limit AI requests; retrieved sources remain visible when AI cannot run."} Private records and saved investigations still require authorization.</p>}{localGuidanceAvailable&&<p className="truth-note">Reviewed general guidance is available for this question without sending it to external research or AI providers.</p>}<label className="privacy-consent"><input type="checkbox" aria-describedby={usePrivate?undefined:"public-search-notice"} checked={allowExternalResearch} onChange={e=>{setConsentNotice("");setAllowExternalResearch(e.target.checked);if(!e.target.checked){requestRevision.current++;request.current?.abort();setLoading(false);setAllowRpliceReview(false)}}}/> Allow DIS to send this question to external {usePrivate?"scholarly search":"public source search"} and AI model providers. Provider retention policies apply. Do not include confidential, personal or protected records.</label>{!usePrivate&&<p id="public-search-notice">Public research may include TinyFish searches for government pages. AI availability varies. Choose Search public sources only to skip generation. For platform questions, see the <a href="/guide#access-guide">permissions guide</a> or <a href="/guide#page-directory">page directory</a>.</p>}{!usePrivate&&!reviewProvider&&!allowRpliceReview&&<p className="truth-note">Panorama finds sources first, then asks one AI model on OpenRouter to answer only from those sources. Panorama pays for this within a daily limit; you are not charged. If a model is slow, fails or gives an answer that does not pass the source check, Panorama may send the same question to another. At most three models read it. The answer names the model that wrote it and lists every attempt.</p>}{!usePrivate&&(consentNotice||registryPending&&allowExternalResearch)&&<p role="status" aria-label="Research permission status" className="truth-note">{consentNotice||"Checking the current research provider options before sending your question. Nothing has been sent."}</p>}{!usePrivate&&reviewProviders.length>0&&<><label htmlFor="public-research-provider">Research provider</label> <select id="public-research-provider" value={reviewProvider} disabled={loading} onChange={e=>{setReviewProvider(e.target.value);setPeerFallback("");setAllowExternalResearch(false);setAllowRpliceReview(false)}}><option value="">{defaultProvider?"OpenRouter (configured default)":"Default route (no AI configured)"}</option>{reviewProviders.map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}</select></>}
 {!usePrivate && reviewProvider && reviewProviders.length>1 && <><label htmlFor="public-backup-research-provider">Backup research provider</label>
  <select id="public-backup-research-provider" value={peerFallback} disabled={loading} onChange={e=>{setPeerFallback(e.target.value);setAllowRpliceReview(false)}}>
   <option value="">No automatic backup</option>
   {reviewProviders.filter(provider=>provider!==reviewProvider).map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}
  </select></>}
 {!usePrivate && defaultProvider && peerReviewConfigured && !reviewProvider && backupProvider && <><label htmlFor="public-backup-research-provider">Backup research provider</label>
  <select id="public-backup-research-provider" value={backupProvider} disabled={loading} onChange={e=>{setBackupChoice(e.target.value);setAllowRpliceReview(false)}}>
   {reviewProviders.map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}
  </select></>}
 {!usePrivate&&peerReviewConfigured&&(reviewProvider||defaultProvider)&&<label className="privacy-consent"><input type="checkbox" disabled={!allowExternalResearch||loading} checked={allowRpliceReview} onChange={e=>setAllowRpliceReview(e.target.checked)}/> {reviewProvider ? "Allow DIS to send this public question and retrieved abstracts through RPLICE to "+reviewProvider+(peerFallback?" and, if that provider is unavailable, to "+peerFallback:"")+" for one review." : backupProvider ? "If OpenRouter is unavailable or its zero pricing cannot be verified before sending my question, allow RPLICE to send the public question and abstracts to "+backupProvider+" for one review." : "Allow the explicitly listed RPLICE backup only before any primary inference is sent."}</label>}<button type="button" className="primary-cta" disabled={loading||(!usePrivate&&registryPending&&allowExternalResearch)||(!usePrivate&&Boolean(reviewProvider)&&!allowRpliceReview)||prompt.trim().length<(usePrivate?5:8)||prompt.trim().length>capacity.questionCharacters||(soloMode&&chosen.length!==1)} onClick={()=>assemble()}>{loading?"Reviewing your question…":!usePrivate?"Explore this question":soloMode?"Explore one perspective":"Convene the multi-model Council"} <span aria-hidden="true">→</span></button>{!usePrivate&&!reviewProvider&&!allowRpliceReview&&<div>
 <p>Search public sources without a model. Public search providers may receive your question. TinyFish receives topic terms for government pages. Leave out personal details.</p>
 <button type="button" disabled={registryPending||loading||prompt.trim().length<8||prompt.trim().length>capacity.questionCharacters} onClick={()=>assemble(undefined,false,true)}>Search public sources only</button></div>}{error&&<p role="alert" className="error">{error}</p>}{requestFailure&&!result&&<section id="council-answer" tabIndex={-1} aria-labelledby="council-answer-title" className="council-result" style={{scrollMarginTop:"var(--shell-top,9rem)"}}>
  <h3 id="council-answer-title">Your question has not been answered</h3><details className="selection-help" data-testid="council-submitted-question-disclosure"><summary>View submitted question</summary><p data-testid="council-submitted-question" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{submittedQuestion}</p></details><p><strong>No substantive answer was returned.</strong> {requestFailure}</p>{!usePrivate&&<><Recovery es={spanishHelp(submittedQuestion)}/><PublicResourceSearch question={submittedQuestion} es={spanishHelp(submittedQuestion)}/></>}<p>Review the stated blocker and your connection before retrying. Your question remains editable above; no conclusion is available.</p>
 </section>}{result&&<div className="council-result" aria-live="polite"><section id="council-answer" tabIndex={-1} aria-labelledby="council-answer-title" style={{scrollMarginTop:"var(--shell-top,9rem)",marginBottom:20,padding:20,border:"1px solid #b8cbd3",borderRadius:12,background:"#fff",color:"#163447"}}>
  <span className="eyebrow">YOUR QUESTION</span><h3 id="council-answer-title">{result.guidance?"Your answer — reviewed general guidance":answerVisible?"Your answer — preliminary analysis":result.state==="PUBLIC_SOURCES_ONLY"?"Public sources for your question":passages.length?"What the sources say about your question":"Your question has not been answered"}</h3><details className="selection-help" data-testid="council-submitted-question-disclosure"><summary>View submitted question</summary><p data-testid="council-submitted-question" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{submittedQuestion||prompt}</p></details>
 {!usePrivate&&!answerVisible&&!passages.length&&/HTTP (429|404)\b/.test(result.notice||result.error||'')&&<p className="truth-note"><strong>{(result.notice||result.error||'').includes('429')?'The model provider is rate limiting requests.':'The requested model route was unavailable.'}</strong> The material below is for review. Check whether the population and setting match before using it. You can <a href="/decision-lab">evaluate the evidence</a> or <a href="/get-help">find service help</a> without sending another AI request.</p>}
 {passages.length>0&&<section aria-label="Source passages"><h4>In the sources’ own words</h4>
 <p>These are exact quotes from the sources found. The AI summary is not available right now. Each quote may cover only part of your question, so open the source before acting.</p>
 {passages.map(p=><blockquote key={p.id}>{p.sentence}<br/><a href={p.url} rel="noreferrer" target="_blank">{p.title}</a></blockquote>)}</section>}
 
 {result.guidance?<div className="deliberation" data-testid="reviewed-guidance"><p><strong>{result.guidance.answer}</strong></p><p>{result.guidance.scope} No AI model or live search was used.</p><h4>What to do next</h4><ol>{result.guidance.steps.map(step=><li key={step.title}><strong>{step.title}</strong><p>{step.description} <a href={result.guidance!.sources[step.source]?.url} target="_blank" rel="noopener noreferrer">Official guidance</a></p><small>Measure: {step.measure}</small></li>)}</ol><h4>What we still need to know</h4><p>{result.guidance.limits}</p><h4>Official sources</h4><ul>{result.guidance.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> · reviewed {source.checkedOn}</li>)}</ul></div>:answerVisible?<>{result.state==="PUBLIC_AI_DRAFT_REVIEW_REQUIRED"&&<p>Preliminary model draft. The evidence audit below distinguishes matching quotations, unverified interpretations and omitted claims. Verify consequential claims and their applicability before acting.</p>}{result.deliberation&&<div className="deliberation"><h3>{!usePrivate?"Public research draft":soloMode?"Single-perspective draft":"Council review"}</h3><h4>Integrated assessment</h4><ReadableAnswer text={result.deliberation.synthesis}/><CouncilFollowup key={submittedQuestion+result.deliberation.synthesis.slice(0,120)} question={submittedQuestion} answer={result.deliberation.synthesis} enabled={usePrivate} consent={allowExternalResearch} settings={{count,redCount,focusGroups:selectionMode==="auto"&&focusGroups?focusGroups:undefined,selected:chosen,redSelected:redChosen,depth,selectionMode:soloMode?"custom":selectionMode,primaryMode:soloMode?"solo":selectionMode==="custom"?"manual":"auto",redMode,challengeEnabled:!soloMode&&(usePrivate||challengeEnabled)}}/><details><summary>Inspect primary analysis A</summary><pre className="council-text">{result.deliberation.primaryA}</pre></details><details><summary>Inspect primary analysis B</summary><pre className="council-text">{result.deliberation.primaryB}</pre></details><details><summary>Inspect challenge and dissent</summary><pre className="council-text">{result.deliberation.challenge}</pre></details></div>}
</>:<div role="status"><p><strong>{result.state==="PUBLIC_SOURCES_ONLY"?"Source review only.":passages.length?"Why there is no AI summary:":"No substantive answer was returned."}</strong> {result.notice||result.error||"The investigation did not produce a usable synthesis."}</p>{!usePrivate&&!answerVisible&&!result.guidance&&<><Recovery es={spanishHelp(submittedQuestion)}/><PublicResourceSearch question={submittedQuestion} es={spanishHelp(submittedQuestion)}/></>}<p>{result.state==="MODEL_NOT_CONFIGURED"?"AI is not configured. You may inspect the retrieved records; they are research leads, not an answer. For an AI answer, the service operator must restore an approved provider.":result.sources?.length?"You can inspect the available sources below. They have not been established as an answer. Check relevance and narrow or retry the question when the stated blocker is resolved.":"Review the stated blocker before retrying. No conclusion is available."}</p>
 {!usePrivate&&/\b(transportation|childcare|child care|housing|food assistance|family support|access to services|community services)\b/i.test(submittedQuestion)&&
 <section aria-label="Service navigation without AI"><h4>Would you like help finding a service?</h4>
 <p>What would make it possible to use the service — a ride both ways, hours that fit, help with the cost, or something else?</p>
 <p><a href="/austin#austin-choices">Talk through Austin options</a> or <a href="/marketplace?category=community">explore community resources</a>. These paths work without an AI answer. Your question isn’t sent to a provider through these links.</p></section>}
 {!usePrivate&&result.pilotAvailable===true&&allowExternalResearch&&!reviewProvider&&!allowRpliceReview&&prompt===submittedQuestion&&
 <div className="truth-note"><p>Optional public research pilot. This new request sends your public question, framing and retrieved excerpts directly to OpenAI. ISS covers usage. OpenAI may retain abuse logs for up to 30 days or longer for legal or safety reasons. Leave out personal information.</p>
 <button type="button" disabled={loading||registryPending} onClick={()=>assemble(undefined,true)}>Allow one direct OpenAI request</button></div>}
 {!usePrivate&&result.alternateAvailable===true&&allowExternalResearch&&!reviewProvider&&!allowRpliceReview&&prompt===submittedQuestion&&
 <button type="button" className="primary-cta" disabled={loading||registryPending} onClick={()=>assemble(result.nextChoice??0)}>Try another free AI model (new request)</button>}
 </div>}
 </section>
{answerVisible&&result.actionPlan&&<section className="council-action-plan"><h3>Proposed next steps and outcome metrics</h3><p><strong>Unverified candidate plan.</strong> DIS has not performed these steps or established the baselines. Confirm the scope, owners, targets and safety conditions before acting.</p><ol>{result.actionPlan.tasks.map((t,i)=><li key={i}><strong>{t.title}</strong><p>{t.why}</p><small>Completion evidence: {t.success}</small></li>)}</ol><h4>Measures to establish and track</h4><ul>{result.actionPlan.metrics.map((m,i)=><li key={i}>{m.label} · Baseline: {m.baseline} · Proposed target: {m.target} {m.unit}</li>)}</ul></section>}
{result.sourceAudit&&<SourceScopeDetails audit={result.sourceAudit}/>}
{result.claimAudit&&<ClaimEvidenceDetails audit={result.claimAudit} sources={result.sources||[]} answerVisible={answerVisible}/>}
{result.sources&&<div className="research-trail">
 {answerVisible&&citedSources.length>0&&<section aria-label="End citations"><h4>Sources cited in this answer</h4><ol>{citedSources.map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">[{source.id}] {source.title}</a> ({source.year||"date unknown"})</li>)}</ol></section>}
 {(!answerVisible||otherSources.length>0)&&<details open={!answerVisible}><summary>Retrieved source records</summary><p>These records were retrieved for review; retrieval alone does not establish support.</p><ol>{(answerVisible?otherSources:result.sources).map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.id} — {source.title}</a> ({source.year||"date unknown"})</li>)}</ol></details>}
 {result.claimAudit?<p>Each admitted reference is linked to its response unit. Exact quotations were checked only against the retained excerpts; interpretations and real-world applicability still require independent review.</p>:result.citations&&<p>Citation check: {result.citations.checked}. Claim support: {result.citations.claimSupport}. Unsupported identifiers: {result.citations.unknownIds.join(", ")||"none identified"}.</p>}</div>}
<details className="selection-help"><summary>How this was investigated — evidence, analytical lenses and execution</summary><div className="result-header"><span className="eyebrow">HOW THIS WAS INVESTIGATED</span><h3>{!usePrivate?"Selected analytical perspectives":soloMode?"Selected single perspective":"Selected Council perspectives"}</h3><p>These are conceptual lenses, not participating people, expert testimony or proof that a model ran.</p>{result.selection&&<p>{result.selection.ancientPair}</p>}{result.selection?.focusGroups?.length? <p>Primary focus: {result.selection.focusGroups.join(", ")}. Independent challenge may include other disciplines.</p>:null}<CouncilExecutionSummary report={result} scope={usePrivate?"private":"public"}/></div><div className="result-columns"><div><h4>Primary analytical lenses</h4>{result.primary.map(x=>lensCard(x.id,x.name,x.perspective,result.selection?.reasons?.[x.id]||x.question))}</div><div><h4>Challenge lenses</h4>{result.red.map(x=>lensCard(x.id,x.name,x.challenge,result.selection?.reasons?.[x.id]||x.challenge))}</div></div><h4>Evidence-to-action sequence</h4><ol className="stages">{result.stages.map(x=><li key={x}>{x}</li>)}</ol>{result.routing&&<p className="truth-note">{result.routing.primary} reported {result.routing.primaryReason} before inference. {result.routing.backup} {result.routing.backupAnswered?"returned the cited draft.":"did not return a validated draft."}</p>}{result.state&&<p className="truth-note">Mode: {result.state}. {result.notice||result.error||""}</p>}
{result.capacity&&<p className="truth-note">Evidence reviewed: {result.capacity.sourceCount} of up to {result.capacity.maxSources} source excerpts at {result.capacity.depth} depth. {result.capacity.truncatedAbstracts.length>0&&<>Bounded excerpts: {result.capacity.truncatedAbstracts.join(", ")}; omitted text was not reviewed.</>}</p>}
{result.modelAttempts&&<div className="truth-note" data-testid="model-attempts"><p>Models tried for this question:</p><ol>{result.modelAttempts.map((attempt,index)=><li key={index}>{attempt.model} · {attempt.outcome==="ANSWERED"?"supplied the answer":attempt.outcome==="ANSWER_NOT_USABLE"?"replied, but its answer did not pass the source check":attempt.outcome==="PROVIDER_STALLED"?"too slow":attempt.outcome==="PROVIDER_HTTP_429"?"busy":attempt.outcome==="PROVIDER_HTTP_404"?"not available under the no-data-collection rule, or withdrawn":"did not answer"} · {Math.max(1,Math.round(attempt.ms/1000))} s</li>)}</ol></div>}
{result.quota&&<p role="status">Public request {result.quota.requestId}: {result.quota.state||"accounting pending"}. {result.quota.accounting==="LEDGER_UPDATE_UNCONFIRMED"&&"The accounting update could not be confirmed. Its reserved allowance is retained; do not retry automatically."}</p>}
{result.handoff&&<p role="status">DIS → RPLICE · {result.handoff.state} · Request {result.handoff.requestId}{result.handoff.responseId&&<> · Provider response {result.handoff.responseId}</>}</p>}
<CouncilReadiness assurance={result.engagementAssurance}/></details>{usePrivate&&answerVisible&&<div className="case-save" style={{marginTop:24,padding:20,border:"1px solid #d6dfd9",borderRadius:12,background:"#fff"}}><h3>Turn this investigation into a continuing plan</h3><p>Save your question and council's output. Track a checklist, name owners, define success metrics and ask the council to reassess new evidence. This does not authorize external actions.</p>
 <label htmlFor="case-workspace">Your workspace</label><select id="case-workspace" value={workspaceId} onChange={e=>setWorkspaceId(e.target.value)}><option value="">Create or choose a workspace</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select>
 {!workspaceId&&<><label htmlFor="new-workspace" style={{display:"block",marginTop:12}}>New workspace name</label><input id="new-workspace" value={workspaceName} maxLength={120} onChange={e=>setWorkspaceName(e.target.value)} placeholder="My decision workspace"/></>}
 <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:14}}><button type="button" disabled={saving} onClick={saveCurrentCase}>{saving?"Saving…":"Save plan and checkpoints"}</button>{savedCase&&<a style={{color:"#145b88",textDecoration:"underline"}} href={"/workspace/case?id="+encodeURIComponent(savedCase)}>Open my action plan →</a>}</div><p role="status">{saveMessage}</p><small>If your sign-in or saved workspace is unavailable, DIS will report that rather than claim success.</small></div>}
 <p className="truth-note">{result.assurance}</p></div>}</div></section>
}

function AustinTripOptions(){
 return (<section aria-label="Transportation options">
 <h3>Planning a trip in Austin, Texas?</h3>
 <ol><li>Check <a href="https://www.capmetro.org/using-schedmap" target="_blank" rel="noopener noreferrer">CapMetro schedules and maps</a> for a route that fits both your arrival and return times.</li>
 <li>For an on-demand ride, check whether <a href="https://www.capmetro.org/pickup/" target="_blank" rel="noopener noreferrer">CapMetro Pickup</a> covers both ends of your trip during the hours you need.</li></ol>
 <p>Confirm cost and accessibility with the operator. No ride has been booked or confirmed.</p>
 <p><a href="/austin#austin-choices">Talk through Austin options</a> or <a href="/marketplace?category=community">explore other community resources</a>.</p>
 </section>);
}
