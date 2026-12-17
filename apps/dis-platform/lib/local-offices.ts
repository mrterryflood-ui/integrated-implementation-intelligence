// Reviewed 2026-12-17 against the linked public directories. These are
// contact options, never evidence of a bed, eligibility or a sent referral.
// A full cityPhone is the published alternative to dialing local 311.
// Keep short codes scoped to the selected city. Missing fields are unknown.
export const localOffices: Array<{
  city:string; state:string;
  cityPhone?:string; cityUrl?:string;
  shelterPhone?:string; shelterUrl?:string; shelterLabel?:string; shelterEs?:string;
  fairPhone?:string; fairUrl?:string; assessmentUrl?:string;
}> = [
  {
    city:'Austin', state:'TX',
    cityPhone:'512-974-2000', cityUrl:'https://www.austintexas.gov/3-1-1/contact',
    shelterPhone:'512-522-1097', shelterUrl:'https://www.austintexas.gov/homeless-strategies/shelters',
    shelterLabel:'Sunrise • ARCH and Eighth Street shelter waitlists. For longer-term housing, ask separately about an ECHO coordinated assessment.',
    shelterEs:'Sunrise • Listas de espera de ARCH y Eighth Street. Para vivienda a largo plazo, pregunta aparte por la evaluación coordinada de ECHO.',
    assessmentUrl:'https://www.austinecho.org/gethelp/',
    fairPhone:'512-974-3251', fairUrl:'https://www.austintexas.gov/equity-inclusion/civil-rights-division'
  },
  {
    city:'San Antonio', state:'TX',
    cityPhone:'210-207-6000', cityUrl:'https://www.sa.gov/Directory/Departments/311',
    shelterPhone:'210-207-1799', shelterUrl:'https://www.sa.gov/Directory/Departments/HSSD/Services/Community-Connections-Hotline',
    shelterLabel:'Community Connections Hotline • Shelter referrals and help preventing homelessness',
    shelterEs:'Community Connections Hotline • Referencias a refugios y ayuda para evitar perder la vivienda',
    fairPhone:'210-733-3247', fairUrl:'https://www.sa.gov/Directory/Departments/COA/Disability-Access/Business-Housing/Private-Business-Housing-Complaints'
  },
  {
    city:'Houston', state:'TX',
    cityPhone:'713-837-0311', cityUrl:'https://www.houstontx.gov/311/about',
    shelterPhone:'211', shelterUrl:'https://houstontx.gov/council/4/community-resources',
    shelterLabel:'211 • Ask for a shelter referral or street outreach.',
    shelterEs:'211 • Pide una referencia a un refugio o ayuda de un equipo de calle.',
    // Houston HUD field office. Ask for Fair Housing and Equal Opportunity.
    fairPhone:'713-718-3199', fairUrl:'https://www.hud.gov/contactus/local'
  },
  {
    city:'Dallas', state:'TX',
    cityPhone:'214-670-3111', cityUrl:'https://dallascityhall.com/pages/contact.aspx',
    shelterPhone:'888-411-6802', shelterUrl:'https://dallascityhall.com/departments/housing-and-homelessness/Pages/get-support.aspx',
    shelterLabel:'Housing Forward Crisis Helpline • Shelter and outreach connections',
    shelterEs:'Housing Forward • Ayuda para contactar refugios y equipos de calle',
    fairPhone:'214-670-3247', fairUrl:'https://dallascityhall.com/departments/drivers-of-opportunity/Fair-Housing/Pages/fair_housing_complaints.aspx'
  },
  {
    city:'Fort Worth', state:'TX',
    cityPhone:'817-392-1234', cityUrl:'https://www.fortworthtexas.gov/departments/communications/customercare',
    shelterPhone:'817-996-8800', shelterUrl:'https://www.fortworthtexas.gov/files/assets/public/v/1/neighborhoods/documents/rentalassistanceadditionalresources.pdf#page=10',
    shelterLabel:'Tarrant County homeless helpline • Local information and referrals',
    shelterEs:'Línea para personas sin hogar del condado de Tarrant • Información y referencias locales',
    fairPhone:'817-392-7525', fairUrl:'https://www.fortworthtexas.gov/departments/neighborhoods/pro-housing'
  },
  {
    city:'Denver', state:'CO',
    cityPhone:'720-913-1311', cityUrl:'https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/311-City-Services',
    shelterPhone:'303-295-3366', shelterUrl:'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Housing-Stability/Resident-Resources/Find-Shelter/Walk-Up-Shelter',
    shelterLabel:'Families with minor children only • Salvation Army Connection Center. Other households can use the city shelter directory.',
    shelterEs:'Solo familias con menores • Salvation Army Connection Center. Otros hogares pueden consultar el directorio municipal de refugios.'
  },
  {
    city:'Philadelphia', state:'PA',
    cityPhone:'215-686-8686', cityUrl:'https://www.phila.gov/services/property-lots-housing/submit-a-service-request-with-311/',
    shelterPhone:'215-686-7150', shelterUrl:'https://www.phila.gov/services/property-lots-housing/buy-sell-or-rent-a-property/find-housing/find-emergency-housing/',
    shelterLabel:'Appletree Family Center • Weekday daytime assessment. Check the city directory for after-hours intake.',
    shelterEs:'Appletree Family Center • Evaluación diurna de lunes a viernes. Consulta el directorio municipal para la atención fuera de horario.',
    fairPhone:'215-686-4670', fairUrl:'https://www.phila.gov/departments/philadelphia-commission-on-human-relations/'
  },
  {
    city:'Chicago', state:'IL',
    cityPhone:'312-744-5000', cityUrl:'https://chicago.gov/311',
    shelterPhone:'311', shelterUrl:'https://chicago.gov/city/en/depts/311/provdrs/callops.html',
    shelterLabel:'Chicago 311 • Request shelter services.',
    shelterEs:'Chicago 311 • Solicita acceso a un refugio.',
    fairPhone:'312-744-4111', fairUrl:'https://311.chicago.gov/s/article/Drafting-and-filing-discrimination-complaints-on-your-own?language=en_US'
  },
  {
    city:'New York', state:'NY',
    cityPhone:'212-639-9675', cityUrl:'https://www.nyc.gov/main/your-government/contact-nyc-government',
    shelterPhone:'311', shelterUrl:'https://portal.311.nyc.gov/article/?kanumber=KA-02501',
    shelterLabel:'NYC 311 • Ask which intake center to visit for your household. Apply at the center.',
    shelterEs:'NYC 311 • Pregunta a qué centro de admisión debe acudir tu hogar. Presenta la solicitud allí.',
    fairPhone:'718-722-3131', fairUrl:'https://www.nyc.gov/site/fairhousing/contact-us/file-a-complaint.page'
  },
  {
    city:'Boston', state:'MA',
    cityPhone:'617-635-4500', cityUrl:'https://www.boston.gov/departments/boston-311',
    shelterUrl:'https://www.boston.gov/departments/housing/services-those-experiencing-homeless',
    shelterLabel:'Overnight shelters • Contact the provider directly using the city list.',
    shelterEs:'Refugios nocturnos • Consulta la lista municipal y llama al proveedor directamente.',
    fairPhone:'617-635-2500', fairUrl:'https://www.boston.gov/departments/fair-housing-and-equity'
  },
  {
    city:'Washington', state:'DC',
    cityPhone:'202-737-4404', cityUrl:'https://ouc.dc.gov/featured-content/311-citywide-call-center',
    shelterPhone:'202-399-7093', shelterUrl:'https://dhs.dc.gov/page/services-individuals-experiencing-homelessness',
    shelterLabel:'Homeless Services Hotline • Ask for accessible transportation to an emergency shelter.',
    shelterEs:'Línea de ayuda para personas sin hogar • Pide transporte accesible a un refugio de emergencia.',
    fairPhone:'202-727-4559', fairUrl:'https://ohr.dc.gov/page/complaint-process-timeline'
  },
  {
    city:'San Francisco', state:'CA',
    cityPhone:'415-701-2311', cityUrl:'https://www.sf.gov/get-information-311',
    shelterPhone:'628-652-8000', shelterUrl:'https://media.api.sf.gov/documents/HRC_Community_Guidance_2026.pdf#page=11',
    shelterLabel:'SFHOT • Adult shelter waitlist and street outreach',
    shelterEs:'SFHOT • Lista de espera para refugios de adultos y atención en la calle',
    fairPhone:'415-252-2500', fairUrl:'https://media.api.sf.gov/documents/HRC_Community_Guidance_2026.pdf#page=6'
  }
];
