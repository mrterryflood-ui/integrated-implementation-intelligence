import {guideResource} from './guide-retrieval';
// Only these public categories travel to TinySearch from the resident flow.
// The patterns help choose a starting point. The resident can always change it.
type Topic={en:string;es:string;match:RegExp;query:string;url:string};
const topic=(en:string,es:string,match:RegExp,query:string,url:string):Topic=>({en,es,match,query,url:url.startsWith('/')?'https://www.usa.gov'+url:url});
export const topics:Record<string,Topic>={
 shelter:topic('Emergency shelter','Refugio de emergencia',/homeless|shelter|nowhere to sleep|refugio|sin hogar|albergue|donde dormir/,'homeless emergency shelter intake','https://www.hud.gov/findshelter'),
 fair:topic('Housing discrimination','Discriminación de vivienda',/fair housing|vivienda justa|housing discrimination/,'housing discrimination complaint fair housing','https://www.hud.gov/reporthousingdiscrimination'),
 workplace:topic('Workplace discrimination','Discriminación laboral',/workplace discrimination|fired because|discriminacion laboral|despidieron/,'employment discrimination complaint','https://www.eeoc.gov/filing-charge-discrimination'),
 snap:topic('SNAP food benefits','Beneficios de alimentos SNAP',/\bsnap\b|food stamps|cupones/,'SNAP food benefits application','/food-stamps'),
 medicaid:topic('Medicaid and CHIP','Medicaid y CHIP',/medicaid|\bchip\b/,'Medicaid eligibility contact','https://www.medicaid.gov/about-us/where-can-people-get-help-medicaid-chip'),
 food:topic('Food assistance','Ayuda alimentaria',/food|hungry|hunger|groceries|comida|hambre/,'food assistance pantry','/food-help'),
 utilities:topic('Utility assistance','Ayuda con servicios públicos',/utilit|electric|gas bill|water bill|power bill|heating|luz|calefaccion/,'utility bill energy assistance','/help-with-utility-bills'),
 childcare:topic('Child care','Cuidado infantil',/child ?care|day ?care|guarderia|cuidado infantil/,'child care assistance','/child-care-head-start'),
 education:topic('Education and school services','Educación y escuelas',/school|education|\biep\b|escuela|educacion/,'school enrollment education services','/education'),
 language:topic('Language access','Acceso lingüístico',/interpreter|interprete|language access|traduccion/,'language access interpreter services','https://www.hhs.gov/LanguageAccess'),
 transit:topic('Accessible transportation','Transporte accesible',/\bbus\b|\bride\b|transit|transport|autobus|viaje/,'transit paratransit accessible transportation','https://www.211.org/'),
 disability:topic('Disability access','Accesibilidad',/disab|wheelchair|accommodat|accessib|discapacidad|silla de ruedas/,'disability accessibility services','/disability-services'),
 veterans:topic('Veterans services','Servicios para veteranos',/veteran|military|militar/,'veterans services office','https://www.va.gov/find-locations/'),
 aging:topic('Older adults and caregivers','Personas mayores y cuidadores',/caregiver|elder|senior citizen|older adult|cuidador|adultos mayores/,'aging caregiver services','https://eldercare.acl.gov/'),
 behavioral:topic('Mental health and substance use','Salud mental y consumo de sustancias',/mental health|substance|addiction|salud mental|adiccion/,'mental health treatment services','https://findtreatment.gov/'),
 health:topic('Community health centers','Centros de salud',/health|clin[ií]c|doctor|uninsured|salud|medic/,'community health clinic','https://findahealthcenter.hrsa.gov/'),
 unemployment:topic('Unemployment','Desempleo',/unemployment|desempleo|laid off|lost my job/,'unemployment benefits application','/unemployment-benefits'),
 work:topic('Jobs and training','Empleo y capacitación',/job|\bwork\b|workforce|employment|training|empleo|trabajo/,'employment workforce training','/find-a-job'),
 legal:topic('Civil legal help','Ayuda legal civil',/lawyer|attorney|legal|abogado|evict|desalojo/,'legal aid services','/legal-aid'),
 rent:topic('Rent and housing','Alquiler y vivienda',/housing|\bhud\b|voucher|section 8|rent|vivienda|alquiler/,'rental housing assistance','/rental-housing-programs'),
 immigration:topic('Immigration services','Servicios de inmigración',/immigra|citizenship|inmigr|ciudadania/,'immigration citizenship services','/immigration-and-citizenship'),
 disaster:topic('Disaster recovery','Recuperación ante desastres',/disaster|flood|hurricane|desastre|inundacion/,'disaster recovery assistance','https://www.disasterassistance.gov/'),
 benefits:topic('Public benefits','Beneficios públicos',/benefit|beneficio|assistance/,'public benefits assistance','/benefits'),
 business:topic('Small business','Pequeñas empresas',/business|entrepreneur|negocio|empresa/,'small business assistance','/business'),
 funding:topic('Funding and grants','Financiación y subvenciones',/grant|funding|subvencion/,'grant funding opportunities','/grants'),
 rules:topic('Laws and rules','Leyes y normas',/laws|rules|regulat|leyes|normas/,'laws regulations','/laws-and-regulations'),
 community:topic('Other community services','Otros servicios comunitarios',/community|neighborhood|comunidad/,'community services contact','/local-governments')
};
export function matchedTopics(text:string){
 const q=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return Object.keys(topics).filter(k=>topics[k].match.test(q)||((k==='fair'||k==='shelter')&&Boolean(guideResource(text,k))));
}

// Reviewed national lines, separate from live discovery. Never auto-link a number scraped from a snippet.
export const officeLines:Record<string,[string,string,string]>={
 workplace:['EEOC','800-669-4000','https://www.eeoc.gov/contact-eeoc'],
 disability:['ADA','800-514-0301','https://www.ada.gov/infoline/'],
 aging:['Eldercare Locator','800-677-1116','https://eldercare.acl.gov/'],
 veterans:['MyVA411','800-698-2411','https://www.va.gov/find-locations/'],
 work:['CareerOneStop','877-872-5627','https://www.careeronestop.org/'],
 utilities:['LIHEAP','866-674-6327','https://liheapch.acf.gov/contact.htm'],
 disaster:['FEMA','800-621-3362','https://www.disasterassistance.gov/'],
 fair:['HUD','800-669-9777','https://www.hud.gov/reporthousingdiscrimination']
};
