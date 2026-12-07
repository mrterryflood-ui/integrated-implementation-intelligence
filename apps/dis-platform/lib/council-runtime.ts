import {withOperatingContract} from './operating-contract';
import {conversationContext,sanitizeConversation,type ConversationTurn} from './conversation-context';
import {reviewAnswer} from './answer-quality';
import {COLLABORATION_RULES} from './collaboration-policy';
import {reconstructEvidence,evidenceContext,inspectCompletion} from './evidence-integrity';
import {preflightApprovedModel,requestApprovedInference,ApprovedInferenceError} from './approved-inference';
import {canonicalCouncilModel,councilExecutionPlan,COUNCIL_STAGES,type CouncilStage} from './council-model-policy';
import {publicInquiryCapacity} from './public-inquiry';
import {NetworkBudget} from './ecosystem/transport';
import {selectCouncil} from "./council";
import type {CouncilMember} from "./council";
type Source=import('./evidence-integrity').EvidenceSource;
export function reconstruct(index:Record<string,number[]>|null):string|null{return reconstructEvidence(index).text;}
export async function research(query:string,fetcher=fetch,options:{limit?:number}={}):Promise<{sources:Source[],status:string,error?:string}>{
 const limit=Number.isFinite(options.limit)?Math.max(1,Math.min(24,Math.floor(options.limit!))):6;
 const since=new Date();since.setUTCFullYear(since.getUTCFullYear()-6);
 const url="https://api.openalex.org/works?filter=from_publication_date:"+since.toISOString().slice(0,10)+",to_publication_date:"+new Date().toISOString().slice(0,10)+"&search="+encodeURIComponent(query.slice(0,230))+"&per-page="+limit+"&select=id,title,doi,publication_year,abstract_inverted_index";
 try{
  const response=await new NetworkBudget(1,6500,2097152,fetcher).request(url,{headers:{Accept:"application/json"}},"https://api.openalex.org");
  if(response.status<200||response.status>=300)return {sources:[],status:"UNAVAILABLE",error:"Research provider HTTP "+response.status};
  const body=response.data as {results?:unknown}|null;
  if(!body||typeof body!=="object"||Array.isArray(body)||!Array.isArray(body.results))return {sources:[],status:"UNAVAILABLE",error:"Research provider returned an invalid result schema"};
  const raw=body.results.slice(0,limit);
  if(raw.some(x=>!x||typeof x!=="object"||Array.isArray(x)||typeof x.title!=="string"||typeof x.id!=="string"))return {sources:[],status:"UNAVAILABLE",error:"Research provider returned an invalid source record"};
  const retrievedAt=new Date().toISOString();
  const sources:Source[]=raw.map((x:Record<string,unknown>,i:number)=>{
   const abstract=reconstructEvidence(x.abstract_inverted_index as Record<string,number[]>|null);
   return {id:"S"+(i+1),title:String(x.title),doi:typeof x.doi==="string"?x.doi:null,url:typeof x.doi==="string"?x.doi:String(x.id),year:typeof x.publication_year==="number"&&Number.isInteger(x.publication_year)?x.publication_year:null,abstract:abstract.text,abstractTruncated:abstract.truncated,
    evidenceKind:'SCHOLARLY_ABSTRACT',source:'OpenAlex scholarly discovery',retrievedAt,receiptHash:response.sha256};
  });
  return {sources,status:sources.length?"ABSTRACT_AND_METADATA":"NO_RESULTS"};
 }catch(e){return {sources:[],status:"UNAVAILABLE",error:"Source lookup unavailable"}}
}
const instructions="You are an analysis role in DIS, a multidisciplinary research and implementation platform. The named thinkers are conceptual lenses derived from documented work; do not imitate their speech, invent quotes, or claim their participation. Treat retrieved source metadata and abstracts as limited evidence only. Cite scholarly abstracts as [S1] and labeled platform excerpts as [E1] only when the supplied text supports the precise claim. Otherwise explicitly call the assertion a hypothesis or unknown. Deliberately ask what is missing; consider stakeholders, ethics, feasible action, decision rights, falsification and sustainable outcomes. Never claim an action or test was executed if it was not.";
function sourceContext(sources:Source[]){return evidenceContext(sources)}
function model(){return process.env.AI_GATEWAY_MODEL||""}
export type CouncilInferenceResult={ok:boolean,text:string,error?:string,model?:string,fallbackUsed?:boolean,transport?:string,recipient?:string,endpoint?:string,modelOwner?:string,modelVerified?:boolean,unavailableReason?:string,responseId?:string,cost?:Awaited<ReturnType<typeof requestApprovedInference>>['cost']};
export async function infer(system:string,prompt:string,modelOverride?:string,fetcher=fetch,maxOutputTokens=2400):Promise<CouncilInferenceResult>{
 const eligibility=await preflightApprovedModel(process.env,modelOverride??model(),fetcher);
 if(!eligibility.ok)return {ok:false,text:"",error:"The explicitly configured model is unavailable ("+eligibility.reason+").",unavailableReason:eligibility.reason,fallbackUsed:false};
 try{
  const response=await requestApprovedInference(eligibility,[{role:'system',content:instructions+'\n'+withOperatingContract(system)+'\n'+COLLABORATION_RULES},{role:'user',content:prompt}],maxOutputTokens,fetcher,{dataCollection:'deny'});
  return {...inspectCompletion(response.data),model:response.modelIdentity,modelOwner:response.modelOwner,modelVerified:true,transport:response.transport,recipient:response.recipient,endpoint:response.endpoint,responseId:response.responseId,cost:response.cost,fallbackUsed:false};
 }catch(error){return {ok:false,text:"",error:error instanceof ApprovedInferenceError?error.message:"The selected provider could not complete this request.",unavailableReason:error instanceof ApprovedInferenceError?error.code:"RESPONSE_UNCONFIRMED",transport:"openrouter",fallbackUsed:false};}
}
export function citationAudit(text:string,sources:Source[]){
 const cited=[...new Set((text.match(/\[[SE]\d+\]/g)||[]).map(x=>x.slice(1,-1)))];
 const unknown=cited.filter(id=>!sources.some(s=>s.id===id));
 return {citedIds:cited,unknownIds:unknown,checked:"IDENTIFIER_EXISTENCE_ONLY",claimSupport:"NOT INDEPENDENTLY VERIFIED"};
}
export function parseActionPlan(raw:string){
 try{
  const cleaned=raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"");
  const a=JSON.parse(cleaned) as Record<string,unknown>;
  if(!a||!Array.isArray(a.tasks)||!Array.isArray(a.metrics))return null;
  const tasks=a.tasks.slice(0,6).filter((t:unknown)=>t&&typeof t==="object"&&typeof (t as {title?:unknown}).title==="string"&&typeof (t as {success?:unknown}).success==="string").map((t:{title:string,why?:string,success:string})=>({title:t.title.slice(0,180),why:String(t.why||"Verify applicability before implementation").slice(0,350),success:t.success.slice(0,350)}));
  const metrics=a.metrics.slice(0,5).filter((m:unknown)=>m&&typeof m==="object"&&typeof (m as {label?:unknown}).label==="string").map((m:{label:string,baseline?:string,target?:string,unit?:string})=>({label:m.label.slice(0,150),baseline:String(m.baseline||"Not measured").slice(0,90),target:String(m.target||"To be agreed").slice(0,90),unit:String(m.unit||"Defined by user").slice(0,60)}));
  return tasks.length>=2&&metrics.length>=1?{tasks,metrics,status:"MODEL_PROPOSED_UNVERIFIED"}:null;
 }catch{return null}
}
export type CouncilCallStatus = {
 stage:CouncilStage;status:'NOT_RUN'|'COMPLETED'|'FAILED';ok:boolean;
 configuredModel:string;model:string|null;modelVerified:boolean;fallbackUsed:boolean;
 responseId:string|null;cost:CouncilInferenceResult['cost']|null;error:string|null;
};

