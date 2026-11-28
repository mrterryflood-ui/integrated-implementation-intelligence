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
export function publicSourceLeads(sources:Array<{id:string;title:string;url:string;abstract:string|null;year:number|null;doi?:string|null}>){
 return sources.filter(s=>/^S\d+$/.test(s.id)&&/^https:\/\//.test(s.url)&&Boolean(s.abstract?.trim())).slice(0,6).map(s=>({...s,abstract:(s.abstract||'').slice(0,1400)}));
}
