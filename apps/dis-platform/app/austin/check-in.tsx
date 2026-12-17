'use client';
import {spanish,nextStep} from './plan-language';
import {useRef,useState} from 'react';
import {AUSTIN_RESOURCE_PATHWAYS,type AustinPriority} from '../../lib/austin-resource-pathways';
import {AUSTIN_PLAN_STATUSES,validAustinPlanStatus,CHECK_TIMES,type AustinCheck} from '../../lib/austin-plan-handoff';

const questions:Record<AustinPriority,string>={
 Transportation:'Would the return trip or pickup time make the ride difficult?',
 'Housing stability':'Is there a deadline to stay in your home, or do you need a place to stay today?',
 'Childcare and education':'Does care need to cover travel time as well as work or class?',
 'Health and accessibility':'Would an accessible location, language support or a different appointment time help?',
 'Income and employment':'Would a different shift or help getting to work make the opportunity workable?',
 'Financial security':'Is there a bill or basic expense that cannot wait?',
 'Community belonging':'Would you prefer a nearby group, one person to talk to, or help getting there?'
};
const questionsEs:Record<AustinPriority,string>={
 Transportation:'¿Se te dificulta el viaje de regreso o la hora de recogida?',
 'Housing stability':'¿Tienes un plazo para conservar tu hogar o necesitas alojamiento hoy?',
 'Childcare and education':'¿El cuidado debe cubrir también el tiempo de traslado al trabajo o a clases?',
 'Health and accessibility':'¿Te ayudaría un lugar accesible, un intérprete u otro horario?',
 'Income and employment':'¿Te serviría cambiar de turno o recibir ayuda para llegar al trabajo?',
 'Financial security':'¿Hay una cuenta o gasto básico que no puede esperar?',
 'Community belonging':'¿Prefieres un grupo cercano, alguien con quien hablar o ayuda para llegar?'
};
const supportEs:Record<keyof typeof support,string>={
 'Cost':'¿Podemos revisar los cargos y las opciones económicas antes de viajar?',
 'Timing':'¿Qué horarios y tiempos de espera hay? ¿Qué pasa si el primer horario no me sirve?',
 'Getting there':'¿Me ayudan a planear la ida y la vuelta o a buscar un lugar más cercano?',
 'Access or language':'¿Qué adaptaciones o servicios de interpretación ofrecen?',
 'No reply yet':'¿Quién puede revisar mi solicitud y cuándo recibiré una respuesta?',
 'Something else or unsure':'¿Podemos hablar de lo que necesito para que esto funcione?'
};
const support={
 'Cost':'Could you check fees and whether there is a lower-cost option before I travel?',
 'Timing':'Could we check the hours, wait time and what happens if the first time offered does not work?',
 'Getting there':'Can you help me plan a round trip or find a closer option?',
 'Access or language':'What accommodations or interpretation can you arrange?',
 'No reply yet':'Who can check on my earlier request, and when should I expect a reply?',
 'Something else or unsure':'Can we talk through what would make this work for me?'
};
export default function CheckIn({needs,progress,search,include,checks,es=false}:{es?:boolean;include:(need:AustinPriority,check?:AustinCheck)=>void;checks:Partial<Record<AustinPriority,AustinCheck>>;needs:AustinPriority[];progress:Record<string,string>;search:(need:AustinPriority)=>void}){
 const term=(v:string)=>es?spanish(v):v;
 const timeRef=useRef<HTMLSelectElement>(null), intro=useRef<HTMLHeadingElement>(null);
 const confirmation=useRef<HTMLParagraphElement>(null);
 const confirmOptions=()=>{setConfirmed(true);requestAnimationFrame(()=>confirmation.current?.focus());};
 const [first,setFirst]=useState<AustinPriority|null>(null);
 const [timing,setTiming]=useState<AustinCheck['timing']|''>('');
 const [barrier,setBarrier]=useState<keyof typeof support|null>(null);
 const [confirmed,setConfirmed]=useState(false);
 const [enough,setEnough]=useState(false);
 function restart(){if(first)include(first);setTiming('');setBarrier(null);setConfirmed(false);setEnough(false);}
 const status=first?progress[first]:undefined;
 const links=first?AUSTIN_RESOURCE_PATHWAYS[first].links:[];
 return <section className="austin-search-box austin-check-in" aria-label={es?"Revisar mis opciones":"Talk through my options"}>
 <h3 tabIndex={-1} ref={intro}>{es?"¿Qué te facilitaría el día de hoy?":"What would make today easier?"}</h3>
 <p>{es?<>Elegiste {new Intl.ListFormat("es").format(needs.map(term))}. ¿Es correcto? Puedes cambiar la lista o saltarte estas preguntas. El plan incluye tus necesidades y actualizaciones. Puedes agregar las respuestas confirmadas al plan privado. No se incluyen en búsquedas ni descargas.</>:<>You selected {new Intl.ListFormat('en').format(needs)}. Did I get that right? You can change the list or skip these questions. Your plan includes your selected needs and updates. You can add each confirmed check-in to your private plan. Check-in answers stay out of searches and downloads.</>}</p>
 <a href="#austin-choices">{es?"Cambiar o agregar una necesidad":"Change or add a need"}</a>
 <p>{es?"¿Con qué necesitas ayuda primero?":"Which would you like help with first?"}</p>
 <div>{needs.map(n=><button key={n} type="button" className="austin-quiet" aria-pressed={first===n} onClick={()=>{if(n!==first){const prior=checks[n];setTiming(prior?.timing??'');setBarrier(prior&&prior.barrier!=='Nothing else right now'?prior.barrier:null);setConfirmed(!!prior);setEnough(!!prior?.hasNextStep);setFirst(n);}}}>{term(n)}</button>)}</div>
 <div aria-live="polite">
 {first&&<>
 <p>{validAustinPlanStatus(status)&&<>{es?<>Tu estado para {term(first)} es «{term(AUSTIN_PLAN_STATUSES[status])}». </>:<>Your update for {first} is “{AUSTIN_PLAN_STATUSES[status]}”. </>}</>}{es?(status==='self-confirmed'?'¿Te sigue sirviendo o buscas otra opción?':questionsEs[first]):status==='self-confirmed'?'Is that still working for you, or would another option help?':questions[first]}</p>
 <label>{es?"¿Cuándo necesitas ayuda?":"When would help be useful?"}
 <select ref={timeRef} value={timing} onChange={e=>{restart();setTiming(CHECK_TIMES.find(t=>t===e.target.value)??'');}}>
 <option value="">{es?"Elige cuándo":"Choose a time"}</option>{CHECK_TIMES.map(t=><option key={t} value={t}>{term(t)}</option>)}</select></label>
 {timing&&<>
 {timing==='Today'&&<p>{es?<>Si necesitas hablar con alguien, <a href="tel:211">llama al 2-1-1</a>. Puedes preguntar por todas tus necesidades en una sola llamada.</>:<>If you need a person now, <a href="tel:211">call 2-1-1</a> for resource navigation. You can ask about the other needs on your list in the same call.</>}</p>}
 <p>{es?(status==='waiting'?'Mientras esperas, ¿qué te ayudaría a avanzar?':'¿Qué podría dificultar el próximo paso?'):status==='waiting'?'While you wait, what would help you take the next step?':'What could get in the way, if anything?'}</p>
 {(Object.keys(support) as (keyof typeof support)[]).map(b=><button key={b} type="button" className="austin-quiet" aria-pressed={barrier===b} onClick={()=>{include(first);setBarrier(b);setConfirmed(false);setEnough(false);}}>{term(b)}</button>)}
 <button type="button" className="austin-quiet" onClick={()=>{include(first);setBarrier(null);confirmOptions();setEnough(false);}}>{es?"Nada más por ahora":"Nothing else right now"}</button>
 {barrier&&!confirmed&&<><p>{es?<>Tu prioridad es {term(first).toLowerCase()}. Plazo elegido: {term(timing)}. Dificultad: {term(barrier)}. ¿Es correcto? ¿Quieres buscar un servicio que te convenga?</>:<>I heard that {first.toLowerCase()} comes first. {timing==="Unsure"?"You’re still working out the timing.":"You’d like help "+timing.toLowerCase()+"."} You chose “{barrier}”. Does that sound right? Would you like help finding a service that fits?</>}</p>
 <button type="button" className="journey-button" onClick={confirmOptions}>{es?"Sí, mostrar mis opciones":"Yes, show my options"}</button>
 <button type="button" className="austin-quiet" onClick={()=>{restart();timeRef.current?.focus();}}>{es?"Corregir mi respuesta":"Let me correct that"}</button></>}
 {confirmed&&<>
 <label><input type="checkbox" checked={!!checks[first]} onChange={e=>include(first,e.target.checked?{timing,barrier:barrier??'Nothing else right now',hasNextStep:enough}:undefined)}/> {es?"Incluir esta consulta en mi plan privado":"Include this check-in in my private plan"}</label>
 <p tabIndex={-1} ref={confirmation}>{es?"Puedes iniciar la conversación así":"Here’s a way to start the conversation"}</p>
 <blockquote>{es?<>«Busco ayuda con {term(first).toLowerCase()}. {timing==="Unsure"?"Aún no sé cuándo.":"Necesito ayuda "+term(timing).toLowerCase()+"."} {barrier&&supportEs[barrier]} Si no pueden ayudarme, ¿pueden ponerme en contacto con alguien que pueda?»</>:<>“I’m looking for help with {first.toLowerCase()}. {timing==='Unsure'?'I’m unsure about timing.':'I need help '+timing.toLowerCase()+'.'} {barrier&&support[barrier]} If you can’t help, could you connect me with someone who can?”</>}</blockquote>
 <p>{es?nextStep[first]:AUSTIN_RESOURCE_PATHWAYS[first].next}</p>
 {links.slice(0,1).map(([name,url])=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{term(name)} {es?"(se abre en otra pestaña)":"(opens in new tab)"}</a>)}
 <p><button type="button" className="journey-button" onClick={()=>search(first)}>{es?"Buscar más servicios":"Help me find more services"}</button></p>
 <p>{es?"Tú decides si buscas o llamas. No hemos contactado a nadie. Falta confirmar la disponibilidad.":"You decide whether to search or call. No one has been contacted. Availability still needs confirmation."}</p>
 <p>{es?"¿Esto cubre tus necesidades o falta algo?":"Does this cover what you need, or have we missed something?"}</p>
 <button type="button" className="austin-quiet" onClick={()=>{setEnough(true);if(checks[first])include(first,{...checks[first]!,hasNextStep:true});}}>{es?"Tengo un próximo paso":"I have a next step"}</button>
 <button type="button" className="austin-quiet" onClick={()=>{intro.current?.focus();setFirst(null);setTiming('');setBarrier(null);setConfirmed(false);setEnough(false);}}>{es?"Revisar otra necesidad":"Talk through another need"}</button>
 <a href="#austin-choices">{es?"Falta algo":"Something is missing"}</a>
 {enough&&<p>{es?"Cuando recibas una respuesta, actualiza tu estado abajo. Si el plan falla, elige «Encontré una dificultad» para revisarlo. No se marcó nada como completado.":"When you hear back, update the status below. If the arrangement falls through, choose “I encountered a barrier” and we can revisit it. Nothing was marked complete."}</p>}
 </>}
 </>}
 </>}
 </div></section>;
}

