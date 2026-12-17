import {useState} from 'react';
import {serviceGuidance} from '../lib/service-guidance';
import {urgentHelp} from '../lib/resident-safety';

export function SafetyHelp({question}:{question:string}){
 const route=urgentHelp(question);
 if(!route)return null;
 const es=/\b(?:no responde|me duele|dolor|no puedo|pecho|mi pareja|espos[ao]|me pega|morir|suicidarme|matarm[e])\b/i.test(question);
 return <section role="alert">
  <strong>{route.heading}</strong><p>{route.message}</p>
  {es&&<p lang="es">{route.safety==='safeguarding'?'Busca ayuda desde un dispositivo seguro. Si hay peligro inmediato, llama al 911 en EE. UU.':'Si es una emergencia, llama al 911 en EE. UU. o al número local de emergencias. No esperes una respuesta en línea.'}</p>}
  <a href="tel:911">911 · U.S. emergency / Emergencias</a>
  {route.safety==='safeguarding'?<p>Only if safe / Solo si es seguro · <a href="tel:18007997233">Domestic Violence Hotline · 800-799-7233</a></p>:
  <p><a href="tel:988">988 · U.S. crisis support / Apoyo en crisis</a></p>}
 </section>
}

export function Recovery({es=false}:{es?:boolean}){
 return <details><summary>{es?'¿Necesitas ayuda de una persona?':'Need a person to help with a service?'}</summary>
  <p>{es?'En EE. UU., llama al 211. Indica tu ciudad y lo que ya intentaste. Pide otra opción y confirma el horario antes de ir.':'In the U.S., call 211. Share your city and what you already tried. Ask for another option and confirm hours before traveling.'}</p>
  <a href="tel:211">{es?'Llamar al 211':'Call 211'}</a> · <a href="https://www.211.org/">{es?'Buscar ayuda local':'Find local help'}</a>
 </details>
}

export default function ResidentHelp({question}:{question:string}){
 const result=serviceGuidance(question);
 if(!result)return null;
 return <ServicePlan key={question} result={result}/>;
}

function ServicePlan({result}:{result:NonNullable<ReturnType<typeof serviceGuidance>>}){
 const {es,guidance:g}=result;
 const [barrier,setBarrier]=useState('');
 const t=(a:string,b:string)=>es?b:a;
 return <section lang={es?'es':'en'} aria-label={t('Service options','Opciones de ayuda')} data-testid="service-plan">
  <strong>{g.answer}</strong><p>{g.scope}</p>
  <ol>{g.steps.map((step,i)=>{
   const source=g.sources[step.source];
   return <li key={i}><strong>{step.title}</strong><p>{step.description}</p>
    <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
    <p>{step.measure}</p></li>
  })}</ol>
  <p>{g.limits}</p>
  <label>{t('What happened when you tried?','¿Qué pasó cuando lo intentaste?')}
   <select style={{display:'block',maxWidth:'100%',minHeight:44}} value={barrier} onChange={e=>setBarrier(e.target.value)}>
    <option value="">{t('Choose if helpful','Opcional')}</option>
    <option value="waiting">{t('No reply','Sin respuesta')}</option>
    <option value="blocked">{t('Turned away or unable to access','Me rechazaron o no tuve acceso')}</option>
    <option value="pending">{t('Appointment scheduled','Cita programada')}</option>
    <option value="received">{t('Received help','Recibí ayuda')}</option>
   </select>
  </label>
  <p role="status">{barrier==='waiting'?t('Ask who owns the request and when to expect a reply. If time is short, try another provider now.','Pregunta quién se encarga y cuándo responderá. Si hay poco tiempo, busca otra opción ahora.'):
   barrier==='blocked'?t('Ask for the reason in writing, any review deadline, and an accessible alternative.','Pide el motivo por escrito, el plazo de revisión y una alternativa accesible.'):
   barrier==='pending'?t('Confirm the time, cost, documents and transportation. Check back after the visit.','Confirma la hora, el costo, los documentos y el transporte. Revisa el resultado después de la cita.'):
   barrier==='received'?t('Did it resolve the need? If something remains, ask for the next contact.','¿Se resolvió la necesidad? Si falta algo, pide otro contacto.'):null}</p>
  <small>{t('This check stays here until you close or change the question. Nobody has been contacted.','Esta selección se borra al cerrar o cambiar la pregunta. No se ha contactado a nadie.')}</small>
  <Recovery es={es}/>
 </section>
}
