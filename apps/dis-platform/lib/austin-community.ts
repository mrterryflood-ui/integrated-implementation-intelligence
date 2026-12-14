/** Austin public community evidence contract. No personal data or inference. */
export const AUSTIN_DATASET='https://data.austintexas.gov/d/q7j6-qjnj';
export const AUSTIN_API='https://data.austintexas.gov/resource/q7j6-qjnj.json';
export const AUSTIN_RELEASE='2026-08-03';
export const AUSTIN_FIELDS=['geoid','name','total_population','total_population_moe','med_hh_income','med_hh_income_moe','disability_pct','evict_fil_rate'] as const;
export type Tract={geoid:string;name:string;population:number|null;populationMoe:number|null;income:number|null;incomeMoe:number|null;disability:number|null;eviction:number|null};
function numberOrNull(v:unknown,max=Number.MAX_SAFE_INTEGER){if(typeof v!=='number'&&typeof v!=='string')return null;if(typeof v==='string'&&!v.trim())return null;const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=max?n:null;}
export function normalizeAustinRows(raw:unknown):Tract[]{
 if(!Array.isArray(raw)||raw.length===0||raw.length>1000)throw new Error('Unexpected dataset shape');
 const seen=new Set<string>();
 return raw.map(r=>{if(!r||typeof r!=='object')throw new Error('Unexpected row');const v=r as Record<string,unknown>;const geoid=String(v.geoid??'');if(!/^48\d{9}$/.test(geoid)||seen.has(geoid)||typeof v.name!=='string'||!v.name.trim())throw new Error('Invalid tract identity');seen.add(geoid);return {geoid,name:v.name,population:numberOrNull(v.total_population),populationMoe:numberOrNull(v.total_population_moe),income:numberOrNull(v.med_hh_income),incomeMoe:numberOrNull(v.med_hh_income_moe),disability:numberOrNull(v.disability_pct,100),eviction:numberOrNull(v.evict_fil_rate)};}).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
}
export const AUSTIN_CHOICES=[
 {id:'family',label:'Resident or family',question:'What would make daily life easier?',paths:[['Explore local support','/marketplace'],['Explore health coverage','/coverage']]},
 {id:'community',label:'Community advocate or CHW',question:'Where does the service journey break down?',paths:[['Explore local support','/marketplace'],['Contribute a resource','/collaborate']]},
 {id:'education',label:'Educator or workforce partner',question:'What keeps people from learning or working?',paths:[['Explore support and training','/marketplace'],['Plan implementation','/planning?view=implementation']]},
 {id:'business',label:'Business or funder',question:'How can resources create sustained opportunity?',paths:[['Explore resources','/marketplace'],['Compare evidence','/rosetta']]},
 {id:'research',label:'Researcher or health professional',question:'What is measurable, uncertain or missing?',paths:[['Compare evidence in Rosetta','/rosetta'],['Explore research programs','/research-program']]},
 {id:'city',label:'City or policy leader',question:'Which systems need to work together?',paths:[['Explore municipal framework','/#municipal-reference'],['Plan implementation','/planning?view=implementation']]}
] as const;
export const AUSTIN_PRIORITIES=['Housing stability','Childcare and education','Health and accessibility','Income and employment','Transportation','Financial security','Community belonging'] as const;
export function austinInquiry(role:string,priorities:readonly string[],tract:Tract|null){
 const choice=AUSTIN_CHOICES.find(c=>c.id===role);
 const selected=AUSTIN_PRIORITIES.filter(p=>priorities.includes(p));
 if(!choice||!selected.length)return null;
 return 'Review research on coordinated implementation in Austin, Texas for the '+choice.label+' perspective. User-selected priorities: '+selected.join(', ')+'. '+(tract?'Community context: 2020 census tract '+tract.geoid+' in the City of Austin LEMI 2026 release. ':'No tract selected. ')+'Compare designed, operational and experienced realities. Examine potential barriers and assets, competing explanations, intervention evidence, adoption, accountability and outcome measures. Treat tract-level data as structural context, not individual characteristics. No verified provider capacity, eligibility, causal effects or partnership is implied.';
}
