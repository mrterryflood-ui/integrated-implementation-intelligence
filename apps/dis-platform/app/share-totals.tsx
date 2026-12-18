'use client';
import {useState} from 'react';
import {sendTotals} from '../lib/progress-items';
type Choice=readonly [id:string,en:string,es:string];
const RESULT:readonly Choice[]=[['result.yes','Yes, I got help','Sí, recibí ayuda'],['result.partly','Some of it','Una parte'],['result.waiting','I am still waiting','Sigo esperando'],['result.no','No','No']];
const BARRIER:readonly Choice[]=[['barrier.full','It was full','Estaba lleno'],['barrier.noanswer','No one answered','Nadie contestó'],['barrier.ride','I could not get there','No pude llegar'],['barrier.papers','I did not have the papers','No tenía los papeles'],['barrier.rules','I did not qualify','No cumplía los requisitos'],['barrier.language','Language or access','Idioma o acceso'],['barrier.unsafe','It did not feel safe','No me sentí seguro']];
/** Opt-in. Nothing is sent until the button is pressed, and typed words are never included. */
export default function ShareTotals({es,place,items}:{es:boolean;place?:string;items:string[]}){
 const t=(en:string,spanish:string)=>es?spanish:en;
 const [result,setResult]=useState(''),[barriers,setBarriers]=useState<string[]>([]),[state,setState]=useState<'ready'|'sending'|'sent'|'failed'>('ready');
 if(state==='sent')return <p role="status"><strong>{t('Thank you. Your choices were added to the totals, without your name.','Gracias. Tus opciones se sumaron a los totales, sin tu nombre.')}</strong></p>;
 const all=[...items,...(result?[result]:[]),...(result&&result!=='result.yes'?barriers:[])];
 return <details className="share-totals"><summary>{t('Did you get help? Tell us, without your name','¿Recibiste ayuda? Cuéntanos, sin tu nombre')}</summary>
  <fieldset><legend>{t('Did you get help?','¿Recibiste ayuda?')}</legend>{RESULT.map(([id,en,spanish])=><label key={id}><input type="radio" name={'result-'+(es?'es':'en')} checked={result===id} onChange={()=>setResult(id)}/> {t(en,spanish)}</label>)}</fieldset>
  {result&&result!=='result.yes'&&<fieldset><legend>{t('What got in the way?','¿Qué lo impidió?')}</legend>{BARRIER.map(([id,en,spanish])=><label key={id}><input type="checkbox" checked={barriers.includes(id)} onChange={()=>setBarriers(list=>list.includes(id)?list.filter(x=>x!==id):[...list,id])}/> {t(en,spanish)}</label>)}</fieldset>}
  <p>{t('This adds one to the count for each box you checked here and in your plan. We do not keep your name, address or anything you typed, only the date and whether you used the Austin page. It cannot be traced back to you, so it also cannot be taken back.','Esto suma uno al conteo de cada casilla que marcaste aquí y en tu plan. No guardamos tu nombre, dirección ni lo que escribiste, solo la fecha y si usaste la página de Austin. No se puede relacionar contigo, así que tampoco se puede retirar.')}</p>
  <p><button type="button" disabled={!all.length||state==='sending'} onClick={async()=>{setState('sending');setState(await sendTotals(place==='Austin'?'Austin':'Elsewhere',[...all,es?'language.es':'language.en'])?'sent':'failed');}}>{t('Add mine to the totals','Sumar lo mío a los totales')}</button></p>
  {state==='failed'&&<p role="alert">{t('It did not go through. Nothing was added.','No se pudo enviar. No se sumó nada.')}</p>}
 </details>;
}
