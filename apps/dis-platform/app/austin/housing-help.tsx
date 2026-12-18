import SafetyPlan from '../safety-plan';

const city='https://www.austintexas.gov/homeless-strategies';
const echo='https://www.austinecho.org/gethelp/';
const renters='https://www.austintexas.gov/housing/rental-assistance';
const library='https://library.austintexas.libguides.com/socialservices/shelter';

export default function HousingHelp({es,onLanguage}:{es:boolean;onLanguage:()=>void}){
 const t=(en:string,spanish:string)=>es?spanish:en;
 return <section id="housing-help" tabIndex={-1} aria-labelledby="housing-heading" lang={es?'es':'en'}
  style={{scrollMarginTop:104,background:'#fff',color:'#173448',borderLeft:'5px solid #087060',padding:'clamp(14px,3vw,32px)',marginBlock:24,overflowWrap:'anywhere'}}>
  <button type="button" className="austin-quiet" lang={es?'en':'es'} onClick={onLanguage}>{t('Español','English')}</button>
  <h2 id="housing-heading">{t('Need a safe place tonight?','¿Necesitas un lugar seguro esta noche?')}</h2>
  <p>{t('Austin and Travis County. In immediate danger, call ','Austin y el condado de Travis. Si hay peligro inmediato, llama al ')}<a href="tel:911">911</a>.</p>
  <p><strong><a href="tel:211">{t('Call 211 anytime','Llama al 211 a cualquier hora')}</a></strong> {t('or','o')} <a href="tel:+18775417905">877-541-7905</a>. {t('Ask which shelters can take your household tonight. In Austin, you can also call','Pregunta qué refugios pueden recibir a tu familia esta noche. En Austin también puedes llamar al')} <a href="tel:311">311</a>.</p>
  <p>{t('Before traveling, confirm space, intake time, access needs and whether everyone can stay together. Some shelters require a referral.','Antes de viajar, confirma el cupo, el horario de ingreso, la accesibilidad y si todos pueden quedarse juntos. Algunos refugios requieren una derivación.')}</p>
  <p><a href={city+'/shelters'} rel="noreferrer">{t('City shelter options and entry rules','Refugios y requisitos de la Ciudad')}</a> · <a href={library} rel="noreferrer">{t('Families, youth and other shelter contacts','Contactos para familias, jóvenes y otras personas')}</a></p>
  <p><strong>{t('Leaving violence?','¿Huyes de la violencia?')}</strong> {t('Use a safe device to reach SAFE for confidential help.','Usa un dispositivo seguro para contactar a SAFE y recibir ayuda confidencial.')} <a href="tel:+15122677233">512-267-7233</a>.</p>
  <SafetyPlan es={es} place="Austin"/>
  <details><summary>{t('I need a shelter waitlist or another option','Necesito una lista de espera u otra opción')}</summary>
   <p>{t('For the ARCH or Eighth Street shelter waitlists, call Sunrise Monday through Friday, 8 a.m. to 8 p.m. Austin time.','Para las listas de espera de ARCH o Eighth Street, llama a Sunrise de lunes a viernes de 8 a. m. a 8 p. m., hora de Austin.')} <a href="tel:+15125221097">512-522-1097</a>.</p>
   <p>{t('If closed or full, call 211. Ask about another provider, accessible transport and when to check again.','Si está cerrado o lleno, llama al 211. Pregunta por otra opción, transporte accesible y cuándo volver a llamar.')}</p>
  </details>
  <details><summary>{t('I’m homeless and need longer-term housing','No tengo hogar y necesito vivienda a largo plazo')}</summary>
   <p>{t('Sleeping outside, in a car or shelter, or fleeing domestic violence? Ask a trained partner for a Coordinated Assessment. ECHO coordinates housing access through providers. This assessment cannot reserve a bed tonight.','¿Duermes al aire libre, en un carro o refugio, o huyes de violencia doméstica? Pide una evaluación coordinada a un proveedor. ECHO coordina el acceso a vivienda. La evaluación no reserva una cama para esta noche.')}</p>
   <p><a href={echo} rel="noreferrer">{t('ECHO assessment locations, outreach and hours','Lugares, servicios de alcance y horarios de ECHO')}</a> · <a href="tel:+15125221097">Sunrise 512-522-1097</a></p>
   <p>{t('Already assessed? Ask your assessor to update safe contact details. Ask about reassessment after a major change or six months without a referral.','¿Ya te evaluaron? Pide que actualicen tu contacto seguro. Pregunta si necesitas otra evaluación tras un cambio importante o seis meses sin una derivación.')}</p>
  </details>
  <details><summary>{t('I may lose my home or I’m staying with friends','Podría perder mi vivienda o me quedo con amigos')}</summary>
   <p>{t('Ask 211 about prevention or temporary options. Staying with friends usually falls outside the assessment criteria. If you have a notice, ask about deadlines and legal help today.','Pregunta al 211 por prevención u opciones temporales. Quedarse con amigos generalmente no cumple los criterios de evaluación. Si recibiste un aviso, consulta hoy los plazos y la asistencia legal.')}</p>
   <a href={renters} rel="noreferrer">{t('Austin rent and eviction support','Ayuda de Austin para el alquiler y desalojos')}</a>
  </details>
  <details><summary>{t('What should I ask before I hang up?','¿Qué debo preguntar antes de colgar?')}</summary>
   <p>{t('Who will contact me, how and when? What if I have no phone? Can I get there after work with my children? What do I do if the plan falls through?','¿Quién me contactará, cómo y cuándo? ¿Y si no tengo teléfono? ¿Puedo llegar con mis hijos después del trabajo? ¿Qué hago si el plan falla?')}</p>
  </details>
  <p><a href="https://www.austintexas.gov/emergency-management/active-emergency-information-hub" rel="noreferrer">{t('Check current City emergency instructions','Consulta los avisos de emergencia de la Ciudad')}</a></p>
  <p><a href="/shelter">{t('Outside Austin? Find U.S. shelter options','¿Fuera de Austin? Busca refugios en EE. UU.')}</a></p>
  <small>{t('No account needed. This guide sends no referral and cannot confirm a bed. Check current hours with','Sin cuenta. Esta guía no envía derivaciones ni confirma camas. Verifica los horarios con')} <a href={city} rel="noreferrer">{t('the City','la Ciudad')}</a> · <a href={echo} rel="noreferrer">ECHO</a> · <a href="https://www.211texas.org/" rel="noreferrer">211 Texas</a>.</small>
  <style>{'#housing-help summary{cursor:pointer;font-weight:700;padding:14px 0;border-top:1px solid #aac7c4}#housing-help a[href^="tel"]{white-space:nowrap}#housing-help a{color:#00594f;text-decoration:underline}#housing-help a:focus-visible,#housing-help summary:focus-visible{outline:3px solid #a74705}'}</style>
 </section>
}
