import {auditInquiry,createBrief,type Inquiry,type Observation,FRASI,type GateState} from "./rosetta-public-inquiry";
import {researchPlanningDigest} from "./research-planning-handoff";

/** Reuses Panorama's actual public workbench; no private records, model or state mutation. */
export type PanoramaPublicInput={question:string;population:string;outcome:string;intervention:string;comparator:string;sourceReferences:string[]};
const fields=["question","population","outcome","intervention","comparator","sourceReferences"];
export function panoramaPublicMethod(raw:unknown,now=()=>new Date()){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Public research metadata required");
 const x=raw as Record<string,unknown>;
 if(Object.keys(x).length!==fields.length||Object.keys(x).some(k=>!fields.includes(k)))throw Error("Unsupported public metadata");
 for(const k of fields.slice(0,5)){
  const v=x[k];if(typeof v!=="string"||v.trim().length<3||v.length>(k==="question"?500:300))throw Error("Invalid "+k);
  if(/\b(?:ssn|mrn|patient id|dob|account number)\s*[:#=]|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}-\d{2}-\d{4}\b/i.test(v))throw Error("Private identifiers are prohibited");
 }
 if(!Array.isArray(x.sourceReferences)||x.sourceReferences.length>6||new Set(x.sourceReferences).size!==x.sourceReferences.length)throw Error("Invalid public source list");
 for(const v of x.sourceReferences){if(typeof v!=="string"||v.length>300)throw Error("Invalid public source link");let u:URL;try{u=new URL(v);}catch{throw Error("Invalid public source link");}if(u.protocol!=="https:"||u.username||u.password||u.port||u.search||u.hash||!["europepmc.org","doi.org","pubmed.ncbi.nlm.nih.gov"].includes(u.hostname))throw Error("Public scholarly reference required");}
 const input=x as unknown as PanoramaPublicInput;
 const observations:Observation[]=[
  {id:"design",name:"Designed comparison",reading:"Declared intervention: "+input.intervention+"; comparator: "+input.comparator,source:"Caller-declared public research design; not a measured result",detects:"The proposed comparison",misses:"Actual delivery, outcomes, context and fidelity",scope:input.population,kind:"Designed",enabled:true},
  {id:"operational",name:"Operational delivery and outcomes",reading:"",source:"",detects:"Actual intervention exposure and delivery",misses:"Not yet measured",scope:input.population,kind:"Operational",enabled:true},
  {id:"experienced",name:"Experienced outcome and burden",reading:"",source:"",detects:"Participant-reported experience",misses:"No participant perspective has been obtained",scope:input.population,kind:"Experienced",enabled:true}
 ];
 const gates=Object.fromEntries(FRASI.map(k=>[k,"unassessed"])) as Record<typeof FRASI[number],GateState>;
 const inquiry:Inquiry={speaker:"Researcher (public metadata only)",audience:"Research team and affected populations",discipline:"Implementation science and comparative research",question:input.question,purpose:"Assess whether the declared comparison and proposed outcome support a testable public research inquiry.",depth:"Research",terrain:input.population,atmosphere:"",activeIngredient:input.intervention,withoutIngredient:input.comparator,route:"",detour:"",recipientWords:"",delivererWords:"",mechanism:"",transferReason:"",transferLimit:"",observations,strata:[],gates};
 const contents={schemaVersion:"panorama-public-method-review/v1",reviewKind:"DECLARED_PUBLIC_METADATA",inputSha256:researchPlanningDigest(input),reviewedAt:now().toISOString(),audit:auditInquiry(inquiry),brief:createBrief(inquiry),sourceReferences:input.sourceReferences,proposedOutcome:input.outcome,authority:{actionAuthorized:false,independentValidationEstablished:false,humanApprovalRecorded:false},limitations:["The bibliographic links are discovery leads, not independently verified measurements.","Operational and experienced observations are deliberately unfilled; no participant testimony was generated.","No private record, clinical recommendation, model call, causal claim or action authority is created."]};
 return {...contents,reviewSha256:researchPlanningDigest(contents)};
}
