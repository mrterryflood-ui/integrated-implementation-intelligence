// Resident "Where do I stand?" self-check. Runs entirely in the browser: answers are not sent or stored.
// Domains follow the CMS Accountable Health Communities health-related social needs areas
// (housing, food, transportation, utilities, interpersonal safety) plus the supplemental areas
// residents most often ask about. The wording here is Panorama's own plain-language version:
// it is NOT the validated CMS instrument, and the result is a conversation starter, not a diagnosis
// or an eligibility decision.

export type Answer='often'|'sometimes'|'never';
export type DomainId='housing'|'food'|'utilities'|'transportation'|'safety'|'family'|'childcare-education'|'work-income'|'health-access'|'legal';
export type Resource={label:string;detail:string;href:string};
export type Domain={id:DomainId;label:string;short:string;questions:{id:string;text:string}[];resources:Resource[];sensitive?:boolean};

const CALL_211:Resource={label:'211 — local help line',detail:'Call or text 211, any time, for local food, rent, utility and other programs.',href:'tel:211'};

export const NEEDS_DOMAINS:readonly Domain[]=[
 {id:'housing',label:'Housing',short:'A safe, stable place to live',questions:[
  {id:'housing-worry',text:'In the past year, have you worried about losing your housing or being asked to leave?'},
  {id:'housing-conditions',text:'Does your home have problems like pests, mold, no heat, or water leaks?'}],
  resources:[{label:'Find affordable housing near you',detail:'Public housing, HUD-assisted and income-restricted apartments by ZIP code.',href:'/housing'},CALL_211]},
 {id:'food',label:'Food',short:'Enough food for everyone at home',questions:[
  {id:'food-worry',text:'In the past year, did you worry food would run out before you had money to buy more?'},
  {id:'food-ran-out',text:'In the past year, did the food you bought run out with no money to get more?'}],
  resources:[{label:'SNAP (food benefits)',detail:'Federal food assistance, applied for through your state.',href:'https://www.fna.usda.gov/snap/state-directory'},CALL_211]},
 {id:'utilities',label:'Utilities',short:'Power, water, gas, phone',questions:[
  {id:'utilities-shutoff',text:'In the past year, has a utility company shut off service or threatened to?'}],
  resources:[{label:'Energy bill help (LIHEAP)',detail:'Federal program that helps with heating and cooling bills.',href:'https://www.usa.gov/help-with-energy-bills'},CALL_211]},
 {id:'transportation',label:'Getting around',short:'Rides to work, care and errands',questions:[
  {id:'transport-missed',text:'In the past year, has lack of transportation kept you from appointments, work or getting what you need?'}],
  resources:[CALL_211]},
 {id:'work-income',label:'Work and income',short:'Jobs, pay and benefits',questions:[
  {id:'income-bills',text:'How often is it hard to pay for basics like rent, food or medicine?'},
  {id:'work-want',text:'Would you like help finding work or a better-paying job?'}],
  resources:[{label:'American Job Centers',detail:'Free job search, training and career help.',href:'https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx'},CALL_211]},
 {id:'childcare-education',label:'Childcare and education',short:'School, childcare, classes for you or your kids',questions:[
  {id:'childcare-gap',text:'Do problems with childcare make it hard to work, study or keep appointments?'},
  {id:'education-want',text:'Would you like help with school, a GED, English classes or job training?'}],
  resources:[{label:'Childcare search',detail:'Federal site that points to your state childcare search and help paying.',href:'https://childcare.gov/'},CALL_211]},
 {id:'health-access',label:'Health care',short:'Insurance, doctors, medicine',questions:[
  {id:'health-skip',text:'In the past year, did you skip care or medicine because of cost?'},
  {id:'health-coverage',text:'Are you without health insurance, or unsure what yours covers?'}],
  resources:[{label:'Find a community health center',detail:'Sliding-fee clinics, including for people without insurance.',href:'https://findahealthcenter.hrsa.gov/'},{label:'988 Suicide & Crisis Lifeline',detail:'Call or text 988 for emotional support, any time.',href:'tel:988'}]},
 {id:'family',label:'Family and relationships',short:'Stress at home, caregiving, parenting',questions:[
  {id:'family-strain',text:'How often does stress at home, caregiving or a relationship make daily life hard?'}],
  resources:[{label:'Childhelp National Child Abuse Hotline',detail:'Call 1-800-422-4453 for parenting stress or worries about a child.',href:'tel:18004224453'},CALL_211]},
 {id:'safety',label:'Personal safety',short:'Feeling safe with the people around you',sensitive:true,questions:[
  {id:'safety-hurt',text:'Does anyone in your life physically hurt you, threaten you, or make you feel afraid?'},
  {id:'safety-control',text:'Does anyone control your money, phone, or where you can go?'}],
  resources:[{label:'National Domestic Violence Hotline',detail:'Call 1-800-799-7233 or text START to 88788. Free and confidential, 24/7.',href:'tel:18007997233'},{label:'In danger right now? Call 911',detail:'If you cannot talk, many areas accept texts to 911.',href:'tel:911'}]},
 {id:'legal',label:'Legal help',short:'Eviction, debt, benefits, records',questions:[
  {id:'legal-issue',text:'Are you dealing with a legal problem such as eviction, debt collection, a benefits denial or a record?'}],
  resources:[{label:'Find free civil legal aid',detail:'Legal Services Corporation directory of free legal aid offices.',href:'https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help'},CALL_211]},
];

