/**
 * Public inquiry boundary: no private identity, no stored user prompt, one model
 * call at most, and a single shared daily quota for the initial owner-authorized
 * canary. This is deliberately not a replacement for authenticated Council.
 */
export const PUBLIC_AI_DAILY_LIMIT=1 as const;
export const PUBLIC_AI_MAX_QUESTION=500 as const;
export const PUBLIC_AI_MIN_QUESTION=8 as const;
const sensitive=/(?:\b\d{3}[- ]?\d{2}[- ]?\d{4}\b|\b(?:mrn|patient\s*id|account\s*number|ssn|dob|date of birth)\s*[:#=]\s*\S+|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:\+?1[- .]?)?\(?\d{3}\)?[- .]?\d{3}[- .]?\d{4}\b)/i;
export type PublicQuestion={ok:true;question:string}|{ok:false;code:string;message:string};
export function publicQuestion(raw:unknown):PublicQuestion{
 if(typeof raw!=='string')return{ok:false,code:'INVALID_QUESTION',message:'Enter a public research question.'};
 const question=raw.trim();
 if(question.length<PUBLIC_AI_MIN_QUESTION||question.length>PUBLIC_AI_MAX_QUESTION)
  return{ok:false,code:'QUESTION_LENGTH',message:'Use a question between 8 and 500 characters.'};
 if(sensitive.test(question))return{ok:false,code:'SENSITIVE_CONTENT',message:'This public AI pilot cannot accept identifiers or private records. Remove them before continuing.'};
 return{ok:true,question};
}
export function publicAiModel(env:Record<string,string|undefined>){
 if(env.DIS_AI_TRANSPORT!=='neon')return null;
 const model=(env.AI_GATEWAY_MODEL||'').trim();
 return /^((?:openai|google|anthropic)\/)?[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(model)?model:null;
}
function publicAbstractExcerpt(abstract:string):string {
 if(abstract.length<=1400)return abstract;
 return abstract.slice(0,320)+" […] "+abstract.slice(-1075);
}
export function publicSourceLeads(sources:Array<{id:string;title:string;url:string;abstract:string|null;year:number|null;doi?:string|null}>){
 return sources.filter(s=>/^S\d+$/.test(s.id)&&/^https:\/\//.test(s.url)&&Boolean(s.abstract?.trim())).slice(0,6).map(s=>({...s,abstract:publicAbstractExcerpt(s.abstract || '')}));
}

/**
 * OpenAlex is a term search, not a conversational model. Sending a long
 * instruction such as "according to recent research ... distinguish ... cite"
 * as the search string can return zero papers even when the scientific topic
 * is well indexed. Extract explicit *user terms* only: never infer synonyms,
 * fabricate research leads, or send confidential records.
 * Two bounded and inspectable search attempts at most; no AI request here.
 */
const PUBLIC_SEARCH_NOISE=new Set(`a an and are as at according after all also about by can could cite citations conclusion conclusions describe distinguish does do explain evidence for from give has have how in include indicate interventions implementation improve improving into is it its latest links literature methods most of on or our peer peer-reviewed provide recent references research reviewed say scientific science should sources source study studies supporting summarize tell the their this through to uncertainty uncertainties using was were what when where which who why will with would you your strategies outcomes results`.split(" "));
export function publicResearchQueries(question:string):string[]{
 const body=question.split(/\b(?:distinguish|cite|include doi|provide source|provide references|give doi)\b/i,1)[0];
 const words=(body.match(/[A-Za-z][A-Za-z0-9-]*/g)||[])
  .map(w=>w.toLowerCase()).filter(w=>!PUBLIC_SEARCH_NOISE.has(w)&&w.length>=2);
 const terms=[...new Set(words)];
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
 const checked=publicQuestion(question);
 if(!checked.ok)return {ok:false,message:checked.message};
 if(!panoramaLevel(level))return {ok:false,message:"Choose an explanation level."};
 try{return {ok:true,href:"/"+PANORAMA_INQUIRY_PREFIX+encodeURIComponent(JSON.stringify({question:checked.question,level}))}}
 catch{return {ok:false,message:"This question contains invalid characters. Edit it before continuing."}}
}
export function readPublicPanoramaHandoff(fragment:string):{ok:true;question:string;depth:CouncilDepth}|{ok:false;message:string}{
 const invalid={ok:false as const,message:"The shared public question or level could not be read. Enter your question below."};
 if(!fragment.startsWith(PANORAMA_INQUIRY_PREFIX)||fragment.length>6500)return invalid;
 try{
  const value:unknown=JSON.parse(decodeURIComponent(fragment.slice(PANORAMA_INQUIRY_PREFIX.length)));
  if(!value||typeof value!=="object"||Array.isArray(value))return invalid;
  const input=value as Record<string,unknown>;
  if(Object.keys(input).length!==2||Object.keys(input).some(key=>key!=="question"&&key!=="level")||!panoramaLevel(input.level))return invalid;
  const checked=publicQuestion(input.question);
  return checked.ok?{ok:true,question:checked.question,depth:COUNCIL_DEPTH_BY_LEVEL[input.level]}:{ok:false,message:checked.message};
 }catch{return invalid}
}
