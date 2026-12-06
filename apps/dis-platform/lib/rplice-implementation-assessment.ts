import {createHash} from 'node:crypto';
import {ContractError} from './ecosystem/contracts';
import {NetworkBudget,asRecord} from './ecosystem/transport';
export const RPLICE_ASSESSMENT_ORIGIN='https://www.bettersciencelab.com';
const TRIGGERS=['judge_disagreement','gate_hold','live_change','evidence_advance'];
type ChecklistItem={id:string;passed:boolean;critical:boolean};
export type ImplementationAssessmentInput={checklist:ChecklistItem[];severity:'info'|'warning'|'critical';hitl_triggers:string[]};
export function parseImplementationAssessment(value:unknown):ImplementationAssessmentInput{
 const b=asRecord(value);
 if(Object.keys(b).some(k=>!['checklist','severity','hitl_triggers'].includes(k))||!Array.isArray(b.checklist)||b.checklist.length<1||b.checklist.length>500)throw new ContractError('INVALID_INPUT','Supply one to 500 explicit checklist items.');
 const checklist=b.checklist.map(v=>{const i=asRecord(v);if(Object.keys(i).some(k=>!['id','passed','critical'].includes(k))||typeof i.id!=='string'||!/^step-[1-9][0-9]{0,2}$/.test(i.id)||typeof i.passed!=='boolean'||typeof i.critical!=='boolean')throw new ContractError('INVALID_INPUT','Use step identifiers and explicit completion/core booleans.');return i as ChecklistItem;});
 if(new Set(checklist.map(i=>i.id)).size!==checklist.length||typeof b.severity!=='string'||!['info','warning','critical'].includes(b.severity)||!Array.isArray(b.hitl_triggers)||b.hitl_triggers.length>4||b.hitl_triggers.some(v=>typeof v!=='string'||!TRIGGERS.includes(v))||new Set(b.hitl_triggers).size!==b.hitl_triggers.length)throw new ContractError('INVALID_INPUT','Checklist identifiers and review triggers must be unique and recognized.');
 return {checklist,severity:b.severity as ImplementationAssessmentInput['severity'],hitl_triggers:b.hitl_triggers as string[]};
}
export function assessmentKeyConfigured(env:Record<string,string|undefined>){return /^rplice_[0-9a-f]{32,256}$/i.test(env.DIS_RPLICE_METHODS_READ_KEY?.trim()||'');}
/** Only generic step IDs and explicitly entered booleans/triggers cross this
 * boundary. Project text, person/tenant identity and checklist labels stay in DIS. */
export async function assessImplementation(value:unknown,env:Record<string,string|undefined>=process.env,fetcher:typeof fetch=fetch){
 const input=parseImplementationAssessment(value);
 if(!assessmentKeyConfigured(env))throw new ContractError('NOT_CONNECTED','The dedicated RPLICE methodology connection is not configured.');
 const budget=new NetworkBudget(2,20000,131072,fetcher),receipts:any[]=[];
 async function call(path:string,body:unknown){
  const url=RPLICE_ASSESSMENT_ORIGIN+'/api/v1/public/'+path;
  const wire=await budget.request(url,{method:'POST',headers:{Authorization:'Bearer '+env.DIS_RPLICE_METHODS_READ_KEY!.trim(),'content-type':'application/json'},body:JSON.stringify(body)},RPLICE_ASSESSMENT_ORIGIN);
  if(wire.status!==200)throw new ContractError(wire.status===401?'AUTHENTICATION_REQUIRED':wire.status===403?'SCOPE_DENIED':'UPSTREAM_UNAVAILABLE','RPLICE did not complete the permitted stateless assessment (HTTP '+wire.status+').');
  const envelope=asRecord(wire.data),provenance=asRecord(envelope.provenance);
  if(envelope.mode!=='live'||provenance.mode!=='live'||provenance.runtime!=='remote'||provenance.model!=='deterministic'||typeof provenance.generated_at!=='string'||!Number.isFinite(Date.parse(provenance.generated_at))||!Array.isArray(provenance.citations))throw new ContractError('INVALID_RESPONSE','RPLICE returned an unrecognized execution or provenance state.');
  receipts.push({url,responseSha256:wire.sha256,generatedAt:provenance.generated_at,observedAt:new Date().toISOString(),mode:'live',runtime:'remote',model:'deterministic'});
  return asRecord(envelope.result);
 }
 const fidelity=await call('fidelity',{subject:'DIS implementation checklist',discipline:'implementation_science',checklist:input.checklist});
 const passed=input.checklist.filter(i=>i.passed).length,total=input.checklist.length,missed=input.checklist.filter(i=>i.critical&&!i.passed).map(i=>i.id);
 if(fidelity.total!==total||fidelity.passed!==passed||fidelity.score!==Math.round(passed/total*1000)/1000||fidelity.stage!=='Unverified Checklist'||fidelity.validation_state!=='NOT_INDEPENDENTLY_VERIFIED'||JSON.stringify(fidelity.critical_missed)!==JSON.stringify(missed))throw new ContractError('INVALID_RESPONSE','The returned checklist calculation does not match the submitted items.');
 const triage=await call('triage',{severity:input.severity,hitl_triggers:input.hitl_triggers,signals:missed.map(id=>'Uncompleted core step: '+id)});
 const expectedLevel=input.severity==='critical'?(input.hitl_triggers.includes('live_change')?'L1':'L2'):input.severity==='warning'||input.hitl_triggers.length?'L3':missed.length?'L4':'L5';
 const checkpoint=['L1','L2'].includes(expectedLevel)||input.hitl_triggers.length>0;
 if(triage.level!==expectedLevel||triage.requires_checkpoint!==checkpoint||triage.severity!==input.severity||JSON.stringify(triage.hitl_triggers)!==JSON.stringify(input.hitl_triggers))throw new ContractError('INVALID_RESPONSE','The returned review priority does not match the submitted signals.');
 return {schemaVersion:'dis-rplice-assessment-v1',checklist:{passed,total,score:fidelity.score,criticalMissed:missed,validation:'NOT_INDEPENDENTLY_VERIFIED'},review:{level:expectedLevel,humanCheckpointIndicated:checkpoint,checkpointCreated:false,approvalGranted:false},inputSha256:createHash('sha256').update(JSON.stringify(input)).digest('hex'),receipts,networkRequests:budget.requests,notice:'Self-reported checklist completion and advisory review priority only. This is not measured implementation fidelity, clinical triage, a persisted checkpoint, approval, or evidence of benefit.'};
}
