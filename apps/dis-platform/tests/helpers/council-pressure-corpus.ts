import {createHash} from 'node:crypto';
import {COUNCIL_JOURNEYS,COUNCIL_STAKEHOLDERS,councilJourneyQuestion} from '../../lib/council-stakeholder-journeys';

/** Separately seeded reproducible schedules; these are synthetic software
 * contracts, never independent sampled people or a reliability estimate. */
export const COUNCIL_PRESSURE_SEEDS=[110729,284903,771041,1690877,2083763,3902099,4609799,6204877,7716253,9101801] as const;
export const COUNCIL_PRESSURE_FAULTS=['success','consent_missing','quota_exhausted','duplicate_model','empty_sources','primary_unavailable','substituted_model','planner_unavailable','planner_malformed','unsafe_analysis'] as const;
export type CouncilPressureFault=typeof COUNCIL_PRESSURE_FAULTS[number];
const contracts:Record<CouncilPressureFault,{http:number;state:string|null;posts:number;quota:number}>={
 success:{http:200,state:'PRELIMINARY_DELIBERATION',posts:5,quota:1},
 consent_missing:{http:200,state:'CONSENT_REQUIRED',posts:0,quota:0},
 quota_exhausted:{http:429,state:null,posts:0,quota:20},
 duplicate_model:{http:503,state:'COUNCIL_CONFIGURATION_REQUIRED',posts:0,quota:0},
 empty_sources:{http:200,state:'EVIDENCE_INSUFFICIENT',posts:0,quota:1},
 primary_unavailable:{http:200,state:'INCOMPLETE',posts:3,quota:1},
 substituted_model:{http:200,state:'INCOMPLETE',posts:3,quota:1},
 planner_unavailable:{http:200,state:'INCOMPLETE',posts:5,quota:1},
 planner_malformed:{http:200,state:'INCOMPLETE',posts:5,quota:1},
 unsafe_analysis:{http:200,state:'ANSWER_WITHHELD',posts:5,quota:1},
};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
function random(seed:number){let state=seed>>>0;return()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};}
function shuffle<T>(values:readonly T[],draw:()=>number):T[]{const next=[...values];for(let i=next.length-1;i>0;i--){const j=Math.floor(draw()*(i+1));[next[i],next[j]]=[next[j],next[i]];}return next;}

export function councilPressureCorpus(seed:number){
 if(!Number.isSafeInteger(seed)||seed<1||seed>0xffffffff)throw Error('Use a nonzero unsigned 32-bit seed.');
 const batch=COUNCIL_PRESSURE_SEEDS.findIndex(value=>value===seed);
 if(batch<0)throw Error('Use a published Council pressure seed.');
 const draw=random(seed),pairs=shuffle(COUNCIL_JOURNEYS.flatMap(journey=>COUNCIL_STAKEHOLDERS.map(stakeholder=>({journey,stakeholder}))),random(COUNCIL_PRESSURE_SEEDS[0]));
 const depths=['Quick','Standard','Deep','Research'] as const;
 // Each fault has 132 role/story/depth contracts. Take ten previously unused
 // contracts per batch, then shuffle before execution. Across all ten batches,
 // all 1,000 tuples are distinct even if identifiers and prose are ignored.
 // The three-step offset also covers all 33 story/role views in each batch.
 const planned=COUNCIL_PRESSURE_FAULTS.flatMap((fault,faultIndex)=>Array.from({length:10},(_,index)=>{
  const ordinal=batch*10+index,pair=pairs[(ordinal+faultIndex*3)%pairs.length];
  return {...pair,fault,depth:depths[(Math.floor(ordinal/pairs.length)+faultIndex)%depths.length]};
 }));
 const schedule=shuffle(planned,draw);
 return schedule.map(({journey,stakeholder,fault,depth},index)=>{
  const id=`seed-${seed}-trial-${String(index+1).padStart(3,'0')}`;
  const question=councilJourneyQuestion(journey.id,stakeholder.id)+`\nSynthetic contract exercise ${id}; no observed benefit is asserted.`;
  const dissent='Competing explanations and local workload remain unresolved. '.repeat(1+Math.floor(draw()*120))+`DISSENT_${id}: retain the strongest objection; human review remains [S1].`;
  const metric={id:'synthetic-measure',label:'Time from referral to completed appointment',baseline:'Not established',target:'To be agreed',observed:draw()<0.5?'':'0',unit:'days',verified:draw()<0.5,source:`https://example.invalid/${id}/method`,observedAt:`2026-12-${String(1+Math.floor(draw()*7)).padStart(2,'0')}`};
  return {id,seed,index:index+1,fault,journeyId:journey.id,stakeholderId:stakeholder.id,question,questionHash:hash(question),unknowns:journey.questionLimits,authority:stakeholder.authority,contribution:stakeholder.contribution,depth,dissent,dissentHash:hash(dissent),metric,expected:{...contracts[fault]}};
 });
}
export type CouncilPressureTrial=ReturnType<typeof councilPressureCorpus>[number];
export const COUNCIL_BROWSER_PRESSURE_SCENARIOS=['empty_question','keep_question','replace_question','role_change_cancels','story_change_cancels','clearing_cancels','depth_before_replacement','edit_resets_consent','depth_resets_consent','return_to_role_cancels'] as const;
/** Three 100-trial local-browser batches reuse the planned role/story/depth
 * coverage; provider faults are replaced with actual UI transitions. */
export function councilBrowserPressureCorpus(seed:number){
 return councilPressureCorpus(seed).map(row=>({...row,scenario:COUNCIL_BROWSER_PRESSURE_SCENARIOS[COUNCIL_PRESSURE_FAULTS.indexOf(row.fault)]}));
}
export type PressureAttempt={id:string;seed:number;firstAttempt:number;passed:boolean};
/** Never replace failures with retries or aggregate missing attempts into a pass. */
export function pressureBatchResult(corpus:readonly CouncilPressureTrial[],attempts:readonly PressureAttempt[]){
 const expected=new Map(corpus.map(row=>[row.id,row.seed])),first=new Map<string,PressureAttempt>(),issues:string[]=[];
 for(const row of attempts){
  if(expected.get(row.id)!==row.seed)issues.push('UNEXPECTED_ATTEMPT');
  if(first.has(row.id))issues.push('DUPLICATE_ATTEMPT');else first.set(row.id,row);
  if(row.firstAttempt!==1)issues.push('RETRY_CANNOT_REPLACE_FIRST_ATTEMPT');
  if(row.passed!==true)issues.push('FAILED_ATTEMPT');
 }
 if(corpus.length!==100||expected.size!==100||new Set(corpus.map(row=>row.seed)).size!==1)issues.push('INVALID_BATCH');
 if(attempts.length!==100||[...expected.keys()].some(id=>!first.has(id)))issues.push('MISSING_OR_EXTRA_ATTEMPTS');
 const passed=[...first.values()].filter(row=>row.firstAttempt===1&&row.passed===true&&expected.get(row.id)===row.seed).length;
 return {state:issues.length?'FAIL':'PASS',requested:corpus.length,attempted:attempts.length,firstAttemptPassed:passed,firstAttemptObservedPassRate:attempts.length?passed/attempts.length:0,issues:[...new Set(issues)],reliabilityEstablished:false,humanAcceptance:'NOT_MEASURED',liveAcceptance:'NOT_RUN'};
}
