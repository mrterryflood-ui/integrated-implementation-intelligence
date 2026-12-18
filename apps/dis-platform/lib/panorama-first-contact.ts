/** Local, bounded navigation. No network, persistence, diagnosis or eligibility decision.
 * Guidance sources are documented in panorama-page-evidence; clinical validation is pending. */
import {livedNeed,type Need} from './lived-needs';
export type ContactDepth = 'simple' | 'guided' | 'professional';
export type ContactIntent = 'help' | 'understand' | 'opportunities' | 'research';
export type SafetyRoute = 'potential-emergency' | 'urgent-maternal' | 'time-sensitive-health' | 'social-crisis' | 'safeguarding' | 'uncertain' | 'routine';
export const CONTACT_LIMIT = 2400;
export const SELF_DESCRIBED_ROLES = ['Veteran', 'Parent or caregiver', 'Single parent', 'Community health worker', 'Researcher', 'Community organization', 'Healthcare professional', 'Funder or policymaker'] as const;
export const OPTIONAL_PERMISSIONS = [
 {id:'location',label:'Location personalization',purpose:'Use a location you choose to tailor local suggestions.'},
 {id:'intelligence',label:'Personalized intelligence feeds',purpose:'Tailor information to the interests you choose.'},
 {id:'funding',label:'Funding matching',purpose:'Use your chosen goals to suggest assistance or organizational opportunities.'},
 {id:'wellness',label:'Private wellness personalization',purpose:'Use explicitly provided wellness preferences in an authorized private workspace.'},
 {id:'research',label:'Research opportunity matching',purpose:'Suggest research opportunities. Participation requires separate consent.'},
 {id:'social',label:'Public social profile links',purpose:'Include public profile links only when you explicitly choose to share them.'},
 {id:'feedback',label:'Optional improvement feedback',purpose:'Allow optional feedback collection when a governed collection pathway is available.'},
] as const;
export type OptionalPermission = typeof OPTIONAL_PERMISSIONS[number]['id'];
export function defaultOptionalPermissions():Record<OptionalPermission,boolean>{return Object.fromEntries(OPTIONAL_PERMISSIONS.map(p=>[p.id,false])) as Record<OptionalPermission,boolean>;}
export type ContactPath = {id:string;title:string;href:string;description:string;reason:string};
export type ContactRoute = {need?:Need;safety:SafetyRoute;heading:string;message:string;primary:ContactPath|null;related:ContactPath[];mentionedRoles:string[];reason:string;limits:string};
const paths:Record<string,ContactPath>={
 childcare:{id:'childcare',title:'Childcare and family support',href:'/marketplace?category=childcare',description:'Explore childcare, practical questions about evening care, and family assistance in one place.',reason:'You mentioned childcare or a child-care schedule.'},
 veteran:{id:'veteran',title:'Veteran and family resources',href:'/marketplace?category=veteran',description:'Explore official veteran resources and confirm each program’s service area and eligibility.',reason:'You mentioned veteran or military support.'},
 community:{id:'community',title:'Community support',href:'/marketplace?category=community',description:'Explore food, housing, transportation and local navigation pathways.',reason:'You asked about a practical support need.'},
 assistance:{id:'assistance',title:'Personal assistance and benefits',href:'/marketplace?category=funding&track=individual',description:'Explore personal assistance and training routes. Qualification and availability require confirmation.',reason:'Assistance may be relevant to the goal you expressed; no financial hardship is assumed.'},
 opportunities:{id:'opportunities',title:'Choose an opportunity pathway',href:'/marketplace?category=funding',description:'Choose whether you are exploring assistance for a person or family, or funding for an organization. The applicant type determines which sources are relevant.',reason:'A grant request alone does not tell us the applicant type. You can choose the appropriate track without an eligibility assumption.'},
 funding:{id:'funding',title:'Organizational funding',href:'/marketplace?category=funding&track=organization',description:'Use official notices and GrantPath to investigate applicant fit, current deadlines and implementation capacity.',reason:'You asked about grants or support for an organization.'},
 prevention:{id:'prevention',title:'Gun violence prevention and community safety',href:'#consult',description:'Explore aggregate firearm-harm evidence, community prevention and implementation options. A capability plan is not a live data exchange or an individual risk assessment.',reason:'You asked about understanding or preventing firearm or community violence.'},
 research:{id:'research',title:'Research and implementation',href:'/research-program',description:'Explore evidence, questions, methods and local fit. Recruitment requires separate research governance.',reason:'You asked to explore or conduct research.'},
 understand:{id:'understand',title:'Understand the problem with DIS',href:'#council',description:'Bring your public question to the existing inquiry and evidence tools. Review external-research choices before sending it.',reason:'You asked why a system behaves as it does or how it could improve.'},
 coverage:{id:'coverage',title:'Health coverage and local help',href:'/coverage',description:'Find official coverage pathways and prepare questions for a qualified assister.',reason:'You mentioned coverage or being uninsured.'},
 rosetta:{id:'rosetta',title:'Explore perspectives and evidence',href:'/rosetta',description:'Inspect sources, assumptions, differences and explanations at your preferred depth.',reason:'Understanding the evidence may help you compare next steps.'},
};
const normalized=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/\s+/g,' ').toLowerCase();
/** Population-level inquiry only. Never infer an individual's dangerousness
 * or select an incident/operational pathway from a public prevention question. */
