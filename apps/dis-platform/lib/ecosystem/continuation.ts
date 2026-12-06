import {createHash,randomUUID} from 'node:crypto';
import {ECOSYSTEM_CAPABILITIES} from './catalog';
import {ContractError,type CapabilityReceipt,type Plan} from './contracts';
import {planEngagement} from './planner';
import {executeEngagementPlan,type EngagementResult,type ExecutionContext,type RuntimeOptions} from './orchestrator';

/** Request limits are batch limits, not a silent ceiling on an engagement. */
export const MAX_CAPABILITY_ATTEMPTS=3;
export const MAX_ENGAGEMENT_CAPABILITIES=64;
export type Continuation={
 schemaVersion:'dis-ecosystem-continuation-v1';id:string;inputDigest:string;
 plan:Plan;order:string[];pending:string[];attempts:Record<string,number>;
 receipts:CapabilityReceipt[];batches:EngagementResult[];
 status:'PENDING'|'NEEDS_CONTEXT'|'REVIEW_REQUIRED'|'ATTENTION_REQUIRED';
 startedAt:string;updatedAt:string;
};
export const digestInput=(value:unknown)=>createHash('sha256').update(JSON.stringify(planEngagement(value).input)).digest('hex');
export function createContinuation(value:unknown,id=randomUUID()):Continuation{
 const plan=planEngagement(value);
 if(!plan.input.externalConsent)throw new ContractError('CONSENT_REQUIRED','Approve external public/aggregate reads before starting.');
 const order=[...plan.selected.map(c=>c.id),...plan.deferred.map(c=>c.capabilityId)];
 if(order.length>MAX_ENGAGEMENT_CAPABILITIES)throw new ContractError('PLAN_TOO_LARGE','Split this engagement into smaller explicit questions.');
 const at=new Date().toISOString();
 return {schemaVersion:'dis-ecosystem-continuation-v1',id,inputDigest:digestInput(plan.input),plan,order,pending:plan.question?[]:[...order],attempts:{},receipts:[],batches:[],status:plan.question?'NEEDS_CONTEXT':'PENDING',startedAt:at,updatedAt:at};
}

/** Saved IDs are reconciled with today's fixed catalog. URLs/credentials are never
 * read from a persisted plan or accepted from a browser. A removed capability stops. */
export function nextBatch(run:Continuation):Plan|null{
 if(!run.pending.length)return null;
 const selected=run.pending.slice(0,run.plan.budgets.maxCapabilities).map(id=>{
  const cap=ECOSYSTEM_CAPABILITIES.find(c=>c.id===id);
  if(!cap)throw new ContractError('CAPABILITY_REMOVED','A saved capability is no longer available. Start a new reviewed plan.');
  return {...cap,reason:'Continuing the saved, consented engagement.'};
 });
 const fresh=planEngagement(run.plan.input);
 return {...fresh,selected,deferred:[],budgets:{...fresh.budgets}};
}

export function applyBatch(run:Continuation,batch:EngagementResult):Continuation{
 const expected=nextBatch(run);
 if(!expected||JSON.stringify(expected.selected.map(c=>c.id))!==JSON.stringify(batch.receipts.map(r=>r.capabilityId)))throw new ContractError('BATCH_MISMATCH','The saved batch and returned receipts do not match.');
 const changed=structuredClone(run),ids=new Set(batch.receipts.map(r=>r.capabilityId));
 changed.pending=changed.pending.filter(id=>!ids.has(id));
 for(const receipt of batch.receipts){
  changed.attempts[receipt.capabilityId]=(changed.attempts[receipt.capabilityId]||0)+1;
  changed.receipts=changed.receipts.filter(r=>r.capabilityId!==receipt.capabilityId);
  changed.receipts.push(receipt);
  // Exhausted shared budget made no successful result; continue once capacity is
  // available. Network/provider errors require the user's explicit retry.
  if(receipt.state==='BUDGET_EXHAUSTED'&&changed.attempts[receipt.capabilityId]<MAX_CAPABILITY_ATTEMPTS)changed.pending.push(receipt.capabilityId);
 }
 changed.batches.push(batch);
 changed.updatedAt=new Date().toISOString();
 changed.status=changed.pending.length?'PENDING':changed.receipts.some(r=>!['RETURNED','EMPTY_SOURCE_RESULT'].includes(r.state))?'ATTENTION_REQUIRED':'REVIEW_REQUIRED';
 return changed;
}

export function retryUnavailable(run:Continuation):Continuation{
 if(run.pending.length)throw new ContractError('RUN_PENDING','Continue the pending work before retrying failures.');
 const next=structuredClone(run);
 next.pending=run.order.filter(id=>{
  const receipt=run.receipts.find(r=>r.capabilityId===id);
  return receipt&&['UPSTREAM_ERROR','BUDGET_EXHAUSTED','NOT_CONNECTED','AUTHENTICATION_REQUIRED'].includes(receipt.state)&&(run.attempts[id]||0)<MAX_CAPABILITY_ATTEMPTS;
 });
 if(!next.pending.length)throw new ContractError('NO_RETRY_AVAILABLE','No safely retryable contribution remains within the three-attempt limit. Review unresolved source, scope or context problems.');
 next.status='PENDING';return next;
}

export async function advanceContinuation(run:Continuation,context:ExecutionContext,options:RuntimeOptions={}):Promise<Continuation>{
 const plan=nextBatch(run);if(!plan)return run;
 return applyBatch(run,await executeEngagementPlan(plan,context,options));
}

/** Complete latest ledger plus retained attempts; bounded downstream projections
 * can link back to this durable original instead of silently discarding evidence. */
export function continuationResult(run:Continuation):EngagementResult{
 const selected=run.order.filter(id=>!run.pending.includes(id)).map(id=>{
  const cap=ECOSYSTEM_CAPABILITIES.find(c=>c.id===id)||run.plan.selected.find(c=>c.id===id);
  if(!cap)throw new ContractError('CAPABILITY_REMOVED','A saved capability needs review.');
  return {...cap,reason:'Saved contribution; inspect its execution receipt.'};
 });
 const receipts=run.receipts.filter(r=>selected.some(c=>c.id===r.capabilityId));
 const items=receipts.flatMap(r=>r.items),success=receipts.filter(r=>r.state==='RETURNED').length;
 return {schemaVersion:'dis-engagement-result-v1',id:run.id,plan:{...run.plan,selected,deferred:run.pending.map(capabilityId=>({capabilityId,reason:'Saved and pending in a subsequent bounded batch.'}))},state:run.status==='NEEDS_CONTEXT'?'NEEDS_CONTEXT':success?(run.pending.length||success<receipts.length?'PARTIAL_EVIDENCE':'EVIDENCE_RETRIEVED_REVIEW_REQUIRED'):'NO_EVIDENCE_RETURNED',receipts,items,sourceCount:new Set(items.map(i=>i.url)).size,evidenceRecordCount:items.length,networkRequests:run.batches.reduce((n,b)=>n+b.networkRequests,0),networkRequestAccounting:run.batches.some(b=>b.networkRequestAccounting==='INTERRUPTED_ATTEMPTS_UNKNOWN')?'INTERRUPTED_ATTEMPTS_UNKNOWN':'RECORDED',durationMs:run.batches.reduce((n,b)=>n+b.durationMs,0),startedAt:run.startedAt,finishedAt:run.updatedAt,councilState:'NOT_RUN',implementationState:'NOT_EXECUTED',outcomeState:'NOT_MEASURED',receiptHash:createHash('sha256').update(JSON.stringify(receipts)).digest('hex')};
}
