'use client';
import {municipalScope} from '../lib/municipal-scope';
import {useState,useRef,useEffect} from 'react';
import states from '../lib/pha-states.json';
import cities from '../lib/municipalities.json';
import {matchedTopics,topics,officeLines} from '../lib/resource-topics';
import type {Discovery} from '../lib/tinyfish-public';
import {safetyRoute} from '../lib/panorama-first-contact';

type Props={question:string;es:boolean;region?:string;city?:string;priority?:string};
export default function PublicResourceSearch(props:Props){
 if(!['routine','social-crisis'].includes(safetyRoute(props.question)))return null;
 const suggested=props.region===undefined?municipalScope(props.question):undefined;
 return <Options key={JSON.stringify(props)} {...props} {...suggested}/>;
}
function Options({question,es,region='',city='',priority}:Props){
 const t=(en:string,sp:string)=>es?sp:en;
 const matches=matchedTopics(question);
 const [topic,setTopic]=useState(priority||matches[0]||'community');
 const [state,setState]=useState(region);
 const towns:string[]=(cities as Record<string,string[]>)[state]||[];
 const [town,setTown]=useState(towns.includes(city)?city:'');
 const [result,show]=useState<Discovery|null>(null),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 function clear(){active.current?.abort();active.current=null;setBusy(false);show(null)}
 async function search(){
  clear();const controller=new AbortController();active.current=controller;setBusy(true);
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch('/api/community/resources',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({topic,region:state,city:town,externalConsent:true}),signal:controller.signal});
   const data=await response.json();
   if(!response.ok||data.topic!==topic||data.region!==state||data.city!==town||!Array.isArray(data.leads))throw Error();
   if(active.current===controller)show(data);
  }catch{if(active.current===controller)show({state:'UNAVAILABLE',leads:[]})}
  finally{clearTimeout(timeout);if(active.current===controller)setBusy(false)}
 }
 const style={maxWidth:'100%',display:'block',minHeight:44,fontSize:'1em'};
 const subject=topics[topic],line=officeLines[topic];
 return <section data-testid="national-resources" lang={es?'es':'en'} style={{overflowWrap:'anywhere',marginBlock:'1rem'}}>
  <h3>{t('Find the office that can help','Encuentra la oficina adecuada')}</h3>
  <label>{t('What do you need?','¿Qué necesitas?')}
   <select style={style} value={topic} onChange={e=>{clear();setTopic(e.target.value)}}>
    {[...new Set([...matches,...Object.keys(topics)])].map(k=><option key={k} value={k}>{es?topics[k].es:topics[k].en}</option>)}
   </select>
  </label>
  <p><a href={subject.url} rel="noreferrer">{t('U.S. starting point','Directorio nacional')} · {es?subject.es:subject.en}</a></p>
  {line&&<p><a href={line[2]} rel="noreferrer">{line[0]}</a> · <a href={'tel:1'+line[1].replace(/-/g,'')}>{line[1]}</a></p>}
  <p>{t('Ask which office covers your area, what to bring and what happens next. If you cannot reach anyone, try','Pregunta qué oficina atiende tu zona, qué llevar y cuál es el siguiente paso. Si nadie responde, llama al')} <a href="tel:211">211</a> {t('for local social services or use the','para servicios sociales locales o consulta el')} <a href="https://www.usa.gov/local-governments">{t('local government directory','directorio municipal')}</a>.</p>
  <details>
   <summary>{t('Search official pages by state or city','Buscar páginas oficiales por estado o ciudad')}</summary>
   <label>{t('Search area','Zona de búsqueda')}<select style={style} value={state} onChange={e=>{clear();setState(e.target.value);setTown('')}}>
    <option value="">{t('United States','Estados Unidos')}</option>
    {Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}
   </select></label>
   {!!towns.length&&<label>{t('Municipality (optional)','Municipio (opcional)')}<select style={style} value={town} onChange={e=>{clear();setTown(e.target.value)}}>
    <option value="">{t('Statewide or city not listed','Todo el estado o ciudad no incluida')}</option>
    {towns.map(c=><option key={c}>{c}</option>)}
   </select></label>}
   <p>{t('Searching shares only this category and selected area with TinyFish. Your original question stays here. Check hours, eligibility and openings with the office. No referral is sent.','La búsqueda comparte solo la categoría y la zona elegida con TinyFish. Tu pregunta se queda aquí. Confirma el horario, los requisitos y la disponibilidad. No se envía una derivación.')}</p>
   <button type="button" style={style} disabled={busy} onClick={search}>{t('Search with TinyFish','Buscar con TinyFish')}</button>
   <div role="status">{busy?t('Checking government sources…','Consultando fuentes oficiales…'):result&&(
    result.leads.length?<>{t('Possible contacts. Confirm the service area before traveling.','Posibles contactos. Confirma la zona antes de ir.')}
    <ul>{result.leads.map(lead=><li key={lead.url}>
     {lead.scope==='city'?town:lead.scope==='state'?state:t('Federal','Federal')} · <a rel="noreferrer" href={lead.url}>{lead.title}</a>
     {lead.passage&&<blockquote>{lead.passage}</blockquote>}
    </li>)}</ul></>:<p>{result.state==='EMPTY'?t('No matching government page was found.','No se encontró una página oficial adecuada.'):t('Live search is unavailable.','La búsqueda no está disponible.')} {t('Use the directory above or call','Usa el directorio de arriba o llama al')} <a href="tel:211">211</a>.</p>
   )}</div>
  </details>
 </section>
}
