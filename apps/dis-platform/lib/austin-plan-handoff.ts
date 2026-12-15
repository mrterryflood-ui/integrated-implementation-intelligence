import {AUSTIN_RESOURCE_PATHWAYS,isAustinPriority,type AustinPriority} from './austin-resource-pathways';
import {PLANNING_SCHEMA,PLANNING_SECTIONS,type PlanningReport,type SectionId} from './planning-fields';
export const AUSTIN_PLAN_TTL=20*60*1000;
export const AUSTIN_PLAN_PREFIX='panorama.austin-plan.';
export const AUSTIN_PLAN_STATUSES={exploring:'Exploring options',contact:'Plan to contact a source',waiting:'Waiting for a response',barrier:'Encountered a barrier','self-confirmed':'Self-reported addressed'} as const;
export type AustinPlanStatus=keyof typeof AUSTIN_PLAN_STATUSES;
export const CHECK_TIMES=['Today','This week','Later','Unsure'] as const;
export const CHECK_BARRIERS=['Cost','Timing','Getting there','Access or language','No reply yet','Something else or unsure','Nothing else right now'] as const;
export type AustinCheck={timing:typeof CHECK_TIMES[number];barrier:typeof CHECK_BARRIERS[number];hasNextStep:boolean};
export type AustinPlanChoice={priority:AustinPriority;status:AustinPlanStatus;check?:AustinCheck};
export function describeCheck(check:AustinCheck){
 return 'Check-in at preparation · '+check.timing+' · '+check.barrier+(check.hasNextStep?' · I have a next step':'');
}
function validateCheck(value:unknown):AustinCheck{
 if(!plain(value)||Object.keys(value).length!==3||!CHECK_TIMES.some(t=>t===value.timing)||!CHECK_BARRIERS.some(b=>b===value.barrier)||typeof value.hasNextStep!=='boolean')throw Error('Invalid check-in.');
 return {timing:value.timing as AustinCheck['timing'],barrier:value.barrier as AustinCheck['barrier'],hasNextStep:value.hasNextStep};
}
type SessionStore=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;
type Preparation={schemaVersion:'panorama.austin-plan.v1';createdAt:number;expiresAt:number;choices:AustinPlanChoice[]};
export const austinPlanNonce=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export function validAustinPlanStatus(value:unknown):value is AustinPlanStatus{return typeof value==='string'&&Object.hasOwn(AUSTIN_PLAN_STATUSES,value);}
function plain(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function validateChoices(value:unknown):AustinPlanChoice[]{
 if(!Array.isArray(value)||value.length<1||value.length>Object.keys(AUSTIN_RESOURCE_PATHWAYS).length)throw Error('Choose at least one valid need.');
 const seen=new Set<string>();
 return value.map(item=>{
  if(!plain(item)||Object.keys(item).length!==(Object.hasOwn(item,'check')?3:2)||!isAustinPriority(item.priority)||!validAustinPlanStatus(item.status)||seen.has(item.priority))throw Error('Invalid or duplicate need.');
  seen.add(item.priority);return {priority:item.priority,status:item.status,...(Object.hasOwn(item,'check')?{check:validateCheck(item.check)}:{})};
 });
}
export function austinHandoffChoices(priorities:readonly string[],progress:Record<string,string>,checks:Partial<Record<AustinPriority,AustinCheck>>={}):AustinPlanChoice[]{
 return validateChoices(priorities.map(priority=>({priority,status:progress[priority]??'exploring',...(isAustinPriority(priority)&&checks[priority]?{check:checks[priority]}:{})})));
}
export function writeAustinPlan(storage:SessionStore,nonce:string,choices:AustinPlanChoice[],now=Date.now()){
 if(!austinPlanNonce(nonce))throw Error('Invalid preparation reference.');
 const preparation:Preparation={schemaVersion:'panorama.austin-plan.v1',createdAt:now,expiresAt:now+AUSTIN_PLAN_TTL,choices:validateChoices(choices)};
 const old:string[]=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(AUSTIN_PLAN_PREFIX))old.push(key);}
 for(const key of old)storage.removeItem(key);
 storage.setItem(AUSTIN_PLAN_PREFIX+nonce,JSON.stringify(preparation));
}
export function discardAustinPlan(storage:SessionStore,nonce:string){if(austinPlanNonce(nonce))storage.removeItem(AUSTIN_PLAN_PREFIX+nonce);}
export function readAustinPlan(storage:SessionStore,nonce:string,now=Date.now()):Preparation|null{
 if(!austinPlanNonce(nonce))return null;
 const key=AUSTIN_PLAN_PREFIX+nonce;const value=storage.getItem(key);if(!value)return null;
 try{
  if(value.length>4096)throw Error('Invalid preparation');
  const data:unknown=JSON.parse(value);
  if(!plain(data)||Object.keys(data).length!==4||data.schemaVersion!=='panorama.austin-plan.v1'||typeof data.createdAt!=='number'||typeof data.expiresAt!=='number'||!Number.isSafeInteger(data.createdAt)||!Number.isSafeInteger(data.expiresAt)||data.createdAt>now+60000||data.expiresAt-data.createdAt!==AUSTIN_PLAN_TTL||data.expiresAt<=now)throw Error('Expired or invalid preparation');
  return {schemaVersion:'panorama.austin-plan.v1',createdAt:data.createdAt,expiresAt:data.expiresAt,choices:validateChoices(data.choices)};
 }catch{storage.removeItem(key);return null;}
}
/** Transform only enumerated choices into the existing versioned private draft format. No provider or partner call. */
export function austinPlanReport(input:AustinPlanChoice[]):PlanningReport{
 const choices=validateChoices(input),sections=Object.fromEntries(PLANNING_SECTIONS.map(([id])=>[id,''])) as Record<SectionId,string>;
 sections.question='How can I coordinate these needs and follow through on the support I choose?';
 sections.scope='Austin, Texas. Account-holder selected needs and statuses, not verified eligibility or service delivery.';
 sections.gaps=choices.map(c=>c.priority+' — '+AUSTIN_PLAN_STATUSES[c.status]+(c.check?'\n'+describeCheck(c.check):'')).join('\n');
 sections.assets=choices.map(c=>c.priority+'\n'+AUSTIN_RESOURCE_PATHWAYS[c.priority].links.map(([label,href])=>label+': '+href).join('\n')).join('\n\n');
 sections.implementation=choices.map(c=>c.priority+' — '+AUSTIN_RESOURCE_PATHWAYS[c.priority].next+' Confirm who is responsible and when to follow up.').join('\n');
 sections.measures='Track referral acknowledgment, accepted responsibility, actual service delivery, self-reported experience and independently reviewed benefit separately. Revisit any unresolved barrier.';
 sections.risks='Check scheduling, cost, accessibility, childcare and transportation together. Do not assume the causes, provider participation, eligibility or availability.';
 sections.questions=choices.filter(c=>c.status==='barrier'||c.status==='waiting'||c.check).map(c=>c.priority+(c.check?' — Is this timing still right? What has changed, and would you like help contacting a service or finding another option?':' — What is blocking progress, who can help, and what is the next follow-up?')).join('\n');
 return {schemaVersion:PLANNING_SCHEMA,title:'My Austin resource and follow-through plan',sections};
}
