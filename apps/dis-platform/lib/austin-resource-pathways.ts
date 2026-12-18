export const AUSTIN_RESOURCE_PATHWAYS = {
 'Housing stability': {query:'Austin Texas housing eviction prevention tenant stabilization legal aid',domains:['austintexas.gov','trla.org','texaslawhelp.org'],links:[['Emergency shelter and housing help','/austin#housing-help'],['City shelter intake','https://www.austintexas.gov/homeless-strategies/shelters'],['ECHO Coordinated Assessment','https://www.austinecho.org/gethelp/'],['Austin Housing eviction prevention','https://www.austintexas.gov/housing/rental-assistance'],['Displacement Prevention Navigators','https://www.austintexas.gov/housing/displacement-prevention-navigator-program']],next:'Need shelter tonight? Call 211. Confirm intake before traveling. Ask separately about assessment or eviction prevention.'},
 'Childcare and education': {query:'Austin Texas child care assistance education provider search',domains:['childcare.texas.gov','hhs.texas.gov','wfscapitalarea.com','childinc.org'],links:[['Texas Child Care Connection','https://www.childcare.texas.gov/for-families/finding-child-care'],['Workforce Solutions child care assistance','https://wfscapitalarea.com/childcare/for-parents/'],['Panorama childcare marketplace','/marketplace?category=childcare']],next:'Confirm the child’s age, schedule, location, cost, openings and waitlist.'},
 'Health and accessibility': {query:'Austin Texas community health care accessibility clinic coverage help',domains:['austintexas.gov','hrsa.gov','foundcom.org','centralhealth.net'],links:[['Austin Neighborhood Centers','https://www.austintexas.gov/services/get-help-neighborhood-centers'],['HRSA health center finder','https://findahealthcenter.hrsa.gov/'],['Panorama coverage','/coverage']],next:'Confirm eligibility, appointment availability, accessibility and coverage directly.'},
 'Income and employment': {query:'Austin Texas workforce job seeker training employment assistance',domains:['wfscapitalarea.com','twc.texas.gov','austintexas.gov'],links:[['Workforce Solutions job seekers','https://wfscapitalarea.com/job-seekers/'],['Austin Neighborhood Centers','https://www.austintexas.gov/services/get-help-neighborhood-centers']],next:'Ask about training dates, prerequisites, pay, childcare and commuting requirements.'},
 'Transportation': {query:'Austin Texas CapMetro public transportation pickup accessibility trip planning',domains:['capmetro.org','austintexas.gov'],links:[['CapMetro Pickup','https://www.capmetro.org/pickup'],['Austin Neighborhood Centers','https://www.austintexas.gov/services/get-help-neighborhood-centers']],next:'Confirm actual origin, destination, operating hours, accessible options and return trip.'},
 'Financial security': {query:'Austin Texas household benefits financial assistance utility food support',domains:['austintexas.gov','211texas.org','usa.gov','centraltexasfoodbank.org'],links:[['Austin renter resources','https://www.austintexas.gov/housing/renter-resources'],['USA.gov benefits finder','https://www.usa.gov/benefit-finder'],['2-1-1 Texas','https://www.211texas.org/']],next:'Confirm current program funding, household requirements and documentation.'},
 'Community belonging': {query:'Austin Texas neighborhood community centers food assistance community resources',domains:['austintexas.gov','211texas.org','centraltexasfoodbank.org'],links:[['Austin Equity and Inclusion resources','https://www.austintexas.gov/equity-inclusion/resources'],['Austin Neighborhood Centers','https://www.austintexas.gov/services/get-help-neighborhood-centers'],['2-1-1 Texas','https://www.211texas.org/']],next:'Ask what supports are accessible in your community and whom you can follow up with.'}
} as const;
export type AustinPriority=keyof typeof AUSTIN_RESOURCE_PATHWAYS;
export function isAustinPriority(value:unknown):value is AustinPriority{return typeof value==='string'&&Object.prototype.hasOwnProperty.call(AUSTIN_RESOURCE_PATHWAYS,value);}
export type AustinLead={title:string;url:string;snippet:string};
export function admitAustinLeads(raw:unknown,priority:AustinPriority):AustinLead[]{
 if(!raw||typeof raw!=='object'||!Array.isArray((raw as {results?:unknown}).results))throw new Error('Unexpected TinySearch response');
 const relevant:Record<AustinPriority,RegExp>={
  'Housing stability':/hous|rent|evict|tenant|shelter/i,'Childcare and education':/child|daycare|school|education/i,
  'Health and accessibility':/health|clinic|accessib|medical|coverage/i,'Income and employment':/workforce|job|employ|training/i,
  'Transportation':/capmetro|bus|transit|trip|transport/i,'Financial security':/food|benefit|bill|assistance|financ|utilit/i,
  'Community belonging':/community|neighborhood|recreation|food/i};
 const seen=new Set<string>(),out:AustinLead[]=[];
 for(const value of (raw as {results:unknown[]}).results.slice(0,30)){
  if(!value||typeof value!=='object')continue;
  const row=value as Record<string,unknown>;
  if(typeof row.url!=='string'||row.url.length>1000||typeof row.title!=='string'||!row.title.trim())continue;
  try{const u=new URL(row.url);if(u.protocol!=='https:'||u.username||u.password||u.port||!AUSTIN_RESOURCE_PATHWAYS[priority].domains.some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))continue;
   if(u.search||/legislation text|meeting minutes|agenda|budget report|investment budget/i.test(row.title)||!relevant[priority].test(row.title+' '+u.pathname))continue;
   u.hash='';if(seen.has(u.href))continue;seen.add(u.href);out.push({url:u.href,title:row.title.slice(0,240),snippet:typeof row.snippet==='string'?row.snippet.slice(0,600):''});
  }catch{continue;}
  if(out.length===6)break;
 }
 return out;
}
