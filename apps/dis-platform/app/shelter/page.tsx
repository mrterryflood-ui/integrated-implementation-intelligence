import SafetyPlan from '../safety-plan';
import LocalOfficeHelp from '../local-office-help';
import type { Metadata } from 'next';
import './shelter.css';

export const metadata: Metadata = {
 title:'Emergency shelter and housing help in the U.S. | Panorama',
 description:'Find local shelter, crisis support and housing assistance without an account.',
 referrer:'no-referrer'
};

const hud='https://www.hud.gov/findshelter';
const local='https://211.org/about-us/your-local-211';
const source='https://www.usa.gov/emergency-housing';

function Guide({es=false}:{es?:boolean}){
 const t=(english:string,spanish:string)=>es?spanish:english;
 const Heading=es?'h2':'h1';
 return <section id={t('english','espanol')} tabIndex={-1} lang={es?'es':'en'}>
  <a href={es?'#english':'#espanol'} lang={es?'en':'es'}>{t('Español','English')}</a>
  <Heading>{t('Need a safe place tonight?','¿Necesitas un lugar seguro esta noche?')}</Heading>
  <p>{t('In immediate danger in the U.S., call ','En EE. UU., si hay peligro inmediato, llama al ')}<a href="tel:911">911</a>.</p>
  <div className="shelter-actions">
   <a href="tel:211">{t('Call 211 for local help','Llama al 211 para pedir ayuda local')}</a>
   <a href={hud} rel="noreferrer">{t('Find shelters by location with HUD','Busca refugios por ubicación con HUD')}</a>
  </div>
  <p>{t('Ask which shelter can take your household tonight. If 211 does not connect, use the ','Pregunta qué refugio puede recibir a tu familia esta noche. Si el 211 no funciona, usa el ')}<a href={local} rel="noreferrer">{t('local 211 directory','directorio local del 211')}</a>.</p>
  <p>{t('Before traveling, confirm space, arrival time, transportation, accessibility and whether your family can stay together. If full, ask for overflow shelter, weather services and a backup contact.','Antes de salir, confirma el cupo, la hora de llegada, el transporte, la accesibilidad y si todos pueden quedarse juntos. Si no hay espacio, pregunta por refugios adicionales, ayuda por clima extremo y otro contacto.')}</p>
  <p>{t('Leaving violence? Use a safe device to call ','¿Huyes de la violencia? Usa un dispositivo seguro para llamar al ')}<a href="tel:+18007997233">800-799-7233</a> {t('or visit','o visita')} <a href="https://www.thehotline.org/" rel="noreferrer">The Hotline</a>.</p>
  <LocalOfficeHelp question={t('I need shelter tonight','Necesito refugio esta noche')} spanish={es}/>
  <SafetyPlan es={es}/>
  <h3>{t('Local shelter entry points','Acceso a refugios locales')}</h3>
  <p>{t('Anywhere in the U.S., start with 211 or HUD above. These cities also have specific instructions.','En cualquier lugar de EE. UU., empieza con el 211 o HUD. Estas ciudades también tienen instrucciones específicas.')}</p>
  <p><a href="/austin#housing-help">{t('Austin and Travis County · shelter, waitlists and ECHO','Austin y el condado de Travis · refugios, listas de espera y ECHO')}</a></p>
  <details><summary>San Antonio, Texas</summary>
   <p><a href="https://www.sa.gov/Directory/Departments/HSSD/Services/Community-Connections-Hotline" rel="noreferrer">Community Connections Hotline</a> · <a href="tel:+12102071799">210-207-1799</a>. {t('Weekdays, 8:30 a.m. to 4:30 p.m. local time. Ask about shelter or help staying housed. Try 211 after hours.','De lunes a viernes de 8:30 a. m. a 4:30 p. m., hora local. Pregunta por refugio o cómo conservar tu vivienda. Fuera de horario llama al 211.')}</p>
  </details>
  <details><summary>Houston, Texas</summary>
   <p><a href="https://www.thewayhomehouston.org/get-help" rel="noreferrer">The Way Home Houston</a> · {t('Open the Help Card directory or printable Street Guide. Call 211 to confirm where to go tonight.','Consulta el directorio Help Card o imprime la guía Street Guide. Llama al 211 para confirmar adónde ir esta noche.')}</p>
  </details>
  <details><summary>Denver, Colorado</summary>
   <p><a href="https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Housing-Stability/Resident-Resources/Find-Shelter/Walk-Up-Shelter" rel="noreferrer">{t('Denver walk-up and referral centers','Centros de acceso y derivación de Denver')}</a>. {t('Families with minor children can ask the Connection Center about intake at','Las familias con menores pueden consultar los requisitos con el Connection Center al')} <a href="tel:+13032953366">303-295-3366</a>.</p>
  </details>
  <h3>{t('More ways to get help','Otras formas de pedir ayuda')}</h3>
  <p><a href="https://www.1800runaway.org/" rel="noreferrer">{t('Teens and youth','Adolescentes y jóvenes')}</a> · National Runaway Safeline · <a href="tel:+18007862929">800-786-2929</a></p>
  <p><a href="https://www.va.gov/homeless/nationalcallcenter.asp" rel="noreferrer">{t('Veterans facing homelessness','Veteranos sin hogar o en riesgo')}</a> · VA 24/7 · <a href="tel:+18774243838">877-424-3838</a></p>
  <p>{t('Still housed? Ask 211 for eviction prevention and tenant help. For longer-term housing ask about local coordinated entry, documents, the next contact and how to follow up without a phone.','¿Todavía tienes vivienda? Pregunta al 211 por prevención de desalojos y ayuda para inquilinos. Para vivienda a largo plazo, consulta el acceso coordinado local, los documentos y cómo mantener el contacto sin teléfono.')}</p>
  <p><a href="/housing">{t('Explore affordable housing separately','Explora opciones de vivienda asequible')}</a> · <a href={source} rel="noreferrer">{t('Federal emergency housing guide','Guía federal de vivienda de emergencia')}</a></p>
  <p><small>{t('No account required. Panorama does not request your location, reserve beds or send a referral on this page. Directories may ask where you need help.','No necesitas cuenta. Aquí Panorama no solicita tu ubicación, no reserva camas ni envía derivaciones. Los directorios pueden preguntar dónde necesitas ayuda.')}</small></p>
 </section>
}
export default function ShelterPage(){
 return <main id="main-content" className="shelter-guide"><Guide/><Guide es/></main>;
}