export type Answers=Record<string,Answer|undefined>;
export type Standing='needs-help'|'at-risk'|'doing-ok'|'unanswered';
export type DomainResult={id:DomainId;label:string;standing:Standing;answered:number;asked:number;sensitive:boolean;resources:Resource[]};

const weight:Record<Answer,number>={often:2,sometimes:1,never:0};

/** A domain the resident did not choose is never scored. Unanswered is not "doing OK". */
export function scoreDomain(domain:Domain,answers:Answers):DomainResult{
 const given=domain.questions.map(q=>answers[q.id]).filter((a):a is Answer=>a==='often'||a==='sometimes'||a==='never');
 const total=given.reduce((s,a)=>s+weight[a],0),top=Math.max(0,...given.map(a=>weight[a]));
 // Any safety concern, however rare, is treated as needing help.
 const standing:Standing=!given.length?'unanswered':domain.sensitive&&total>0?'needs-help':top===2||total>=2?'needs-help':total===1?'at-risk':'doing-ok';
 return {id:domain.id,label:domain.label,standing,answered:given.length,asked:domain.questions.length,sensitive:!!domain.sensitive,resources:domain.resources};
}

export function scoreSelected(selected:readonly DomainId[],answers:Answers):DomainResult[]{
 const order:Record<Standing,number>={'needs-help':0,'at-risk':1,'unanswered':2,'doing-ok':3};
 return NEEDS_DOMAINS.filter(d=>selected.includes(d.id)).map(d=>scoreDomain(d,answers)).sort((a,b)=>order[a.standing]-order[b.standing]);
}

export const STANDING_TEXT:Record<Standing,string>={'needs-help':'You asked for help here','at-risk':'Worth watching','doing-ok':'Doing OK right now','unanswered':'Skipped'};

/**
 * The summary a resident may choose to hand to a provider. Only domains the resident ticked to share
 * are included. Personal safety is excluded unless the resident separately confirmed it, because a
 * shared note can be seen by the person causing harm.
 */
export function providerSummary(results:readonly DomainResult[],share:readonly DomainId[],safetyConfirmed:boolean,date=new Date()):string{
 const rows=results.filter(r=>share.includes(r.id)&&(!r.sensitive||safetyConfirmed)&&r.standing!=='unanswered');
 if(!rows.length)return '';
 const lines=rows.map(r=>`- ${r.label}: ${STANDING_TEXT[r.standing]} (${r.answered} of ${r.asked} questions answered)`);
 return ['Panorama self-check — shared by the resident',`Date: ${date.toISOString().slice(0,10)}`,'Areas the resident chose to share:',...lines,'',
  'How to read this: these are the resident\'s own answers to short plain-language questions. It is not a validated screening score, diagnosis or eligibility decision. Please confirm needs with the resident directly.'].join('\n');
}
