import {useState} from 'react';
import {serviceGuidance} from '../lib/service-guidance';
import {urgentHelp} from '../lib/resident-safety';

// Keep the accessible name and emergency instructions in the same language.
export function spanishHelp(question:string){
 const words=question.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 return /\b(?:no responde|me duele|dolor|no puedo|pecho|mi pareja|espos[ao]|novi[oa]|me pega|morir|suicidarme|matarme|sin vivienda|vivo en|sin hogar|sin techo|refugio|no tengo|donde dormir|albergue|necesito|ataque cardiaco|derrame cerebral|inconsciente|sangrado|sobredosis|sangre|orina|violencia|embarazad[ao]|embarazo|posparto|postparto|parto|di a luz|dar a luz|veo borroso|cambios en la vision|vision borrosa|me golpea|me amenaza)\b/i.test(words);
}

const safetySpanish={
 'potential-emergency':['Busca ayuda de emergencia ahora','Esto podría ser una emergencia. En EE. UU., llama al 911 ahora o pide ayuda para recibir atención de emergencia. En otro país, llama al número local de emergencias. No esperes una respuesta en línea.'],
 'urgent-maternal':['Busca atención médica ahora','El dolor de cabeza intenso o persistente y los cambios en la visión durante el embarazo o en el año posterior al parto pueden ser señales de alarma. Busca atención de inmediato e indica si estás embarazada o diste a luz en los últimos doce meses. Si no puedes contactar a un profesional, ve a urgencias. En caso de peligro inmediato, llama al número local de emergencias.'],
 'time-sensitive-health':['Solicita una evaluación médica pronto','Si ves sangre en la orina, incluso si es poca, lleva meses o tienes dudas, consulta pronto a un profesional o centro de atención urgente. Si no puedes orinar, tienes dolor intenso, sangrado abundante, desmayos u otros síntomas de emergencia, busca atención de emergencia.'],
 safeguarding:['Busca apoyo de forma segura','Si es seguro, habla con alguien de confianza o con un servicio especializado. En caso de peligro inmediato, llama al número local de emergencias. Alguien podría ver este dispositivo o su historial. No necesitas describir lo ocurrido aquí.']
};

export function SafetyHelp({question}:{question:string}){
 const route=urgentHelp(question);
 if(!route)return null;
 const es=spanishHelp(question);
 const copy=es&&Object.hasOwn(safetySpanish,route.safety)?safetySpanish[route.safety as keyof typeof safetySpanish]:null;
 return <section role="alert" lang={copy?'es':'en'}>
  <strong>{copy?.[0]??route.heading}</strong><p>{copy?.[1]??route.message}</p>
  <a href="tel:911">{es?'911 · Emergencias en EE. UU.':'911 · U.S. emergency'}</a>
  {route.safety==='safeguarding'?<p>{es?'Solo si es seguro':'Only if safe'} · <a href="tel:18007997233">{es?'Ayuda contra la violencia doméstica':'Domestic Violence Hotline'} · 800-799-7233</a></p>:
  <p><a href="tel:988">{es?'988 · Apoyo en crisis en EE. UU.':'988 · U.S. crisis support'}</a></p>}
 </section>
}

export function Recovery({es=false}:{es?:boolean}){
 return <details lang={es?"es":"en"}><summary>{es?'¿Necesitas ayuda de una persona?':'Need a person to help with a service?'}</summary>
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
    <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <small>({t('opens in a new tab','abre en otra pestaña')})</small></a>
    <p>{step.measure}</p></li>
  })}</ol>
  <p>{g.limits}</p>
  <label>{t('What happened when you tried?','¿Qué pasó cuando lo intentaste?')}
   <select style={{display:'block',maxWidth:'100%',minHeight:44}} value={barrier} onChange={e=>setBarrier(e.target.value)}>
    <option value="">{t('Choose if helpful','Opcional')}</option>
    <option value="waiting">{t('No reply','Sin respuesta')}</option>
    <option value="blocked">{t('Access denied','Sin acceso')}</option>
    <option value="pending">{t('Appointment scheduled','Cita programada')}</option>
    <option value="received">{t('Received help','Recibí ayuda')}</option>
   </select>
  </label>
  <p role="status" aria-atomic="true">{barrier==='waiting'?t('Ask who owns the request and when to expect a reply. If time is short, try another provider now.','Pregunta quién se encarga y cuándo responderá. Si hay poco tiempo, busca otra opción ahora.'):
   barrier==='blocked'?t('Ask for the reason in writing, any review deadline, and an accessible alternative.','Pide el motivo por escrito, el plazo de revisión y una alternativa accesible.'):
   barrier==='pending'?t('Confirm the time, cost, documents and transportation. Check back after the visit.','Confirma la hora, el costo, los documentos y el transporte. Revisa el resultado después de la cita.'):
   barrier==='received'?t('Did it resolve the need? If something remains, ask for the next contact.','¿Se resolvió la necesidad? Si falta algo, pide otro contacto.'):null}</p>
  <small>{t('This check stays here until you close or change the question. Nobody has been contacted.','Esta selección se borra al cerrar o cambiar la pregunta. No se ha contactado a nadie.')}</small>
  <Recovery es={es}/>
 </section>
}
