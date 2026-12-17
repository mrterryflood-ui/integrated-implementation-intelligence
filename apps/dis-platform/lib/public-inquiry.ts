/**
 * Public inquiry boundary: no private identity, no stored user prompt, one model
 * answer per request, depth-aware capacity, and durable caller/global quotas.
 * Saved investigations and private context retain authenticated Council boundaries.
 */
export const PUBLIC_AI_MAX_QUESTION=10000 as const;
export const PUBLIC_AI_MIN_QUESTION=8 as const;
export const PUBLIC_INQUIRY_CAPACITY={
 Quick:{questionCharacters:1000,maxOutputTokens:1000,maxSources:6,abstractCharacters:1400},
 Standard:{questionCharacters:3000,maxOutputTokens:2000,maxSources:6,abstractCharacters:1800},
 Deep:{questionCharacters:6000,maxOutputTokens:4000,maxSources:12,abstractCharacters:2200},
 Research:{questionCharacters:10000,maxOutputTokens:6000,maxSources:12,abstractCharacters:2800},
} as const;
export type PublicDepth=keyof typeof PUBLIC_INQUIRY_CAPACITY;
export function publicInquiryCapacity(depth:unknown="Standard"){
 const selected=typeof depth==="string"&&Object.prototype.hasOwnProperty.call(PUBLIC_INQUIRY_CAPACITY,depth)?depth as PublicDepth:"Standard";
 return {depth:selected,...PUBLIC_INQUIRY_CAPACITY[selected]};
}
const sensitive=/(?:\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b(?:mrn|patient\s*id|account\s*number|ssn|dob|date of birth)\s*[:#=]\s*\S+|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:\+?1[- .]?)?\(?\d{3}\)?[- .]?\d{3}[- .]?\d{4}\b)/i;
export type PublicQuestion={ok:true;question:string}|{ok:false;code:string;message:string};
/** Recognized official-source requests cannot be answered from the public lane's
 * scholarly abstracts. This bounded guard does not locate authoritative sources,
 * infer jurisdiction, assess eligibility or replace general question validation.
 * Research about funding, services and policy remains a supported inquiry.
 */
export type PublicInquiryIntent="GENERAL_EXPLANATION"|"SCIENTIFIC_RESEARCH"|"DECISION_PLANNING"|"OFFICIAL_FUNDING"|"OFFICIAL_RULES"|"SERVICE_DISCOVERY";
function officialSourceCategory(question:string):PublicInquiryIntent|null{
 // Fold accents for bounded intent matching only. Keep original terms for retrieval.
 const es=question.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 if(/\b(?:busca|buscar|encuentra|solicitar|solicito|necesito)\s+(?:(?:una?|las?|los|nuevas?|mas)\s+){0,3}(?:subvenciones|subvencion|becas?|financiamiento|fondos)\b/.test(es))return "OFFICIAL_FUNDING";
 if(/\b(?:busca|buscar|encuentra|necesito|donde hay)\s+(?:(?:una?|las?|los|algun|otra?|mas)\s+){0,3}(?:clinicas?|citas?|transporte|servicios?|recursos?|refugios?|medicos?|bancos? de alimentos)\b|\b(?:clinicas?|medicos?|refugios?)\s+(?:cerca de mi|abiert[ao]s? (?:hoy|ahora))\b/.test(es))return "SERVICE_DISCOVERY";
 if(/\b(?:leyes|reglas|normas|requisitos legales)\s+(?:actuales|vigentes|se aplican)\b/.test(es))return "OFFICIAL_RULES";
 const q=question.toLowerCase().replace(/\bu\.s\./g,"us");
 // Match an operative request, not disconnected words across a story. For
 // example, "law graduate" is not a request for law, and studying funding or
 // planning a referral does not establish a current opportunity or provider.
 // A request to review studies about discovery is still a research question.
 // A separate imperative or explicit availability/eligibility decision is not.
 const discoveryRequest=(pattern:RegExp)=>q.split(/[.!?;\n]/).some(clause=>pattern.test(clause)&&(
  !/^\s*(?:(?:what|how)\s+(?:does|can)\s+(?:the\s+)?(?:research|evidence|literature)|(?:what|which)\s+(?:research|evidence|studies)|(?:review|summarize)\s+(?:the\s+)?(?:research|evidence|literature))\b/.test(clause)
  ||/\b(?:and|then|also)\s+(?:find|locate|list|recommend|identify|discover|apply for|apply to|pursue)\b/.test(clause)));
 const fundingRequest=discoveryRequest(/\b(?:find|identify|discover|list|locate|search|browse|apply for|apply to|pursue)\s+(?:(?:an?|the|more|competitive|available|open|current|us|united|states|federal|state|local|and|research)\s+){0,4}(?:grants?|funding|scholarships?|benefits?|nofo|rfa|rfp)\b/)||/\b(?:grants?|funding|scholarships?|benefits?|nofo|rfa|rfp)\s+(?:(?:are|is|can|we|i|currently|still|now|being)\s+){0,4}(?:open|available|accepting|eligible|apply)\b/.test(q);
 const eligibilityRequest=/\b(?:am|are|is)\s+(?:[\w'-]+\s+){0,6}(?:eligible|qualified)\s+for\b|\b(?:do|does)\s+(?:[\w'-]+\s+){1,6}qualify\s+for\b|\b(?:what|which)\s+(?:(?:are|is)\s+)?(?:the\s+)?(?:current\s+)?(?:eligibility|qualification)\s+(?:requirements|criteria|rules)\s+for\b|\b(?:when\s+(?:is|are)\s+(?:the\s+)?|what\s+(?:is|are)\s+(?:the\s+)?)(?:[\w'-]+\s+){0,4}(?:grant|funding|scholarship|benefit)\s+(?:application\s+)?deadlines?\b/.test(q);
 const fundingPurpose=discoveryRequest(/\b(?:what|which)\s+(?:(?:current|available|us|united|states|federal|state|local|research)\s+){0,3}grants?\b[^.!?;\n]{0,90}\b(?:pay|cover|fund|support|finance|apply|eligible|available|open)\b/);
 const registration=/\b(?:register|registration|grants\.gov account|sam\.gov|unique entity identifier)\b/.test(q)&&/\b(?:grants?|funding)\b/.test(q);
 if(fundingRequest||fundingPurpose||registration||(eligibilityRequest&&/\b(?:grants?|funding|scholarships?|benefits?|nofo|rfa|rfp)\b/.test(q)))return "OFFICIAL_FUNDING";
 const serviceRequest=discoveryRequest(/\b(?:find|locate|list|recommend)\s+(?:me\s+)?(?:(?:an?|the|free|nearby|local|affordable|available|medical|dental|transportation|transport|health|housing)\s+){0,5}(?:services?|clinics?|dentists?|doctors?|providers?|food banks?|shelters?|appointments?)\b/)||/\b(?:services?|clinics?|dentists?|doctors?|providers?|food banks?|shelters?|appointments?)\b[^.!?;\n]{0,65}\b(?:near me|nearest|open now|opening hours|hours today|available today|currently available|accepting (?:new )?(?:patients|clients)|phone number|contact details)\b|\b(?:opening hours|phone number|contact details)\s+(?:of|for)\s+[^.!?;\n]{0,45}\b(?:services?|clinics?|dentists?|doctors?|providers?|food banks?|shelters?)\b/.test(q);
 const serviceAcceptance=discoveryRequest(/\b(?:which|what|where)\b[^.!?;\n]{0,55}\b(?:clinics?|dentists?|doctors?|providers?|services?)\b[^.!?;\n]{0,55}\b(?:accept|accepts|take|takes|cover|covers)\b[^.!?;\n]{0,35}\b(?:medicaid|medicare|insurance|patients|clients|referrals)\b/);
 const directoryRequest=discoveryRequest(/\b(?:find|locate|list|browse|show|search|read)\s+(?:(?:an?|the|public|unfiltered|national|nationwide|local|nearby|available|mental|mental-health|health|veteran|veterans|childcare|childcore|child|care)\s+){0,6}(?:directories|directory|resources?|providers?)\b/);
 const travelRequest=discoveryRequest(/\b(?:what|which|find|show|recommend|list)\b[^.!?;\n]{0,65}\b(?:transportation|transit|bus|commuting|ride)\s+(?:navigation\s+)?(?:options?|routes?|services?)\b|\b(?:i|we)\s+need\s+(?:a\s+)?(?:ride|transportation|transit)\s+(?:to|from|for)\b|\bhow\s+(?:can|do|could)\s+(?:i|we)\s+get\s+(?:to|from)\b[^.!?;\n]{0,60}\b(?:bus|train|transit|transportation)\b/);
 if(serviceRequest||serviceAcceptance||directoryRequest||travelRequest)return "SERVICE_DISCOVERY";
 const rulesRequest=/\b(?:what|which)\s+(?:(?:are|is)\s+)?(?:the\s+)?(?:current|latest|applicable|governing)\s+(?:[\w'-]+\s+){0,2}(?:laws?|regulations?|rules|statutes?|ordinances?|legal requirements|licensing requirements)\b|\b(?:what|which)\s+(?:[\w'-]+\s+){0,3}(?:laws?|regulations?|rules|statutes?|ordinances?|legal requirements|licensing requirements)\s+(?:(?:currently|now|must)\s+)?(?:apply|applies|govern|governs|require|requires|be followed)\b/.test(q);
 const namedRuleSearch=/\b(?:search|browse|find|list|identify)\b[^!?;\n]{0,70}\bfederal register\b/.test(q);
 if(rulesRequest||namedRuleSearch)return "OFFICIAL_RULES";
 return null;
}
/** An explicit source-dependent decision takes precedence over research or
 * planning vocabulary elsewhere in the question. This is bounded classification,
 * not geographic resolution or an assessment of eligibility or service capacity. */
export function publicInquiryIntent(question:string):PublicInquiryIntent{
 const official=officialSourceCategory(question);if(official)return official;
 const es=question.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 if(/\b(?:evidencia cientifica|investigacion cientifica|revision sistematica|ensayos? clinicos?|metaanalisis|(?:que|cual|cuales|hay|busca|buscar|revisa|revisar|resumir|resume)\s+(?:(?:la|los|las)\s+)?(?:estudios|evidencia|investigaciones|intervenciones|hallazgos)|(?:evidencia|estudios|investigaciones)\s+(?:sobre|para|de))\b/.test(es))return "SCIENTIFIC_RESEARCH";
 if(/\b(?:research|studies|study|literature|scientific|systematic review|meta-analysis|trial)\b|\b(?:what|which)\s+evidence\b|\bevidence\s+(?:on|about|for|shows|suggests)\b/i.test(question))return "SCIENTIFIC_RESEARCH";
 if(/^\s*(?:what is|what are|define|explain the meaning of)\b/i.test(question)&&!/[;\n]|\b(?:best|should|choose|decide|then|also)\b/i.test(question))return "GENERAL_EXPLANATION";
 if(/\b(?:plan|planning|coordinate|coordination|implement|implementation|evaluate|evaluation|decision|pilot|compare|feasible|improve)\b/i.test(question))return "DECISION_PLANNING";
 return "GENERAL_EXPLANATION";
}
/** Public navigation is not geographic inference, booking or eligibility. */
export function publicTransitGuidance(question:string):"AUSTIN_TEXAS"|"LOCAL_UNCONFIRMED"|null{
 if(publicInquiryIntent(question)!=="SERVICE_DISCOVERY"||!/\b(?:transportation|transport|transit|bus|train|commuting|ride)\b/i.test(question))return null;
 return /\baustin(?:\s*,\s*|\s+)(?:texas|tx)\b|\bcapmetro\b/i.test(question)?"AUSTIN_TEXAS":"LOCAL_UNCONFIRMED";
}
function scholarlySourceScopeFailure(question:string):string|null{
 const kind=officialSourceCategory(question);
 if(kind==="OFFICIAL_FUNDING")return "This public research route reads scholarly abstracts and cannot verify current funding opportunities or an applicant's eligibility. Check the relevant funder's official notice and application instructions, including the legal entity and jurisdiction. You can ask a general grant-process question or a research question about grant strategy. No external search or AI request was made.";
 if(kind==="SERVICE_DISCOVERY")return "This public research route reads scholarly abstracts and cannot confirm local service availability, opening hours or accepted referrals. Use Find help for service discovery, then confirm the location, current details and requirements with the provider. Research questions about service access remain supported. No external search or AI request was made.";
 if(kind==="OFFICIAL_RULES")return "This public research route reads scholarly abstracts and cannot establish the current governing rules or whether they apply to a particular person or organization. Check the responsible authority's current official rules for the relevant jurisdiction. Research questions about policy effects remain supported. No external search or AI request was made.";
 return null;
}
export function publicQuestion(raw:unknown,depth:unknown="Standard",sourceScope?:"SCHOLARLY_ABSTRACTS"):PublicQuestion{
 if(typeof raw!=='string')return{ok:false,code:'INVALID_QUESTION',message:'Enter a public research question.'};
 const question=raw.trim();
 const maximum=publicInquiryCapacity(depth).questionCharacters;
 if(question.length<PUBLIC_AI_MIN_QUESTION||question.length>maximum)
  return{ok:false,code:'QUESTION_LENGTH',message:`Use a question between 8 and ${maximum} characters for this answer depth.`};
 if(sensitive.test(question))return{ok:false,code:'SENSITIVE_CONTENT',message:'This public AI pilot cannot accept identifiers or private records. Remove them before continuing.'};
 if(sourceScope==="SCHOLARLY_ABSTRACTS"){
  const message=scholarlySourceScopeFailure(question);
  if(message)return{ok:false,code:"AUTHORITATIVE_SOURCE_REQUIRED",message};
 }
 return{ok:true,question};
}
export function publicAiModel(env:Record<string,string|undefined>){
 if(env.DIS_AI_TRANSPORT!=='openrouter')return null;
 const model=(env.AI_GATEWAY_MODEL||'').trim();
 return /^[a-z][a-z0-9_-]{0,49}\/[A-Za-z0-9][A-Za-z0-9._-]{0,119}(?::free)?$/.test(model)&&!model.startsWith("openrouter/")?model:null;
}
function publicAbstractExcerpt(abstract:string,maximum:number):string {
 if(abstract.length<=maximum)return abstract;
 return abstract.slice(0,320)+" […] "+abstract.slice(-(maximum-325));
}
export function publicSourceLeads(sources:Array<{id:string;title:string;url:string;abstract:string|null;year:number|null;doi?:string|null;abstractTruncated?:boolean}>,depth:unknown="Standard"){
 const capacity=publicInquiryCapacity(depth);
 return sources.filter(s=>/^S\d+$/.test(s.id)&&/^https:\/\//.test(s.url)&&Boolean(s.abstract?.trim())).slice(0,capacity.maxSources).map(s=>({...s,abstract:publicAbstractExcerpt(s.abstract || '',capacity.abstractCharacters),abstractTruncated:Boolean(s.abstractTruncated||(s.abstract||'').length>capacity.abstractCharacters)}));
}

/**
 * OpenAlex is a term search, not a conversational model. Sending a long
 * instruction such as "according to recent research ... distinguish ... cite"
 * as the search string can return zero papers even when the scientific topic
 * is well indexed. Extract explicit *user terms* only: never infer synonyms,
 * fabricate research leads, or send confidential records.
 * Two bounded and inspectable search attempts at most; no AI request here.
 */
const RESEARCH_PROMPT_WORDS=new Set("please show shows works supports whether improves".split(" "));
const SPANISH_RESEARCH_NOISE=new Set("intervenciones que cuales cual hay existe existen sobre evidencia estudios estudio investigaciones investigacion intervenciones mejoran mejora segun reciente recientes la las el los de del en para y por con un una se al".split(" "));
const PUBLIC_SEARCH_NOISE=new Set(`a an and are as at according after all also about by can could cite citations conclusion conclusions describe distinguish does do explain evidence for from give has have how in include indicate interventions implementation improve improving into is it its latest links literature methods most of on or our peer peer-reviewed provide recent references research reviewed say scientific science should sources source study studies supporting summarize tell the their this through to uncertainty uncertainties using was were what when where which who why will with would you your strategies outcomes results`.split(" "));
export function publicResearchQueries(question:string):string[]{
 const body=question.split(/\b(?:distinguish|cite|include doi|provide source|provide references|give doi)\b/i,1)[0];
 // Keep accents and combining marks. This constructs lexical queries, not translations.
 const words=body.normalize("NFC").toLowerCase().match(/\p{L}[\p{L}\p{M}\p{N}]*(?:-[\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)||[];
 const spanish=/[¿¡]|\b(?:estudios|evidencia|investigaciones|sobre|después|intervenciones|mejoran|para|salud|del|los|las)\b/i.test(body.normalize("NFC"));
 const terms=[...new Set(words.filter(word=>{
  const folded=word.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  return word.length>=2&&!PUBLIC_SEARCH_NOISE.has(word)&&!RESEARCH_PROMPT_WORDS.has(word)&&!(spanish&&SPANISH_RESEARCH_NOISE.has(folded));
 }))];
 if(!terms.length)return [];
 const focused=terms.slice(-7).join(" ");
 // If an exact topic description is too restrictive, keep the first concrete
 // concepts and the final abbreviation/topic term, never add new concepts.
 const broader=terms.length>4?[terms[0],terms[1],terms[terms.length-1]].join(" "):"";
 return [...new Set([focused,broader].filter(q=>q&&q.length>=3))].slice(0,2);
}

/** Explicit, public-only Rosetta-to-Council navigation. The question and chosen
 * explanation level cross in a URL fragment (not an HTTP query); observations,
 * source notes, identities and permissions never cross. The receiving screen
 * removes the fragment and requires fresh consent before any provider call.
 * Users must choose nonsensitive text; identifier detection is not a DLP guarantee.
 */
export const PANORAMA_INQUIRY_PREFIX="#panorama-inquiry=";
const COUNCIL_DEPTH_BY_LEVEL={Simple:"Quick",Moderate:"Standard",Deep:"Deep",Research:"Research"} as const;
type PanoramaLevel=keyof typeof COUNCIL_DEPTH_BY_LEVEL;
type CouncilDepth=(typeof COUNCIL_DEPTH_BY_LEVEL)[PanoramaLevel];
function panoramaLevel(value:unknown):value is PanoramaLevel{
 return typeof value==="string"&&Object.prototype.hasOwnProperty.call(COUNCIL_DEPTH_BY_LEVEL,value);
}
export function publicPanoramaHandoff(question:unknown,level:unknown):{ok:true;href:string}|{ok:false;message:string}{
 if(!panoramaLevel(level))return {ok:false,message:"Choose an explanation level."};
 const checked=publicQuestion(question,COUNCIL_DEPTH_BY_LEVEL[level]);
 if(!checked.ok)return {ok:false,message:checked.message};
 try{return {ok:true,href:"/"+PANORAMA_INQUIRY_PREFIX+encodeURIComponent(JSON.stringify({question:checked.question,level}))}}
 catch{return {ok:false,message:"This question contains invalid characters. Edit it before continuing."}}
}
export function readPublicPanoramaHandoff(fragment:string):{ok:true;question:string;depth:CouncilDepth}|{ok:false;message:string}{
 const invalid={ok:false as const,message:"The shared public question or level could not be read. Enter your question below."};
 if(!fragment.startsWith(PANORAMA_INQUIRY_PREFIX)||fragment.length>120512)return invalid;
 try{
  const value:unknown=JSON.parse(decodeURIComponent(fragment.slice(PANORAMA_INQUIRY_PREFIX.length)));
  if(!value||typeof value!=="object"||Array.isArray(value))return invalid;
  const input=value as Record<string,unknown>;
  if(Object.keys(input).length!==2||Object.keys(input).some(key=>key!=="question"&&key!=="level")||!panoramaLevel(input.level))return invalid;
  const checked=publicQuestion(input.question,COUNCIL_DEPTH_BY_LEVEL[input.level]);
  return checked.ok?{ok:true,question:checked.question,depth:COUNCIL_DEPTH_BY_LEVEL[input.level]}:{ok:false,message:checked.message};
 }catch{return invalid}
}

/** Offer a choice without assigning a location, sending a question or persisting consent. */
export function offersAustinConfirmation(question:string):boolean{
 return publicTransitGuidance(question)==="LOCAL_UNCONFIRMED" &&
   /\baustin\b(?=\s*(?:[.?!]|$|today\b|tomorrow\b|tonight\b|to\b|for\b|on\b|at\b|by\b|this\b|next\b))/i.test(question);
}
