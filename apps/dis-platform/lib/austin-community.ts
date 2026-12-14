/** Austin public community evidence contract. No personal data or inference. */
export const AUSTIN_DATASET='https://data.austintexas.gov/d/q7j6-qjnj';
export const AUSTIN_API='https://data.austintexas.gov/resource/q7j6-qjnj.json';
export const AUSTIN_RELEASE='2026-08-03';
export const AUSTIN_MEASURES = [
  [
    "Health & Wellbeing",
    "Uninsured population",
    "uninsured_pct",
    "%",
    "uninsured_pct_moe",
    "People without health insurance"
  ],
  [
    "Health & Wellbeing",
    "Early education enrollment",
    "prek_pct",
    "%",
    "prek_pct_moe",
    "School enrollment among ages 3–4"
  ],
  [
    "Health & Wellbeing",
    "Tract life expectancy",
    "le_2020_normalized",
    "years",
    null,
    "Normalized to 2020 tract boundaries; source coverage shown"
  ],
  [
    "Health & Wellbeing",
    "Disability prevalence",
    "disability_pct",
    "%",
    "disability_pct_moe",
    "Civilian noninstitutionalized population"
  ],
  [
    "Health & Wellbeing",
    "Ambulatory disability among people 65+",
    "amb65_pct",
    "%",
    "amb65_pct_moe",
    "Adults 65+ with difficulty walking or climbing stairs"
  ],
  [
    "Health & Wellbeing",
    "Low physical activity",
    "low_phys_activity",
    "%",
    null,
    "Adults 18+ without leisure-time physical activity"
  ],
  [
    "Livelihood & Work",
    "Median household income",
    "med_hh_income",
    "USD",
    "med_hh_income_moe",
    "2024 inflation-adjusted dollars"
  ],
  [
    "Livelihood & Work",
    "Underemployment",
    "underemp_pct",
    "%",
    "underemp_pct_moe",
    "Workers ages 16–64: fewer than 35 hours/week and 27 weeks/year"
  ],
  [
    "Livelihood & Work",
    "Poverty prevalence",
    "poverty_pct",
    "%",
    "poverty_pct_moe",
    "People below the poverty threshold"
  ],
  [
    "Livelihood & Work",
    "Eviction filing rate",
    "evict_fil_rate",
    "%",
    null,
    "Filings relative to renter-occupied units, not distinct households"
  ],
  [
    "Livelihood & Work",
    "Household Support Risk Score",
    "hh_support_risk_score",
    "score",
    null,
    "City's normalized household-risk measure"
  ],
  [
    "Livelihood & Work",
    "Energy burden",
    "energy_burden",
    "%",
    null,
    "Annual home energy costs relative to income"
  ],
  [
    "Access & Belonging",
    "Households with limited English proficiency",
    "lesh_pct",
    "%",
    "lesh_pct_moe",
    "Limited English-speaking households"
  ],
  [
    "Access & Belonging",
    "Households without internet",
    "no_internet_pct",
    "%",
    "no_internet_pct_moe",
    "Households with no internet access"
  ],
  [
    "Access & Belonging",
    "Less than high school diploma",
    "lths_pct",
    "%",
    "lths_pct_moe",
    "Adults 25+ below high school completion"
  ],
  [
    "Access & Belonging",
    "Institutional group quarters",
    "gq_institutional_pct",
    "%",
    null,
    "Population in institutional group quarters"
  ],
  [
    "Access & Belonging",
    "Concentrated poverty tracts",
    "pers_pov",
    "binary",
    null,
    "Source indicator of persistent poverty, not present-day individual poverty"
  ],
  [
    "Access & Belonging",
    "Heat disparity",
    "temperature_diff",
    "°F",
    null,
    "Land surface temperature difference; may be negative"
  ]
] as const;
export const AUSTIN_FIELDS=[...new Set(['geoid','name','total_population','total_population_moe','le_data_coverage','score_lemi','score_health','score_livelihood','score_access',...AUSTIN_MEASURES.flatMap(m=>m[4]?[m[2],m[4]]:[m[2]])])];
export type Tract={geoid:string;name:string;population:number|null;populationMoe:number|null;income:number|null;incomeMoe:number|null;disability:number|null;eviction:number|null;measures:Record<string,number|null>;lifeCoverage:number|null;composite:number|null};
function numberOrNull(v:unknown,max=Number.MAX_SAFE_INTEGER,min=0){if(typeof v!=='number'&&typeof v!=='string')return null;if(typeof v==='string'&&!v.trim())return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
export function normalizeAustinRows(raw:unknown):Tract[]{
 if(!Array.isArray(raw)||raw.length===0||raw.length>1000)throw new Error('Unexpected dataset shape');
 const seen=new Set<string>();
 return raw.map(r=>{if(!r||typeof r!=='object')throw new Error('Unexpected row');const v=r as Record<string,unknown>;const geoid=String(v.geoid??'');if(!/^48\d{9}$/.test(geoid)||seen.has(geoid)||typeof v.name!=='string'||!v.name.trim())throw new Error('Invalid tract identity');seen.add(geoid);return {geoid,name:v.name,population:numberOrNull(v.total_population),populationMoe:numberOrNull(v.total_population_moe),income:numberOrNull(v.med_hh_income),incomeMoe:numberOrNull(v.med_hh_income_moe),disability:numberOrNull(v.disability_pct,100),eviction:numberOrNull(v.evict_fil_rate),measures:Object.fromEntries(AUSTIN_MEASURES.flatMap(m=>[[m[2],numberOrNull(v[m[2]],m[3]==='binary'?1:m[3]==='%'&&m[2]!=='evict_fil_rate'?100:Number.MAX_SAFE_INTEGER,m[3]==='°F'?-Number.MAX_SAFE_INTEGER:0)],...(m[4]?[[m[4],numberOrNull(v[m[4]])]]:[])])),lifeCoverage:numberOrNull(v.le_data_coverage,1),composite:numberOrNull(v.score_lemi,100)};}).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
}
export const AUSTIN_CHOICES=[
 {id:'family',label:'Resident or family',question:'What would make daily life easier?',paths:[['Explore local support','/marketplace'],['Explore health coverage','/coverage']]},
 {id:'community',label:'Community advocate or CHW',question:'Where does the service journey break down?',paths:[['Explore local support','/marketplace'],['Contribute a resource','/collaborate']]},
 {id:'education',label:'Educator or workforce partner',question:'What keeps people from learning or working?',paths:[['Explore support and training','/marketplace'],['Plan implementation','/planning?view=implementation']]},
 {id:'business',label:'Business or funder',question:'How can resources create sustained opportunity?',paths:[['Explore resources','/marketplace'],['Compare evidence','/rosetta']]},
 {id:'research',label:'Researcher or implementation scientist',question:'What is measurable, uncertain or missing?',paths:[['Compare evidence in Rosetta','/rosetta'],['Explore research programs','/research-program']]},
 {id:'care',label:'Clinician or care team',question:'What social and access barriers may affect follow-through?',paths:[['Explore local support','/marketplace'],['Explore health coverage','/coverage']]},
 {id:'veteran',label:'Veteran or military family',question:'Which transition supports fit the needs I choose?',paths:[['Find veteran support','https://vetmissiontransition.com'],['Explore local resources','/marketplace']]},
 {id:'legal',label:'Legal or justice professional',question:'Where does access to justice and reintegration break down?',paths:[['Explore local support','/marketplace'],['Plan implementation','/planning?view=implementation']]},
 {id:'city',label:'City or policy leader',question:'Which systems need to work together?',paths:[['Explore municipal framework','/#municipal-reference'],['Plan implementation','/planning?view=implementation']]}
] as const;
export const AUSTIN_PRIORITIES=['Housing stability','Childcare and education','Health and accessibility','Income and employment','Transportation','Financial security','Community belonging'] as const;
export function austinInquiry(role:string,priorities:readonly string[],tract:Tract|null){
 const choice=AUSTIN_CHOICES.find(c=>c.id===role);
 const selected=AUSTIN_PRIORITIES.filter(p=>priorities.includes(p));
 if(!choice||!selected.length)return null;
 return 'Review research on coordinated implementation in Austin, Texas for the '+choice.label+' perspective. User-selected priorities: '+selected.join(', ')+'. '+(tract?'Community context: 2020 census tract '+tract.geoid+' in the City of Austin LEMI 2026 release. ':'No tract selected. ')+'Compare designed, operational and experienced realities. Examine potential barriers and assets, competing explanations, intervention evidence, adoption, accountability and outcome measures. Treat tract-level data as structural context, not individual characteristics. No verified provider capacity, eligibility, causal effects or partnership is implied.';
}
