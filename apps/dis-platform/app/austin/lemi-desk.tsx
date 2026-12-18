'use client';
import {useEffect,useRef,useState} from 'react';
import {AUSTIN_PRIORITIES,AUSTIN_DATASET,AUSTIN_RELEASE,type Tract} from '../../lib/austin-community';
import {AUSTIN_RESOURCE_PATHWAYS,isAustinPriority} from '../../lib/austin-resource-pathways';
import {nextStep,spanish} from './plan-language';

export default function LemiDesk({es}:{es:boolean}){
 const panel=useRef<HTMLDetailsElement>(null);
 const [area,setArea]=useState(''),[epoch,reset]=useState(0);
 useEffect(()=>{
  function open(){
   const hash=window.location.hash;
   if(!/^#lemi(?:=|$)/.test(hash))return;
   setArea(/^#lemi=48\d{9}$/.test(hash)?hash.slice(6):hash==='#lemi'?'':'invalid');
   reset(n=>n+1);
   if(panel.current){panel.current.open=true;panel.current.querySelector('summary')?.focus();panel.current.scrollIntoView({block:'start'})}
  }
  open();window.addEventListener('hashchange',open);
  return ()=>window.removeEventListener('hashchange',open);
 },[]);
 return <details ref={panel} id="lemi" className="austin-advanced" style={{scrollMarginTop:120}}>
  <summary>{es?'De LEMI a un plan de seguimiento':'Staff shortcut • From Austin’s LEMI map to a follow-up plan'}</summary>
  <Brief key={epoch+String(es)} area={area} es={es} clear={()=>{setArea('');reset(n=>n+1);history.replaceState(null,'','/austin#lemi')}}/>
 </details>
}
function Brief({area,es,clear}:{area:string;es:boolean;clear:()=>void}){
 const t=(a:string,b:string)=>es?b:a;
 const [tract,show]=useState<Tract|null>(null),[failed,fail]=useState(area==='invalid');
 const [need,choose]=useState(''),[barrier,flag]=useState(''),[owner,assign]=useState(''),[due,schedule]=useState('');
 const [copied,confirm]=useState('');
 useEffect(()=>{
  if(!area||area==='invalid')return;
  const controller=new AbortController();
  fetch('/api/community/austin',{signal:controller.signal}).then(async r=>{
   const j=await r.json();
   const match=r.ok&&j.status==='SOURCE_RETURNED'&&j.release===AUSTIN_RELEASE&&j.tracts.find((x:Tract)=>x.geoid===area);
   if(!match)throw Error();
   show(match);
  }).catch(()=>{if(!controller.signal.aborted)fail(true)});
  return ()=>controller.abort();
 },[area]);
 const route=isAustinPriority(need)?AUSTIN_RESOURCE_PATHWAYS[need]:null;
 const action=isAustinPriority(need)?(es?nextStep[need]:AUSTIN_RESOURCE_PATHWAYS[need].next):'';
 const label=(v:string)=>es?spanish(v):v;
 const options=(title:string,value:string,change:(x:string)=>void,items:readonly string[])=><label style={{display:'grid',gap:6}}>{title}
 <select style={{minHeight:44,maxWidth:'100%',width:'100%'}} value={value} onChange={e=>{confirm('');change(e.target.value)}}>
 <option value="">{t('Choose','Elige')}</option>{items.map(x=><option key={x} value={x}>{label(x)}</option>)}</select></label>;
 const note=route&&barrier&&owner&&due?[t('Resident priority','Prioridad')+' — '+label(need),t('Barrier','Barrera')+' — '+barrier,action,...route.links.slice(0,2).map(([name,url])=>name+' · '+new URL(url,'https://www.dynamicintel.io').href),t('Follow-up','Seguimiento')+' — '+owner+' · '+due,t('Proposed only. Confirm availability and permission before sharing.','Solo propuesta. Confirma disponibilidad y permiso antes de compartir.')].join('\n'):'';
 return <section className="journey-card" lang={es?'es':'en'} style={{overflowWrap:'anywhere'}}>
 <h2>{t('What would make the next step possible?','¿Qué facilitaría el siguiente paso?')}</h2>
 <p><a href="https://experience.arcgis.com/experience/434987ac1a83488cb9e81442fa9e0bcd" target="_blank" rel="noreferrer">{t('Austin’s LEMI map','Mapa LEMI de Austin')}</a> · <a href={AUSTIN_DATASET}>{AUSTIN_RELEASE}</a></p>
 <p role="status">{tract?tract.name+' · LEMI '+(tract.composite===null?'—':tract.composite+' / 100'):failed?t('Area unavailable. Continue without a score.','Área no disponible. Continúa sin índice.'):area?t('Checking area…','Consultando…'):t('No tract needed.','No necesitas un sector censal.')}</p>
 <p>{t('The map describes a neighborhood. Ask the resident what matters today. No names or addresses. Nothing here is sent to a case file.','El mapa describe una zona. Pregunta qué importa hoy. Sin nombres ni direcciones. No se envía nada a un expediente.')}</p>
 <div style={{display:'grid',gap:16,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,15rem),1fr))'}}>
 {options(t('Resident priority','Prioridad'),need,choose,AUSTIN_PRIORITIES)}
 {options(t('Reported barrier','Barrera indicada'),barrier,flag,es?['Horario','Costo','Transporte','Idioma o acceso','Documentos','Lista de espera','Otra']:['Hours','Cost','Transportation','Language or access','Paperwork','Waitlist','Other'])}
 {options(t('Proposed follow-up owner','Responsable propuesto'),owner,assign,es?['Navegador','Personal municipal','Residente']:['Navigator','City staff','Resident'])}
 {options(t('Check back','Volver a consultar'),due,schedule,es?['Hoy','Mañana','En dos días','En una semana']:['Today','Tomorrow','In two days','In one week'])}
 </div>
 {route&&<><p>{action}</p><ul>{route.links.map(([name,url])=><li key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a></li>)}</ul></>}
 {tract&&<p><a href={'/county?city=austin&fips='+tract.geoid.slice(0,5)+'&tract='+tract.geoid+'#coordinate'}>{t('Coordinate work in this area','Coordinar el trabajo en esta zona')}</a></p>}
 {note&&<><p style={{whiteSpace:'pre-wrap'}}>{note}</p><button type="button" className="journey-button" onClick={async()=>{try{await navigator.clipboard.writeText(note);confirm(t('Copied without tract or score.','Copiado sin sector ni índice.'))}catch{confirm(t('Select the note above to copy.','Selecciona la nota para copiar.'))}}}>{t('Copy proposed plan','Copiar plan propuesto')}</button></>}
 <button type="button" className="austin-quiet" onClick={clear}>{t('Clear before next resident','Borrar antes de continuar')}</button>
 <p role="status">{copied}</p>
 </section>
}
