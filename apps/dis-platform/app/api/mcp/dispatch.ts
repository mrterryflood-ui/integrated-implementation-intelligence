import {publicPlan} from '../../../lib/ecosystem/planner';
import {ContractError} from '../../../lib/ecosystem/contracts';
import {MEMBERS} from "../../../lib/council";
import {assemble} from "../../../lib/council-assembly";
import {sanitizeIntake} from "../../../lib/consultation";
import {buildPackage} from "../../../lib/consultation-package";
import {FEDERAL_REGISTRY} from "../../../lib/federal-sources";
import {assessStellarOne} from "../../../lib/stellar-one";
import {buildResearchProgram} from "../../../lib/research-program";
import {jacksonCancerCase,unsourcedResearchCase} from "../../../lib/jackson-cancer-case";
import {buildImplementationJourney} from "../../../lib/implementation-journey";
import {proposeRpliceHandoff} from "../../../lib/rplice-implementation-handoff";
import {panoramaPublicMethod} from "../../../lib/panorama-public-method";
import {RESEARCH_PROTOCOL_REVIEW_INPUT_SCHEMA,reviewResearchProtocol,ResearchProtocolReviewError} from "../../../lib/research-protocol-review";
const toolList=[
 {name:"panorama_review_public_inquiry",description:"Apply the actual Panorama public inquiry method to bounded declared public study metadata. Designed/operational/experienced distinctions and FRASI gaps are returned; no clinical or causal conclusion, private access or action authority.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:"object",properties:{question:{type:"string",minLength:8,maxLength:500},population:{type:"string",minLength:3,maxLength:300},outcome:{type:"string",minLength:3,maxLength:300},intervention:{type:"string",minLength:3,maxLength:300},comparator:{type:"string",minLength:3,maxLength:300},sourceReferences:{type:"array",items:{type:"string"},maxItems:6}},required:["question","population","outcome","intervention","comparator","sourceReferences"],additionalProperties:false}},

 {name:"dis_review_research_protocol",description:"Review bounded public-source research metadata using the existing DIS inquiry method, bound to the caller's retained run, protocol and source-receipt fingerprints. Returns methodological findings and qualifications; does not retrieve source text, save data, establish independent validation or grant action authority.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:RESEARCH_PROTOCOL_REVIEW_INPUT_SCHEMA},

 {name:"dis_stellar_one",description:"Run STELLAR 1: what, for whom, what outcome, where, duration, counterfactual, center of inquiry, history, stakeholders, demographic dimensions and missing environmental/chain evidence. Read-only, source-unverified and no operational authority.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true},inputSchema:{type:"object",properties:{
  problem:{type:"string",minLength:8,maxLength:1200},
  whatDoing:{type:"string",maxLength:500},forWhom:{type:"string",maxLength:500},
  understandOrDeliver:{type:"string",maxLength:500},where:{type:"string",maxLength:500},
  howLong:{type:"string",maxLength:500},intendedChange:{type:"string",maxLength:500},
  counterfactual:{type:"string",maxLength:500},centerOfInquiry:{type:"string",maxLength:500},
  stakeholders:{type:"array",items:{type:"string"},maxItems:12},
  demographicDimensions:{type:"array",items:{type:"string"},maxItems:12},
  historicalContext:{type:"array",items:{type:"string"},maxItems:12},
  perspectives:{type:"array",items:{type:"string"},maxItems:12}
 },required:["problem"],additionalProperties:false}},
 {name:"dis_research_implementation_blueprint",description:"Generate a bounded source-qualified research-to-implementation plan: STELLAR 1, evidence/population/causal gaps, 20 stage gates, RPLICE SALP handoff proposal, SMART logic model, success/failure rehearsals, outcomes and cross-site transport review. Public reference case or generic unsourced question; does not perform original research, contact RPLICE or authorize action.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true},inputSchema:{type:"object",properties:{
  problem:{type:"string",minLength:8,maxLength:1200},population:{type:"string",maxLength:160},
  destination:{type:"string",maxLength:160},
  example:{type:"string",enum:["generic","jackson-cancer"]},
  cancerSite:{type:"string",enum:["colorectal","breast","general"]}
 },required:["problem"],additionalProperties:false}},

 {name:'dis_ecosystem_plan',description:'Plan the relevant owned-platform contributions for a stakeholder question, show technical gaps and ask at most one geographic clarification. No network calls, private data access or execution.',annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:'object',properties:{problem:{type:'string',minLength:8,maxLength:1200},audience:{type:'string',maxLength:180},geography:{type:'object'},domains:{type:'array',items:{type:'string'},maxItems:14}},required:['problem'],additionalProperties:false}},
 {name:"dis_consultation_plan",description:"Create a preliminary DIS consultation plan with draft artifact titles, questions and verified-versus-unknown status. Does NOT save user data, browse private accounts or make any external commitment.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:"object",properties:{problem:{type:"string",description:"The question or problem to address, 8-1200 characters"},organization:{type:"string"},audience:{type:"string"},stage:{type:"string"},geography:{type:"string"},mode:{type:"string",enum:["startup","general"]}},required:["problem"],additionalProperties:false}},
 {name:"dis_select_council",description:"Assemble educational intellectual lenses by topic, with an optional separately selected red team. This is NOT actual human expert participation or a finished AI deliberation.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:"object",properties:{question:{type:"string",minLength:5,maxLength:600},count:{type:"integer",minimum:2,maximum:12},redCount:{type:"integer",minimum:2,maximum:12},selectedIds:{type:"array",items:{type:"string"},maxItems:12}},required:["question"],additionalProperties:false}},
 {name:"dis_available_sources",description:"List official federal evidence repositories and their intended uses, with provenance and source-verification limitations.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:"object",properties:{topic:{type:"string",maxLength:100}},additionalProperties:false}},
 {name:"dis_handoff_template",description:"Return structured fields for carrying a user-approved consultation and evidence bundle from ChatGPT to dynamicintel.io. No private account access or saving is performed.",annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:{type:"object",properties:{mode:{type:"string",enum:["startup","general"]}},additionalProperties:false}}
];
const rpc=(id:unknown,result:unknown)=>({jsonrpc:"2.0",id,result});
export const err=(id:unknown,code:number,message:string)=>({jsonrpc:"2.0",id,error:{code,message}});
export async function dispatch(body:any){
 const id=body?.id??null;
 const validId=id===null||(typeof id==="string"&&id.length<=128)||(typeof id==="number"&&Number.isFinite(id)&&Math.abs(id)<=Number.MAX_SAFE_INTEGER);
 if(!validId)return err(null,-32600,"Invalid Request ID");
 if(!body||typeof body!=="object"||Array.isArray(body)||body.jsonrpc!=="2.0"||typeof body.method!=="string")return err(id,-32600,"Invalid Request");
 if(body.method==="initialize")return rpc(id,{protocolVersion:"2025-06-18",capabilities:{tools:{listChanged:false}},serverInfo:{name:"dynamic-intelligence-public",version:"0.4.0"}});
 if(body.method==="notifications/initialized")return null;
 if(body.method==="ping")return rpc(id,{});
 if(body.method==="tools/list")return rpc(id,{tools:toolList});
 if(body.method!=="tools/call")return err(id,-32601,"Method not found");
 const name=body.params?.name,args=body.params?.arguments||{},schema=toolList.find(t=>t.name===name)?.inputSchema;
 if(!schema||!args||typeof args!=="object"||Array.isArray(args))return err(id,-32602,"Unknown tool or invalid arguments");
 if(Object.keys(args).some(k=>!Object.prototype.hasOwnProperty.call(schema.properties,k)))return err(id,-32602,"Unsupported argument");
 for(const [key,value] of Object.entries(args)){
  const spec=(schema.properties as Record<string,any>)[key];
  if(spec.type==="string"&&(typeof value!=="string"||value.length>1200||(spec.minLength&&value.length<spec.minLength)||(spec.maxLength&&value.length>spec.maxLength)||(spec.enum&&!spec.enum.includes(value))))return err(id,-32602,"Invalid argument "+key);
  if(spec.type==="integer"&&(!Number.isInteger(value)||Number(value)<spec.minimum||Number(value)>spec.maximum))return err(id,-32602,"Invalid argument "+key);
  if(spec.type==="array"&&(!Array.isArray(value)||value.length>spec.maxItems||value.some(x=>typeof x!=="string")))return err(id,-32602,"Invalid argument "+key);
 }
 if(schema.required?.some(key=>!(key in args)))return err(id,-32602,"Required argument missing");
 let answer:unknown;
 if(name==="panorama_review_public_inquiry"){
  try{answer=panoramaPublicMethod(args);}catch(error){return err(id,-32602,error instanceof Error?error.message:"Invalid public inquiry");}
 }else if(name==="dis_review_research_protocol"){
  try{answer=reviewResearchProtocol(args);}catch(error){
   if(error instanceof ResearchProtocolReviewError)return err(id,-32602,error.message);
   return err(id,-32603,"Research method review unavailable");
  }
 }else if(name==="dis_stellar_one"){
  answer=assessStellarOne({question:args.problem,
    whatDoing:args.whatDoing,forWhom:args.forWhom,understandOrDeliver:args.understandOrDeliver,
    where:args.where,howLong:args.howLong,intendedChange:args.intendedChange,
    counterfactual:args.counterfactual,centerOfInquiry:args.centerOfInquiry,
    stakeholders:args.stakeholders,demographicDimensions:args.demographicDimensions,
    historicalContext:args.historicalContext,perspectives:args.perspectives});
 }else if(name==="dis_research_implementation_blueprint"){
  const example=args.example==="jackson-cancer";
  const site=args.cancerSite==="breast"?"breast":args.cancerSite==="general"?"general":"colorectal";
  const spec=example?jacksonCancerCase(site):unsourcedResearchCase(args.problem,args.population||"Population and place not yet specified");
  spec.question=args.problem;
  const program=buildResearchProgram(spec);
  const journey=buildImplementationJourney(program,args.destination||"Destination not yet specified");
  const handoff=proposeRpliceHandoff(program,journey);
  answer={schemaVersion:"dis-research-implementation-mcp-v1",
    state:"LOCAL_DRAFT_NOT_SCIENTIFICALLY_VALIDATED",
    sourceStatus:program.sourceReviewStatus,
    study:program,journey,rpliceMethodHandoff:handoff,
    externalCalls:0,individualRecordsAccessed:0,clinicalActions:0,
    declaredOutcomesVerified:0,projectStageCompletions:0,
    nextStep:"Review STELLAR 1 unresolved facts, obtain appropriate original evidence, collaborator authorization and human implementation owner before pilot execution.",
    warning:"No live RPLICE method was invoked, no agency or clinical authority granted, no result or causal effect established. A source catalog is not a verified integration."};
 }else if(name==='dis_ecosystem_plan'){
  try{answer=publicPlan({...args,externalConsent:false})}catch(e){return err(id,-32602,e instanceof ContractError?e.message:'Invalid engagement');}
 }else if(name==="dis_consultation_plan"){
  const problem=(args.problem||"").trim();
  if(problem.length<8)return err(id,-32602,"The problem must be at least eight characters");
  const intake=sanitizeIntake({mission:problem,organization:args.organization||"",audience:args.audience||"",stage:args.stage||"",geography:args.geography||""});
  const pkg=buildPackage(intake,args.mode==="general"?"general":"startup");
  answer={state:"WORKING_DRAFT",organization:intake.organization||null,consultation:"Consultation → Evidence → Challenge → Design → Delivery",documents:pkg.documents.map(d=>({id:d.id,title:d.title,validation:d.validation})),slides:pkg.slides.map(s=>({id:s.id,title:s.title})),unresolved:pkg.quality.knownGaps,portal:"https://dynamicintel.io/#consult",warning:"No research, external source verification, investor match, or multi-agent deliberation has occurred in this tool."};
 }else if(name==="dis_select_council"){
  const roster=assemble({prompt:args.question,count:args.count||6,redCount:args.redCount||4,selected:args.selectedIds||[],primaryMode:Array.isArray(args.selectedIds)&&args.selectedIds.length?"manual":"auto"});
  answer={primary:roster.primary.map(m=>({name:m.name,field:m.domain,approach:roster.reasons[m.id]})),challenge:roster.red.map(m=>({name:m.name,field:m.domain,approach:roster.reasons[m.id]})),errors:roster.errors,scope:"EDUCATIONAL_ANALYTICAL_LENSES_ONLY",source:"https://dynamicintel.io/#council"};
 }else if(name==="dis_available_sources")answer={catalog:FEDERAL_REGISTRY.map(({id,name,topic,access,classification})=>({id,name,topic,access,classification})),governance:"Public index discovery only. Access rights, data quality, freshness, compliance and claim support must be verified per record.",portal:"https://dynamicintel.io/#consult"};
 else answer={schemaVersion:"dis-handoff-v1",mode:args.mode==="general"?"general":"startup",fields:["mission","organization","audience","stage","alternatives","traction","resources","geography","desiredOutcome"],evidenceFormat:{source:"official URL",retrievedAt:"ISO datetime",claim:"specific assertion",passage:"verified source excerpt",status:"VERIFIED | UNVERIFIED | CONFLICTED"},instructions:"User should review any transferred content. Import into a private DIS workspace only through the site's own verified identity and explicit permission. No ChatGPT plugin credentials are transferred automatically.",site:"https://dynamicintel.io/"};
 return rpc(id,{content:[{type:"text",text:JSON.stringify(answer)}],isError:false});
}