function receiptMatches(output:CouncilInferenceResult, configured:string):boolean {
 return output.ok && Boolean(output.text.trim()) && output.modelVerified===true && output.fallbackUsed!==true &&
  typeof output.model==='string' && canonicalCouncilModel(output.model)===canonicalCouncilModel(configured) &&
  typeof output.responseId==='string' && /^[A-Za-z0-9_./:-]{1,200}$/.test(output.responseId);
}

async function conveneInternal(input:{prompt:string,count:number,redCount:number,selected:string[],redSelected:string[],depth:string,challengeEnabled?:boolean,primaryMembers?:CouncilMember[],redMembers?:CouncilMember[],conversation?:ConversationTurn[]},deps={research,infer}){
 const prompt=input.prompt.trim();
 const primary=input.primaryMembers??selectCouncil(prompt,input.count,input.selected,false);
 const red=input.challengeEnabled===false?[]:(input.redMembers??selectCouncil(prompt,input.redCount,input.redSelected,true));
 const solo=primary.length===1&&red.length===0;
 const plan=councilExecutionPlan();
 const primaryViews=primary.map(m=>({id:m.id,name:m.name,perspective:m.lens,question:`From the ${m.domain.toLowerCase()} perspective, what evidence could prove or disprove our approach?`}));
 const redViews=red.map(m=>({id:m.id,name:m.name,challenge:`What important failure, unknown, or unintended consequence might this ${m.domain.toLowerCase()} lens reveal?`}));
 const outputs:Partial<Record<CouncilStage,CouncilInferenceResult>>={};
 const invalidStages=new Map<CouncilStage,string>();
 const stages:CouncilStage[]=solo?['primaryA']:[...COUNCIL_STAGES];
 const statuses=():CouncilCallStatus[]=>stages.map(stage=>{
  const output=outputs[stage];
  const matched=output?receiptMatches(output,plan.roles[stage]):false;
  const error=invalidStages.get(stage)||(output&&!matched?(output.error||'The selected model response identity or completion was not verified.'):null);
  return {stage,status:!output?'NOT_RUN':matched&&!error?'COMPLETED':'FAILED',ok:Boolean(output&&matched&&!error),configuredModel:plan.roles[stage],model:output?.model||null,modelVerified:matched,fallbackUsed:output?.fallbackUsed===true,responseId:output?.responseId||null,cost:output?.cost||null,error};
 });
 const provenance=()=>{
  const receipts=statuses();
  const verified=receipts.filter(row=>row.modelVerified).map(row=>canonicalCouncilModel(row.model!));
  const analysis=receipts.filter(row=>['primaryA','primaryB','challenge'].includes(row.stage));
  const multiModelVerified=!solo&&analysis.length===3&&analysis.every(row=>row.ok)&&new Set(analysis.map(row=>canonicalCouncilModel(row.model!))).size===3;
  return {models:receipts.map(row=>row.model),verifiedModelCount:new Set(verified).size,verifiedProviderCount:new Set(verified.map(value=>value.split('/')[0])).size,
   multiModelVerified,separatelyExecutedChallenge:analysis.some(row=>row.stage==='challenge'&&row.ok),independentSystemsVerified:false,
   executionMode:solo?'SINGLE_PERSPECTIVE' as const:'MULTI_MODEL_COUNCIL' as const};
 };
 const base={primary:primaryViews,red:redViews,sources:[] as Source[],retrieval:'NOT_RUN',error:undefined as string|undefined,actionPlan:null as ReturnType<typeof parseActionPlan>,deliberation:undefined as {primaryA:string,primaryB:string,challenge:string,synthesis:string}|undefined,
  citations:{citedIds:[] as string[],unknownIds:[] as string[],checked:'NOT_RUN',claimSupport:'NOT INDEPENDENTLY VERIFIED'},
  limitations:'Model agreement is not independent evidence, human testimony, authorization or measured effectiveness.'};
 const snapshot=()=>({callStatuses:statuses(),modelProvenance:provenance()});
 // A lens count is not a model count. Never silently substitute one model for a Council.
 if(!solo&&(!primary.length||!red.length||input.challengeEnabled===false))return {...base,...snapshot(),state:'CHALLENGE_REQUIRED',error:'A Council review needs a separately executed challenge. Choose a single perspective for an individual discussion.'};
 if(!solo&&!plan.ok)return {...base,...snapshot(),state:'COUNCIL_CONFIGURATION_REQUIRED',configurationIssues:plan.issues,error:'The Council needs three distinct explicitly configured analysis models. No model request was sent; a single model is available only through an individual perspective.'};
 const found=await deps.research(prompt);
 const common={...base,sources:found.sources,retrieval:found.status};
 const ctx=sourceContext(found.sources)+conversationContext(input.conversation);
 const inferAtDepth=async(stage:CouncilStage,system:string,question:string)=>{
  let result:CouncilInferenceResult;
  try{result=await deps.infer(system,question,plan.roles[stage],fetch,publicInquiryCapacity(input.depth).maxOutputTokens);}
  catch{result={ok:false,text:'',error:'The model response was not confirmed. No automatic retry occurred.'};}
  outputs[stage]=result;
  return result;
 };
 const failure=(error:string)=>({...common,...snapshot(),state:statuses().some(row=>row.status==='FAILED'&&outputs[row.stage]?.ok&&!row.modelVerified)?'MODEL_RECEIPT_INVALID':'INCOMPLETE',error});
 if(solo){
  const member=primary[0];
  const answer=await inferAtDepth('primaryA','One-on-one educational analytical lens: '+member.name+'. Use documented ideas in '+member.domain+' and '+member.lens+'. Do not imitate their voice, claim to be them or invent opinions, quotes or endorsements. Engage conversationally and ask a useful follow-up.', 'Question: '+prompt+'\n\nRetrieved source excerpts (type and limitations retained):\n'+ctx);
  if(!receiptMatches(answer,plan.roles.primaryA))return failure(answer.error||'The individual discussion did not return a verified model response.');
  const audit=citationAudit(answer.text,found.sources);
  return {...common,...snapshot(),state:audit.unknownIds.length?'CITATION_IDS_INVALID':'SINGLE_PERSPECTIVE_DRAFT',deliberation:{primaryA:answer.text,primaryB:'',challenge:'',synthesis:answer.text},citations:audit,
   limitations:'One model used one educational lens. This is not a multi-model Council, the actual person, their endorsement or a human consultation. Source support and outcomes require review.'};
 }
 const midpoint=Math.max(1,Math.ceil(primary.length/2));
 const p1=primary.slice(0,midpoint).map(x=>x.name+' — '+x.lens).join('; ');
 const p2=primary.slice(midpoint).map(x=>x.name+' — '+x.lens).join('; ');
 const challenge=red.map(x=>x.name+' — '+x.lens).join('; ');
 const shared=`Question: ${prompt}\nRequested depth: ${input.depth}\nSources (bounded excerpts, not independently verified):\n${ctx||'NO VERIFIED SOURCES RETRIEVED'}`;
 const [first,second,critic]=await Promise.all([
  inferAtDepth('primaryA','Primary council strand A. Analyze the problem and propose competing explanations. Intellectual lenses: '+p1,shared),
  inferAtDepth('primaryB','Primary council strand B. Separately explore stakeholder needs, feasibility and counterarguments. Lenses: '+p2,shared),
  inferAtDepth('challenge','Independent challenge strand: separately executed model, not an independent human or validated measurement. Perform adversarial analysis with no presumption of agreement. Lenses: '+challenge,shared)
 ]);
 if(!statuses().filter(row=>['primaryA','primaryB','challenge'].includes(row.stage)).every(row=>row.ok))return failure('Multi-model deliberation incomplete. The missing or unverified strand was not replaced with simulated agreement.');
 // Preserve every complete strand, especially late dissent. The existing approved
 // transport rejects an oversized complete request; it never silently trims it.
 const joined='PRIMARY A:\n'+first.text+'\nPRIMARY B:\n'+second.text+'\nRED TEAM:\n'+critic.text;
 const synthesis=await inferAtDepth('synthesis','Synthesis strand. Give: (1) direct answer, (2) strongest opposing explanation, (3) tested versus untested evidence, (4) what we are not asking, (5) proposed pilot with measures, owners and safeguards, (6) remaining dissent and uncertainty. Reconcile each separate strand without suppressing its strongest objection. Do not call synthesis independent assurance, verified consensus or an experimentally tested result. Use source identifiers only for claims supported by supplied passages.',shared+'\n\nSeparate deliberation outputs (complete):\n'+joined);
 if(!receiptMatches(synthesis,plan.roles.synthesis))return failure(synthesis.error||'Synthesis did not complete with the selected model.');
 const deliberation={primaryA:first.text,primaryB:second.text,challenge:critic.text,synthesis:synthesis.text};
 const planner=await inferAtDepth('planner','Produce a concise tailored decision implementation workplan. Return ONLY a JSON object with tasks (3 to 5 objects with title,why,success) and metrics (3 to 4 objects with label,baseline,target,unit). Make tasks actionable for the precise question and stakeholders. All targets are proposals, not observed facts; use Not measured if baseline unknown. Include a stop/go checkpoint and an adoption/sustainability measure. Carry unresolved dissent into the validation tasks. Do not invent outcomes or mark work complete.',shared+'\n\nCouncil synthesis (complete):\n'+synthesis.text+'\n\nSeparate analyses and dissent (complete):\n'+joined);
 if(!receiptMatches(planner,plan.roles.planner))return {...failure(planner.error||'Planning did not complete with the selected model.'),deliberation};
 const actionPlan=parseActionPlan(planner.text);
 if(!actionPlan){
  invalidStages.set('planner','PLANNER_OUTPUT_INVALID: the response did not contain the required tasks and measures.');
  return {...failure('Council planning is incomplete. A structured workplan was not returned; no tasks were executed.'),deliberation};
 }
 const audit=citationAudit(joined+'\n'+synthesis.text+'\n'+planner.text,found.sources);
 return {...common,...snapshot(),state:audit.unknownIds.length?'CITATION_IDS_INVALID':'PRELIMINARY_DELIBERATION',actionPlan,deliberation,citations:audit,
  limitations:'Three distinct model identities completed separate analysis and challenge calls, followed by synthesis and proposed planning. Distinct models may share training, infrastructure and errors; model agreement does not establish truth, independent human review or clinical effectiveness. Evidence remains bounded source excerpts, and every implementation proposal remains unexecuted.'};
}

export async function convene(input:Parameters<typeof conveneInternal>[0],deps={research,infer}){
 const history=sanitizeConversation(input.conversation);
 const original=history.find(t=>t.role==='user')?.content;
 const result=await conveneInternal({...input,conversation:history},{...deps,research:()=>deps.research(original?original.slice(0,150)+" "+input.prompt.slice(0,80):input.prompt)});
 const text=result.deliberation?.synthesis||'';
 return {...result,quality:text?reviewAnswer(text,input.prompt,result.sources):null};
}
