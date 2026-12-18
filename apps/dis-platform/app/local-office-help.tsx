'use client';
import PublicResourceSearch from './public-resource-search';
import {useState} from 'react';
import {localOffices} from '../lib/local-offices';
import {namedOffice,housingTopic} from '../lib/local-routing';
import {fairHousing} from '../lib/fair-housing';
import {serviceGuidance} from '../lib/service-guidance';
import {shelterQuestion} from '../lib/shelter-question';
import {safetyRoute} from '../lib/panorama-first-contact';
import states from '../lib/pha-states.json';
import contacts from '../lib/pha-contacts.json';

function Call({number}:{number:string}){
 const digits=number.replace(/\D/g,'');
 return <a href={'tel:'+(digits.length===10?'+1':'')+digits}>{number}</a>
}
export default function LocalOfficeHelp({question,spanish}:{question:string;spanish?:boolean}){
 if(!['routine','social-crisis'].includes(safetyRoute(question)))return null;
 const shelter=shelterQuestion(question),fair=fairHousing(question),service=serviceGuidance(question);
 if(!shelter&&!fair&&!service)return null;
 const es=spanish??!!(fair?.es||service?.es||/refugio|sin hogar|sin techo|d[oó]nde dormir|albergue/i.test(question));
 return <OfficePicker key={question} q={question} shelter={shelter} fair={!!fair} es={es}/>;
}
function OfficePicker({q,shelter,fair,es}:{q:string;shelter:boolean;fair:boolean;es:boolean}){
 const t=(en:string,sp:string)=>es?sp:en;
 const [choice,choose]=useState<string|null>(null);
 const place=choice===null?namedOffice(q):localOffices.find(o=>o.city===choice);
 const [region,setRegion]=useState(''),[town,setTown]=useState('');
 const state=region||place?.state||'';
 const rows=contacts[state as keyof typeof contacts]||[];
 const city=town||(!region?place?.city.toUpperCase():'');
 const matches=rows.filter(r=>r[0]===city);
 const housing=housingTopic(q)||fair||shelter;
 const style={maxWidth:'100%',display:'block',minHeight:44,fontSize:'1em'};
 return <section lang={es?'es':'en'} aria-label={t('Local contacts','Contactos locales')} data-testid="office-picker" style={{overflowWrap:'anywhere',minWidth:0}}>
  <h3>{t('Which city should I use?','¿En qué ciudad necesitas ayuda?')}</h3>
  <label>{t('Choose a city or use the national directories below.','Elige una ciudad o usa los directorios nacionales de abajo.')}
  <select style={style} value={place?.city||''} onChange={e=>{choose(e.target.value);setRegion('');setTown('')}}>
    <option value="">{t('Other or unknown city','Otra ciudad o no sé')}</option>
    {localOffices.map(o=><option key={o.city} value={o.city}>{o.city}, {o.state}</option>)}
  </select></label>
  {place&&<div aria-live="polite">
   <strong>{place.city}, {place.state}</strong>
   {shelter&&<p>{es?place.shelterEs:place.shelterLabel} {place.shelterPhone&&<Call number={place.shelterPhone}/>} · <a href={place.shelterUrl} rel="noreferrer">{t('Shelter instructions','Instrucciones de refugio')}</a> {place.assessmentUrl&&<a href={place.assessmentUrl} rel="noreferrer">{t('ECHO assessment','Evaluación de ECHO')}</a>}</p>}
   {fair&&place.fairPhone&&<p><a href={place.fairUrl} rel="noreferrer">{place.city==='Houston'?t('HUD office · ask for Fair Housing','Oficina de HUD · pide vivienda justa'):t('Local civil rights office','Oficina local de derechos civiles')}</a> · <Call number={place.fairPhone}/></p>}
   <p><a href={place.cityUrl} rel="noreferrer">{t('Nonemergency city services','Servicios municipales sin emergencia')}</a> · <Call number="311"/> {t('inside the city, or','dentro de la ciudad, o')} {place.cityPhone&&<Call number={place.cityPhone}/>}</p>
  </div>}
  {!place&&<p><a href="https://www.usa.gov/local-governments" rel="noreferrer">{t('Find your city office','Busca tu oficina municipal')}</a> · {t('Try 311 for nonemergency city services where offered.','Prueba el 311 para servicios municipales sin emergencia donde esté disponible.')}</p>}
  <p><Call number="211"/> · <a href="https://www.211.org/" rel="noreferrer">{t('Local social services by ZIP','Servicios sociales por código postal')}</a></p>
  {shelter&&<p><a href="https://www.hud.gov/findshelter" rel="noreferrer">{t('HUD shelter search by location','Buscar refugios por ubicación con HUD')}</a> · {t('Confirm space before travel.','Confirma el cupo antes de viajar.')}</p>}
  {housing&&<details open={fair||(!shelter&&/hud|section ?8|public housing|vivienda pública/i.test(q))}>
   <summary>{t('Find a public housing agency by state and office city','Buscar agencia de vivienda pública por estado y ciudad')}</summary>
   <p>{t('For a denial, start with the agency on the notice. Office location does not prove service area or shelter availability.','Para una negativa, empieza con la agencia del aviso. La ubicación no confirma cobertura ni cupo en un refugio.')}</p>
   <p><a href="https://www.hud.gov/contactus/css" rel="noreferrer">{t('HUD public housing and voucher questions','Preguntas sobre vivienda pública y vales de HUD')}</a> · <Call number="800-955-2232"/></p>
   <label>{t('State or territory','Estado o territorio')}<select style={style} value={state} onChange={e=>{setRegion(e.target.value);setTown('')}}>
    <option value="" disabled>{t('Choose','Elige')}</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}
   </select></label>
   {state&&<label>{t('Office city','Ciudad de la oficina')}<select style={style} value={city} onChange={e=>setTown(e.target.value)}>
    <option value="" disabled>{t('Choose','Elige')}</option>{Array.from(new Set(rows.map(r=>r[0]))).map(c=><option key={c}>{c}</option>)}
   </select></label>}
   <div aria-live="polite">{matches.map(([office,name,id,phone,ext])=><p key={id}>{name} · {office}, {state} ({id}) · <Call number={phone}/>{ext?' ext. '+ext:''}</p>)}</div>
   <a href="https://www.hud.gov/contactus/public-housing-contacts" rel="noreferrer">{t('Check HUD’s full directory','Consulta el directorio completo de HUD')}</a> · {t('Selected listings checked Dec 17, 2026','Selección revisada el 17 dic 2026')}
  </details>}
  <PublicResourceSearch question={q} es={es} region={place?.state??(choice===null?undefined:'')} city={place?.city} priority={shelter?'shelter':fair?'fair':undefined}/>
 </section>
}
