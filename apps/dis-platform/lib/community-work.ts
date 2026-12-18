import {directory,isCounty} from './county-shapes';

export const pathways=[
 {id:'shift',title:'Keep a shift and make pickup',question:'Which part of the day fails first?',measure:'Households confirming both the shift and pickup by day 30 / all households due for review. Show unknowns separately.',steps:[
 ['Resident','Choose the goal and an acceptable contact method.','Ask what would make the plan workable and what may be shared.'],
 ['Navigator','Compare work hours, care closing time, cost and the actual return trip.','If travel takes too long, check alternate care and shift flexibility together.'],
 ['Provider','Confirm eligibility, hours, cost and a real opening with permission.','If silent by the agreed deadline, escalate and offer a second route.'],
 ['Navigator','Ask at days 7 and 30 whether the person finished the shift and made pickup.','Reopen unmet needs. A closed transportation ticket does not prove success.']
 ]},
 {id:'shelter',title:'Respond when a shelter fills',question:'Two guests need accessible transport together. What changes when a site reports full?',measure:'Guests admitted / all guests needing reassignment. Track time to acknowledgment, failed trips and unresolved needs.',steps:[
 ['Shelter operator','Report full, time, version and expiry to the duty lead. Block new assignments and flag rides underway.','A stale status cannot reopen the site. Reconfirm through an approved channel.'],
 ['Duty lead','Acknowledge ownership of each affected trip and contact dispatch.','If no acknowledgment, escalate by the approved backup channel and obtain a read-back.'],
 ['Receiving site','Verify two compatible spaces, staffing, access and the arrival window. Confirm one temporary hold.','If another request takes the last space, keep the request open. Ask for overflow support.'],
 ['Dispatcher','Recheck the hold, guest agreement, official road guidance and accessible transport before a change.','If already moving, obtain a safe interim plan from dispatch. Renew or release the hold.'],
 ['Receiving team','Record arrival and admission for each person separately. Ask whether each need was met.','Reopen any refusal immediately. Confirm the original site independently before reopening.']
 ]},
 {id:'health',title:'Follow up on a community health concern',question:'Does a published signal apply here, and who might miss support?',measure:'People reporting access to the agreed support / all due for contact. Check reporting delays, reach and burden.',steps:[
 ['Analyst','Check source, location, reporting period and denominator with the health authority.','If local coverage is unknown, do not infer cases from regional news.'],
 ['Public health liaison','Confirm current guidance and which services need adjustment.','Escalate conflicting reports to the authority. A map cannot declare an outbreak.'],
 ['Service lead','Check staffing, communication access and outreach options with community partners.','Reach people without data or devices through authorized local channels.'],
 ['Evaluator','Compare access and workload with usual practice. Return findings to residents and public health.','Retain gaps and unknown outcomes. Revisit changes with the affected community.']
 ]},
 {id:'care',title:'Coordinate whole-person follow-up',question:'What does this person want to change, and what makes the next step possible?',measure:'People confirming their chosen outcome / all due for review. Compare access, experience, staff time and cost.',steps:[
 ['Person and chosen supporters','Ask what matters, what has changed, and who may be involved.','Offer an interpreter or accessible alternative. Declining is a valid choice.'],
 ['Care and community team','Review relevant evidence, practical needs and local services with the person.','Resolve conflicting guidance with the appropriate professional. Keep sensitive data in approved systems.'],
 ['Navigator','Agree on one plan, named owners and check-in times. Verify receipt and acceptance separately.','If work, transport, benefits or care access breaks down, revise the plan together.'],
 ['Person and evaluator','Check actual help received and continuing needs. Share authorized lessons with researchers.','Reopen gaps. A proposed four-day planning sequence and six-month review must adapt to need and capacity.']
 ]},
 {id:'improve',title:'Test and sustain a service change',question:'Where does usual practice lose people, and which change should we test?',measure:'Additional confirmed outcomes relative to usual service, incremental cost per gain, staff time and equity gaps.',steps:[
 ['Resident partners','Map intended practice, actual steps and lived experience. Identify the missing voices.','Ask people who stopped using the service what made the next step difficult.'],
 ['Research lead','Review evidence quality, local fit, alternative explanations and a credible comparison.','Without a comparable group, report observed changes without claiming causation.'],
 ['Service owner','Preserve essential elements. Document each adaptation, staffing need and review date.','If burden or unequal access increases, pause and redesign with affected groups.'],
 ['Sponsor','Review reach, adoption, delivery quality, cost and maintenance. Return lessons to partners.','Assign a correction and retest before expanding. Funding eligibility requires separate verification.']
 ]}
] as const;
export type Pathway=typeof pathways[number];
export function validPath(id:string){return pathways.find(p=>p.id===id)}
export const austinArea=(id:string)=>['48453','48209','48491'].includes(id);
export function serviceArea(id:string,city:string){
 if(city==='austin'&&austinArea(id))return 'austin';
 if(city==='sa'&&id==='48029')return 'sa';
 return '';
}
export function publicPlan(id:string,city:string,goal:string){
 const path=validPath(goal);
 if(!isCounty(id)||!path||(city&&serviceArea(id,city)!==city))return null;
 const label=(city==='austin'?'Austin pilot · ':city==='sa'?'San Antonio · ':'')+directory[id]+' ('+id+')';
 return {title:path.title,loe:'Service area '+id+(city?' · '+city:''),loo:'Pathway '+path.id,setting:label,method:path.steps.map(([role,action])=>role+' — '+action).join('\n'),baseline:'UNKNOWN',successMeasure:path.measure,validationPlan:'Compare with usual service and resident feedback. Review unknowns and access gaps. Assign a correction, retest and share aggregate lessons.',resources:'Confirm local capacity, responsible staff, language access and backup channels before starting.'};
}
export function workParams(id:string,city:string,goal:string){
 if(!publicPlan(id,city,goal))return '';
 const params=new URLSearchParams({fips:id,goal});
 if(city)params.set('city',city);
 return params.toString();
}

/** Restrict matching to already-authorized summaries. Case or resident fields are never read here. */
export function localWorkMatches(records:unknown,plan:{loe:string;loo:string}){
 if(!Array.isArray(records))return [];
 return records.filter(row=>row?.kind==='task'&&row.loe===plan.loe&&row.loo===plan.loo);
}
