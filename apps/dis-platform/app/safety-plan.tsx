'use client';
import {useState} from 'react';
import ShareTotals from './share-totals';
import {clearSafetyPlan,startSafetyPlan,PRIVACY_PROMISE} from '../lib/safe-context';
type Item=readonly [id:string,en:string,es:string,askEn:string,askEs:string];
const NEEDS:readonly Item[]=[
 ['warm','A warming or cooling center','Un centro para protegerme del frío o calor','Is a warming or cooling center open today, and when does it close?','¿Hay un centro abierto hoy para el frío o el calor? ¿A qué hora cierra?'],
 ['food','Food','Comida','Where can I get a meal today without an ID?','¿Dónde puedo comer hoy sin identificación?'],
 ['clothes','Clothing or a blanket','Ropa o una cobija','Who gives out clothing, shoes or blankets this week?','¿Quién entrega ropa, zapatos o cobijas esta semana?'],
 ['wash','A shower or laundry','Una ducha o lavandería','Where can I shower or wash clothes, and is there a cost?','¿Dónde puedo ducharme o lavar ropa? ¿Cuesta algo?'],
 ['phone','Phone charging or a safe way to be reached','Cargar el teléfono o recibir mensajes','Where can I charge a phone or receive messages and mail?','¿Dónde puedo cargar el teléfono o recibir mensajes y correo?'],
 ['health','Medicine or a clinic','Medicinas o una clínica','Which clinic can see me without insurance, and how soon?','¿Qué clínica me atiende sin seguro? ¿Cuándo?'],
 ['id','ID or papers','Identificación o documentos','Who helps replace an ID, and can they cover the fee?','¿Quién ayuda a reponer la identificación? ¿Pueden cubrir el costo?'],
 ['ride','A ride','Transporte','Can someone help me get there, or cover a bus pass?','¿Pueden ayudarme a llegar o con un pase de autobús?'],
];
const ABOUT:readonly Item[]=[
 ['kids','I have children with me','Tengo niños conmigo','Can we all stay together?','¿Podemos quedarnos todos juntos?'],
 ['youth','I am 24 or younger','Tengo 24 años o menos','Is there a place for my age group?','¿Hay un lugar para mi edad?'],
 ['veteran','I served in the military','Serví en las fuerzas armadas','VA has help day and night: 877-424-3838.','El VA ayuda a toda hora: 877-424-3838.'],
 ['access','I have a disability or access need','Tengo una discapacidad o necesito acceso','Can the place meet my access needs? Say what you need.','¿El lugar puede atender mis necesidades de acceso? Di cuáles son.'],
 ['pet','I have a pet or service animal','Tengo una mascota o animal de servicio','Can my animal stay with me?','¿Mi animal puede quedarse conmigo?'],
];
/** A plan the person builds and keeps. Nothing here leaves the page. Local contacts stay on the page around it. */
export default function SafetyPlan({es=false,place}:{es?:boolean;place?:string}){
 const t=(en:string,spanish:string)=>es?spanish:en;
 const [chosen,setChosen]=useState<string[]>([]),[other,setOther]=useState(''),[copied,setCopied]=useState('');
 const toggle=(id:string)=>{setCopied('');startSafetyPlan();setChosen(list=>list.includes(id)?list.filter(x=>x!==id):[...list,id]);};
 const asks=[...NEEDS,...ABOUT].filter(item=>chosen.includes(item[0])).map(item=>es?item[4]:item[3]);
 if(other.trim())asks.push(t('I also need: ','También necesito: ')+other.trim());
 const steps=[t('First, ask 211 which shelter can take me tonight'+(place?' in '+place:'')+'.','Primero, preguntar al 211 qué refugio puede recibirme esta noche'+(place?' en '+place:'')+'.'),...asks,t('If it is full, ask who to try next and when to call back.','Si está lleno, preguntar a quién más llamar y cuándo volver a intentar.')];
 const box=(item:Item)=><label key={item[0]}><input type="checkbox" checked={chosen.includes(item[0])} onChange={()=>toggle(item[0])}/> {es?item[2]:item[1]}</label>;
 return <section className="safety-plan" lang={es?'es':'en'} aria-label={t('My plan for tonight','Mi plan para esta noche')}>
  <h3>{t('What else would help right now?','¿Qué más te ayudaría ahora?')}</h3>
  <p>{t('Pick anything. We will turn it into a short list to ask for, so you only explain it once.','Elige lo que quieras. Haremos una lista corta para pedir ayuda, así solo lo explicas una vez.')}</p>
  <fieldset><legend>{t('I could use','Me serviría')}</legend>{NEEDS.map(box)}</fieldset>
  <fieldset><legend>{t('About me, only if you want','Sobre mí, solo si quieres')}</legend>{ABOUT.map(box)}</fieldset>
  <label className="safety-other">{t('Something else','Algo más')}<input value={other} maxLength={160} onChange={event=>{setCopied('');if(event.target.value.trim())startSafetyPlan();setOther(event.target.value);}}/></label>
  {asks.length>0&&<div className="safety-list"><h4>{t('My plan','Mi plan')}</h4><ol aria-live="polite">{steps.map(step=><li key={step}>{step}</li>)}</ol>
   <p><a href="tel:211">{t('Call 211 now','Llamar al 211')}</a> <button type="button" onClick={()=>{navigator.clipboard.writeText(steps.map((step,index)=>(index+1)+'. '+step).join('\n')).then(()=>setCopied(t('Copied.','Copiado.')),()=>setCopied(t('Could not copy. Take a screenshot instead.','No se pudo copiar. Haz una captura de pantalla.')));}}>{t('Copy my plan','Copiar mi plan')}</button> <button type="button" onClick={()=>{setChosen([]);setOther('');setCopied('');clearSafetyPlan();}}>{t('Clear it','Borrar')}</button></p><p role="status">{copied}</p></div>}
  <ShareTotals es={es} place={place} items={chosen.map(id=>(NEEDS.some(item=>item[0]===id)?'need.':'about.')+id)}/>
  <p><small>{t('This list stays on this page unless you choose to add your checked boxes to the totals. ','Esta lista se queda en esta página, a menos que elijas sumar tus casillas a los totales. ')}{t(PRIVACY_PROMISE,'Nunca vendemos tu información personal. Solo la compartimos con una organización si aceptas una derivación.')}</small></p>
 </section>;
}
