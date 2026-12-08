/**
 * Manually reviewed public pathways for the Austin–Manor–Pflugerville pilot.
 * These are source-backed links, not scraped directory inventory, confirmed
 * places, verified personal eligibility, or participating referral receivers.
 * `verifiedOn` is the date the public source was reviewed, not service freshness.
 */
export type Core5ResourceCategory = 'childcare' | 'veteran' | 'community' | 'funding';
export type Core5LocalResource = {
  id: string;
  name: string;
  description: string;
  category: Core5ResourceCategory;
  sourceUrl: string;
  sourceName: string;
  verifiedOn: string;
  serviceArea: string;
  areaScope: 'travis' | 'williamson' | 'central-texas' | 'texas' | 'national';
  eligibility: string;
  availability: string;
  availabilityState: 'UNKNOWN' | 'SOURCE_REPORTED_WAITLIST' | 'SOURCE_REPORTED_LIMITED';
  hours: string;
  cost: string;
  accessibility: string;
  referralParticipation: 'NOT_VERIFIED';
  applicantType: 'individual-family' | 'organization' | 'both' | 'not-applicable';
  resourceKind: 'service' | 'directory' | 'benefits' | 'training' | 'funding-search';
  supportingSources: readonly { title: string; url: string }[];
  limitations: readonly string[];
  verification: {
    identity: 'SOURCE_SUPPORTED';
    service: 'SOURCE_SUPPORTED';
    operating: 'NOT_INDEPENDENTLY_CONFIRMED';
    capacity: 'NOT_CONFIRMED';
  };
  updateOwner: string;
};

const common = {
  verifiedOn: '2026-12-08',
  availability: 'Current individual availability has not been confirmed. Check with the source before making plans.',
  availabilityState: 'UNKNOWN' as const,
  hours: 'Confirm current hours with the source.',
  cost: 'Not independently verified; ask the program about costs and any assistance.',
  accessibility: 'Language, disability and communication accommodations must be confirmed with the program.',
  referralParticipation: 'NOT_VERIFIED' as const,
  supportingSources: [],
  limitations: ['Source review does not confirm eligibility, an opening, a provider agreement or delivery of a service.'],
  verification: {
    identity: 'SOURCE_SUPPORTED' as const,
    service: 'SOURCE_SUPPORTED' as const,
    operating: 'NOT_INDEPENDENTLY_CONFIRMED' as const,
    capacity: 'NOT_CONFIRMED' as const,
  },
  updateOwner: 'Panorama resource stewardship; provider remains authoritative for its service information',
};