export function isPreventionInquiry(question:string):boolean{
 const q=normalized(question.slice(0,CONTACT_LIMIT));
 return /\b(?:gun violence|firearm violence|community violence|firearm injur(?:y|ies)|gun-related harm)\b/.test(q)&&/\b(?:prevent(?:ion|ing)?|research|study|studies|evidence|policy|programs?|evaluation|public health|funding|grants?)\b/.test(q);
}
function active(text:string,patterns:RegExp[]):boolean{
 return patterns.some(pattern=>{const all=new RegExp(pattern.source,'g');for(const match of text.matchAll(all)){
  const before=text.slice(Math.max(0,match.index!-44),match.index);
  // A missed message is not a loss of consciousness. Examine every
  // occurrence separately so a second urgent statement remains visible.
  if(/^(?:not responding|does not respond|unresponsive)$/.test(match[0])){
   const after=text.slice(match.index!+match[0].length);
   if(/\b(?:office|bank|social worker|agency|department|clinic|website|portal|helpline|hotline|company|insurer|school|landlord|caseworker|case worker|provider|referral team|benefits team)(?: is| has been| was| still| is still)? $/.test(before)
    ||/^ to (?:my |our |the )?(?:messages?|emails?|calls?|requests?|texts?|application|appeal)\b/.test(after))continue;
  }
  // Discount only this explicitly educational occurrence. A separate current
  // symptom in the same question must still take precedence over research.
  if(match[0]==='stroke'&&/\b(?:study|studying|research|researching|teach|teaching|learn about|learning about)\s+(?:about\s+)?$/.test(before)&&/^\s+(?:prevention|research|rehabilitation|education|awareness)\b/.test(text.slice(match.index!+match[0].length)))continue;
  // Only direct denial of this matched symptom is discounted. “No insurance”
  // never negates another concern. Uncertainty is never treated as a denial.
  if(!/(?:\bno|\bnot|\bwithout|\bdeny|\bdenies|\bdon't have|\bdo not have|\bsin)\s+(?:(?:any|current|currently|new)\s+)?$/.test(before))return true;
 }return false;});
}
function recentBirth(text:string):boolean{
 if(active(text,[/\b(?:recently gave birth|gave birth (?:recently|today|yesterday|last week|last month))\b/]))return true;
 const words:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
 const pattern=/\b(?:gave birth|had (?:a |my )?baby) (\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (day|week|month)s? ago\b/;
 for(const match of text.matchAll(new RegExp(pattern.source,'g'))){
  const age=words[match[1]]??Number(match[1]),limit={day:365,week:52,month:12}[match[2]]!;
  if(age>=0&&age<=limit&&active(text.slice(Math.max(0,match.index!-44),match.index!+match[0].length),[pattern]))return true;
 }
 return false;
}
export function safetyRoute(question:string):SafetyRoute{
 const q=normalized(question.slice(0,CONTACT_LIMIT));
 if(active(q,[/\b(?:medical emergency|chest pain|chest pressure|heart attack|stroke|choking|can't breathe|cannot breathe|cant breathe|difficulty breathing|trouble breathing|severe shortness of breath|unconscious|unresponsive|not breathing|stopped breathing|not responding|does not respond|won't wake|wont wake|can't wake|cannot wake|uncontrolled bleeding|bleeding won't stop|overdose|kill myself|killing myself|suicide attempt|thinking (?:about|of) suicide|thoughts of suicide|suicidal|want to die)\b/,/\b(?:mi (?:madre|padre|bebe|hijo|hija) no responde|no puedo respirar|me duele el pecho|dolor (?:de|en el) pecho|pienso en suicidarme|quiero matarme|ataque cardiaco|derrame cerebral|inconsciente|sangrado incontrolable|sobredosis|quiero morir)\b/]))return 'potential-emergency';
 // A bounded classifier cannot safely characterize content it did not inspect.
 if(question.length>CONTACT_LIMIT)return 'uncertain';
 // Check pregnancy and warning expressions independently: the same concern
 // cannot disappear merely because the person mentions pregnancy last.
 // CDC Hear Her supports immediate care for these warning signs; this bounded
 // navigation rule is not a diagnosis or a comprehensive maternal assessment.
 const maternalContext=active(q,[/\b(?:pregnant|pregnancy|postpartum|post-partum|embarazada|embarazo|posparto|postparto|acabo de dar a luz)\b/])||recentBirth(q);
 if(maternalContext&&active(q,[/\b(?:(?:severe|persistent|sudden(?: severe)?|worst) headaches?|headaches? (?:that )?(?:won't go away|will not go away|does not go away|is getting worse|keeps getting worse)|dolor (?:fuerte |intenso |persistente )?de cabeza (?:fuerte|intenso|persistente|que no se quita)|(?:fuerte|intenso|persistente) dolor de cabeza|dolor (?:fuerte|intenso) de cabeza|vision borrosa|veo borroso|cambios en la vision|blurred vision|blurry vision|vision (?:changes?|is (?:blurry|blurred))|changes? in (?:my |her |the )?vision|seeing (?:spots|double)|blind spots)\b/]))return 'urgent-maternal';
 if(active(q,[/\b(?:blood in (?:my |the |his |her )?urine|bloody urine|peeing blood|hematuria|sangre en (?:la |mi )?orina)\b/]))return 'time-sensitive-health';
 if(active(q,[/\b(?:abuse|abused|abusive|domestic violence|unsafe at home|partner (?:hits|hit|hurts|threatens)|being followed|afraid to go home|violencia domestica|mi (?:esposo|esposa|pareja|novio|novia) me (?:pega|golpea|amenaza))\b/]))return 'safeguarding';
 if(active(q,[/\b(?:nowhere to sleep|homeless tonight|can't eat today|evicted today|evicted tomorrow|shelter tonight|no tengo comida|sin hogar)\b/,/\bno food\b(?!\s+(?:allerg(?:y|ies)|stamps?|benefits?|vouchers?|assistance)\b)/]))return 'social-crisis';
 if(active(q,[/\b(?:symptoms?|severe pain|(?:severe|persistent|sudden|worst) headaches?|suicidal|want to die|blood|bleeding|fever|toothache)\b/])||(maternalContext&&active(q,[/\b(?:(?:(?:severe|persistent|sudden(?: severe)?|worst) )?headaches?|(?:(?:blurred|blurry) )?vision(?: changes?)?)\b/])))return 'uncertain';
 return 'routine';
}
const safetyCopy:Record<Exclude<SafetyRoute,'routine'>,{heading:string;message:string}>={
 'potential-emergency':{heading:'Get emergency help now',message:'These words may describe an emergency. In the United States, call 911 or have someone help you reach emergency care now. Outside the U.S., use your local emergency number. Do not wait for this website, an account, or an AI response.'},
 'urgent-maternal':{heading:'Get medical care now',message:'A severe or persistent headache or changes in vision during pregnancy or in the year after giving birth can be an urgent warning sign. Get medical care immediately and tell the clinician you are pregnant or gave birth within the past year. If you cannot reach a clinician, go to an emergency department. If you may be in immediate danger, call your local emergency number. Do not wait for an account, coverage decision or AI response.'},
 'time-sensitive-health':{heading:'Arrange prompt medical assessment',message:'Blood in the urine needs medical assessment even if it has happened for months, is a small amount, or you are unsure it is blood. Contact a clinician or urgent care promptly. If you cannot urinate, have severe pain, heavy bleeding, fainting or other emergency symptoms, seek emergency care. Coverage questions can be addressed alongside getting assessed.'},
 'social-crisis':{heading:'Start with immediate practical support',message:'If you need food or a safe place to stay now, use local crisis and community assistance. In the U.S., call 211 to ask about nearby services. Confirm opening hours and current capacity directly. If anyone is in immediate danger, contact emergency services.'},
 safeguarding:{heading:'Choose a safe way to get support',message:'If it is safe to do so, use a trusted person or an official specialist support service. If you are in immediate danger, contact emergency services. Consider whether someone else can see this device or its browsing history. You do not need to describe what happened here.'},
 uncertain:{heading:'Let’s avoid delaying appropriate help',message:'This website cannot determine how urgent a health or safety concern is. If symptoms are severe, rapidly worsening, or someone may be in immediate danger, contact emergency services. Otherwise, contact an appropriate clinician or support professional promptly. You can continue exploring practical support without providing more private details.'},
};
export function routeFirstContact(question:string,intent?:ContactIntent):ContactRoute{
 const q=normalized(question.slice(0,CONTACT_LIMIT)),safety=safetyRoute(question);
 const mentionedRoles=[...(/\b(?:veteran|military)\b/.test(q)?['Veteran']:[]),...(/\bsingle (?:mother|father|parent)\b/.test(q)?['Single parent']:[]),...(/\b(?:chw|community health worker)\b/.test(q)?['Community health worker']:[])];
 const limits='This is a provisional local navigation rule, not clinical triage, verified eligibility or a diagnosis. You can change the starting point. No question or role is sent by this step.';
 if(safety!=='routine')return {safety,...safetyCopy[safety],primary:null,related:[],mentionedRoles,reason:'Safety guidance is displayed before account, marketplace or model requests.',limits};
 let primary:ContactPath|null=null;
 const organizationalApplicant=/\b(?:nonprofit|non-profit|organization|organisation|foundation|university|research team|our agency|our clinic|our program)\b/.test(q);
 const fundingRequest=/\b(?:grant|grants|funding|fund|finance|financial)\b/.test(q);
 const preventionMission=isPreventionInquiry(question);
 const personalBeneficiary=/\bpersonal\b|\b(?:my|our) (?:family|household|rent|bills|tuition|child|children)\b/.test(q);
 const hint=livedNeed(question);
 const need=(!fundingRequest&&!preventionMission&&(!intent||intent==='help')&&!/\b(?:study|studying|research(?:er|ers|ing)?|studies|trial)\b/.test(q)||hint?.kind==='evidence'&&!fundingRequest&&!preventionMission)?hint:null;
 if(fundingRequest&&personalBeneficiary)primary=paths.assistance;
 else if(organizationalApplicant&&fundingRequest)primary=paths.funding;
 else if(need?.kind==='evidence'||intent==='research'&&!preventionMission)primary=paths.research;
 else if(need?.kind==='pickup')primary=need.href===paths.childcare.href?paths.childcare:paths.community;
 else if(need?.kind==='food'||need?.kind==='ride'||need?.kind==='blocked')primary=paths.community;
 else if(need?.kind==='payroll')primary={id:'payroll',href:need.href,title:need.title,description:need.summary,reason:need.summary};
 else if(/\b(?:childcare|child care|daycare|day care|cuidado infantil)\b/.test(q))primary=paths.childcare;
 else if(preventionMission)primary=paths.prevention;
 else if(intent==='research'||/\b(?:research(?:er|ers|ing)?|recruit|participants|study|studies|studying)\b/.test(q))primary=paths.research;
 else if(intent==='understand'||/\b(?:why|understand|discharge|readmission|implementation)\b/.test(q))primary=paths.understand;
 else if(fundingRequest)primary=/\b(?:my|i|family|household|personal|rent|bills)\b/.test(q)?paths.assistance:paths.opportunities;
 else if(intent==='opportunities'||/\b(?:benefit|benefits|scholarship|training|assistance|opportunities)\b/.test(q))primary=paths.assistance;
 else if(/\b(?:uninsured|insurance|coverage|health plan)\b/.test(q))primary=paths.coverage;
 else if(/\b(?:veteran|military)\b/.test(q))primary=paths.veteran;
 else if(intent==='help'||/\b(?:food|housing|transportation|rent|utility|community service)\b/.test(q))primary=paths.community;
 const related:ContactPath[]=[];
 if(primary?.id==='childcare'){if(mentionedRoles.includes('Veteran'))related.push(paths.veteran);related.push(paths.assistance);}
 else if(primary?.id==='funding')related.push(preventionMission?paths.prevention:paths.research,paths.community);
 else if(primary?.id==='prevention')related.push(paths.rosetta,paths.research);
 else if(primary?.id==='research'||primary?.id==='understand')related.push(paths.rosetta,paths.community);
 else if(primary?.id==='veteran')related.push(paths.community,paths.assistance);
 else if(primary)related.push(paths.coverage,paths.rosetta);
 if(need&&primary)return {safety,need,primary,related,heading:need.title,message:need.summary,reason:need.summary,limits,mentionedRoles};
 return {safety,heading:primary?'A starting point for your question':'Choose the direction that fits',message:primary?.description??'You can find practical support, investigate a question, look for opportunities or explore research. Choose what is useful now; you can change direction at any time.',primary,related:related.filter(p=>p.id!==primary?.id).slice(0,2),mentionedRoles,reason:primary?.reason??'There is not enough context to select a useful route. No role, need or eligibility has been inferred.',limits};
}
