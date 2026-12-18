import {panoramaAccessHelp} from './panorama-access-help';
import {coordinationQuestion} from './coordination-question';
import {fairHousing} from './fair-housing';
import {serviceGuidance} from './service-guidance';
import {shelterQuestion} from './shelter-question';
import {namedOffice} from './local-routing';
import {safetyRoute} from './panorama-first-contact';
import type {ReviewedGuidance} from './public-grant-guidance';

// API equivalent of the local contact selector. Never transmit a resident query to look up a phone.
export function officeGuidance(q:string):ReviewedGuidance|null{
 if(!['routine','social-crisis'].includes(safetyRoute(q)))return null;
 const fair=fairHousing(q),service=serviceGuidance(q),shelter=coordinationQuestion(q)||shelterQuestion(q);
 // Answer only a directory lookup. Never substitute a listing for emergency or rights guidance.
 const lookup=q.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ').trim();
 const en=/^(?:how (?:can|does) (?:an austin resident|someone in austin|i)|where (?:can i|do i)) (?:find|access|use|open) (?:the )?(?:citys |city of austin(?:s)? |austins? )?affordable housing (?:online )?search tool(?: in austin)?[?.]?$/.test(lookup)&&/\baustin(?:s)?\b/.test(lookup);
 const spanish=/^¿?(?:dónde (?:está|encuentro)|cómo (?:uso|encuentro)) la herramienta de búsqueda de vivienda asequible (?:de|en) austin[?.]?$/.test(lookup);
 if((en||spanish||/^(?:austin ahost|ahost austin)[?.]?$/.test(lookup))&&!fair&&!shelter&&safetyRoute(q)==='routine'){
  const title='City of Austin · Affordable Housing Online Search Tool (AHOST)';
  return {kind:'REVIEWED_GENERAL_GUIDANCE',
   answer:spanish?'Usa el mapa AHOST de la Ciudad de Austin para buscar alquileres con límites de ingresos.':'Use the City of Austin’s Affordable Housing Online Search Tool (AHOST) to find income-restricted rentals on a map.',
   steps:[{title,source:0,description:spanish?'Abre el enlace y elige “Search AHOST”. Ingresa el tamaño y los ingresos de tu hogar en el sitio municipal.':'Open the city link and select “Search AHOST”. Enter your household size and income on the city site.',measure:spanish?'Confirma la disponibilidad con la propiedad.':'Contact the property to confirm availability.'}],
   scope:spanish?'El listado no confirma disponibilidad ni elegibilidad.':'Listings do not confirm vacancies or eligibility.',
   limits:spanish?'Solo para Austin.':'Austin city limits only.',
   sources:[{title,url:'https://www.austintexas.gov/housing/programs/affordable-housing-online-search-tool-ahost',checkedOn:'2026-12-18'}]};
 }
 if(!fair&&!service&&!shelter)return safetyRoute(q)==='routine'?panoramaAccessHelp(q):null;
 const es=fair?.es||service?.es||/d[oó]nde dormir|sin techo|sin hogar|refugio|albergue/i.test(q);
 const t=(a:string,b:string)=>es?b:a;
 const office=namedOffice(q);
 const sources:ReviewedGuidance['sources'][number][]=[];
 const steps:ReviewedGuidance['steps'][number][]=[];
 function add(title:string,description:string,url:string){
  steps.push({source:sources.length,title,description,measure:t('Confirm the next step directly.','Confirma el próximo paso directamente.')});
  sources.push({title,url,checkedOn:'2026-12-17'});
 }
 if(shelter){
  add(t('Emergency shelter','Refugio de emergencia'),t('Call 211. Confirm space for your household before traveling.','Llama al 211. Confirma el cupo para tu familia antes de salir.'),'https://www.hud.gov/findshelter');
  if(coordinationQuestion(q))add(t('Shelter coordination exercise','Ejercicio de coordinación de refugios'),t('Use the authorized local procedure. Have the duty lead acknowledge the full site and check affected rides. Confirm a suitable alternative before changing a trip. Verify each admission. No status update or dispatch has been sent.','Usa el procedimiento local autorizado. Confirma que el responsable recibió el aviso y revisó los viajes afectados. Verifica otra opción antes de cambiar el viaje y confirma cada ingreso. No se ha enviado ningún aviso.'),'https://www.dynamicintel.io/county?fips=choose&goal=shelter');
  if(office?.shelterUrl)add(office.city,[es?office.shelterEs:office.shelterLabel,office.shelterPhone].filter(Boolean).join(' · '),office.shelterUrl);
 }
 for(const guide of [fair?.guidance,service?.guidance]){
  if(!guide)continue;
  const offset=sources.length;
  sources.push(...guide.sources);
  steps.push(...guide.steps.map(step=>({...step,source:offset+step.source})));
 }
 if(fair||/public housing|hud|section ?8|vivienda pública/i.test(q))add('HUD',t('For public housing or voucher questions, call 800-955-2232 or find the agency on your notice.','Para preguntas sobre vivienda pública o vales, llama al 800-955-2232 o busca la agencia de tu aviso.'),'https://www.hud.gov/contactus/public-housing-contacts');
 if(fair&&office?.fairPhone&&office.fairUrl&&!steps.some(s=>s.description.includes(office.fairPhone!)))add(office.city,t('Ask for fair housing help. ','Pide ayuda con vivienda justa. ')+office.fairPhone,office.fairUrl);
 if(office?.cityPhone&&office.cityUrl)add(office.city+' 311',t('Nonemergency city services · ','Servicios municipales sin emergencia · ')+office.cityPhone,office.cityUrl);
 if(!office)add(t('Local offices','Oficinas locales'),t('Ask 211 for social services. For city services try 311 where available.','Llama al 211 para servicios sociales. Para servicios municipales prueba el 311 donde esté disponible.'),'https://www.usa.gov/local-governments');
 const main=fair?.guidance||service?.guidance;
 return {kind:'REVIEWED_GENERAL_GUIDANCE',answer:shelter?steps[0].description:main!.answer,scope:main?.scope||t('U.S. support. No bed has been reserved.','Ayuda en EE. UU. No hay reserva de cama.'),limits:main?.limits||t('Which city and state? No street address needed.','¿Qué ciudad y estado? No des tu dirección.'),steps,sources};
}
