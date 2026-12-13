"use client";
import ImplementationAssessmentPanel from './implementation-assessment-panel';
import {consultationCouncilQuestion} from "../lib/consultation-question";
import CouncilReadiness from './council-readiness';
import CouncilStakeholderGuide from './council-stakeholder-guide';
import CouncilExecutionSummary from './council-execution-summary';
import SavedSourcePlanningHandoff from './planning/saved-source-handoff';
import InquiryExamplesPanel from './inquiry-examples-panel';
import {inquiryExampleConsultation,retainInquiryExampleBrief} from '../lib/inquiry-example-consultation';
import type {InquiryExample} from '../lib/inquiry-examples';
import InquiryMethodStudio from './inquiry-method-studio';
import KnowledgeMap from "./knowledge-map";
import {retainCouncilDraft,isReleasedCouncilDraft,resumeEngagement,engagementGeography} from '../lib/ecosystem/continuity';
import type {EngagementInput} from '../lib/ecosystem/contracts';
import EcosystemEngagementPanel from "./ecosystem-engagement-panel";
import {useOptionalPanoramaSession} from './panorama-session';
import {isPreventionInquiry,safetyRoute} from '../lib/panorama-first-contact';
import UnknownsRadar from "./unknowns-radar-panel";
import {useEffect,useLayoutEffect,useMemo,useState,useRef} from "react";
import {sanitizeIntake,type Intake} from "../lib/consultation";
import {findConsultationFocus,type ConsultationFocusArea} from "../lib/consultation-focus";
import {buildPackage,renderPackageMarkdown,type ConsultationPackage,type SlideSpec} from "../lib/consultation-package";
import type {IntelligenceBundle,IntelligenceRecord} from "../lib/consultation-research";
import {importResearchBundle} from '../lib/consultation-research-import';
type Space={id:string,title:string};
type Saved={id:string,title:string,version:number,review_status:string};
const label:Record<keyof Intake,string>={
 mission:"What problem or opportunity brought you here?",organization:"Your organization or project",audience:"Who needs this, and who decides or pays?",stage:"What already exists (idea, prototype, MVP, service)?",alternatives:"What solutions are people using today?",traction:"What have you actually tested or measured?",resources:"Available team, budget and constraints",geography:"Target market or geography",desiredOutcome:"What would a successful result look like?"
};
const fields=Object.keys(label) as (keyof Intake)[];
const blank=Object.fromEntries(fields.map(k=>[k,""])) as Intake;
function declaredPerspectives(notes:string){
 return notes.split("\n").map(v=>v.trim()).filter(Boolean).slice(0,12).flatMap((line,i)=>{
  const split=line.indexOf("|");
  if(split<1)return [];
  const name=line.slice(0,split).trim().slice(0,120);
  const observation=line.slice(split+1).trim().slice(0,280);
  return name&&observation?[{id:"voice-"+(i+1),name,role:name,visible:[observation]}]:[];
 });
}
const tabs=["Consult","Investigate","Council review","Design & deliver"] as const;
const palettes={midnight:{ink:"#11283C",paper:"#F9F7F0",accent:"#C7AA75"},forest:{ink:"#143B34",paper:"#F7FAF5",accent:"#D6B980"},slate:{ink:"#263248",paper:"#F7F9FE",accent:"#7F9EC3"}} as const;
type Theme=keyof typeof palettes;
function downloadText(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:"text/markdown;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function SourceReferenceInput({value,onCommit}:{value:string[];onCommit:(ids:string[])=>void}){
 const [draft,setDraft]=useState(value.join(', '));
 useEffect(()=>setDraft(value.join(', ')),[value]);
 return <input maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={()=>onCommit(draft.split(',').map(id=>id.trim()).filter(Boolean))} placeholder="For example: S1, E2"/>;
}
/** Session titles are set at creation; the existing revision endpoint does not rename them. */
export function ConsultationProjectTitle({value,saved,onChange}:{value:string;saved:boolean;onChange:(value:string)=>void}){
 return <><label>Project title<input value={value} readOnly={saved} aria-describedby="consult-project-title-help" onChange={event=>{if(!saved)onChange(event.target.value)}} placeholder="Name this decision package"/></label><p id="consult-project-title-help">{saved?'This is the saved project title. Start a new consultation to choose a different title.':'Choose a title for this new consultation. The title becomes read-only after saving.'}</p></>;
}
function retainedSessionContent(intake:Intake,mode:"startup"|"general",pkg:ConsultationPackage,theme:Theme,stakeholderNotes:string,parallax:unknown,ecosystemContext:EngagementInput|null,reviewStatus:string,savedEcosystemRun:{id:string;version:number}|null=null){
 return {intake:{...intake,mode},slides:pkg.slides,artifacts:pkg.documents,research:{...pkg.intelligence,designTheme:theme,mode,stakeholderNotes,parallax,savedEcosystemRun,ecosystemContext:ecosystemContext?{...ecosystemContext,externalConsent:false}:null},reviewStatus};
}
export default function ConsultationStudio({privateReady=false}:{privateReady?:boolean}){
 const panoramaSession=useOptionalPanoramaSession();
 const [interactive,setInteractive]=useState(false);
 const [mode,setMode]=useState<"startup"|"general">("startup");
 const workflowPanelRef=useRef<HTMLDivElement|null>(null);
 const pendingTabNavigationRef=useRef(false);
 const [ecosystemContext,setEcosystemContext]=useState<EngagementInput|null>(null);
 const [savedEcosystemRun,setSavedEcosystemRun]=useState<{id:string;version:number}|null>(null);
 const [allowEcosystemCouncil,setAllowEcosystemCouncil]=useState(false);
 const [focusedArea,setFocusedArea]=useState<ConsultationFocusArea|null>(null);
 const [intake,setIntake]=useState<Intake>(blank),[intel,setIntel]=useState<IntelligenceBundle|null>(null),[pkg,setPkg]=useState<ConsultationPackage|null>(null);
 const [tab,setTab]=useState<(typeof tabs)[number]>("Consult"),[slideIndex,setSlideIndex]=useState(0),[theme,setTheme]=useState<Theme>("midnight");
 const [workspaceId,setWorkspaceId]=useState(""),[spaces,setSpaces]=useState<Space[]>([]),[sessions,setSessions]=useState<Saved[]>([]),[savedId,setSavedId]=useState(""),[version,setVersion]=useState(0),[title,setTitle]=useState("");
 const [allowResearch,setAllowResearch]=useState(false),[allowCouncil,setAllowCouncil]=useState(false),[allowParallaxShare,setAllowParallaxShare]=useState(false),[working,setWorking]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState("");
 const [councilReport,setCouncilReport]=useState<any>(null),[filter,setFilter]=useState("all"),[query,setQuery]=useState("");
 const [stakeholderNotes,setStakeholderNotes]=useState(""),[parallaxReport,setParallaxReport]=useState<any>(null);
 const rplConsentRef=useRef(false),stakeholderNotesRef=useRef(""),rplRequestRef=useRef<AbortController|null>(null);
 const reviewRevisionRef=useRef(0),councilRequestRef=useRef<AbortController|null>(null);
 const researchRevisionRef=useRef(0),researchRequestRef=useRef<AbortController|null>(null);
 const researchContextSignature=JSON.stringify([intake,mode]);
 const latestResearchContext=useRef(researchContextSignature);latestResearchContext.current=researchContextSignature;
 const latestResearchConsent=useRef(allowResearch);latestResearchConsent.current=allowResearch;
 const [review,setReview]=useState<"DRAFT"|"REVIEWED"|"APPROVED">("DRAFT");
 const [importJson,setImportJson]=useState("");
 const [savedContentKey,setSavedContentKey]=useState("");
 const [allowOwnedIntel,setAllowOwnedIntel]=useState(false),[ownedIntel,setOwnedIntel]=useState<any>(null);
 const ownedRequestRef=useRef<AbortController|null>(null),ownedRevisionRef=useRef(0);
 const [opportunity,setOpportunity]=useState<any>(null);
 const currentSaveContent=pkg?retainedSessionContent(intake,mode,pkg,theme,stakeholderNotes,parallaxReport,ecosystemContext,review,savedEcosystemRun):null;
 const contentKey=JSON.stringify(currentSaveContent);
 const unsavedConsultation=Boolean(savedId)&&savedContentKey!==contentKey;
 const current=useMemo(()=>pkg?.slides[slideIndex]||null,[pkg,slideIndex]);
 const count=pkg?.quality.sources||0;
 const filteredRecords=(intel?.records||[]).filter(r=>(filter==="all"||r.kind===filter)&&(!query||[r.title,r.summary,r.source].join(" ").toLowerCase().includes(query.toLowerCase())));
 const cancelResearch=()=>{researchRevisionRef.current++;const active=researchRequestRef.current;researchRequestRef.current=null;active?.abort();if(active){setWorking(false);setStatus('The earlier research response will no longer be applied. Review the current question before authorizing another search.');}};
 useEffect(()=>{cancelResearch();setAllowResearch(false);},[researchContextSignature]);
 useEffect(()=>()=>{researchRevisionRef.current++;researchRequestRef.current?.abort();},[]);
 useEffect(()=>{fetch("/api/workspaces").then(r=>r.ok?r.json():null).then(v=>{if(v?.workspaces?.length){setSpaces(v.workspaces);setWorkspaceId(v.workspaces[0].id)}}).catch(()=>{})},[]);
 useEffect(()=>{
  // Full-page anchor navigation is intentional: a link must work on touch,
  // keyboard, refresh, and without JavaScript for the URL itself.
  const selected=findConsultationFocus(new URLSearchParams(window.location.search).get("focus"));
  if(selected){setFocusedArea(selected);setMode("general");setTab("Consult");}
  setInteractive(true);
 },[]);
 useEffect(()=>{if(!workspaceId){setSessions([]);return}fetch("/api/consultation/sessions?workspaceId="+encodeURIComponent(workspaceId)).then(r=>r.ok?r.json():null).then(v=>setSessions(v?.sessions||[])).catch(()=>{})},[workspaceId]);
 // Scroll after React commits the new tab panel, not in a racing RAF.
 // iOS WebKit can otherwise render the correct content below the viewport.
 useLayoutEffect(()=>{
  if(!pendingTabNavigationRef.current)return;
  pendingTabNavigationRef.current=false;
  const panel=workflowPanelRef.current;
  if(!panel)return;
  panel.focus({preventScroll:true});
  panel.scrollIntoView({behavior:"instant",block:"start"});
 },[tab]);
 const goToTab=(next:(typeof tabs)[number])=>{
  setError("");
  pendingTabNavigationRef.current=true;
  if(tab===next){
   // An example may open a draft while already on the design tab.
   // Wait for updated content to commit, then reveal the same panel.
   requestAnimationFrame(()=>{
    pendingTabNavigationRef.current=false;
    const panel=workflowPanelRef.current;
    panel?.focus({preventScroll:true});
    panel?.scrollIntoView({behavior:"instant",block:"start"});
   });
  }else setTab(next);
 };
 const cancelOwned=()=>{const inFlight=Boolean(ownedRequestRef.current);ownedRevisionRef.current++;ownedRequestRef.current?.abort();ownedRequestRef.current=null;setOwnedIntel(null);setAllowOwnedIntel(false);if(inFlight)setWorking(false)};
 const update=(key:keyof Intake,value:string)=>{if(['mission','audience','geography'].includes(key)){setEcosystemContext(null);setAllowEcosystemCouncil(false);setCouncilReport(null);setReview('DRAFT');setStatus('The decision context changed. Earlier draft documents are preserved but need a refreshed source review.');}cancelResearch();cancelOwned();reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();setWorking(false);setIntake(old=>({...old,[key]:value}));};
 // A deliberate public-to-workbench handoff reuses the in-memory question.
 // Never replace a saved consultation or an in-progress draft implicitly.
 const firstContactQuestion=panoramaSession?.question??'';
 const preventionHandoff=isPreventionInquiry(firstContactQuestion)&&safetyRoute(firstContactQuestion)==='routine'&&firstContactQuestion!==intake.mission;
 const existingConsultation=Boolean(savedId||pkg||title||savedEcosystemRun||Object.values(intake).some(value=>value.trim()));
 const canBringPrevention=interactive&&!working&&!existingConsultation&&firstContactQuestion.length<=1200&&firstContactQuestion.trim().length>=8;
 const bringPrevention=()=>{if(!preventionHandoff||!canBringPrevention)return;update('mission',firstContactQuestion);setMode('general');goToTab('Consult');setStatus('Your question is ready. Review the geography and choose Show the capability plan. No specialist service has been contacted.');};
 const generate=(researchIntel:IntelligenceBundle|null=intel,report:any=councilReport)=>{const result=retainInquiryExampleBrief(buildPackage(sanitizeIntake(intake),mode,researchIntel,isReleasedCouncilDraft(report)?report:undefined),pkg);setPkg(result);setSlideIndex(0);setStatus("Draft consultation package built. Review the evidence gates and edit any slides or reports.");setError("");return result};
 const startExample=(question:string)=>{setEcosystemContext(null);setAllowEcosystemCouncil(false);cancelResearch();cancelOwned();
  // A local, substantive draft: the user sees an actual result immediately.
  // No remote research, model call, data transfer or private save is performed.
  reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();
  setWorking(false);
  const next=sanitizeIntake({...intake,mission:question});
  setIntake(next);setMode("general");setIntel(null);setCouncilReport(null);setParallaxReport(null);
  setSavedId("");setVersion(0);setReview("DRAFT");
  const draft=buildPackage(next,"general",null);
  setPkg(draft);setSlideIndex(0);setError("");
  setStatus("An editable preliminary package was generated from your selected question. This is a local draft, not externally researched or scientifically verified.");
  goToTab("Design & deliver");
 };
 const useOwnedIntelligence=async()=>{
  if(!privateReady){setError("Private intelligence integration is not released.");return}
  if(!allowOwnedIntel){setError("Separate approval is needed to query permitted company aggregate intelligence.");return}
  if(intake.mission.trim().length<8){setError("Write your question before consulting internal intelligence.");return}
  const revision=++ownedRevisionRef.current;ownedRequestRef.current?.abort();const controller=new AbortController();ownedRequestRef.current=controller;
  setWorking(true);setOwnedIntel(null);setError("");setStatus("Checking applicable owned intelligence with separate access controls…");
  try{
   const res=await fetch("/api/capability-fabric",{method:"POST",signal:controller.signal,headers:{"content-type":"application/json"},body:JSON.stringify({problem:intake.mission,mode:"invoke",externalConsent:true})});
   const data=await res.json().catch(()=>({}));if(controller.signal.aborted||revision!==ownedRevisionRef.current)return;
   if(!res.ok)throw Error(data.error||"Private intelligence unavailable");
   setOwnedIntel(data);
   // Treat company contributions as source-labeled draft annexes, never as
   // independently verified claims. Preserve existing researched sources.
   const receipts=Array.isArray(data.invocations)?data.invocations:[];
   const annex=receipts.map((r:any)=>[
     "Capability: "+String(r.id||"unknown"),
     "State: "+String(r.state||"UNKNOWN"),
     "Source: "+String(r.source||"unknown"),
     "Source date: "+String(r.sourceTimestamp||"NOT REPORTED"),
     "Evidence: "+String(r.evidenceClass||"NONE"),
     "Limitations: "+String(r.reason||"Not established"),
     "Returned bounded aggregate: "+JSON.stringify(r.value??null)
   ].join("\n")).join("\n\n---\n\n");
   setPkg(previous=>{
     const original=previous||buildPackage(sanitizeIntake(intake),mode,intel);
     return {...original,documents:[...original.documents.filter(d=>d.id!=="owned-intelligence"),
       {id:"owned-intelligence",title:"Permitted company intelligence — source and gap register",
        body:"UNVERIFIED EVIDENCE ANNEX. No user question or identity was transmitted to owned specialists. No external analysis was accepted as independently proven.\n\n"+(annex||"No specialist returned an accepted record."),
        validation:"DRAFT",note:"Review source methods, scope, dates and contradictions before treating any reported number as evidence."}]};
   });
   setStatus(data.successful+" company intelligence response(s), "+data.unavailable+" documented gaps. Review the source-and-gap annex in Design & deliver.");
  }catch(e){if(!controller.signal.aborted&&revision===ownedRevisionRef.current)setError(e instanceof Error?e.message:"Owned intelligence unavailable")}
  finally{if(ownedRequestRef.current===controller)ownedRequestRef.current=null;if(revision===ownedRevisionRef.current)setWorking(false)}
 };
 const investigate=async()=>{if(!allowResearch){setError("Give permission before sending this question to external research services.");return}if(intake.mission.trim().length<8){setError("Describe your problem first.");return}
 const revision=++researchRevisionRef.current,submittedContext=researchContextSignature;researchRequestRef.current?.abort();const controller=new AbortController();researchRequestRef.current=controller;
 setWorking(true);setError("");setStatus("Querying public scholarly and federal indexes…");
 try{const response=await fetch("/api/consultation/research",{method:"POST",signal:controller.signal,headers:{"content-type":"application/json"},body:JSON.stringify({intake,externalConsent:true})});const result=await response.json();
  if(controller.signal.aborted||revision!==researchRevisionRef.current||submittedContext!==latestResearchContext.current||!latestResearchConsent.current)return;
  if(!response.ok)throw Error(result.error||"Research unavailable");
  setIntel(result);generate(result,councilReport);setStatus(result.records.length+" source records collected. Eligibility, competitive fit and individual claims still require verification.");setTab("Investigate");
 }catch(e){if(!controller.signal.aborted&&revision===researchRevisionRef.current&&submittedContext===latestResearchContext.current&&latestResearchConsent.current)setError(e instanceof Error?e.message:"Research failed")}
 finally{if(researchRequestRef.current===controller)researchRequestRef.current=null;if(revision===researchRevisionRef.current&&submittedContext===latestResearchContext.current)setWorking(false)}};
 const importResearch=()=>{try{
  const {bundle:combined,importedCount}=importResearchBundle(importJson,intel);
  cancelResearch();setIntel(combined);generate(combined,councilReport);setStatus("Imported "+importedCount+" source lead(s) with unverified provenance. Review originals before making claims.");setError("");setImportJson("");
 }catch(e){setError(e instanceof Error?e.message:"Invalid research JSON")}};
 const verifyOpportunity=async(rec:IntelligenceRecord)=>{setError("");setOpportunity(null);const m=rec.url.match(/search-results-detail\/(\d+)/);if(!m){setError("This record does not have an official Grants.gov opportunity ID.");return}
 setWorking(true);try{const response=await fetch("/api/consultation/opportunity",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({opportunityId:Number(m[1])})});const j=await response.json();if(!response.ok)throw Error(j.error||"Official details unavailable");setOpportunity(j)}catch(e){setError(e instanceof Error?e.message:"Verification failed")}finally{setWorking(false)}};
 const debate=async()=>{if(ecosystemContext&&!allowEcosystemCouncil){setError('Approve public/aggregate source transfer to the council before continuing.');return}if(!allowCouncil){setError("Give separate permission before sending your question for external council analysis.");return}const revision=++reviewRevisionRef.current;councilRequestRef.current?.abort();const councilController=new AbortController();councilRequestRef.current=councilController;setWorking(true);setParallaxReport(null);setStatus("Conducting primary analysis, challenge and synthesis…");setError("");
 try{const q=consultationCouncilQuestion(intake,'Deep');
  const response=await fetch("/api/council",{method:"POST",signal:councilController.signal,headers:{"content-type":"application/json"},body:JSON.stringify({prompt:q,count:6,redCount:4,depth:"Deep",selectionMode:"auto",challengeEnabled:true,allowExternalResearch:true,...(ecosystemContext?{ecosystemEngagement:{...ecosystemContext,externalConsent:true},allowEcosystemEvidenceTransfer:allowEcosystemCouncil,...(savedEcosystemRun?{savedEcosystemRun}:{})}:{})})});
  const report=await response.json();if(councilController.signal.aborted || revision!==reviewRevisionRef.current)return;if(!response.ok)throw Error(report.error||"Council unavailable");
  setCouncilReport(report);const currentIntel=report.intelligence||intel;if(report.intelligence)setIntel(report.intelligence);setPkg(previous=>retainInquiryExampleBrief(retainCouncilDraft(previous&&previous.intake.mission===intake.mission?previous:null,sanitizeIntake(intake),mode,currentIntel,report),previous));setTab("Council review");
  setStatus(isReleasedCouncilDraft(report)?"Council review returned. Check the retention status below; source support and outcomes remain unverified.":"Council incomplete or withheld. Inspect the execution record; no completed review is claimed.");
  if(!isReleasedCouncilDraft(report))setError(report.error||report.notice||"Model inference incomplete");
  // One conversation; no separate tool navigation. Do not invent stakeholder testimony.
  const currentNotes=stakeholderNotesRef.current;
  const views=declaredPerspectives(currentNotes);
  if(isReleasedCouncilDraft(report) && views.length>=2 && rplConsentRef.current) {
   const controller=new AbortController();rplRequestRef.current=controller;
   try {
    if(!rplConsentRef.current || revision!==reviewRevisionRef.current || councilController.signal.aborted)throw Error("Consent or consultation changed");
    const p=await fetch("/api/consultation/parallax",{
     method:"POST",headers:{"content-type":"application/json"},signal:controller.signal,
     body:JSON.stringify({scenario:intake.mission,stakeholders:views,externalConsent:true}),
    });
    const j=await p.json().catch(()=>({}));
    if(!controller.signal.aborted && rplConsentRef.current && revision===reviewRevisionRef.current){
     if(p.ok && j.factState==="OPERATOR_DECLARED_UNVERIFIED")setParallaxReport(j);
     else setParallaxReport({notice:"The separate stakeholder comparison is unavailable; no comparison was inferred."});
    }
   }catch{if(!controller.signal.aborted && rplConsentRef.current && revision===reviewRevisionRef.current)setParallaxReport({notice:"The separate stakeholder comparison is unavailable; no comparison was inferred."})}
   finally{if(rplRequestRef.current===controller)rplRequestRef.current=null}
  }else if(currentNotes.trim() && views.length>=2 && !rplConsentRef.current){
   setParallaxReport({notice:"RPLICE perspective transfer was not authorized. Check the separate consent box to compare viewpoints."});
  }else if(currentNotes.trim() && views.length<2){
   setParallaxReport({notice:"Add at least two viewpoints in the format 'Role | What they see' to compare perspectives."});
  }
 }catch(e){if(!councilController.signal.aborted && revision===reviewRevisionRef.current)setError(e instanceof Error?e.message:"Council unavailable")}finally{if(councilRequestRef.current===councilController)councilRequestRef.current=null;if(revision===reviewRevisionRef.current)setWorking(false)}};
 const editSlide=(next:Partial<SlideSpec>)=>setPkg(p=>!p?null:{...p,slides:p.slides.map((s,i)=>i===slideIndex?{...s,...next}:s)});
 const editDoc=(id:string,body:string)=>setPkg(p=>!p?null:{...p,documents:p.documents.map(x=>x.id===id?{...x,body,validation:"DRAFT"}:x)});
 const save=async()=>{if(!pkg||!workspaceId){setError("Sign in and select a workspace to save this consultation.");return}setWorking(true);setError("");
 try{
  let id=savedId,ver=version;
  if(!id){const a=await fetch("/api/consultation/sessions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({workspaceId,intake,mode,title:title||intake.organization||"Consultation"})});const j=await a.json();if(!a.ok)throw Error(j.error||"Unable to create session");id=j.session.id;ver=j.session.version;setSavedId(id);setTitle(j.session.title)}
  const b=await fetch("/api/consultation/sessions",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id,version:ver,...currentSaveContent})});const result=await b.json();if(!b.ok)throw Error(result.error||"Save failed");
  setVersion(result.session.version);setSavedContentKey(contentKey);setStatus("Saved to your private workspace, revision "+result.session.version+".");await refreshSessions();
 }catch(e){setError(e instanceof Error?e.message:"Save unavailable")}finally{setWorking(false)}};
 const refreshSessions=async()=>{if(!workspaceId)return;const r=await fetch("/api/consultation/sessions?workspaceId="+encodeURIComponent(workspaceId));if(r.ok)setSessions((await r.json()).sessions||[])};
 const load=async(id:string)=>{cancelResearch();cancelOwned();reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();rplConsentRef.current=false;setAllowCouncil(false);setAllowResearch(false);setAllowParallaxShare(false);setWorking(true);setError("");try{const response=await fetch("/api/consultation/sessions?id="+encodeURIComponent(id));const data=await response.json();if(!response.ok)throw Error(data.error||"Consultation unavailable");const s=data.session;
  const restored=s.intake||{},m=restored.mode==="general"?"general":"startup";const i=sanitizeIntake(restored);
  setIntake(i);setMode(m);setEcosystemContext(resumeEngagement(s.research?.ecosystemContext,i.mission));setSavedEcosystemRun(s.research?.savedEcosystemRun&&typeof s.research.savedEcosystemRun.id==='string'&&Number.isSafeInteger(s.research.savedEcosystemRun.version)?s.research.savedEcosystemRun:null);setAllowEcosystemCouncil(false);setIntel(s.research?.records?s.research:null);setCouncilReport(null);stakeholderNotesRef.current=typeof s.research?.stakeholderNotes==="string"?s.research.stakeholderNotes:"";setStakeholderNotes(stakeholderNotesRef.current);setParallaxReport(s.research?.parallax||null);const p=buildPackage(i,m,s.research?.records?s.research:null);
  if(Array.isArray(s.slides)&&s.slides.length===12)p.slides=s.slides;
  if(Array.isArray(s.artifacts)&&s.artifacts.length)p.documents=s.artifacts;
  const loadedTheme=(["midnight","forest","slate"].includes(s.research?.designTheme)?s.research.designTheme:"midnight") as Theme;
  setSavedContentKey(JSON.stringify(retainedSessionContent(i,m,p,loadedTheme,stakeholderNotesRef.current,s.research?.parallax||null,resumeEngagement(s.research?.ecosystemContext,i.mission),s.review_status,s.research?.savedEcosystemRun||null)));
  setPkg(p);setSavedId(id);setVersion(s.version);setTitle(s.title);setReview(s.review_status);setTheme((["midnight","forest","slate"].includes(s.research?.designTheme)?s.research.designTheme:"midnight") as Theme);setTab("Design & deliver");setStatus("Loaded saved consultation. Review changes before exporting.");
 }catch(e){setError(e instanceof Error?e.message:"Unable to load saved consultation")}finally{setWorking(false)}};
 const exportMarkdown=()=>{if(!pkg)return;setError('');try{downloadText(renderPackageMarkdown(pkg),'DIS-Consultation-Package.md');setStatus('Draft downloaded with its original source register. Claims still require review.')}catch(e){setError(e instanceof Error?e.message:'Export failed')}};
 const exportOffice=async(format:"pptx"|"docx")=>{if(!pkg)return;setWorking(true);setError("");setStatus("Creating editable "+format.toUpperCase()+" document…");
 try{const response=await fetch("/api/consultation/export",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({format,intake,mode,slides:pkg.slides,intelligence:pkg.intelligence,theme,artifacts:format==="docx"?pkg.documents:undefined,ownedIntelAnnex:format==="docx"?(pkg.documents.find(d=>d.id==="owned-intelligence")?.body||null):null})});
  if(!response.ok){const j=await response.json().catch(()=>({}));throw Error(j.error||"Export unavailable")}
  const blob=await response.blob(),url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=format==="pptx"?"Dynamic-Intelligence-Pitch.pptx":"Dynamic-Intelligence-Consultation.docx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus("Editable file generated. Review citations and all factual claims before circulation.");
 }catch(e){setError(e instanceof Error?e.message:"Export failed")}finally{setWorking(false)}};
 const reset=()=>{setEcosystemContext(null);setAllowEcosystemCouncil(false);cancelResearch();cancelOwned();setFocusedArea(null);if(window.location.search.includes("focus=")){window.history.replaceState(null,"",window.location.pathname+"#consult")}reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();setWorking(false);setIntake(blank);setPkg(null);setIntel(null);setSavedId("");setVersion(0);setCouncilReport(null);stakeholderNotesRef.current="";rplConsentRef.current=false;rplRequestRef.current?.abort();setStakeholderNotes("");setParallaxReport(null);setAllowCouncil(false);setAllowResearch(false);setAllowParallaxShare(false);setReview("DRAFT");setStatus("New consultation started.");setTab("Consult")};
 const useInvestigationBrief=(example:InquiryExample)=>{
  if(intake.mission.trim()&&!confirm('Start a new local investigation from this example? Save or download your current work first if you want to retain it.'))return;
  const next=inquiryExampleConsultation(example);reset();setIntake(next.intake);setMode('general');setIntel(next.intelligence);setPkg(next.pkg);setTitle(example.title);setSlideIndex(0);
  setStatus('Investigation brief prepared with published source reports, counterevidence and limitations. No live search or local study has run. You can edit the question, review sources and plan the next investigation.');goToTab('Design & deliver');
 };
 return <section id="consult" className="lab-section consult-studio"><div className="section-heading"><span className="eyebrow">YOUR DECISION-TO-DELIVERY STUDIO</span><h2>Walk in with a question. Leave with an actionable package.</h2><p>Explore customers, science, funding and competing approaches, convene a challenge council, design a pitch, and keep editable deliverables in your private knowledge workspace.</p></div>
 {!interactive&&<p role="status">Loading consultation editor…</p>}
 <fieldset className="lab-card" aria-label="Consultation editor" disabled={!interactive} aria-busy={!interactive} style={{border:0,margin:0,minWidth:0}}>
 <div className="selection-mode" aria-label="Consultation type"><button type="button" aria-pressed={mode==="startup"} onClick={()=>setMode("startup")}>Founder & MVP</button><button type="button" aria-pressed={mode==="general"} onClick={()=>setMode("general")}>Any question or organization</button><button type="button" onClick={reset}>New consultation</button></div>
 <p className="consult-mode-help" role="status">{mode==="startup"?"Founder & MVP: evaluate the idea, customer and evidence before launch.":"Any question or organization: investigate the problem, compare alternatives and evaluate outcomes."}</p>
 {preventionHandoff&&<section className="consult-focus-intro" aria-label="Continue your prevention question"><h3>Continue your question without starting over</h3><p>Bring the question you entered into this investigation. Review it before requesting an evidence plan from Panorama. This does not send the question to any specialist or fetch external data.</p>{firstContactQuestion.length>1200?<p role="status">The investigation editor accepts 1,200 characters. Shorten your question first; it has not been truncated.</p>:existingConsultation?<p role="status">Your current consultation is protected. Finish or save it before starting a new consultation.</p>:null}<button type="button" disabled={!canBringPrevention} onClick={bringPrevention}>Use my prevention question</button></section>}
 <div className="consult-tabs" role="tablist" aria-label="Consultation workflow">{tabs.map((x,i)=><button key={x} role="tab" type="button" aria-controls="consult-workflow-panel" aria-selected={tab===x} onClick={()=>goToTab(x)}>{i+1}. {x}</button>)}</div>
 <div id="consult-workflow-panel" ref={workflowPanelRef} role="tabpanel" aria-label={tab+" workflow"} tabIndex={-1}>
 {tab==="Consult"&&<div className="consult-panel">
 {focusedArea&&<div className="consult-focus-intro" role="region" aria-label={"Selected focus: "+focusedArea.title}>
 <div className="consult-focus-heading"><span className="consult-focus-label">YOUR CHOSEN STARTING POINT</span><a href="#possibilities">Change area</a></div>
 <h3>{focusedArea.title}</h3><p>{focusedArea.guidance}</p>
 <p className="consult-example-label"><strong>Use your own question, or start with an example:</strong></p>
 <div className="consult-examples">{focusedArea.examples.map(example=><button key={example} type="button" onClick={()=>startExample(example)} aria-label={"Explore example: "+example}>{example} <span aria-hidden="true">→</span></button>)}</div>
 <small>Choosing an example builds an editable, evidence-labeled local consultation draft immediately. No external research, model call, sharing or submission occurs until separately authorized.</small>
 </div>}
 <details className="research-import"><summary>Follow a household and choose a stakeholder question</summary><CouncilStakeholderGuide currentQuestion={intake.mission} disabled={working} onUseQuestion={question=>{update("mission",question);setMode("general");setAllowCouncil(false);setAllowResearch(false);rplConsentRef.current=false;setAllowParallaxShare(false);setParallaxReport(null);setStatus("Fictional question selected. Your other notes and earlier drafts remain; review their fit before research or Council analysis. No new package or external request was created.");requestAnimationFrame(()=>{const field=document.getElementById("ci-mission");field?.focus();field?.scrollIntoView({behavior:"instant",block:"center"});});}}/></details>
 <details className="research-import"><summary>Start with published evidence and an example investigation</summary><InquiryExamplesPanel onUseQuestion={question=>{if(intake.mission.trim()&&!confirm('Replace the current question with this example? Save or download the current draft first if needed.'))return;startExample(question);}} onUseBrief={useInvestigationBrief}/></details>
 <h3>Tell us what you know</h3><p>Only the problem is required. The rest can be discovered, challenged or added later.</p><div className="consult-fields">{fields.map((k,i)=><label key={k} htmlFor={"ci-"+k}><strong id={"ci-label-"+k}>{label[k]}</strong><textarea id={"ci-"+k} aria-labelledby={"ci-label-"+k} rows={i===0?3:2} maxLength={1200} placeholder={i?"Optional—DIS will flag anything unknown":"Describe the outcome you want to change"} value={intake[k]} onChange={e=>update(k,e.target.value)}/></label>)}</div><EcosystemEngagementPanel key={(savedId||"new")+intake.mission} initialContext={ecosystemContext} privateReady={privateReady} problem={intake.mission} audience={intake.audience} onResult={(next,intelligence,context,saved)=>{cancelResearch();setEcosystemContext(context);setSavedEcosystemRun(saved||null);setAllowEcosystemCouncil(false);setIntake(old=>({...old,geography:engagementGeography(context)}));setIntel(intelligence);setPkg(previous=>retainInquiryExampleBrief({...next,intake:sanitizeIntake({...intake,geography:engagementGeography(context)})},previous));setMode("general");setCouncilReport(null);setReview("DRAFT");setSlideIndex(0);setStatus("Specialist evidence and its scope are saved. Council review uses this retained source record and shows any evidence omitted by the review capacity.");}}/>
 <UnknownsRadar intake={intake} bundle={intel} onResearch={()=>goToTab("Investigate")}/><button type="button" className="primary-cta" disabled={working||intake.mission.trim().length<8} onClick={()=>{generate();goToTab("Design & deliver")}}>Build my first draft →</button></div>}
 {tab==="Investigate"&&<div className="consult-panel"><h3>Research the landscape</h3><p>Discover open government opportunities, historical awards, scientific research, regulations and market leads. Every returned record retains its source and retrieval date.</p><p className="truth-note"><strong>From evidence to intervention:</strong> <a href="/research-program">Open the DIS Research-to-Implementation Studio</a> to examine population strata, site-specific measurements, competing contributors, intervention logic, evaluation, and source gaps. The Jackson, Mississippi case includes dated official Hinds County data with boundaries made explicit.</p><label className="privacy-consent"><input type="checkbox" checked={allowResearch} onChange={e=>{if(!e.target.checked)cancelResearch();setAllowResearch(e.target.checked)}}/> I consent to sending this consultation question to external public research and AI services. The configured provider and current transfer controls apply; do not include confidential, personal or protected information.</label>{!privateReady&&<p role="status" className="truth-note">External research and saving require a released, authenticated DIS workspace. You can still build and download a local Markdown draft without signing in.</p>}<button type="button" className="primary-cta" disabled={working||!privateReady} onClick={investigate}>{working?"Investigating…":"Search live public records"}</button>
 {privateReady&&<div className="owned-intel-panel" aria-label="Company intelligence enrichment"><h4>Use relevant company intelligence</h4><p>DIS selects appropriate internal expertise for your question. Existing systems remain separate. It only requests approved aggregate information and does not transfer your question or identity to them.</p><label className="privacy-consent"><input type="checkbox" checked={allowOwnedIntel} onChange={e=>{if(!e.target.checked)cancelOwned();else setAllowOwnedIntel(true)}}/> I authorize DIS to query approved read-only aggregate intelligence from relevant company systems. Do not enter sensitive health, military, financial or client records here.</label><button type="button" disabled={working||!privateReady||!allowOwnedIntel||intake.mission.trim().length<8} onClick={useOwnedIntelligence}>Check permitted intelligence</button>{!privateReady&&<p role="status" className="truth-note">This protected integration is not publicly available until identity and partner credentials pass acceptance. No live consultation is claimed.</p>}{ownedIntel&&<div role="status" className="truth-note"><strong>{ownedIntel.successful} evidence response(s); {ownedIntel.unavailable} unavailable or unverified.</strong><ul>{(ownedIntel.invocations||[]).map((x:any)=><li key={x.id}>{x.id}: {x.state}. {x.reason}{x.value&&<details><summary>Inspect received aggregate and provenance</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify({source:x.source,date:x.sourceTimestamp,coverage:x.value},null,2)}</pre></details>}</li>)}</ul><p>Partner-reported values are not independently verified findings or proof of impact.</p></div>}</div>}
 <p><a href="/planning?view=connections">Continue a BetterScience investigation in organization planning</a>. Import its complete selected inquiry, review it privately, then choose what to share.</p>
 <details className="research-import"><summary>Bring research from ChatGPT, SciSpace, Sider Scholar, or another source</summary><p>Paste JSON containing a <code>records</code> array. Each record needs <code>title</code> and an HTTPS <code>url</code>; optional fields are <code>source</code>, <code>kind</code>, and <code>summary</code>. Imported facts stay unverified until original-source checks.</p><textarea rows={5} value={importJson} onChange={e=>setImportJson(e.target.value)} placeholder='{"records":[{"title":"Example study","url":"https://doi.org/10.1234/example","source":"Scholarly index","kind":"SCHOLARLY"}]}'/><button type="button" onClick={importResearch} disabled={!importJson.trim()}>Import into evidence review</button></details>{intel&&<><p className="truth-note">{intel.records.length} records · {intel.retrievedAt}. Official records still require eligibility and claim verification.</p><div className="research-filters"><label>Source type <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All records</option>{[...new Set(intel.records.map(r=>r.kind))].map(k=><option key={k}>{k}</option>)}</select></label><label>Find in results <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search titles and descriptions"/></label></div>
 <div className="research-results">{filteredRecords.map(r=><article key={r.id}><span>{r.kind.replaceAll("_"," ")} · {r.sourceStatus}</span><h4><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a></h4><p>{r.summary}</p><small>{r.source} · {r.retrievedAt}</small>{r.kind==="OPEN_GRANT"&&r.source==="Grants.gov"&&<p><button type="button" disabled={working} onClick={()=>verifyOpportunity(r)}>Inspect official eligibility and synopsis</button></p>}</article>)}</div>{opportunity&&<section className="consult-opportunity"><h4>Official opportunity detail — {opportunity.title}</h4><p>{opportunity.agency} · {opportunity.number}</p><p>{opportunity.description}</p><p><strong>Eligible applicant categories:</strong> {opportunity.eligibleTypes?.join("; ")||"Not specified in returned synopsis"}</p><p><strong>Posting:</strong> {opportunity.posted||"Unknown"} · <strong>Closing description:</strong> {opportunity.closingDescription||"Review official notice"}</p><p>{opportunity.note}</p><a href={opportunity.url} target="_blank" rel="noopener noreferrer">Verify and review full instructions on Grants.gov</a></section>}
 {intel.errors.length>0&&<details><summary>Sources not available ({intel.errors.length})</summary><ul>{intel.errors.map((e,i)=><li key={i}>{e}</li>)}</ul></details>}
 <p>{intel.researchStandard}</p></>}
 </div>}
 {tab==="Council review"&&<div className="consult-panel"><h3>Challenge the ideas, not just the presentation</h3><p>The multi-model Council uses distinct configured models for two analyses and a separate challenge, then proposes a synthesis and next steps. If configuration or a required stage fails, the review stays incomplete. The execution record identifies returned models; different models can still share errors.</p><label className="privacy-consent"><input type="checkbox" checked={allowCouncil} onChange={e=>{if(!e.target.checked){reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();setWorking(false)}setAllowCouncil(e.target.checked)}}/> I authorize external AI and scholarly discovery services (including OpenAlex) to process this consultation question for Council review. This does not authorize the separate Investigate search or sending stakeholder statements to RPLICE. Do not include confidential or protected information; providers may retain prompts as explained in their policies.</label>{ecosystemContext&&<label className="privacy-consent"><input type="checkbox" checked={allowEcosystemCouncil} onChange={e=>{setAllowEcosystemCouncil(e.target.checked);if(!e.target.checked){reviewRevisionRef.current++;councilRequestRef.current?.abort();setWorking(false)}}}/> I authorize the selected public/aggregate evidence to be supplied to the council model providers. Saved evidence retains its original retrieval dates; newly retrieved evidence is identified separately. DIS will show the exact source snapshot used. No individual health, client or restricted operational records are requested.</label>}<details className="research-import"><summary>What are different stakeholders seeing? (optional)</summary><p>One perspective per line: Role | What this person or group reports. These are your statements, not verified interviews. DIS will compare perspectives automatically during council review when at least two are entered.</p><textarea rows={4} maxLength={4000} value={stakeholderNotes} placeholder={"Program participant | I cannot reach the clinic without a car\\nClinic manager | Our appointment slots are full"} aria-label="Stakeholder observations" onChange={e=>{reviewRevisionRef.current++;councilRequestRef.current?.abort();rplRequestRef.current?.abort();stakeholderNotesRef.current=e.target.value;setStakeholderNotes(e.target.value);setParallaxReport(null);setWorking(false)}}/></details><label className="privacy-consent"><input type="checkbox" checked={allowParallaxShare} onChange={e=>{rplConsentRef.current=e.target.checked;if(!e.target.checked)rplRequestRef.current?.abort();setAllowParallaxShare(e.target.checked);setParallaxReport(null)}}/> I separately authorize sending the stakeholder viewpoints above and this consultation question to RPLICE (BetterScienceLab.com) solely for a preliminary Parallax comparison. This is not verified testimony. Leave unchecked to keep stakeholder observations within DIS.</label>{!privateReady&&<p role="status" className="truth-note">Live council analysis is not yet available for public use. No simulated discussion will be presented as a completed council run.</p>}<button type="button" className="primary-cta" disabled={working||!privateReady||intake.mission.length<8||Boolean(ecosystemContext&&!allowEcosystemCouncil)} onClick={debate}>{working?"Debating…":"Run multi-model Council review"}</button><p><a href="#council">Customize the wider council first</a></p>
 {parallaxReport?.result?.displacement&&<div className="consult-council"><h4>Stakeholder perspective check</h4><p>{parallaxReport.assurance}</p><ul>{parallaxReport.result.displacement.map((p:any,i:number)=><li key={i}><strong>{p.aName} and {p.bName}</strong>: {p.band==="undefined"?"not enough comparable statements":p.band+" difference in wording"} (lexical measure only)</li>)}</ul><p>Structural power and practical decision authority still require direct stakeholder confirmation.</p></div>}
 {parallaxReport?.notice&&<p role="status" className="truth-note">{parallaxReport.notice}</p>}
 <details className="research-import" data-testid="dis-inquiry-workflow"><summary>Investigate the measurement, root-cause alternatives, and scientific method — local-only DIS Inquiry</summary>
 <InquiryMethodStudio key={intake.mission} initialQuestion={intake.mission} initialOutcome={intake.desiredOutcome} initialContext={intake.stage}/>
 </details>
 <CouncilExecutionSummary report={councilReport}/>{pkg?.quality.knownGaps.filter(gap=>gap.startsWith("The latest Council review was not retained")).map(gap=><p role="alert" className="error" key={gap}>{gap}</p>)}{!councilReport&&pkg?.documents.some(document=>document.id==="ecosystem-council-review")&&<p className="truth-note">A retained Council review is available in <button type="button" onClick={()=>goToTab("Design & deliver")}>Design & deliver</button>. It is an editable saved draft, not a new execution or a verified outcome.</p>}<CouncilReadiness assurance={councilReport?.engagementAssurance}/>{councilReport&&<div className="consult-council"><strong>State: {councilReport.state}</strong><p>{councilReport.limitations||councilReport.error}</p>{councilReport.deliberation&&<><h4>Synthesis</h4><pre>{councilReport.deliberation.synthesis}</pre><details><summary>Primary analyses and red-team dissent</summary><pre>{councilReport.deliberation.primaryA}</pre><pre>{councilReport.deliberation.primaryB}</pre><pre>{councilReport.deliberation.challenge}</pre></details></>}</div>}</div>}
 {tab==="Design & deliver"&&<div className="consult-panel"><h3>Design studio and finished draft package</h3>{!pkg?<p>Start a consultation or run research to create your first deliverable package.</p>:<>
 <div className="consult-quality"><strong>{pkg.quality.grade}</strong><span>Source leads: {count}</span><span>Active grant candidates: {pkg.quality.activeOpportunityCandidates}</span><span>Historical awards: {pkg.quality.historicalAwards}</span></div>
 <div className="design-choices"><span>Visual identity</span>{(Object.keys(palettes) as Theme[]).map(k=><button type="button" key={k} aria-pressed={theme===k} onClick={()=>setTheme(k)}>{k}</button>)}</div>
 <div className="design-editor">
 <div className="slide-list" aria-label="Pitch slides">{pkg.slides.map((s,i)=><button type="button" key={s.id} aria-current={i===slideIndex?"step":undefined} onClick={()=>setSlideIndex(i)}>{s.id} · {s.title}</button>)}</div>
 <div>{current&&<><div className="slide-preview" style={{background:palettes[theme].ink,color:palettes[theme].paper,borderLeft:"7px solid "+palettes[theme].accent}}><div className="slide-meta" style={{color:palettes[theme].accent}}>DYNAMIC INTELLIGENCE · {current.kicker.toUpperCase()}</div><h3>{current.title}</h3><ul>{current.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul><span>Working draft · Slide {current.id} of 12</span></div>
 <label>Slide headline<input maxLength={180} value={current.title} onChange={e=>editSlide({title:e.target.value})}/></label><label>Section name<input maxLength={140} value={current.kicker} onChange={e=>editSlide({kicker:e.target.value})}/></label><label>Talking points (one per line)<textarea rows={6} value={current.bullets.join("\n")} onChange={e=>editSlide({bullets:e.target.value.split("\n").slice(0,6).map(x=>x.slice(0,500))})}/></label><label>Speaker notes<textarea rows={4} maxLength={2000} value={current.notes} onChange={e=>editSlide({notes:e.target.value})}/></label><label>Source references for this slide<SourceReferenceInput key={current.id} value={current.sourceIds} onCommit={sourceIds=>editSlide({sourceIds})}/></label><p>These slides keep the source register used to create this draft. New council findings have their own register in the review document. Check each claim against its original source before changing a reference; your edited text is preserved.</p><details><summary>Sources available for this draft</summary>{pkg.intelligence?.records.length?<ul>{pkg.intelligence.records.map(record=><li key={record.id}><strong>{record.id}</strong> — {record.title} <a href={record.url} target="_blank" rel="noopener noreferrer">Open source</a></li>)}</ul>:<p>No source records are attached. The draft is not source-verified.</p>}</details></>}
 </div></div>
 <h4>Reports and editable documents</h4><div className="consult-docs">{pkg.documents.map(d=><details key={d.id}><summary>{d.title} · {d.validation}</summary><label>Edit document<textarea rows={9} value={d.body} onChange={e=>editDoc(d.id,e.target.value)}/></label><p>{d.note}</p></details>)}</div>
 <details><summary>Unresolved evidence and acceptance gates ({pkg.quality.knownGaps.length})</summary><ul>{pkg.quality.knownGaps.map(x=><li key={x}>{x}</li>)}</ul></details>
 <div className="consult-actions">{!privateReady&&<p className="consult-export-notice" role="status">Public draft mode: download Markdown now. Office exports and private saving require verified authentication.</p>}<button type="button" disabled={working||!privateReady} onClick={()=>exportOffice("pptx")}>Export editable PowerPoint</button><button type="button" disabled={working||!privateReady} onClick={()=>exportOffice("docx")}>Export Word report</button><button type="button" onClick={exportMarkdown}>Export Markdown</button></div>
 <ImplementationAssessmentPanel privateReady={privateReady} onRetain={body=>{setPkg(previous=>previous?{...previous,documents:[...previous.documents.filter(d=>d.id!=='implementation-checklist'),{id:'implementation-checklist',title:'Implementation checklist and review priority',body,validation:'DRAFT',note:'Self-reported completion and deterministic advisory calculation; no checkpoint or approval is created.'}]}:previous);setReview('DRAFT')}}/>
 <div className="consult-save"><h4>Retain the consultation</h4><p>Save or resume a versioned consultation in your own DIS workspace. Saving never authorizes sending or implementation.</p><label>Workspace<select value={workspaceId} onChange={e=>{setWorkspaceId(e.target.value);setSavedId("");setVersion(0)}}><option value="">Sign in to select workspace</option>{spaces.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><ConsultationProjectTitle value={title} saved={Boolean(savedId)} onChange={setTitle}/><label>Review state<select value={review} onChange={e=>setReview(e.target.value as typeof review)}><option>DRAFT</option><option>REVIEWED</option><option>APPROVED</option></select></label><button type="button" disabled={working||!privateReady||!workspaceId} onClick={save}>Save revision to my workspace</button>{savedId&&<><small>Saved ID: {savedId} · version {version}</small></>}</div>{savedId&&<KnowledgeMap sessionId={savedId}/>}{savedId&&version>0&&<>{unsavedConsultation&&<p role="status" className="truth-note">Save the current changes before copying this consultation into organization planning. The handoff uses an exact saved version.</p>}<SavedSourcePlanningHandoff kind="consultation" sourceId={savedId} sourceVersion={version} sourceTitle={title} disabled={working||!privateReady||unsavedConsultation}/></>}
 </>}</div>}
 </div>
 <div className="consult-session-bar"><span>Resume a previous consultation:</span><select value={savedId} onChange={e=>{if(e.target.value)void load(e.target.value)}}><option value="">Choose saved project</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.title} · v{s.version}</option>)}</select><a href="/workspace">Manage my workspaces</a></div>
 {status&&<p role="status" className="consult-status">{status}</p>}{error&&<p role="alert" className="error">{error}</p>}
 </fieldset></section>;
}
