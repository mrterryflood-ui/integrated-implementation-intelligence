import {BARRIERS,COVERAGE_STEPS,EVIDENCE_KINDS,HOUSEHOLD_GROUPS,PATHWAYS,PRIORITIES,RESPONSIBLE_ROLES,STATES} from './navigation';
import {validateHelperContact,type HelperContact} from './helper-contact';
import {coverageUtcDay} from './calendar';
export const COVERAGE_PLAN_SCHEMA='panorama.coverage-plan.v1';
export const COVERAGE_HELPER_PLAN_SCHEMA='panorama.coverage-plan.v2';
export type CoverageStepId=typeof COVERAGE_STEPS[number][0];
export type CoverageStep={state:'pending'|'reported'|'confirmation-recorded';responsibleRole:string;dueDate:string;eventDate:string;evidenceKind:string};
export type CoveragePlan={schemaVersion:typeof COVERAGE_PLAN_SCHEMA|typeof COVERAGE_HELPER_PLAN_SCHEMA;state:string;year:number;priorities:string[];paths:{group:string;pathway:string}[];barriers:string[];steps:Record<CoverageStepId,CoverageStep>;reviewDate:string;helperContact?:HelperContact};
export class CoverageInputError extends Error {constructor(message:string){super(message);this.name='CoverageInputError';}}
export function plain(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
function exact(value:Record<string,unknown>,keys:readonly string[]){if(Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))throw new CoverageInputError('Only the coverage checklist fields can be saved. Remove personal identifiers, notes and documents.');}
export function coverageYear(value:unknown):number{if(!Number.isSafeInteger(value)||Number(value)<2014||Number(value)>2100)throw new CoverageInputError('Choose a four-digit coverage year from 2014 to 2100.');return Number(value);}
export function coverageState(value:unknown):string{if(typeof value!=='string'||!STATES.some(s=>s.code===value))throw new CoverageInputError('Choose a state or the District of Columbia.');return value;}
export function validDay(value:unknown):value is string {return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
function day(value:unknown){if(value!==''&&!validDay(value))throw new CoverageInputError('Use a valid calendar date.');return value as string;}
function choice(value:unknown,allowed:readonly string[],message:string){if(typeof value!=='string'||!allowed.includes(value))throw new CoverageInputError(message);return value;}
function choices(value:unknown,allowed:readonly string[]){if(!Array.isArray(value)||value.length>allowed.length||value.some(x=>typeof x!=='string'||!allowed.includes(x))||new Set(value).size!==value.length)throw new CoverageInputError('Choose each listed option only once.');return [...value].sort() as string[];}
export function emptyCoveragePlan(state='TX',year=2027):CoveragePlan{return {schemaVersion:COVERAGE_PLAN_SCHEMA,state,year,priorities:[],paths:[],barriers:[],steps:Object.fromEntries(COVERAGE_STEPS.map(([id])=>[id,{state:'pending',responsibleRole:'unassigned',dueDate:'',eventDate:'',evidenceKind:'none'}])) as CoveragePlan['steps'],reviewDate:''};}
export function validateCoveragePlan(input:unknown,now=new Date()):CoveragePlan {
  if(!plain(input))throw new CoverageInputError('A coverage checklist is required.');
  const withHelper=input.schemaVersion===COVERAGE_HELPER_PLAN_SCHEMA;
  exact(input,['schemaVersion','state','year','priorities','paths','barriers','steps','reviewDate',...(withHelper?['helperContact']:[])]);
  if(input.schemaVersion!==COVERAGE_PLAN_SCHEMA&&!withHelper)throw new CoverageInputError('Unsupported coverage checklist version.');
  let helperContact:HelperContact|undefined;
  if(withHelper){try{helperContact=validateHelperContact(input.helperContact,now);}catch(e){throw new CoverageInputError(e instanceof Error?e.message:'Check the helper contact fields.');}}
  if(!Array.isArray(input.paths)||input.paths.length>12)throw new CoverageInputError('Choose up to 12 household coverage pathways.');
  const paths=input.paths.map(p=>{if(!plain(p))throw new CoverageInputError('Invalid household pathway.');exact(p,['group','pathway']);return {group:choice(p.group,HOUSEHOLD_GROUPS.map(x=>x[0]),'Choose a household group, without names.'),pathway:choice(p.pathway,PATHWAYS.map(x=>x.id),'Choose an official coverage pathway.')};});
  if(new Set(paths.map(p=>p.group+':'+p.pathway)).size!==paths.length)throw new CoverageInputError('A household pathway was included twice.');
  if(!plain(input.steps))throw new CoverageInputError('Coverage progress is missing.');
  exact(input.steps,COVERAGE_STEPS.map(x=>x[0]));
  const steps={} as CoveragePlan['steps'];
  for(const [id] of COVERAGE_STEPS){const raw=input.steps[id];if(!plain(raw))throw new CoverageInputError('Invalid coverage step.');exact(raw,['state','responsibleRole','dueDate','eventDate','evidenceKind']);
    const state=choice(raw.state,['pending','reported','confirmation-recorded'],'Choose the reported evidence state.') as CoverageStep['state'];
    const evidenceKind=choice(raw.evidenceKind,EVIDENCE_KINDS.map(x=>x[0]),'Choose the evidence reviewed.');
    const eventDate=day(raw.eventDate),dueDate=day(raw.dueDate);
    if(eventDate&&eventDate>coverageUtcDay(now))throw new CoverageInputError('An event cannot be recorded as having happened in the future.');
    if(state==='pending'&&(evidenceKind!=='none'||eventDate))throw new CoverageInputError('Pending steps cannot claim evidence or an event date.');
    if(state!=='pending'&&(!eventDate||evidenceKind==='none'))throw new CoverageInputError('Add the event date and evidence source for reported progress.');
    if(state==='confirmation-recorded'&&!['partner-contact','official-notice','insurer-contact'].includes(evidenceKind))throw new CoverageInputError('A confirmation needs a partner, official notice or insurer source. Household experience remains a report.');
    if(state==='confirmation-recorded'&&id==='decision'&&evidenceKind!=='official-notice')throw new CoverageInputError('An eligibility decision confirmation must refer to an official notice you reviewed.');
    if(state==='confirmation-recorded'&&id==='activation'&&evidenceKind!=='insurer-contact')throw new CoverageInputError('Active coverage confirmation must refer to an insurer confirmation you reviewed.');
    if(id==='access'&&state==='confirmation-recorded')throw new CoverageInputError('Record care access as a reported experience; this checklist cannot independently verify it.');
    steps[id]={state,responsibleRole:choice(raw.responsibleRole,RESPONSIBLE_ROLES.map(x=>x[0]),'Choose a responsible role.'),dueDate,eventDate,evidenceKind};
  }
  return {schemaVersion:withHelper?COVERAGE_HELPER_PLAN_SCHEMA:COVERAGE_PLAN_SCHEMA,state:coverageState(input.state),year:coverageYear(input.year),priorities:choices(input.priorities,PRIORITIES.map(x=>x[0])),paths:paths.sort((a,b)=>(a.group+a.pathway).localeCompare(b.group+b.pathway)),barriers:choices(input.barriers,BARRIERS.map(x=>x[0])),steps,reviewDate:day(input.reviewDate),...(withHelper?{helperContact}: {})};
}
