import {createHash} from 'node:crypto';
import type {ImplementationSourceReference} from './implementation-science';

const REQUIRED_FIELDS = ['taskTitle','assignee','setting','method','resources','successMeasure','baseline','target','dueDate','maintenanceOwner'] as const;
export const TASK_CONTRACT_FIELDS = [...REQUIRED_FIELDS,'rootCause','correctiveAction','validationPlan','dependencies','sourceReferences'] as const;
export type TaskAcceptance={actor:string;at:string;contractSha256:string;recordVersion:number};
export type TaskDelivery={actor:string;at:string;contractSha256:string;recordVersion:number;statement:string;evidence:ImplementationSourceReference[]};
export type TaskOutcomeReview={actor:string;at:string;contractSha256:string;recordVersion:number;statement:string;evidence:ImplementationSourceReference[];authorityReference:string;classification:'SUPPORTED'|'NOT_SUPPORTED'|'INCONCLUSIVE'};
export type TaskAccountability={acceptance:TaskAcceptance|null;delivery:TaskDelivery|null;outcomeReview:TaskOutcomeReview|null;invalidationReason?:string};
export const emptyTaskAccountability=():TaskAccountability=>({acceptance:null,delivery:null,outcomeReview:null});
export function taskContractDigest(body:Record<string,unknown>):string {
  const values=TASK_CONTRACT_FIELDS.map(key=>[key,typeof body[key]==='string'||Array.isArray(body[key])?body[key]:null]);
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}
export function taskReadinessGaps(body:Record<string,unknown>):string[] {
  const gaps=REQUIRED_FIELDS.filter(key=>typeof body[key]!=='string'||!String(body[key]).trim()||/^(unknown|not supplied|tbd)$/i.test(String(body[key]).trim())) as string[];
  // Baseline uncertainty is allowed if it is explicit; its measurement work must
  // be part of the accepted method. It never becomes a fabricated zero.
  const b=gaps.indexOf('baseline');if(b>=0&&body.baseline==='UNKNOWN'&&typeof body.method==='string'&&/baseline/i.test(body.method))gaps.splice(b,1);
  if(typeof body.dueDate==='string'&&(!/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)||!Number.isFinite(Date.parse(body.dueDate+'T00:00:00.000Z'))||new Date(body.dueDate+'T00:00:00.000Z').toISOString().slice(0,10)!==body.dueDate)&&!gaps.includes('dueDate'))gaps.push('dueDate');
  if(!Array.isArray(body.sourceReferences)||body.sourceReferences.length===0)gaps.push('sourceReferences');
  return gaps;
}
export function retainedTaskAccountability(previous:Record<string,any>|null,next:Record<string,unknown>):TaskAccountability {
  if(!previous?.accountability)return emptyTaskAccountability();
  if(taskContractDigest(previous)!==taskContractDigest(next))return {...emptyTaskAccountability(),invalidationReason:'The accountable work agreement changed. Earlier receipts remain in version history; fresh acceptance is required.'};
  return previous.accountability;
}
export function acceptTask(body:Record<string,any>,actor:string,version:number,at:string):TaskAccountability {
  if(actor!==body.assignee)throw Error('Only the assigned member can accept this work');
  const gaps=taskReadinessGaps(body);if(gaps.length)throw Error('Complete the work agreement before acceptance: '+gaps.join(', '));
  const current:TaskAccountability=body.accountability||emptyTaskAccountability();
  if(current.acceptance?.contractSha256===taskContractDigest(body))throw Error('This exact work agreement was already accepted');
  return {...emptyTaskAccountability(),acceptance:{actor,at,contractSha256:taskContractDigest(body),recordVersion:version}};
}
export function reportTaskDelivery(body:Record<string,any>,actor:string,version:number,at:string,statement:string,evidence:ImplementationSourceReference[]):TaskAccountability {
  const current:TaskAccountability=body.accountability||emptyTaskAccountability(),hash=taskContractDigest(body);
  if(actor!==body.assignee||current.acceptance?.actor!==actor||current.acceptance.contractSha256!==hash)throw Error('Current acceptance by the assigned member is required');
  if(!statement.trim()||!evidence.length)throw Error('Delivery requires a statement and exact evidence references');
  return {...current,delivery:{actor,at,recordVersion:version,contractSha256:hash,statement,evidence},outcomeReview:null};
}
export function reviewTaskOutcome(body:Record<string,any>,actor:string,version:number,at:string,statement:string,evidence:ImplementationSourceReference[],authorityReference:string,classification:TaskOutcomeReview['classification']):TaskAccountability {
  const current:TaskAccountability=body.accountability||emptyTaskAccountability(),hash=taskContractDigest(body);
  if(!current.delivery||current.delivery.contractSha256!==hash)throw Error('Current delivery evidence is required');
  if(actor===body.assignee||actor===current.delivery.actor)throw Error('The outcome reviewer must be independent of the person reporting delivery');
  if(!authorityReference||!statement.trim()||!evidence.length||!['SUPPORTED','NOT_SUPPORTED','INCONCLUSIVE'].includes(classification))throw Error('Delegated outcome review and exact evidence are required');
  return {...current,outcomeReview:{actor,at,recordVersion:version,contractSha256:hash,statement,evidence,authorityReference,classification}};
}
