/** Public, browser-safe routing. This is navigation, not an eligibility engine.
 * CMS plan-year 2027 map and official exchange links verified 2026-12-07 (America/Chicago).
 * Other years deliberately use the official selector instead of reusing a later map. */
export const COVERAGE_SOURCES = {
  stateSelector: 'https://www.healthcare.gov/marketplace-in-your-state/',
  stateMap: 'https://www.cms.gov/marketplace/in-person-assisters/training-webinars/training/marketplaces-map',
  exchanges: 'https://www.cms.gov/CCIIO/Resources/Fact-Sheets-and-FAQs/state-marketplaces',
  preview: 'https://www.healthcare.gov/apply-and-enroll/health-insurance-plans-estimator-overview/',
  assistance: 'https://www.healthcare.gov/find-assistance/',
  localHelp: 'https://localhelp.healthcare.gov/',
  costs: 'https://www.healthcare.gov/choose-a-plan/comparing-plans/',
  providers: 'https://www.healthcare.gov/using-marketplace-coverage/getting-medical-care/',
  prescriptions: 'https://www.healthcare.gov/using-marketplace-coverage/prescription-medications/',
  api: 'https://developer.cms.gov/marketplace-api',
  specification: 'https://developer.cms.gov/marketplace-api/api-spec',
  enrollment: 'https://www.cms.gov/marketplace-private-insurance/agents-brokers/direct-enrollment-partners',
} as const;
export const ROUTING_REVIEWED_AT = '2026-12-07';
export const ROUTING_YEAR = 2027;
export const STATES = Object.entries({AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'}).map(([code,name])=>({code,name}));
const independent:Record<string,{name:string;url:string}> = {
  CA:{name:'Covered California',url:'https://www.coveredca.com/'},
  CO:{name:'Connect for Health Colorado',url:'https://connectforhealthco.com/'},
  CT:{name:'Access Health CT',url:'https://www.accesshealthct.com/'},
  DC:{name:'DC Health Link',url:'https://dchealthlink.com/'},
  GA:{name:'Georgia Access',url:'https://georgiaaccess.gov/'},
  ID:{name:'Your Health Idaho',url:'https://www.yourhealthidaho.org/'},
  IL:{name:'Get Covered Illinois',url:'https://getcovered.illinois.gov/'},
  KY:{name:'kynect',url:'https://kynect.ky.gov/s/?language=en_US'},
  ME:{name:'CoverME',url:'https://www.coverme.gov/'},
  MD:{name:'Maryland Health Connection',url:'https://www.marylandhealthconnection.gov/'},
  MA:{name:'Massachusetts Health Connector',url:'https://www.mahealthconnector.org/'},
  MN:{name:'MNsure',url:'https://www.mn.gov/hix/'},
  NV:{name:'Nevada Health Link',url:'https://www.nevadahealthlink.com/'},
  NJ:{name:'Get Covered New Jersey',url:'https://nj.gov/getcoverednj/'},
  NM:{name:'BeWell',url:'https://www.bewellnm.com/'},
  NY:{name:'New York State of Health',url:'https://nystateofhealth.ny.gov/'},
  OR:{name:'ExploreHealthOR',url:'https://ExploreHealthOR.gov/'},
  PA:{name:'Pennie',url:'https://www.pennie.com/'},
  RI:{name:'HealthSource RI',url:'https://www.healthsourceri.com/'},
  VT:{name:'Vermont Health Connect',url:'https://healthconnect.vermont.gov/'},
  VA:{name:"Virginia’s Insurance Marketplace",url:'https://www.marketplace.virginia.gov/'},
  WA:{name:'Washington Healthplanfinder',url:'https://www.wahealthplanfinder.org/'},
};
export type CoverageRoute = {state:string;year:number;name:string;url:string;kind:'FEDERAL_PLATFORM'|'STATE_MARKETPLACE'|'OFFICIAL_ROUTING';sourceUrl:string;reviewedAt:string;notice:string};
export function coverageRoute(state:string,year:number):CoverageRoute {
  const known=STATES.some(s=>s.code===state);
  const base={state,year,sourceUrl:COVERAGE_SOURCES.stateMap,reviewedAt:ROUTING_REVIEWED_AT};
  if(!known||year!==ROUTING_YEAR)return {...base,name:'Find the official Marketplace for your state and coverage year',url:COVERAGE_SOURCES.stateSelector,kind:'OFFICIAL_ROUTING',notice:'The stored routing map covers 2027. Confirm the correct state and year on the official site; no earlier or future route is inferred.'};
  const exchange=independent[state];
  if(exchange)return {...base,...exchange,kind:'STATE_MARKETPLACE',notice:'Use this state Marketplace for 2027 applications and official eligibility decisions. Federal plan previews here do not cover this route.'};
  return {...base,name:'HealthCare.gov',url:'https://www.healthcare.gov/',kind:'FEDERAL_PLATFORM',notice:'This state uses the federal platform for 2027. The official application determines eligibility and any financial help.'};
}
export const PRIORITIES = [
  ['monthly-cost','A manageable monthly premium'],['total-cost','Understand total costs when care is needed'],
  ['current-care','Keep access to current clinicians'],['prescriptions','Check prescription coverage'],
  ['children','Consider children’s coverage'],['language','Get language or accessibility support'],
  ['appointments','Get care after coverage starts'],['continuity','Avoid a gap in coverage'],
] as const;
export const PATHWAYS = [
  {id:'marketplace',label:'Marketplace coverage',description:'Explore individual or family plans and possible financial help through the official application.',url:COVERAGE_SOURCES.stateSelector},
  {id:'medicaid-chip',label:'Medicaid or CHIP',description:'Check the official route for adults or children; the program decides eligibility.',url:'https://www.healthcare.gov/medicaid-chip/getting-medicaid-chip/'},
  {id:'employer',label:'Coverage through a job',description:'Review the offer with the employer and official Marketplace guidance before choosing.',url:'https://www.healthcare.gov/have-job-based-coverage/'},
  {id:'medicare',label:'Medicare',description:'Use the separate official Medicare pathway when relevant.',url:'https://www.medicare.gov/'},
  {id:'veteran',label:'VA health care',description:'Explore the official VA health-care application and coverage information when relevant.',url:'https://www.va.gov/health-care/how-to-apply/'},
  {id:'unsure',label:'I need help sorting out the options',description:'A certified assister can help clarify which applications to consider.',url:COVERAGE_SOURCES.assistance},
] as const;
export const HOUSEHOLD_GROUPS = [['adults','Adults'],['children','Children'],['older-adults','Older adults'],['other','Another household group']] as const;
export const COVERAGE_STEPS = [
  ['route','Find the right application route'],['help','Connect with an assister if wanted'],
  ['application','Complete the official application'],['decision','Receive the official eligibility decision'],
  ['selection','Select coverage, if eligible'],['activation','Confirm that coverage is active'],
  ['access','Check whether needed care was accessible'],
] as const;
export const BARRIERS = [['cost','Cost'],['transport','Transportation'],['scheduling','Scheduling'],['language','Language or accessibility'],['internet','Internet or paperwork'],['capacity','Provider availability'],['unclear','Unclear next step']] as const;
export const RESPONSIBLE_ROLES = [['self','Me / household'],['assister','Certified assister'],['broker','Licensed agent or broker'],['care-team','Care or service team'],['unassigned','Not agreed yet']] as const;
export const EVIDENCE_KINDS = [['none','Not recorded'],['self-report','Household report'],['partner-contact','Partner confirmation reviewed'],['official-notice','Official notice reviewed'],['insurer-contact','Insurer confirmation reviewed'],['care-experience','Care experience reported']] as const;
