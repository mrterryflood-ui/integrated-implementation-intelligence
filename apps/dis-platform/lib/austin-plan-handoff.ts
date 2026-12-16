import {AUSTIN_RESOURCE_PATHWAYS,isAustinPriority,type AustinPriority} from './austin-resource-pathways';
import {NATIONAL_SOURCES,isAustin} from './municipal-reference';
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
export type AustinRelocation={city:string;state:string};
const US_STATES=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
export function austinRelocation(value:unknown):AustinRelocation|null{
 if(!plain(value)||Object.keys(value).length!==2||typeof value.city!=='string'||typeof value.state!=='string')return null;
 const city=value.city.trim(),state=value.state.trim().toUpperCase();
 if(!city||city.length>80||!/^\p{L}[\p{L} .,'’\-]*$/u.test(city)||!US_STATES.has(state))return null;
 return {city,state};
}
export function relocationPlace(value:AustinRelocation){return value.city+', '+value.state;}
export function relocationResources(value:AustinRelocation){
 // An explicitly declared Austin move can reuse Austin leads; no inference of jurisdiction from a ZIP.
 return isAustin({...value,center:'Community-wide'})?null:NATIONAL_SOURCES.slice(0,2);
}
type Preparation={schemaVersion:'panorama.austin-plan.v1'|'panorama.austin-plan.v2';createdAt:number;expiresAt:number;choices:AustinPlanChoice[];relocation?:AustinRelocation};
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
export function writeAustinPlan(storage:SessionStore,nonce:string,choices:AustinPlanChoice[],now=Date.now(),move?:AustinRelocation){
 if(!austinPlanNonce(nonce))throw Error('Invalid preparation reference.');
 const relocation=move===undefined?undefined:austinRelocation(move);
 if(move!==undefined&&!relocation)throw Error('Invalid relocation.');
 const preparation:Preparation={schemaVersion:relocation?'panorama.austin-plan.v2':'panorama.austin-plan.v1',createdAt:now,expiresAt:now+AUSTIN_PLAN_TTL,choices:validateChoices(choices),...(relocation?{relocation}:{})};
 const old:string[]=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(AUSTIN_PLAN_PREFIX))old.push(key);}
 for(const key of old)storage.removeItem(key);
 storage.setItem(AUSTIN_PLAN_PREFIX+nonce,JSON.stringify(preparation));
}
export function discardAustinPlan(storage:SessionStore,nonce:string){if(austinPlanNonce(nonce)){storage.removeItem(AUSTIN_PLAN_PREFIX+nonce);storage.removeItem(AUSTIN_PLAN_PREFIX+nonce+'.owner');storage.removeItem(AUSTIN_PLAN_PREFIX+nonce+'.pending');}}
export function readAustinPlan(storage:SessionStore,nonce:string,now=Date.now()):Preparation|null{
 if(!austinPlanNonce(nonce))return null;
 const key=AUSTIN_PLAN_PREFIX+nonce;const value=storage.getItem(key);if(!value)return null;
 try{
  if(value.length>4096)throw Error('Invalid preparation');
  const data:unknown=JSON.parse(value);
  if(!plain(data)||(data.schemaVersion!=='panorama.austin-plan.v1'&&data.schemaVersion!=='panorama.austin-plan.v2')||Object.keys(data).length!==(data.schemaVersion==='panorama.austin-plan.v2'?5:4)||Object.hasOwn(data,'relocation')!==(data.schemaVersion==='panorama.austin-plan.v2')||typeof data.createdAt!=='number'||typeof data.expiresAt!=='number'||!Number.isSafeInteger(data.createdAt)||!Number.isSafeInteger(data.expiresAt)||data.createdAt>now+60000||data.expiresAt-data.createdAt!==AUSTIN_PLAN_TTL||data.expiresAt<=now)throw Error('Expired or invalid preparation');
  const relocation=data.schemaVersion==='panorama.austin-plan.v2'?austinRelocation(data.relocation):null;
  if(data.schemaVersion==='panorama.austin-plan.v2'&&!relocation)throw Error('Invalid relocation.');
  return {schemaVersion:data.schemaVersion as Preparation['schemaVersion'],createdAt:data.createdAt,expiresAt:data.expiresAt,choices:validateChoices(data.choices),...(relocation?{relocation}:{})};
 }catch{discardAustinPlan(storage,nonce);return null;}
}
/** Transform only enumerated choices into the existing versioned private draft format. No provider or partner call. */
export function austinPlanReport(input:AustinPlanChoice[],move?:AustinRelocation):PlanningReport{
 const choices=validateChoices(input),sections=Object.fromEntries(PLANNING_SECTIONS.map(([id])=>[id,''])) as Record<SectionId,string>;
 sections.question='How can I coordinate these needs and follow through on the support I choose?';
 sections.scope='Austin, Texas. Account-holder selected needs and statuses, not verified eligibility or service delivery.';
 sections.gaps=choices.map(c=>c.priority+' — '+AUSTIN_PLAN_STATUSES[c.status]+(c.check?'\n'+describeCheck(c.check):'')).join('\n');
 sections.assets=choices.map(c=>c.priority+'\n'+AUSTIN_RESOURCE_PATHWAYS[c.priority].links.map(([label,href])=>label+': '+href).join('\n')).join('\n\n');
 sections.implementation=choices.map(c=>c.priority+' — '+AUSTIN_RESOURCE_PATHWAYS[c.priority].next+' Confirm who is responsible and when to follow up.').join('\n');
 sections.measures='Track referral acknowledgment, accepted responsibility, actual service delivery, self-reported experience and independently reviewed benefit separately. Revisit any unresolved barrier.';
 sections.risks='Check scheduling, cost, accessibility, childcare and transportation together. Do not assume the causes, provider participation, eligibility or availability.';
 sections.questions=choices.filter(c=>c.status==='barrier'||c.status==='waiting'||c.check).map(c=>c.priority+(c.check?' — Is this timing still right? What has changed, and would you like help contacting a service or finding another option?':' — What is blocking progress, who can help, and what is the next follow-up?')).join('\n');
 if(move!==undefined){
  const location=austinRelocation(move);if(!location)throw Error('Invalid relocation.');
  const place=relocationPlace(location),national=relocationResources(location);
  sections.question='How can I continue my support after moving to '+place+'?';
  sections.scope='New user-declared locality: '+place+'. Prior Austin progress is historical; no new local eligibility, service delivery or provider availability has been verified.';
  sections.gaps=choices.map(c=>c.priority+' — Reassess in '+place+'\nPrior Austin update: '+AUSTIN_PLAN_STATUSES[c.status]+(c.check?'\nPrior '+describeCheck(c.check):'')).join('\n');
  sections.assets=national?national.map(s=>s.label+': '+s.href+' — '+s.purpose).join('\n'):sections.assets;
  sections.implementation=choices.map(c=>c.priority+' — '+AUSTIN_RESOURCE_PATHWAYS[c.priority].next+' Check whether the prior arrangement can continue or needs a new local provider; identify who can help and when to follow up.').join('\n');
  sections.questions=choices.map(c=>c.priority+' — Is this need still relevant? What changed after the move? Confirm current timing, accessibility, cost, jurisdiction and provider response.').join('\n');
  return {schemaVersion:PLANNING_SCHEMA,title:'My resource continuity plan after moving',sections};
 }
 return {schemaVersion:PLANNING_SCHEMA,title:'My Austin resource and follow-through plan',sections};
}

