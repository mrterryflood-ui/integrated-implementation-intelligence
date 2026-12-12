/** Public municipal navigation, not a municipal partnership or live measurement.
 * The locality is user-declared, never inferred from a postal ZIP or account.
 * Official sources verified 2026-12-11; recheck before each pilot presentation.
 */
export const NATIONAL_SOURCES=[
 {label:'Find your state and local government',href:'https://www.usa.gov/state-local-governments/',purpose:'Official local offices, programs and contact information'},
 {label:'Find nearby services through 211',href:'https://211.org/about-us/your-local-211',purpose:'Local resource navigation; confirm provider eligibility and availability'},
 {label:'Explore Census data',href:'https://data.census.gov/',purpose:'Population and community conditions; preserve geography and vintage'},
 {label:'CDC PLACES',href:'https://www.cdc.gov/places/',purpose:'Modeled local health estimates; not a general ranking or direct trend instrument'},
] as const;
export const AUSTIN_SOURCES=[
 {label:'Economic mobility framework and official map',href:'https://www.austintexas.gov/equity-inclusion/economic-mobility',purpose:'18 structural levers; tract-based, not individual outcomes or funding formula'},
 {label:'2026 LEMI dataset',href:'https://catalog.data.gov/dataset/levers-of-economic-mobility-index-lemi-2026-release-data',purpose:'Official 2026 release; source values not imported into this view'},
 {label:'Historical LEMI data',href:'https://catalog.data.gov/dataset/levers-of-economic-mobility-index-lemi-historical-data',purpose:'2010 tracts; not crosswalked to 2020 tracts. Do not subtract without boundary reconciliation'},
 {label:'City department directory',href:'https://www.austintexas.gov/departments',purpose:'Official departments and services'},
 {label:'City performance measures',href:'https://services.austintexas.gov/budget/eperf/index.cfm?fuseaction=home.listDepartments',purpose:'Existing operational performance measures; inspect definitions and dates'},
 {label:'Austin Public Health',href:'https://www.austintexas.gov/health',purpose:'Services, community health planning and department priorities'},
] as const;
export const AUSTIN_LEVERS=[
 {theme:'Health & Wellbeing',label:'Uninsured population',question:'Do people obtain timely care after an insurance or navigation intervention?'},
 {theme:'Health & Wellbeing',label:'Early education enrollment',question:'What capacity, affordability, scheduling and participation barriers remain?'},
 {theme:'Health & Wellbeing',label:'Tract life expectancy',question:'Which mechanisms are supported by age-specific and cause-specific evidence?'},
 {theme:'Health & Wellbeing',label:'Disability prevalence',question:'How accessible are services and environments to people with different needs?'},
 {theme:'Health & Wellbeing',label:'Ambulatory disability among people 65+',question:'Can people reach essential services using accessible transport?'},
 {theme:'Health & Wellbeing',label:'Low physical activity',question:'Which safe, accessible opportunities are actually used?'},
 {theme:'Livelihood & Work',label:'Median household income',question:'What happens to household income and stability over time?'},
 {theme:'Livelihood & Work',label:'Underemployment',question:'Do training and employment pathways improve sustained job fit and earnings?'},
 {theme:'Livelihood & Work',label:'Poverty prevalence',question:'Which barriers to benefits, work and household stability are unresolved?'},
 {theme:'Livelihood & Work',label:'Eviction filing rate',question:'Do prevention and legal support actually avert displacement?'},
 {theme:'Livelihood & Work',label:'Household Support Risk Score',question:'Which family supports are reachable and accepted, and with what burden?'},
 {theme:'Livelihood & Work',label:'Energy burden',question:'Do assistance or efficiency measures reduce actual household burden?'},
 {theme:'Access & Belonging',label:'Households with limited English proficiency',question:'Can residents complete service journeys in their preferred language?'},
 {theme:'Access & Belonging',label:'Households without internet',question:'Can residents access and use digital services, not just connect?'},
 {theme:'Access & Belonging',label:'Less than high school diploma',question:'Which education and training pathways are accessible and sustained?'},
 {theme:'Access & Belonging',label:'Institutional group quarters',question:'Which transition and reintegration needs are supported without stigmatizing residents?'},
 {theme:'Access & Belonging',label:'Concentrated poverty tracts',question:'Which locally validated structural barriers and assets shape opportunity?'},
 {theme:'Access & Belonging',label:'Heat disparity',question:'Do heat protection, cooling access and built-environment measures reduce exposure and harm?'},
] as const;
export const AUSTIN_DEPARTMENTS=[
 ['Austin 3-1-1','Service navigation and resolution'],
 ['Austin Animal Services','Animal welfare and community access'],
 ['Austin Arts, Culture, Music and Entertainment','Cultural participation and creative opportunity'],
 ['Austin Aviation','Airport access, mobility and operations'],
 ['Austin Budget and Organizational Excellence','Budget allocation, performance and improvement'],
 ['Austin Capital Delivery Services','Capital project delivery and infrastructure access'],
 ["Austin City Attorney's Office",'Legal and policy responsibilities'],
 ["Austin City Auditor's Office",'Independent performance and accountability'],
 ["Austin City Clerk's Office",'Records and public participation'],
 ['Austin City Council','Policy decisions and public accountability'],
 ["Austin City Manager's Office",'Cross-department coordination and delivery'],
 ['Austin Climate Action and Resilience','Climate adaptation and resilience'],
 ['Austin Communications and Engagement','Public communication and participation'],
 ['Austin Community Court','Justice and coordinated support'],
 ['Austin Convention Center','Convention operations and economic participation'],
 ['Austin Development Services','Permitting, development and service access'],
 ['Austin Economic Development','Economic opportunity, employment and business'],
 ['Austin Emergency Management','Preparedness, response and continuity'],
 ['Austin-Travis County Emergency Medical Services','Emergency medical access and continuity'],
 ['Austin Energy','Energy access, affordability and reliability'],
 ['Austin Equity and Inclusion','Economic mobility, structural barriers and inclusion'],
 ['Austin Facilities Management','Public facilities and accessibility'],
 ['Austin Financial Services','Financial stewardship and procurement'],
 ['Austin Fire','Fire safety, prevention and service delivery'],
 ['Austin Fleet Mobility Services','Fleet availability and operational mobility'],
 ['Austin Forensic Science','Forensic service quality and accountability'],
 ['Austin Government Relations','Intergovernmental alignment'],
 ['Austin Homeless Strategies and Operations','Housing stability, homelessness and coordinated services'],
 ['Austin Housing','Housing affordability, stability and access'],
 ['Austin Human Resources','City workforce and employee support'],
 ['Austin Labor Relations','Labor conditions and workforce relations'],
 ['Austin Municipal Court','Court access and municipal justice'],
 ['Austin Parks and Recreation','Recreation, access and wellbeing'],
 ['Austin Planning','Land use, community planning and geographic disparities'],
 ['Austin Police','Public safety and service accountability'],
 ['Austin Police Oversight','Accountability and community experience'],
 ['Austin Public Health','Health trends, prevention, access, initiatives and service outcomes'],
 ['Austin Public Library','Learning, information and digital access'],
 ['Austin Resource Recovery','Waste services and environmental sustainability'],
 ['Austin Small and Minority Business Resources','Small business participation and contracting access'],
 ['Austin Technology Services','Digital services and accessibility'],
 ['Austin Transportation and Public Works','Mobility, access and infrastructure'],
 ['Austin Water','Water affordability, access and reliability'],
 ['Austin Watershed Protection','Flood risk, watershed health and adaptation'],
] as const;
export type MunicipalSelection={city:string;state:string;center:string};
export function isAustin(s:MunicipalSelection){return s.city.trim().toLowerCase()==='austin'&&['TX','TEXAS'].includes(s.state.trim().toUpperCase());}
export function municipalBrief(s:MunicipalSelection){
 const city=s.city.trim(),state=s.state.trim(),austin=isAustin(s);
 if(!city||!state||city.length>80||state.length>30||!/^\p{L}[\p{L} .,'’\-]*$/u.test(city)||!/^\p{L}[\p{L} .\-]*$/u.test(state))return null;
 const department=austin?AUSTIN_DEPARTMENTS.find(d=>d[0]===s.center):undefined;
 const center=department?.[0]??'Community-wide';
 const focus=department?.[1]??'Resident needs, local conditions, services and cross-system coordination';
 const sources=austin?[...AUSTIN_SOURCES,...NATIONAL_SOURCES]:[...NATIONAL_SOURCES];
 const gaps=['Service capacity, availability and eligibility','Travel, scheduling, language and accessibility barriers','Accepted handoffs, actual delivery and resident-reported benefit','Intervention mechanisms, outcomes, costs and sustainment','Comparable peer communities and aligned observation periods'];
 const question='For '+city+', '+state+', from the '+center+' perspective, investigate '+focus.toLowerCase()+'. Compare designed, operational and experienced realities; identify existing official initiatives and providers, source dates, geographic units, missing observations, comparable peer communities, alternative explanations and evidence-supported interventions. Propose accountable local implementation and measures. '+(austin?'Use Austin’s 18-lever framework as local context and distinguish what the index does not directly measure from other departmental evidence. ':'No local framework has been loaded; discover official sources without assuming partnership. ')+'Do not fabricate numbers, availability, causal effects or institutional commitments. Preserve unknowns and distinguish official navigation from enrolled integration.';
 return {place:city+', '+state,center,focus,austin,sources,gaps,question,levers:austin?AUSTIN_LEVERS:[],status:'SOURCE_NAVIGATION_ONLY' as const};
}
