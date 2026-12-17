'use client';
import {useState} from 'react';
import type {Need} from '../lib/lived-needs';

export default function NextStep({need,onTimingEdit}:{need:Need;onTimingEdit?:()=>void}){
 const [index,setIndex]=useState(0);
 const [end,work]=useState(''),[trip,travel]=useState(''),[due,pickup]=useState('');
 const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
 const span=minutes(due)-minutes(end);
 const edited=!!(end||trip||due);
 const valid=!!end&&!!due&&span>=0&&Number.isInteger(Number(trip))&&Number(trip)>0&&Number(trip)<=720;
 const late=Number(trip)-span;
 const es=need.es;
 const gapText=late>0?(es?'Minutos de retraso':'Minutes late'):(es?'Minutos de margen':'Minutes to spare');
 const step=Math.min(index,need.steps.length-1);
 return <section aria-label={need.title} lang={need.es?'es':'en'} style={{overflowWrap:'anywhere'}}>
  <strong>{need.title}</strong>
  {!edited&&<p>{need.summary}</p>}
  {need.kind==='pickup'&&<fieldset onChange={onTimingEdit} style={{minWidth:0,display:'grid',gap:10}}>
   <legend>{es?'Comprobar el horario del mismo día':'Check times for the same day'}</legend>
   <label>{es?'Fin del trabajo':'Work ends'} <input type="time" value={end} onChange={e=>work(e.target.value)}/></label>
   <label>{es?'Minutos de viaje':'Travel minutes'} <input type="number" inputMode="numeric" min="1" max="720" value={trip} onChange={e=>travel(e.target.value)}/></label>
   <label>{es?'Hora límite de recogida':'Pickup deadline'} <input type="time" value={due} onChange={e=>pickup(e.target.value)}/></label>
   <output aria-live="polite">{edited?(valid?gapText+' · '+Math.abs(late):(es?'Completa los tres datos para el mismo día.':'Enter all three values for the same day.')):''}</output>
  </fieldset>}
  <div role="status" aria-atomic="true">
   {step>0&&<p>{need.es?'Opciones descartadas en esta consulta':'Options ruled out in this question'} · {step}</p>}
   <p><strong>{need.steps[step]}</strong></p>
   {index>step&&<p>{need.es?'Sigue pendiente. Pide a una persona responsable que revise lo que falló y acuerden cuándo volver a hablar.':'Still open. Ask a responsible person to review what failed and agree on a time to check back.'}</p>}
  </div>
  <button type="button" aria-disabled={index>step} onClick={()=>{if(index<=step)setIndex(step+1)}}>{index>step?(need.es?'Sigue pendiente':'Still unresolved'):(need.es?'Eso no funcionó':'That did not work')}</button>{' '}
  {index>0&&<button type="button" onClick={()=>setIndex(0)}>{need.es?'Revisar desde el inicio':'Review from the start'}</button>}
  <p>{need.check}</p>
  <p><a href={need.href}>{need.action}</a></p>
  {['ride','pickup','food'].includes(need.kind)&&<p><a href="/austin#austin-choices">{need.es?'Si estás en Austin, prepara un plan de apoyo':'If you are in Austin, build a support plan'}</a></p>}
  <small>{need.es?'Esta guía se reinicia al cambiar la pregunta. No se ha enviado nada.':'These choices reset when you change the question. Nothing has been sent.'}</small>
 </section>
}