// A tab preparation is public until first opened by a signed-in person. This
// guard prevents accidental reuse after an account switch, not hostile access
// to browser storage. Never copy the person's edits into session storage.
export async function claimAustinPreparation(storage:SessionStore,nonce:string,subject:string){
 if(!subject||!austinPlanNonce(nonce))return null;
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([nonce,subject])));
 const owner=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 const key=AUSTIN_PLAN_PREFIX+nonce+'.owner';
 const existing=storage.getItem(key);
 if(existing!==null&&existing!==owner)return null;
 const prepared=readAustinPlan(storage,nonce);
 if(!prepared)return null;
 if(existing===null)storage.setItem(key,owner);
 return {...prepared,owner};
}

export function isAustinPrivateReceipt(row:unknown,subject:string,organizationId:string){
 return plain(row)&&row.kind==='draft'&&row.visibility==='private'&&
  row.owner_subject===subject&&row.organization_id===organizationId&&
  typeof row.id==='string'&&row.id.length>0&&typeof row.version==='number'&&
  Number.isSafeInteger(row.version)&&row.version>0;
}

// Recovery after an ambiguous save. Only a digest of the attempted content,
// owner, workspace and pre-save ID set is retained in the current tab.
export async function reconcileAustinSave(
 storage:SessionStore,nonce:string,subject:string,org:string,report:PlanningReport,
 read:(url:string)=>Promise<any>,approveRetry:()=>boolean
){
 const stop=()=>Error('Unable to reconcile this Austin save. Check your private drafts before proceeding. No new save was sent.');
 if(!austinPlanNonce(nonce)||!subject||!org)throw stop();
 const key=AUSTIN_PLAN_PREFIX+nonce+'.pending';
 const hash=async(value:unknown)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),v=>v.toString(16).padStart(2,'0')).join('');
 const stable=(value:any):any=>Array.isArray(value)?value.map(stable):plain(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
 const fingerprint=await hash([nonce,subject,org,stable(report)]);
 const marker=storage.getItem(key);
 if(marker&&!marker.startsWith(fingerprint+'.'))throw stop();
 const records:any[]=[];
 let after='';
 for(let i=0;i<20;i++){
  const page=await read('/api/organizations?'+new URLSearchParams({organizationId:org,kind:'draft',...(after?{after}:{})}));
  if(page?.organization?.id!==org||page.me?.subject_id!==subject||!['admin','facilitator','contributor'].includes(page.me.role)||!Array.isArray(page.records))throw stop();
  for(const r of page.records){
   if(!isAustinPrivateReceipt({...r,organization_id:org},subject,org)||!austinPlanNonce(r.id))throw stop();
   records.push(r);
  }
  if(page.nextCursor===null){after='';break;}
  if(!austinPlanNonce(page.nextCursor)||page.nextCursor===after)throw stop();
  after=page.nextCursor;
 }
 if(after)throw stop();
 const ids=records.map(r=>r.id).sort();
 const snapshot=async(values:string[])=>fingerprint+'.'+await hash([nonce,values]);
 const before=await snapshot(ids);
 if(storage.getItem(key)!==marker)throw stop();
 if(marker===null){storage.setItem(key,before);return null;}
 if(marker===before){
  if(!approveRetry())throw stop();
  return null;
 }
 const matches=records.filter(r=>r.title===report.title.trim()&&r.version===1);
 for(const candidate of matches){
  if(await snapshot(ids.filter(id=>id!==candidate.id))!==marker)continue;
  const {record}=await read('/api/organizations?'+new URLSearchParams({organizationId:org,recordId:candidate.id}));
  if(!isAustinPrivateReceipt(record,subject,org)||record.id!==candidate.id||record.version!==1||record.digest!==candidate.digest||
    record.body?.baseBaselineId!==null||record.body?.baseReference!==null||record.body?.originalUploadId!==null||
    JSON.stringify(stable(record.body?.report))!==JSON.stringify(stable(report)))throw stop();
  return record;
 }
 throw stop();
}
