import {guideResource} from './guide-retrieval';
import {routeFirstContact} from './panorama-first-contact';
import type {ReviewedGuidance} from './public-grant-guidance';

const sources=[
 {title:"HUD • Report housing discrimination",url:"https://www.hud.gov/reporthousingdiscrimination",checkedOn:"2026-12-17"},
 {title:"HUD • Reporting process",url:"https://www.hud.gov/stat/fheo/intake-investigation",checkedOn:"2026-12-17"},
 {title:"Austin • Civil Rights",url:"https://www.austintexas.gov/housing/tenant-stabilization-and-renters-rights",checkedOn:"2026-12-17"}
];
export function fairHousing(q:string){
 const local=guideResource(q,'fair');
 if(local&&local[0]!=='en'&&local[0]!=='es'&&['routine','social-crisis'].includes(routeFirstContact(q).safety)){
  const guidance:ReviewedGuidance={kind:'REVIEWED_GENERAL_GUIDANCE',sources:sources.slice(0,2),scope:local[18],answer:local[7],
   steps:[{title:'HUD',description:'1-800-669-9777',source:0,measure:local[18]}],limits:local[5]};
  return {es:false,guidance,language:local[0]};
 }
 const s=q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'");
 if(!/\b(hud|housing|section\s*8|housing voucher|leasing agent|landlord|rental|apartment|vivienda|alquiler|seccion 8|apartamento|arrendador)\b/.test(s))return null;
 if(!/\b(discrimin\w*|unfair\w*|treated (?:(?:me|us|them) )?differently|bias(?:ed)?|fair housing complaint|because (?:of )?(?:my |our )?(?:race|color|religion|disability|national origin|children|kids|family|sex|pregnancy)|because (?:i(?:'m| am)|we(?:'re| are)|i have|we have) (?:mexican|latina|muslim|immigrants?|a family|black|hispanic|latino|asian|disabled|pregnant|kids|children|a disability)|porque (?:tengo|tenemos|soy|somos) (?:ninos|hijos|mexican\w*|latin\w*|una discapacidad)|no me quieren alquilar|por mi (?:raza|discapacidad)|trato desigual|injust\w*)\b/.test(s)
   && !(/\b(hud|section\s*8|public housing|subsidized housing|housing voucher|vivienda publica|seccion 8)\b/.test(s)&&/denied|turned (?:me |us )?down|rejected|didn['’]?t get|negad|negaron|rechaz/.test(s)))return null;
 if(/\b(research on|studies|literature|prevalencia|estudios|systematic reviews?|literature reviews?|peer.reviewed|statistics|prevalence|research papers)\b/.test(s))return null;
 if(!['routine','social-crisis'].includes(routeFirstContact(q).safety))return null;
 const es=/\b(vivienda|alquiler|seccion|apartamento|arrendador|negaron|discriminaron|discriminacion)\b/.test(s);
 const t=(en:string,spanish:string)=>es?spanish:en;
 const guidance:ReviewedGuidance={
  kind:"REVIEWED_GENERAL_GUIDANCE",sources,
  scope:t("U.S. housing help. No report has been sent.","Ayuda de vivienda en EE. UU. No se ha enviado ninguna denuncia."),
  answer:t("You deserve a clear explanation. You can ask for a review and separately report possible discrimination. I can’t determine why the decision was made.","Mereces una explicación clara. Puedes pedir una revisión y denunciar posible discriminación por separado. No puedo determinar el motivo de la decisión."),
  steps:[
   {title:t("Check the notice today","Revisa el aviso hoy"),description:t("Save the notice, messages and dates. Ask the housing office for the written reason, how to request a review and the deadline. Don’t wait for a complaint response.","Guarda el aviso, los mensajes y las fechas. Pide a la oficina el motivo por escrito, cómo solicitar una revisión y el plazo. No esperes la respuesta a una denuncia."),measure:t("Keep a copy of your request.","Guarda una copia de tu solicitud."),source:0},
   {title:t("Report to HUD","Denuncia ante HUD"),description:t("Call 1-800-669-9777 or report online. For a Fair Housing Act complaint with HUD, file within one year of the last alleged discriminatory act.","Llama al 1-800-669-9777 o denuncia en línea. Para presentar una denuncia ante HUD bajo la Ley de Vivienda Justa, hazlo dentro de un año del último presunto acto discriminatorio."),measure:t("Ask for a reference number.","Pide un número de referencia."),source:1},
   {title:t("If the property is in Austin, Texas","Si la vivienda está en Austin, Texas"),description:t("Call the City’s Civil Rights Division at 512-974-3251 about a housing discrimination complaint.","Llama a la División de Derechos Civiles al 512-974-3251 para consultar sobre una denuncia."),measure:t("Ask about local deadlines.","Pregunta por los plazos locales."),source:2}
  ],
  limits:t("Did you receive a written denial with a review date? Keep personal identifiers private.","¿Recibiste una negativa por escrito con fecha de revisión? No compartas datos personales.")
 };
 // Keep Austin's contact only when Austin, Texas is explicitly identified.
 if(!/\baustin[, ]+ *(?:tx|texas)\b/.test(s)||/\b(?:not in|outside|left|moved from|no estoy en) austin\b/.test(s)){
  guidance.steps=guidance.steps.slice(0,2);
  guidance.sources=sources.slice(0,2);
 }
 return {es,guidance};
}
