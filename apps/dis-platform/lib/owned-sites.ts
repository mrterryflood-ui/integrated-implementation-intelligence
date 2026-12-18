/** The separate websites ISS and TCAF run alongside Panorama. Descriptions follow what each site said about
 * itself when opened on the checked date. `connected` names what Panorama actually reads from it today. */
export const OWNED_SITES_CHECKED='December 18, 2026';
export type OwnedSite={name:string;href:string;line:string;group:'Health'|'Community and family'|'Work, money and funding'|'Research and public information';connected?:string;paused?:true};
export const OWNED_SITES:readonly OwnedSite[]=[
 {name:'HerHealth Network',href:'https://herhealthmatters2.com',group:'Health',line:'Women’s health topics in plain language, with sources and questions to take to a visit.'},
 {name:'Male Health Matters',href:'https://malehealthmatters2.com',group:'Health',line:'Men’s health information, a self-assessment and a provider directory.'},
 {name:'Whole-Person Mental Health',href:'https://mentalwellnesssupport.net',group:'Health',line:'Mental and behavioral health support for every age. In a crisis, call or text 988.',connected:'Public resource directory'},
 {name:'LifeBridge',href:'https://lifetransitionsaid.org',group:'Community and family',line:'Find housing, food, health care and family services, with community health worker tools.'},
 {name:'Thriving Communities',href:'https://thrivingcommunitiesforall.com',group:'Community and family',line:'Links residents, local organizations and funders. Includes job training and mentoring.',connected:'County history and planning data'},
 {name:'Mission Transition',href:'https://vetmissiontransition.com',group:'Community and family',line:'Help for service members, veterans and families moving to civilian life.',connected:'Public resource directory'},
 {name:'ChildCORE',href:'https://childcorelearning.com',group:'Community and family',line:'Early learning and child care tools for programs and families.',paused:true},
 {name:'Funding Path Pro',href:'https://fundingpathpro.net',group:'Work, money and funding',line:'Helps organizations find grants and contracts that fit, then write and review proposals.'},
 {name:'Small Business Orchestrator',href:'https://govbizorchestrator.com',group:'Work, money and funding',line:'Step-by-step guidance from a business idea to a first government contract.'},
 {name:'FinLitSpark',href:'https://finlitspark.com',group:'Work, money and funding',line:'Money lessons for students, adults and communities.',connected:'Public lesson catalog'},
 {name:'LineReady',href:'https://linereadylabs.com',group:'Work, money and funding',line:'Practice finding and fixing industrial equipment faults before hands-on work.'},
 {name:'Better Science Lab',href:'https://www.bettersciencelab.com',group:'Research and public information',line:'Research planning and implementation science tools, with citation checks.'},
 {name:'Civic Signal',href:'https://power2thepeople.net',group:'Research and public information',line:'Congress, court, campaign finance and Census records by ZIP code, for voters.'},
 {name:'HazardAware',href:'https://earthdetectionreporting.com',group:'Research and public information',line:'Weather alerts, river levels, air quality and fire detections by location.',connected:'Fire-weather, smoke and FEMA county history'},
 {name:'Community Violence Register',href:'https://thecommunityvioleneceregister.org',group:'Research and public information',line:'Gun violence records, trends and prevention resources, with sources.',connected:'Yearly state comparison'},
];
