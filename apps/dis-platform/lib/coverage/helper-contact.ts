/** A household's private record of a manual contact. No partner authentication,
 * dispatch, appointment booking or eligibility decision is performed here. */
import {PRIORITIES,RESPONSIBLE_ROLES,type CoverageRoute} from './navigation';
import {coverageUtcDay} from './calendar';

export const HELPER_CHANNELS=[['none','Choose a contact method'],['phone','Phone'],['in-person','In person'],['secure-service','The helper’s secure service']] as const;
export const HELPER_RESPONSES=[['not-recorded','No reply recorded'],['can-help','The helper said they could help'],['waitlisted','The helper reported a waiting list'],['unavailable','The helper reported no capacity'],['declined','The helper could not take this request']] as const;
export const HELPER_REPLY_SOURCES=[['none','Not recorded'],['phone-conversation','A phone conversation with the helper'],['in-person-conversation','An in-person conversation with the helper'],['written-reply','A written reply from the helper']] as const;
export const HELPER_NEXT_STEPS=[['none','Choose the next step'],['contact-helper','Contact the chosen helper'],['wait-for-reply','Follow up if no reply arrives'],['confirm-next-step','Confirm the agreed next step'],['check-waitlist','Check the waiting list'],['find-another-helper','Find another available helper'],['use-official-service','Use the official application service']] as const;
export type HelperContact={sharingChoice:'not-chosen'|'contact-chosen';choiceDate:string;helperRole:string;channel:string;contactDate:string;response:string;responseDate:string;responseSource:string;nextActor:'unassigned'|'household'|'helper';nextStep:string;followUpDate:string;stoppedDate:string};
export class HelperContactInputError extends Error{}
export const emptyHelperContact=():HelperContact=>({sharingChoice:'not-chosen',choiceDate:'',helperRole:'unassigned',channel:'none',contactDate:'',response:'not-recorded',responseDate:'',responseSource:'none',nextActor:'unassigned',nextStep:'none',followUpDate:'',stoppedDate:''});
const fieldNames=Object.keys(emptyHelperContact());
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
function choice(value:unknown,allowed:readonly string[],message:string):string{if(typeof value!=='string'||!allowed.includes(value))throw new HelperContactInputError(message);return value;}
function date(value:unknown):string{if(typeof value!=='string'||value!==''&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value))throw new HelperContactInputError('Use a valid calendar date for helper contact.');return value;}
export function validateHelperContact(input:unknown,now=new Date()):HelperContact{
 if(!object(input)||Object.keys(input).length!==fieldNames.length||!fieldNames.every(k=>Object.hasOwn(input,k)))throw new HelperContactInputError('Save only the listed helper choices and dates. Names, contact details, notices and personal notes are not accepted.');
 const h:HelperContact={
  sharingChoice:choice(input.sharingChoice,['not-chosen','contact-chosen'],'Choose whether you want to contact a helper.') as HelperContact['sharingChoice'],
  choiceDate:date(input.choiceDate),helperRole:choice(input.helperRole,['unassigned','assister','broker','care-team'],'Choose the helper’s role.'),
  channel:choice(input.channel,HELPER_CHANNELS.map(x=>x[0]),'Choose a listed contact method.'),contactDate:date(input.contactDate),
  response:choice(input.response,HELPER_RESPONSES.map(x=>x[0]),'Choose the reply you actually received.'),responseDate:date(input.responseDate),
  responseSource:choice(input.responseSource,HELPER_REPLY_SOURCES.map(x=>x[0]),'Choose the reply source you reviewed.'),
  nextActor:choice(input.nextActor,['unassigned','household','helper'],'Choose who will act next.') as HelperContact['nextActor'],
  nextStep:choice(input.nextStep,HELPER_NEXT_STEPS.map(x=>x[0]),'Choose a listed next step.'),followUpDate:date(input.followUpDate),stoppedDate:date(input.stoppedDate),
 };
 const today=coverageUtcDay(now);
 for(const day of [h.choiceDate,h.contactDate,h.responseDate,h.stoppedDate])if(day&&day>today)throw new HelperContactInputError('A choice, contact, reply or stop date cannot be recorded in the future.');
 if(h.sharingChoice==='not-chosen'&&(h.choiceDate||h.contactDate||h.response!=='not-recorded'||h.stoppedDate))throw new HelperContactInputError('Choose to contact a helper before recording contact or a reply.');
 if(h.sharingChoice==='contact-chosen'&&(!h.choiceDate||h.helperRole==='unassigned'||h.channel==='none'))throw new HelperContactInputError('Record your choice date, the helper’s role and how you plan to contact them.');
 if(h.contactDate&&h.contactDate<h.choiceDate)throw new HelperContactInputError('The contact date cannot be earlier than your choice date.');
 if(h.response==='not-recorded'&&(h.responseDate||h.responseSource!=='none'))throw new HelperContactInputError('A missing reply cannot have a reply date or confirmation source.');
 if(h.response!=='not-recorded'&&(!h.contactDate||!h.responseDate||h.responseSource==='none'||h.responseDate<h.contactDate))throw new HelperContactInputError('A reply needs a prior contact, the date it arrived and the source you reviewed.');
 if(h.nextActor==='helper'&&h.response!=='can-help')throw new HelperContactInputError('Only plan a next action by the helper after recording their reply that they could help.');
 if(h.sharingChoice==='contact-chosen'&&!h.stoppedDate&&(h.nextActor==='unassigned'||h.nextStep==='none'||!h.followUpDate))throw new HelperContactInputError('Choose who acts next, their next step and a follow-up date.');
 if(h.response==='waitlisted'&&h.nextActor!=='household')throw new HelperContactInputError('A waiting list does not assign work to a helper. Keep household follow-up ownership.');
 if(['unavailable','declined'].includes(h.response)&&!h.stoppedDate&&(h.nextActor!=='household'||!['find-another-helper','use-official-service'].includes(h.nextStep)))throw new HelperContactInputError('When the helper cannot take the request, plan another helper or the official service.');
 if(h.followUpDate&&h.followUpDate<(h.responseDate||h.contactDate||h.choiceDate))throw new HelperContactInputError('The follow-up date cannot precede the latest recorded choice, contact or reply.');
 if(h.stoppedDate&&h.stoppedDate<(h.responseDate||h.contactDate||h.choiceDate))throw new HelperContactInputError('The stop date cannot precede the latest recorded choice, contact or reply.');
 return h;
}
export function helperContactStatus(h:HelperContact,now=new Date()):{label:string;capacity:string;next:string;overdue:boolean}{
 const overdue=!!h.followUpDate&&h.followUpDate<coverageUtcDay(now)&&!h.stoppedDate;
 const next=HELPER_NEXT_STEPS.find(x=>x[0]===h.nextStep)?.[1]??'Choose a next step';
 if(h.stoppedDate)return {label:'Contact plan stopped',capacity:'No active help arrangement is claimed.',next:'Use the official route or choose a new helper when you are ready.',overdue:false};
 if(h.sharingChoice!=='contact-chosen')return {label:'Helper contact not chosen',capacity:'Availability is unknown.',next:'Decide whether you want help, then choose whom to contact.',overdue:false};
 if(!h.contactDate)return {label:'Prepared — no contact recorded',capacity:'Availability is unknown.',next,overdue};
 if(h.response==='not-recorded')return {label:'Contact reported — reply not recorded',capacity:'Availability is unknown. Contact alone does not mean help is available.',next,overdue};
 const capacity=h.response==='can-help'?'You recorded that the helper could help as of '+h.responseDate+'. Confirm the agreed scope and next step directly.':h.response==='waitlisted'?'A waiting list was reported. Help is not yet available.':'The helper could not take this request. Another route is needed.';
 return {label:'Helper reply recorded by you',capacity:overdue?'Follow-up is overdue. Reconfirm availability before relying on the earlier reply. '+capacity:capacity,next,overdue};
}
export function helperConversationBrief(plan:{state:string;year:number;priorities:string[];helperContact?:HelperContact},route:CoverageRoute,now=new Date()):string{
 if(!plan.helperContact)throw new HelperContactInputError('Choose to contact a helper before preparing a conversation brief.');
 const h=validateHelperContact(plan.helperContact,now);
 if(h.sharingChoice!=='contact-chosen'||h.stoppedDate)throw new HelperContactInputError('A current choice to contact a helper is required. This brief will stay on your device until you share it.');
 const role=RESPONSIBLE_ROLES.find(x=>x[0]===h.helperRole)?.[1]??'Helper';
 const priorities=plan.priorities.map(id=>PRIORITIES.find(p=>p[0]===id)?.[1]).filter(Boolean);
 return ['MY COVERAGE CONVERSATION BRIEF','Prepared on my device. Panorama has not sent it, contacted a helper or confirmed an appointment.','',`State and coverage year: ${plan.state} / ${plan.year}`,`Helper role I plan to contact: ${role}`,`Official route: ${route.name}`,route.url,'', 'Questions to ask:', '1. Can you help with my state, coverage year and type of application?', '2. What help can you provide, and is there a fee or conflict I should understand?', '3. Are you accepting requests? If not, who else should I contact?', '4. Can you meet my language, accessibility and scheduling needs?', '5. Who will act next, by when, and how will we confirm it?', '6. Which information is necessary, and what secure channel should I use?', ...(priorities.length?['','My selected priorities:',...priorities.map(p=>'- '+p)]:[]),'',`My planned follow-up date: ${h.followUpDate||'Not chosen'}`,'Only share this copy with a helper you choose. Keep identities, income, application numbers, medical details and official notices in the appropriate secure service.','This is preparation, not an official application, eligibility decision, coverage activation or independently verified partner acceptance.'].join('\n');
}