export const CORE5_LOCAL_RESOURCES: readonly Core5LocalResource[] = [
  {
    ...common, id: 'tx-hhsc-childcare-search', category: 'childcare',
    name: 'Texas HHSC regulated child care search',
    description: 'Find regulated child care operations and review their inspection information through the state’s official search.',
    sourceName: 'Texas Health and Human Services Commission',
    sourceUrl: 'https://www.hhs.texas.gov/services/family-safety-resources/child-care/exploring-day-care',
    serviceArea: 'Texas statewide directory. Search the actual location and review each provider’s service details.', areaScope: 'texas',
    eligibility: 'Public search. Enrollment rules are set by each provider.',
    applicantType: 'individual-family', resourceKind: 'directory',
    limitations: ['A regulated listing and inspection record do not establish current availability, evening hours or suitability for a particular child.'],
  },
  {
    ...common, id: 'tx3c-find-childcare', category: 'childcare',
    name: 'Texas Child Care Connection',
    description: 'Search by location, age and hours. Compare provider-reported openings and financial-assistance options.',
    sourceName: 'Texas Child Care Connection',
    sourceUrl: 'https://www.childcare.texas.gov/for-families/finding-child-care',
    serviceArea: 'Texas statewide; use the provider search for home, work or commute locations.', areaScope: 'texas',
    eligibility: 'Public search; scholarships and enrollment have separate requirements.',
    applicantType: 'individual-family', resourceKind: 'directory',
    supportingSources: [{ title: 'How providers maintain availability information', url: 'https://www.childcare.texas.gov/for-providers' }],
    limitations: ['Availability is provider-reported. Confirm the child’s age group, evening schedule, fees and openings directly before relying on a listing.'],
  },
  {
    ...common, id: 'wfs-capital-childcare', category: 'childcare',
    name: 'Workforce Solutions Capital Area child care assistance',
    description: 'Explore child care scholarships and provider choices for eligible Travis County families.',
    sourceName: 'Workforce Solutions Capital Area',
    sourceUrl: 'https://wfscapitalarea.com/childcare/for-parents/',
    serviceArea: 'Travis County. A Pflugerville or Manor postal address alone does not establish county eligibility.', areaScope: 'travis',
    eligibility: 'Program-specific child, household, residence and work or education requirements; the program determines eligibility.',
    availability: 'The source reports waitlists and funding-dependent enrollment. Its status page contains different update/outreach dates; ask the program for the current position.',
    availabilityState: 'SOURCE_REPORTED_WAITLIST',
    applicantType: 'individual-family', resourceKind: 'benefits',
    supportingSources: [{ title: 'Child care waitlist and enrollment notices', url: 'https://wfscapitalarea.com/childcare/for-parents/waitlist-status/' }],
    limitations: ['A scholarship application does not reserve care. No individual award, wait time or opening is confirmed here.'],
  },
  {
    ...common, id: 'wfs-rural-childcare', category: 'childcare',
    name: 'Workforce Solutions Rural Capital Area child care assistance',
    description: 'Review child care financial-aid requirements and the application route for families in the Rural Capital service area.',
    sourceName: 'Workforce Solutions Rural Capital Area',
    sourceUrl: 'https://workforcesolutionsrca.com/childcare/parents',
    serviceArea: 'Williamson and eight other named Rural Capital counties; this is a different service area from Travis County.', areaScope: 'williamson',
    eligibility: 'Residence, household income and work, education, training or job-search rules apply. The program makes the determination.',
    applicantType: 'individual-family', resourceKind: 'benefits',
    limitations: ['Williamson County coverage does not mean all Pflugerville addresses qualify. Current assistance and child care capacity are unconfirmed.'],
  },
  {
    ...common, id: 'child-inc-head-start', category: 'childcare',
    name: 'Child Inc Head Start and Early Head Start',
    description: 'Explore early-childhood education and family support, including listed collaborations in Manor and Pflugerville school districts.',
    sourceName: 'Child Inc', sourceUrl: 'https://childinc.org/enrollment/',
    serviceArea: 'Travis County; school collaboration classrooms also require the relevant district enrollment.', areaScope: 'travis',
    eligibility: 'Age and federal Head Start eligibility/prioritization rules apply. Child Inc reviews each application.',
    hours: 'The locations page reports 7:30 a.m.–3:30 p.m. for its centers. Confirm the specific classroom; evening care is not established.',
    applicantType: 'individual-family', resourceKind: 'service',
    supportingSources: [{ title: 'Program locations and school collaborations', url: 'https://childinc.org/locations/' }],
    limitations: ['A listed classroom is not an available place. These published daytime hours do not meet an evening-care need by themselves.'],
  },
  {
    ...common, id: 'travis-veteran-services', category: 'veteran',
    name: 'Travis County Veterans Services',
    description: 'Get assistance with veterans’ benefits, claims and connections to other services.',
    sourceName: 'Travis County Veterans Services', sourceUrl: 'https://www.traviscountytx.gov/veterans-services',
    serviceArea: 'Travis County residents and county employees; confirm the appropriate appointment route.', areaScope: 'travis',
    eligibility: 'Veterans and eligible beneficiaries; benefit-specific requirements remain separate.',
    hours: 'The department reports appointments are required. Confirm the current schedule.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['Veteran status does not by itself establish disability, income, family-benefit eligibility or a benefit award.'],
  },
  {
    ...common, id: 'williamson-veteran-services', category: 'veteran',
    name: 'Williamson County Veteran Services',
    description: 'Explore benefits assistance and the county’s source-reported emergency financial-assistance pathway.',
    sourceName: 'Williamson County', sourceUrl: 'https://www.wilcotx.gov/785/Veteran-Services',
    serviceArea: 'Williamson County military community; financial assistance is restricted to county residents.', areaScope: 'williamson',
    eligibility: 'Veterans, eligible dependents and survivors; each benefit or assistance program has separate rules.',
    hours: 'Source reports Monday–Friday, 8 a.m.–5 p.m., by appointment. Confirm before travel.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['The existence of a funded program does not confirm remaining funds or approval for an individual.'],
  },
  {
    ...common, id: 'austin-vet-center', category: 'veteran',
    name: 'Austin Vet Center',
    description: 'Explore confidential, non-medical counseling, family support and benefits-navigation connections.',
    sourceName: 'U.S. Department of Veterans Affairs', sourceUrl: 'https://www.va.gov/austin-vet-center/',
    serviceArea: 'Austin-based Vet Center; contact the center about in-person, phone or telehealth access.', areaScope: 'central-texas',
    eligibility: 'Vet Center service eligibility is separate from VA health-care enrollment and disability ratings; the center can assess it.',
    hours: 'Source reports weekdays 8 a.m.–4:30 p.m. and changing nontraditional hours. Call to confirm.',
    cost: 'The VA describes eligible Vet Center services as no-cost.',
    accessibility: 'The source describes telephone and telehealth options. Confirm accommodations with the center.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['This is a resource option, not a diagnosis or inference that a veteran needs counseling. Appointment availability is unconfirmed.'],
  },
  {
    ...common, id: 'goodwill-central-veterans', category: 'veteran',
    name: 'Goodwill Central Texas veteran support',
    description: 'Explore financial education and emergency assistance described by the provider for veterans and qualifying family members.',
    sourceName: 'Goodwill Central Texas', sourceUrl: 'https://www.goodwillcentraltexas.org/programs-and-services/support-for-veterans/',
    serviceArea: 'Travis, Williamson, Bastrop and Hays counties.', areaScope: 'central-texas',
    eligibility: 'Source lists veteran/dependent/surviving-spouse status, residence, income requirements and proof of veteran status; confirm program-specific rules.',
    cost: 'The provider describes these services as no-cost.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['No remaining emergency-assistance balance or individual eligibility has been confirmed. A role selection does not imply financial need.'],
  },
  {
    ...common, id: 'texas-women-veterans', category: 'veteran',
    name: 'Texas Veterans Commission Women Veterans Program',
    description: 'Find support understanding and accessing benefits and services for Texas women veterans and their families.',
    sourceName: 'Texas Veterans Commission / Texas Veterans Access', sourceUrl: 'https://www.tva.texas.gov/s/',
    serviceArea: 'Texas statewide.', areaScope: 'texas',
    eligibility: 'The program confirms service and benefit eligibility; veteran and family roles do not establish every benefit entitlement.',
    applicantType: 'individual-family', resourceKind: 'service',
  },
  {
    ...common, id: '211-texas', category: 'community',
    name: '2-1-1 Texas resource navigation',
    description: 'Ask about local food, housing, child care and other community services through the state information-and-referral network.',
    sourceName: '2-1-1 Texas / Texas Health and Human Services Commission', sourceUrl: 'https://www.211texas.org/about-2-1-1/',
    serviceArea: 'Texas statewide, with local area information centers.', areaScope: 'texas',
    eligibility: 'Information and referral are public; the referred program determines eligibility.',
    hours: 'Source reports the hotline operates 24 hours a day, seven days a week.', cost: 'The source describes the information-and-referral hotline as free and anonymous.',
    applicantType: 'individual-family', resourceKind: 'directory',
    limitations: ['Information or a referral from 2-1-1 does not establish a service opening or successful delivery.'],
  },
  {
    ...common, id: 'manor-community-center', category: 'community',
    name: 'Travis County Manor Community Center',
    description: 'Find the local county center and ask about food access, assistance applications and available navigation.',
    sourceName: 'Travis County Health and Human Services', sourceUrl: 'https://www.traviscountytx.gov/health-human-services/community-centers',
    serviceArea: 'Center located in Manor, postal ZIP 78653. County and program eligibility must be confirmed separately.', areaScope: 'travis',
    eligibility: 'Requirements differ by county program; ask the center about your specific need.',
    availability: 'The county’s assistance page reports very limited utility funding and that social-work/case-management referrals are not currently accepted, with reapplication suggested for January 2027. Confirm current conditions.',
    availabilityState: 'SOURCE_REPORTED_LIMITED',
    applicantType: 'individual-family', resourceKind: 'service',
    supportingSources: [{ title: 'Current county assistance notices', url: 'https://www.traviscountytx.gov/health-human-services/apply-for-assistance' }],
    limitations: ['The center’s location is verified from a county source; a service opening or funding award is not. Older individual-center pages may be marked expired.'],
  },
  {
    ...common, id: 'pflugerville-community-center', category: 'community',
    name: 'Travis County Pflugerville Community Center',
    description: 'Explore food-pantry services, public computers and county assistance information.',
    sourceName: 'Travis County Health and Human Services', sourceUrl: 'https://www.traviscountytx.gov/health-human-services/individuals-families/pflugerville',
    serviceArea: 'Center located in Pflugerville. Residence and eligibility are determined by the specific program, not a ZIP alone.', areaScope: 'travis',
    eligibility: 'Food and assistance programs have their own intake requirements; ask the center.',
    availability: 'County notices report very limited utility funding and a temporary stop on new social-work/case-management referrals. Pantry availability is not confirmed here.',
    availabilityState: 'SOURCE_REPORTED_LIMITED',
    hours: 'Source reports pantry hours Monday–Friday, 8 a.m.–5 p.m., except Tuesday morning restocking. Confirm before visiting.',
    applicantType: 'individual-family', resourceKind: 'service',
    supportingSources: [{ title: 'Current county assistance notices', url: 'https://www.traviscountytx.gov/health-human-services/apply-for-assistance' }],
  },
  {
    ...common, id: 'central-texas-food-bank', category: 'community',
    name: 'Central Texas Food Bank: Find Food Now',
    description: 'Search nearby food distributions and partner pantries by location, day and program.',
    sourceName: 'Central Texas Food Bank', sourceUrl: 'https://www.centraltexasfoodbank.org/find-food-now',
    serviceArea: 'Central Texas. The finder supplies individual distribution locations and schedules.', areaScope: 'central-texas',
    eligibility: 'Requirements vary by distribution or program; the source explains that some programs request household information.',
    cost: 'The provider states food assistance is offered at no cost.',
    applicantType: 'individual-family', resourceKind: 'directory',
    limitations: ['Distribution hours and available food vary; the provider recommends confirming with the location before travel.'],
  },
  {
    ...common, id: 'capmetro-pickup-manor', category: 'community',
    name: 'CapMetro Pickup: Manor zone',
    description: 'Check the on-demand shared-shuttle zone for local trips and connections to other transit.',
    sourceName: 'CapMetro', sourceUrl: 'https://www.capmetro.org/pickup',
    serviceArea: 'Trips must satisfy the actual Pickup zone. The Manor zone is not the whole city, postal ZIP, county or corridor.', areaScope: 'central-texas',
    eligibility: 'Check both trip endpoints in the official zone map; request the ride through CapMetro.',
    hours: 'Source reports Manor service weekdays, 7 a.m.–7 p.m. Confirm the current timetable.',
    cost: 'Source reports a $1.25 one-way fare and fare programs; verify current fares and eligibility.',
    accessibility: 'The source provides telephone booking for people without a smartphone. Confirm vehicle accommodations.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['No trip is booked by Panorama. Evening-work transport beyond the published hours is not established.'],
  },
  {
    ...common, id: 'prosper-health-coverage', category: 'community',
    name: 'Foundation Communities Prosper Health Coverage',
    description: 'Get help exploring health-coverage options with certified enrollment specialists.',
    sourceName: 'Foundation Communities', sourceUrl: 'https://foundcom.org/health-coverage/',
    serviceArea: 'Central Texas, including Travis and Williamson counties; phone and Austin in-person options are described.', areaScope: 'central-texas',
    eligibility: 'Assistance is open for exploring options; insurance eligibility, enrollment windows and assistance are separately determined.',
    cost: 'The provider describes enrollment assistance as free; insurance premiums and cost sharing are separate.',
    accessibility: 'The source describes phone and in-person assistance and welcomes different preferred languages. Confirm specific accommodations.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['This link is assistance discovery, not a health-plan quote, enrollment or an integration with the assister.'],
  },
  {
    ...common, id: 'owbc-utility-assistance', category: 'community',
    name: 'Opportunities for Williamson and Burnet Counties: utility assistance',
    description: 'Review the state-listed community agency for energy-cost assistance and case management.',
    sourceName: 'Texas Department of Housing and Community Affairs',
    sourceUrl: 'https://hrc-ic.tdhca.state.tx.us/hrc/GetDetails.m?assistanceType=CEAP&city=&county=&currentOrgId=10385',
    serviceArea: 'Williamson/Burnet agency listing; confirm current program boundaries with the provider.', areaScope: 'williamson',
    eligibility: 'Income, residence and program rules apply. The agency determines eligibility.',
    applicantType: 'individual-family', resourceKind: 'service',
    limitations: ['TDHCA states this directory does not guarantee funding and that information is provider-submitted. Availability remains unknown.'],
  },
  {
    ...common, id: 'grants-gov-search', category: 'funding',
    name: 'Grants.gov: organizational funding discovery',
    description: 'Find federal funding notices and check the applicant and application requirements in each official notice.',
    sourceName: 'Grants.gov', sourceUrl: 'https://grants.gov/learn-grants/grant-eligibility',
    serviceArea: 'National portal; each notice defines its eligible geography and applicants.', areaScope: 'national',
    eligibility: 'Most opportunities are for organizations. Only notices explicitly allowing individuals accept individual applications.',
    applicantType: 'organization', resourceKind: 'funding-search',
    limitations: ['Grants.gov does not provide personal financial assistance. This is a search pathway, not a verified open grant or a recommendation that a family apply.'],
  },
  {
    ...common, id: 'usa-benefit-finder', category: 'funding',
    name: 'USA.gov benefits finder',
    description: 'Explore government benefits for individuals and families by need, and follow the administering program’s application instructions.',
    sourceName: 'USA.gov', sourceUrl: 'https://www.usa.gov/benefit-finder',
    serviceArea: 'Federal and state benefit information; individual programs determine residency requirements.', areaScope: 'national',
    eligibility: 'Each benefit has separate rules. A result or selected role is not an eligibility decision.',
    applicantType: 'individual-family', resourceKind: 'benefits',
    limitations: ['No application is submitted and no award or entitlement is inferred from browsing.'],
  },
  {
    ...common, id: 'texas-dshs-chw-training', category: 'funding',
    name: 'Texas DSHS CHW and instructor training directory',
    description: 'Find DSHS-certified training programs offering initial certification and continuing education.',
    sourceName: 'Texas Department of State Health Services',
    sourceUrl: 'https://www.dshs.texas.gov/community-health-worker/chw-and-instructor-training-programs/chw-and-chw-instructor-training',
    serviceArea: 'Texas training programs, including listed online options.', areaScope: 'texas',
    eligibility: 'Training and credential requirements vary. A self-described CHW role does not verify a current certification.',
    applicantType: 'individual-family', resourceKind: 'training',
    limitations: ['This is professional-development discovery, not a funded scholarship, a confirmed course seat or a credential verification.'],
  },
];

export function core5Resources(category?: Core5ResourceCategory): readonly Core5LocalResource[] {
  return category ? CORE5_LOCAL_RESOURCES.filter(resource => resource.category === category) : CORE5_LOCAL_RESOURCES;
}

export const CORE5_DIRECTORY_NOTICE = 'Source-backed public pathways, reviewed December 8, 2026. These links are separate from live ChildCORE and Mission Transition directory results. A source check confirms the listed description, not current capacity, personal eligibility or a warm handoff. Confirm details before travel or applying.';
