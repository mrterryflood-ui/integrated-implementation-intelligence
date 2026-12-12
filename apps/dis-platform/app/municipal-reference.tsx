'use client';
import {useId,useState} from 'react';
import {AUSTIN_DEPARTMENTS,AUSTIN_LEVERS,isAustin,municipalBrief,type MunicipalSelection} from '../lib/municipal-reference';
import {publicPanoramaHandoff} from '../lib/public-inquiry';
import type {Lang} from '../lib/panorama-channels';

const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,16rem),1fr))',gap:12} as const;
const panel={border:'1px solid currentColor',borderRadius:12,padding:16,minWidth:0,overflowWrap:'anywhere'} as const;
const field={display:'block',width:'100%',minHeight:44,font:'inherit',marginTop:6,padding:8,borderRadius:6} as const;
export default function MunicipalReference({lang}:{lang:Lang}){
 const departmentId=useId();
 const [selection,setSelection]=useState<MunicipalSelection>({city:'',state:'',center:'Community-wide'});
 const [applied,setApplied]=useState<MunicipalSelection|null>(null);
 const [notice,setNotice]=useState('');
 const es=lang==='es';
 const choose=(s:MunicipalSelection)=>{setSelection(s);setApplied(null);setNotice('')};
 const brief=applied?municipalBrief(applied):null;
 const handoff=brief?publicPanoramaHandoff((es?'Responde en español. ':'')+brief.question,'Deep'):null;
 function usePlace(){
  if(!municipalBrief(selection)){setNotice(es?'Introduce una ciudad y estado válidos, sin datos personales.':'Enter a city and state, without personal information.');return;}
  setApplied({...selection});setNotice('');
 }
 function download(){
  if(!brief)return;
  const text=['PANORAMA — PUBLIC SOURCE NAVIGATION BRIEF',brief.place,brief.center,brief.focus,'Source navigation only. No local integration, live measurements, eligibility or referrals established. Source directory reviewed 2026-12-11.','Official sources:',...brief.sources.map(s=>s.label+' — '+s.href+' — '+s.purpose),'Local framework (not values):',...brief.levers.map(l=>l.theme+' / '+l.label+' — Inquiry: '+l.question),'Additional measurement questions (not findings):',...brief.gaps,'Prepared public inquiry:',brief.question].join('\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='panorama-community-source-brief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section id="municipal-reference" className="pw-row-wrap" aria-labelledby="municipal-title">
  <div className="pw-row-head"><h2 id="municipal-title">{es?'Tu comunidad, en cualquier lugar de EE. UU.':'Your community, anywhere in the United States'}</h2></div>
  <p>{es?'Elige una localidad y una perspectiva. Consulta fuentes oficiales sin iniciar sesión. Austin es un ejemplo de un marco local, no un requisito.':'Choose a place and a perspective. Explore official sources without signing in. Austin is a local framework example, not a requirement for using Panorama.'}</p>
  <div style={panel}>
   <div style={grid}>
    <label>{es?'Ciudad':'City'}<input style={field} value={selection.city} maxLength={80} onChange={e=>choose({...selection,city:e.target.value,center:'Community-wide'})} autoComplete="off" placeholder="Austin"/></label>
    <label>{es?'Estado':'State'}<input style={field} value={selection.state} maxLength={30} onChange={e=>choose({...selection,state:e.target.value,center:'Community-wide'})} autoComplete="off" placeholder="TX"/></label>
    {isAustin(selection)&&<div><label htmlFor={departmentId}>{es?'Perspectiva municipal':'Municipal perspective'}</label><select id={departmentId} style={field} value={selection.center} onChange={e=>choose({...selection,center:e.target.value})}><option value="Community-wide">{es?'Toda la comunidad':'Community-wide'}</option>{AUSTIN_DEPARTMENTS.map(d=><option key={d[0]} value={d[0]}>{d[0]}</option>)}</select></div>}
   </div>
   <p><button type="button" className="pw-primary" onClick={usePlace}>{es?'Explorar comunidad':'Explore community'}</button>{' '}<button type="button" className="pw-tour-btn" onClick={()=>{const a={city:'Austin',state:'TX',center:'Community-wide'};choose(a);setApplied(a)}}>{es?'Ver el ejemplo de Austin':'Explore the Austin example'}</button></p>
   {notice&&<p role="alert">{notice}</p>}
  </div>
  {brief&&<div style={{...panel,marginTop:12}} aria-live="polite" data-testid="municipal-reference-result">
   <h3>{brief.place} — {brief.center}</h3>
   <p>{brief.focus}</p>
   <p><strong>{es?'Alcance: navegación de fuentes públicas':'Scope: public source navigation'}</strong> · {es?'No confirma acuerdos, datos en vivo, elegibilidad ni servicios disponibles.':'No partnership, live measurement, eligibility or service availability is confirmed.'}</p>
   <div style={grid}>
    {brief.sources.map(s=><article key={s.href} style={panel}><a href={s.href} target="_blank" rel="noopener noreferrer"><strong>{s.label} →</strong></a><p>{s.purpose}</p><small>{es?'Fuente oficial o pública; abre otro sitio.':'Official or public source; opens a separate site.'}</small></article>)}
   </div>
   {brief.austin&&<section aria-labelledby="municipal-lemi"><h4 id="municipal-lemi">{es?'Marco local de Austin: 18 indicadores':'Austin’s local framework: 18 levers'}</h4>
    <p>{es?'No se han cargado valores de los indicadores. Los datos históricos y actuales tienen límites censales diferentes.':'No indicator values have been loaded. Historical and current tract boundaries differ. The following are measures and investigation questions, not calculated results.'}</p>
    <p><a href="https://services.austintexas.gov/edims/document.cfm?id=469635" target="_blank" rel="noopener noreferrer">{es?'Definiciones originales de la ciudad (página 9)':'Original city definitions (page 9)'}</a></p>
    <div style={grid}>{[...new Set(AUSTIN_LEVERS.map(l=>l.theme))].map(theme=><article style={panel} key={theme}><h5>{theme}</h5><ul>{brief.levers.filter(l=>l.theme===theme).map(l=><li key={l.label}><strong>{l.label}</strong><br/>{l.question}</li>)}</ul></article>)}</div>
   </section>}
   <h4>{es?'Preguntas para completar la evidencia':'What else should we measure?'}</h4>
   <p>{es?'Preguntas propuestas; no son deficiencias confirmadas de la ciudad.':'Proposed measurement questions, not findings that the city lacks these capabilities.'}</p>
   <ul>{brief.gaps.map(g=><li key={g}>{g}</li>)}</ul>
   <h4>{es?'De la evidencia a la acción':'From evidence to action'}</h4>
   <p>{es?'Revisa la pregunta antes de autorizar una investigación. No se envía automáticamente.':'Review the prepared inquiry before authorizing research. No question is submitted automatically.'}</p>
   <details><summary>{es?'Ver pregunta preparada':'View prepared inquiry'}</summary><p>{brief.question}</p></details>
   <p>{handoff?.ok?<a className="pw-primary" href={handoff.href} target="_blank" rel="noopener noreferrer">{es?'Continuar con la investigación':'Continue in Panorama inquiry'}</a>:<span role="status">{es?'La pregunta no puede transferirse.':'The question could not be prepared for transfer.'}</span>}{' '}<button type="button" className="pw-tour-btn" onClick={download}>{es?'Descargar guía de fuentes':'Download source brief'}</button></p>
   <p><a href="/realty-atlas">{es?'Explorar el mapa existente':'Explore existing GIS Atlas'}</a> · <a href="/rosetta">{es?'Comparar evidencia':'Compare evidence in Rosetta'}</a> · <a href="/planning?view=implementation">{es?'Planificación de implementación':'Implementation planning (sign-in may be required)'}</a></p>
   <small>{es?'Las fuentes se revisaron el 11 de diciembre de 2026; las condiciones y disponibilidad pueden cambiar.':'Source directory reviewed December 11, 2026. Conditions and service availability may change. Official source titles and technical questions are currently in English.'}</small>
  </div>}
 </section>;
}
