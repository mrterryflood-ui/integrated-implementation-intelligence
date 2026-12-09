"use client";
import {publicQuestion,publicInquiryCapacity,PANORAMA_INQUIRY_PREFIX,readPublicPanoramaHandoff} from "../lib/public-inquiry";
import {readPublicInquiryConfiguration,type PublicInquiryConfiguration} from "../lib/public-review-providers";
import {DISCIPLINE_ASSURANCE_PROFILES,buildDisciplineAssurancePlan} from "../lib/consultation-focus";
import CouncilReadiness from './council-readiness';
import CouncilStakeholderGuide from './council-stakeholder-guide';
import CouncilExecutionSummary, {type CouncilExecutionReceipt} from './council-execution-summary';
import {councilEvidenceCapacity} from '../lib/council-evidence-capacity';
import type {CouncilEngagementAssurance} from '../lib/council-engagement-assurance';
import CouncilFollowup,{ReadableAnswer} from './council-followup';
import {useEffect,useState,useRef} from "react";
import {lensProfile} from "../lib/council-lens-profiles";
import {publicGrantGuidance,type ReviewedGuidance} from "../lib/public-grant-guidance";
type Member={id:string,name:string,domain:string,lens:string,group:string};
type Result={guidance?:ReviewedGuidance}&Omit<CouncilExecutionReceipt,'sources'|'deliberation'> & {capacity?:{depth:string;sourceCount:number;maxSources:number;maxOutputTokens:number;truncatedAbstracts:string[]},quota?:{requestId:string;state?:string;accounting?:string;callerRemainingAtReservation?:number},routing?:{primary:string;primaryReason:string;backup:string;backupAnswered:boolean},handoff?:{from:string,to:string,requestId:string,state:string,responseId?:string},engagementAssurance?:CouncilEngagementAssurance,selection?:{primaryMode:string,redMode:string,reasons:Record<string,string>,ancientPair:string,focusGroups?:string[]},actionPlan?:{status:string,tasks:{title:string,why:string,success:string}[],metrics:{label:string,baseline:string,target:string,unit:string}[]}|null,primary:{id:string,name:string,perspective:string,question:string}[],red:{id:string,name:string,challenge:string}[],stages:string[],assurance:string,state:string,notice?:string,error?:string,limitations?:string,deliberation?:{primaryA:string,primaryB:string,challenge:string,synthesis:string},sources?:{id:string,title:string,url:string,year:number|null,abstract:string|null}[],citations?:{citedIds:string[],unknownIds:string[],checked:string,claimSupport:string},retrieval?:string};
function isRecord(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==="object"&&!Array.isArray(value);}
function stringFields(value:unknown,fields:string[]){return isRecord(value)&&fields.every(field=>typeof value[field]==="string");}
function stringList(value:unknown){return Array.isArray(value)&&value.every(item=>typeof item==="string");}
function optionalFields(value:Record<string,unknown>,fields:string[],check:(field:unknown)=>boolean){return fields.every(field=>value[field]===undefined||check(value[field]));}
const stringValue=(value:unknown)=>typeof value==="string";
const nullableString=(value:unknown)=>value===null||stringValue(value);
const finiteNumber=(value:unknown)=>typeof value==="number"&&Number.isFinite(value);
const booleanValue=(value:unknown)=>typeof value==="boolean";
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
  if(!Array.isArray(g.sources)||!g.sources.length||!g.sources.every(source=>stringFields(source,["title","url","checkedOn"])))return false;
  if(!Array.isArray(g.steps)||!g.steps.every(step=>stringFields(step,["title","description","measure"])&&isRecord(step)&&Number.isInteger(step.source)&&Number(step.source)>=0&&Number(step.source)<(g.sources as unknown[]).length))return false;
 }
 if(value.sources!==undefined&&(!Array.isArray(value.sources)||!value.sources.every(source=>stringFields(source,["id","title","url"])&&isRecord(source)&&optionalFields(source,["year"],year=>year===null||finiteNumber(year))&&optionalFields(source,["abstract"],nullableString))))return false;
 if(value.citations!==undefined&&(!isRecord(value.citations)||!stringList(value.citations.citedIds)||!stringList(value.citations.unknownIds)||!stringFields(value.citations,["checked","claimSupport"])))return false;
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
export default function CouncilLab({privateReady=false,authenticated=false,publicInquiry}:{publicInquiry?:PublicInquiryConfiguration;privateReady?:boolean;authenticated?:boolean}){
 const usePrivate=privateReady&&authenticated;
 const [publicConfiguration,setPublicConfiguration]=useState(()=>readPublicInquiryConfiguration(publicInquiry));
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
 const localGuidanceAvailable=!usePrivate&&!reviewProvider&&!allowRpliceReview&&Boolean(publicGrantGuidance(prompt));
 const request=useRef<AbortController|null>(null),requestRevision=useRef(0);
 const contextSignature=JSON.stringify([prompt,depth,reviewProvider,peerFallback,backupChoice,selectionMode,soloMode,redMode,focusGroups,challengeEnabled,count,redCount,chosen,redChosen,usePrivate]);
 const latestContext=useRef(contextSignature);latestContext.current=contextSignature;
 useEffect(()=>{requestRevision.current++;request.current?.abort();setLoading(false);setResult(null);setRequestFailure("");setError("");setAllowExternalResearch(false);setAllowRpliceReview(false)},[contextSignature]);
 useEffect(()=>()=>{requestRevision.current++;request.current?.abort()},[]);
 // A question typed in the site-wide bar ("Ask now, no sign-in") arrives here.
 // It only fills the question box; nothing is sent until the person convenes.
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
   if(!usePrivate&&(!next||JSON.stringify(next)!==JSON.stringify(publicConfiguration))){
    // Changed or unconfirmed recipients must never inherit earlier consent.
    setReviewProvider("");setPeerFallback("");setBackupChoice("");setAllowExternalResearch(false);setAllowRpliceReview(false);
   }
   setPublicConfiguration(next);
  }
  fetch("/api/council",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
   if(!active)return;
   setMembers(Array.isArray(d.members)?d.members:[]);
   applyConfiguration(readPublicInquiryConfiguration(d.publicInquiry));
  }).catch(()=>{if(active){applyConfiguration(null);setError("Council registry unavailable")}});
  return()=>{active=false}
 },[]);
 async function loadWorkspaces(){try{const r=await fetch("/api/workspaces");if(!r.ok)return;const j=await r.json();setWorkspaces(j.workspaces||[]);if(j.workspaces?.length)setWorkspaceId((old:string)=>old||j.workspaces[0].id)}catch{}}
 useEffect(()=>{void loadWorkspaces()},[]);
 async function saveCurrentCase(){if(!result||!answerVisible)return;setSaving(true);setSaveMessage("");try{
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
 async function assemble(){
  const revision=++requestRevision.current,submittedContext=contextSignature,controller=new AbortController();request.current?.abort();request.current=controller;
  setLoading(true);setError("");setRequestFailure("");setSavedCase("");setSaveMessage("");setResult(null);setSubmittedQuestion(prompt);
  try{
   const payload={prompt,count,redCount,focusGroups:selectionMode==="auto"&&focusGroups?focusGroups:undefined,selected:chosen,redSelected:selectionMode==="custom"&&challengeEnabled?redChosen:[],selectionMode:soloMode?"custom":selectionMode,primaryMode:soloMode?"solo":selectionMode==="custom"?"manual":"auto",redMode,challengeEnabled:!soloMode&&(usePrivate||challengeEnabled),depth,allowExternalResearch,reviewProvider:!usePrivate && reviewProvider ? reviewProvider : undefined,fallbackProvider:!usePrivate && reviewProvider && allowRpliceReview && peerFallback ? peerFallback : undefined,backupProvider:!usePrivate && defaultProvider && !reviewProvider && allowExternalResearch && allowRpliceReview ? backupProvider : undefined,allowRpliceReview:peerReviewConfigured && !usePrivate && allowExternalResearch && allowRpliceReview};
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
 const lensCard=(id:string,name:string,fallback:string,reason:string)=>{const p=lensProfile(id);const discipline=p?.discipline||members.find(m=>m.id===id)?.domain||"Analytical lens";return <article className="voice" key={id}><strong>{discipline}</strong><span>{fallback}</span><p>{reason}</p>{p?<details><summary>Who is {name}?</summary><p>{p.bio}</p><a href={p.source} target="_blank" rel="noopener noreferrer">Biographical source</a><small> · reviewed {p.checkedOn}. Educational reference only; no personal consultation.</small></details>:<small>Named reference not yet source-reviewed; showing the discipline only.</small>}</article>};
 const answerVisible=Boolean(result?.deliberation?.synthesis?.trim()&&(result.state==='PUBLIC_AI_DRAFT_REVIEW_REQUIRED'||(['PRELIMINARY_DELIBERATION','SINGLE_PERSPECTIVE_DRAFT','REVISED_DRAFT_REVIEW_REQUIRED'].includes(result.state)&&result.release?.state==='DRAFT_REVIEW_REQUIRED')));
 const citedIds = new Set(answerVisible?result?.citations?.citedIds || []:[]);
 const citedSources = result?.sources?.filter(source => citedIds.has(source.id)) || [];
 const otherSources = result?.sources?.filter(source => !citedIds.has(source.id)) || [];
 return <section id="council" className="lab-section"><div className="section-heading"><span className="eyebrow">PANORAMA · THE COUNCIL STUDIO</span><h2>One question. Many ways to see it.</h2><p>Start with the decision and the people affected. Public exploration offers sources and at most one model review. An authenticated multi-model Council adds separately executed analyses and challenge; its execution record shows what actually ran.</p></div><div className="lab-card"><details className="selection-help"><summary>Follow a household and see what the Council could do for your role</summary><CouncilStakeholderGuide currentQuestion={prompt} disabled={loading} onUseQuestion={question=>{setPrompt(question);setSavedCase("");setSaveMessage("");requestAnimationFrame(()=>{const field=document.getElementById("mission");field?.focus();field?.scrollIntoView({behavior:"instant",block:"center"});});}}/></details><div className="lab-top"><div><span className="step-label">01 / THE MISSION</span><label htmlFor="mission">What are you trying to understand, decide, or improve?</label></div><span className="lab-note">No question is too small.</span></div><textarea id="mission" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={capacity.questionCharacters} placeholder="Describe a question, problem, opportunity or goal…"/><div className="selection-mode" role="group" aria-label="Council selection">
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
 <p className="truth-note" aria-label={usePrivate?"Council inquiry capacity":"Public inquiry capacity"}>{depth} accepts up to {capacity.questionCharacters.toLocaleString()} question characters and examines up to {usePrivate?councilEvidenceCapacity(depth).scholarlyRecords:capacity.maxSources} retrieved abstracts. Longer answers use a larger bounded allowance; this remains abstract-level discovery. {prompt.length>capacity.questionCharacters&&"This question is longer than the selected depth permits. Choose a deeper level or shorten it."}</p>
 <div className="lab-controls"><label htmlFor="depth">Answer depth</label><select id="depth" value={depth} onChange={e=>setDepth(e.target.value)}><option value="Quick">Simple</option><option value="Standard">Moderate</option><option value="Deep">Deep</option><option value="Research">Research</option></select>{selectionMode==="custom"&&<><label htmlFor="count">Council members <strong>{count}</strong></label><input id="count" type="range" min="2" max="12" value={Math.min(count,12)} onChange={e=>setCount(Number(e.target.value))}/><label htmlFor="redcount">Challenge council <strong>{redCount}</strong></label><input id="redcount" type="range" min="2" max="12" value={Math.min(redCount,12)} onChange={e=>setRedCount(Number(e.target.value))}/><button type="button" className="text-button" onClick={()=>setManual(!manual)} aria-expanded={manual}>{manual?"Hide individual perspectives":"Select individual perspectives"} <span aria-hidden="true">↗</span></button></>}</div>
 {!usePrivate&&(depth==="Deep"||depth==="Research")&&<p className="truth-note">Consider a second provider if competing explanations would lead you to different actions. Ask what evidence would distinguish them. This public inquiry can return one model answer at most.</p>}
 {!soloMode&&<><label className="challenge-toggle"><input type="checkbox" checked={usePrivate||challengeEnabled} disabled={usePrivate} onChange={e=>setChallengeEnabled(e.target.checked)}/> {usePrivate?"Separate challenge is required for the multi-model Council":"Include challenge perspectives in the public draft (one model at most)"}</label>{challengeEnabled&&selectionMode==="custom"&&<div role="group" aria-label="Challenge team selection"><button type="button" aria-pressed={redMode==="auto"} onClick={()=>setRedMode("auto")}>Auto-select red team</button><button type="button" aria-pressed={redMode==="manual"} onClick={()=>{setRedMode("manual");setManual(true)}}>Choose red team</button></div>}</>}{selectionMode==="custom"&&manual&&<div className="member-picker"><p>Manual choice is optional. Full councils include critical inquiry and mathematical reasoning; you may choose up to 10 additional primary and 12 different challenge perspectives. These are educational lenses, not participating people.</p>
 <div className="member-filters"><label htmlFor="member-group">Discipline</label><select id="member-group" value={groupFilter} onChange={e=>setGroupFilter(e.target.value)}><option>All</option>{[...new Set(members.map(m=>m.group))].sort().map(g=><option key={g}>{g}</option>)}</select>
 <label htmlFor="member-search">Find a perspective</label><input id="member-search" value={memberSearch} placeholder="Search disciplines or reviewed names" onChange={e=>setMemberSearch(e.target.value)}/><button type="button" onClick={()=>{setChosen([]);setRedChosen([]);setGroupFilter("All");setMemberSearch("")}}>Reset selections</button></div>
 <div className="member-grid">{members.filter(m=>(groupFilter==="All"||m.group===groupFilter)&&(!memberSearch||[m.name,m.domain,m.group,m.lens].join(" ").toLowerCase().includes(memberSearch.toLowerCase()))).map(m=><div className="member-choice" key={m.id} data-lens-id={m.id}><strong>{lensProfile(m.id)?.discipline||m.domain}</strong><small>{m.group}</small><p style={{fontSize:12}}>{m.lens}. A proposed analytical approach; no person is participating or endorsing it.</p>{lensProfile(m.id)?<details><summary>Who is {m.name}?</summary><p>{lensProfile(m.id)!.bio}</p><a href={lensProfile(m.id)!.source} target="_blank" rel="noopener noreferrer">Biographical source</a><small> · reviewed {lensProfile(m.id)!.checkedOn}.</small></details>:<small>No named biography has been verified for this lens.</small>}<div className="choice-actions"><label><input type="checkbox" disabled={!soloMode&&(m.id==="socrates"||m.id==="hypatia"||redChosen.includes(m.id))} checked={chosen.includes(m.id)||(!soloMode&&(m.id==="socrates"||m.id==="hypatia"))} onChange={()=>toggle(m.id,false)}/> Main</label>{challengeEnabled&&!soloMode&&<label><input type="checkbox" disabled={m.id==="socrates"||m.id==="hypatia"||chosen.includes(m.id)||redMode==="auto"} checked={redChosen.includes(m.id)} onChange={()=>toggle(m.id,true)}/> Challenge</label>}</div></div>)}</div></div>}{!usePrivate&&<p role="status" aria-label="Public inquiry configuration" className="truth-note">Public inquiry: no sign-in required. {publicConfiguration ? defaultProvider ? "OpenRouter is configured as the default AI route. Provider availability and zero pricing have not been checked." : reviewProviders.length ? "No default AI provider is configured. You can search public scholarly sources or choose a listed provider to request an AI review. Provider availability has not been checked." : "No AI provider is configured for this public inquiry. You can still search public scholarly sources with your consent." : "Provider configuration has not been confirmed. You can request public scholarly sources, but an AI answer is not assured."} {(defaultProvider||reviewProviders.length>0||!publicConfiguration)&&"With your consent, DIS searches public scholarly abstracts and requests at most one model answer. Your daily allowance, shared server limits and provider availability can limit AI requests; retrieved sources remain visible when AI cannot run."} Private records and saved investigations still require authorization.</p>}{localGuidanceAvailable&&<p className="truth-note">Reviewed general grant-process guidance is available for this question without sending it to external research or AI providers.</p>}<label className="privacy-consent"><input type="checkbox" checked={allowExternalResearch} onChange={e=>{setAllowExternalResearch(e.target.checked);if(!e.target.checked){requestRevision.current++;request.current?.abort();setLoading(false);setAllowRpliceReview(false)}}}/> Allow DIS to send this question to external scholarly search and AI model providers. Provider retention policies apply. Do not include confidential, personal or protected records.</label>{!usePrivate&&reviewProviders.length>0&&<><label htmlFor="public-research-provider">Research provider</label> <select id="public-research-provider" value={reviewProvider} disabled={loading} onChange={e=>{setReviewProvider(e.target.value);setPeerFallback("");setAllowExternalResearch(false);setAllowRpliceReview(false)}}><option value="">{defaultProvider?"OpenRouter (configured default)":"Default route (no AI configured)"}</option>{reviewProviders.map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}</select></>}
 {!usePrivate && reviewProvider && reviewProviders.length>1 && <><label htmlFor="public-backup-research-provider">Backup research provider</label>
  <select id="public-backup-research-provider" value={peerFallback} disabled={loading} onChange={e=>{setPeerFallback(e.target.value);setAllowRpliceReview(false)}}>
   <option value="">No automatic backup</option>
   {reviewProviders.filter(provider=>provider!==reviewProvider).map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}
  </select></>}
 {!usePrivate && defaultProvider && peerReviewConfigured && !reviewProvider && backupProvider && <><label htmlFor="public-backup-research-provider">Backup research provider</label>
  <select id="public-backup-research-provider" value={backupProvider} disabled={loading} onChange={e=>{setBackupChoice(e.target.value);setAllowRpliceReview(false)}}>
   {reviewProviders.map(provider=><option key={provider} value={provider}>{provider==="Anthropic"?"Claude (Anthropic)":provider}</option>)}
  </select></>}
 {!usePrivate&&peerReviewConfigured&&(reviewProvider||defaultProvider)&&<label className="privacy-consent"><input type="checkbox" disabled={!allowExternalResearch||loading} checked={allowRpliceReview} onChange={e=>setAllowRpliceReview(e.target.checked)}/> {reviewProvider ? "Allow DIS to send this public question and retrieved abstracts through RPLICE to "+reviewProvider+(peerFallback?" and, if that provider is unavailable, to "+peerFallback:"")+" for one review." : backupProvider ? "If OpenRouter is unavailable or its zero pricing cannot be verified before sending my question, allow RPLICE to send the public question and abstracts to "+backupProvider+" for one review." : "Allow the explicitly listed RPLICE backup only before any primary inference is sent."}</label>}<button type="button" className="primary-cta" disabled={loading||(!usePrivate&&Boolean(reviewProvider)&&!allowRpliceReview)||prompt.trim().length<(usePrivate?5:8)||prompt.trim().length>capacity.questionCharacters||(soloMode&&chosen.length!==1)} onClick={assemble}>{loading?"Reviewing your question…":!usePrivate?"Explore this question":soloMode?"Explore one perspective":"Convene the multi-model Council"} <span aria-hidden="true">→</span></button>{error&&<p role="alert" className="error">{error}</p>}{requestFailure&&!result&&<section id="council-answer" tabIndex={-1} aria-labelledby="council-answer-title" className="council-result" style={{scrollMarginTop:100}}>
 <h3 id="council-answer-title">Your question has not been answered</h3><p data-testid="council-submitted-question" style={{whiteSpace:"pre-wrap"}}>{submittedQuestion}</p><p><strong>No substantive answer was returned.</strong> {requestFailure}</p><p>Review the stated blocker and your connection before retrying. Your question remains editable above; no conclusion is available.</p>
 </section>}{result&&<div className="council-result" aria-live="polite"><section id="council-answer" tabIndex={-1} aria-labelledby="council-answer-title" style={{scrollMarginTop:100,marginBottom:20,padding:20,border:"1px solid #b8cbd3",borderRadius:12,background:"#fff",color:"#163447"}}>
 <span className="eyebrow">YOUR QUESTION</span><h3 id="council-answer-title">{result.guidance?"Your answer — reviewed general guidance":answerVisible?"Your answer — preliminary analysis":"Your question has not been answered"}</h3><p data-testid="council-submitted-question" style={{whiteSpace:"pre-wrap"}}>{submittedQuestion||prompt}</p>
 {result.guidance?<div className="deliberation" data-testid="reviewed-guidance"><p><strong>{result.guidance.answer}</strong></p><p>{result.guidance.scope} No AI model or live search was used.</p><h4>What to do next</h4><ol>{result.guidance.steps.map(step=><li key={step.title}><strong>{step.title}</strong><p>{step.description} <a href={result.guidance!.sources[step.source]?.url} target="_blank" rel="noopener noreferrer">Official guidance</a></p><small>Measure: {step.measure}</small></li>)}</ol><h4>What we still need to know</h4><p>{result.guidance.limits}</p><h4>Official sources</h4><ul>{result.guidance.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> · reviewed {source.checkedOn}</li>)}</ul></div>:answerVisible?<>{result.state==="PUBLIC_AI_DRAFT_REVIEW_REQUIRED"&&<p>Preliminary model draft. Citation identifiers and claim support are separate checks; verify important claims before acting.</p>}{result.deliberation&&<div className="deliberation"><h3>{!usePrivate?"Public research draft":soloMode?"Single-perspective draft":"Council review"}</h3><h4>Integrated assessment</h4><ReadableAnswer text={result.deliberation.synthesis}/><CouncilFollowup key={submittedQuestion+result.deliberation.synthesis.slice(0,120)} question={submittedQuestion} answer={result.deliberation.synthesis} enabled={usePrivate} consent={allowExternalResearch} settings={{count,redCount,focusGroups:selectionMode==="auto"&&focusGroups?focusGroups:undefined,selected:chosen,redSelected:redChosen,depth,selectionMode:soloMode?"custom":selectionMode,primaryMode:soloMode?"solo":selectionMode==="custom"?"manual":"auto",redMode,challengeEnabled:!soloMode&&(usePrivate||challengeEnabled)}}/><details><summary>Inspect primary analysis A</summary><pre className="council-text">{result.deliberation.primaryA}</pre></details><details><summary>Inspect primary analysis B</summary><pre className="council-text">{result.deliberation.primaryB}</pre></details><details><summary>Inspect challenge and dissent</summary><pre className="council-text">{result.deliberation.challenge}</pre></details></div>}
</>:<div role="status"><p><strong>No substantive answer was returned.</strong> {result.notice||result.error||"The investigation did not produce a usable synthesis."}</p><p>{result.state==="MODEL_NOT_CONFIGURED"?"AI is not configured. You may inspect the retrieved records; they are research leads, not an answer. For an AI answer, the service operator must restore an approved provider.":result.sources?.length?"You can inspect the available sources below. They have not been established as an answer. Check relevance and narrow or retry the question when the stated blocker is resolved.":"Review the stated blocker before retrying. No conclusion is available."}</p></div>}
 </section>
{answerVisible&&result.actionPlan&&<section className="council-action-plan"><h3>Proposed next steps and outcome metrics</h3><p><strong>Unverified candidate plan.</strong> DIS has not performed these steps or established the baselines. Confirm the scope, owners, targets and safety conditions before acting.</p><ol>{result.actionPlan.tasks.map((t,i)=><li key={i}><strong>{t.title}</strong><p>{t.why}</p><small>Completion evidence: {t.success}</small></li>)}</ol><h4>Measures to establish and track</h4><ul>{result.actionPlan.metrics.map((m,i)=><li key={i}>{m.label} · Baseline: {m.baseline} · Proposed target: {m.target} {m.unit}</li>)}</ul></section>}
{result.sources&&<div className="research-trail">
 {answerVisible&&citedSources.length>0&&<section aria-label="End citations"><h4>Sources cited in this answer</h4><ol>{citedSources.map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">[{source.id}] {source.title}</a> ({source.year||"date unknown"})</li>)}</ol></section>}
 {(!answerVisible||otherSources.length>0)&&<details open={!answerVisible}><summary>Retrieved research records</summary><p>These records were retrieved for review.</p><ol>{(answerVisible?otherSources:result.sources).map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.id} — {source.title}</a> ({source.year||"date unknown"})</li>)}</ol></details>}
 {result.citations&&<p>Citation check: {result.citations.checked}. Claim support: {result.citations.claimSupport}. Unsupported identifiers: {result.citations.unknownIds.join(", ")||"none identified"}.</p>}</div>}
<details className="selection-help"><summary>How this was investigated — evidence, analytical lenses and execution</summary><div className="result-header"><span className="eyebrow">HOW THIS WAS INVESTIGATED</span><h3>{!usePrivate?"Selected analytical perspectives":soloMode?"Selected single perspective":"Selected Council perspectives"}</h3><p>These are conceptual lenses, not participating people, expert testimony or proof that a model ran.</p>{result.selection&&<p>{result.selection.ancientPair}</p>}{result.selection?.focusGroups?.length? <p>Primary focus: {result.selection.focusGroups.join(", ")}. Independent challenge may include other disciplines.</p>:null}<CouncilExecutionSummary report={result} scope={usePrivate?"private":"public"}/></div><div className="result-columns"><div><h4>Primary analytical lenses</h4>{result.primary.map(x=>lensCard(x.id,x.name,x.perspective,result.selection?.reasons?.[x.id]||x.question))}</div><div><h4>Challenge lenses</h4>{result.red.map(x=>lensCard(x.id,x.name,x.challenge,result.selection?.reasons?.[x.id]||x.challenge))}</div></div><h4>Evidence-to-action sequence</h4><ol className="stages">{result.stages.map(x=><li key={x}>{x}</li>)}</ol>{result.routing&&<p className="truth-note">{result.routing.primary} reported {result.routing.primaryReason} before inference. {result.routing.backup} {result.routing.backupAnswered?"returned the cited draft.":"did not return a validated draft."}</p>}{result.state&&<p className="truth-note">Mode: {result.state}. {result.notice||result.error||""}</p>}
{result.capacity&&<p className="truth-note">Evidence reviewed: {result.capacity.sourceCount} of up to {result.capacity.maxSources} retrieved abstracts at {result.capacity.depth} depth. {result.capacity.truncatedAbstracts.length>0&&<>Bounded excerpts: {result.capacity.truncatedAbstracts.join(", ")}; omitted text was not reviewed.</>}</p>}
{result.quota&&<p role="status">Public request {result.quota.requestId}: {result.quota.state||"accounting pending"}. {result.quota.accounting==="LEDGER_UPDATE_UNCONFIRMED"&&"The accounting update could not be confirmed. Its reserved allowance is retained; do not retry automatically."}</p>}
{result.handoff&&<p role="status">DIS → RPLICE · {result.handoff.state} · Request {result.handoff.requestId}{result.handoff.responseId&&<> · Provider response {result.handoff.responseId}</>}</p>}
<CouncilReadiness assurance={result.engagementAssurance}/></details>{usePrivate&&answerVisible&&<div className="case-save" style={{marginTop:24,padding:20,border:"1px solid #d6dfd9",borderRadius:12,background:"#fff"}}><h3>Turn this investigation into a continuing plan</h3><p>Save your question and council's output. Track a checklist, name owners, define success metrics and ask the council to reassess new evidence. This does not authorize external actions.</p>
 <label htmlFor="case-workspace">Your workspace</label><select id="case-workspace" value={workspaceId} onChange={e=>setWorkspaceId(e.target.value)}><option value="">Create or choose a workspace</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select>
 {!workspaceId&&<><label htmlFor="new-workspace" style={{display:"block",marginTop:12}}>New workspace name</label><input id="new-workspace" value={workspaceName} maxLength={120} onChange={e=>setWorkspaceName(e.target.value)} placeholder="My decision workspace"/></>}
 <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginTop:14}}><button type="button" disabled={saving} onClick={saveCurrentCase}>{saving?"Saving…":"Save plan and checkpoints"}</button>{savedCase&&<a style={{color:"#145b88",textDecoration:"underline"}} href={"/workspace/case?id="+encodeURIComponent(savedCase)}>Open my action plan →</a>}</div><p role="status">{saveMessage}</p><small>If your sign-in or saved workspace is unavailable, DIS will report that rather than claim success.</small></div>}
 <p className="truth-note">{result.assurance}</p></div>}</div></section>
}
