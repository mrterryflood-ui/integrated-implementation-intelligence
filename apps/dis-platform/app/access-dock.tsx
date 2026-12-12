'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';

/** Always-available assistance on every page:
 *  - Ask AI: a persistent assistant entry that carries the question to the
 *    public Council (no sign-in) and is honest about whether a model is on.
 *  - Listen: reads the page (or selected text) aloud with the device's voice.
 *  - Text size, high contrast, calmer motion and reading-friendly spacing.
 *  - Language: English / Español for Panorama, plus device translation.
 * Settings stay in this browser only. */
type Prefs={size:number,contrast:boolean,calm:boolean,spacing:boolean,lang:'en'|'es'};
const KEY='panorama:access:v1',DEFAULT:Prefs={size:100,contrast:false,calm:false,spacing:false,lang:'en'};
const T={
 en:{dock:'Accessibility and help',ask:'Ask AI',listen:'Listen',stop:'Stop',text:'Text size',contrast:'High contrast',calm:'Calm motion',spacing:'Reading spacing',lang:'Language',close:'Close',askTitle:'Ask Panorama',askHint:'Ask in your own words. You get sources and next steps — no sign-in needed.',send:'Ask',placeholder:'e.g. I need a ride to my VA appointment in Wichita',more:'More options',reset:'Reset'},
 es:{dock:'Accesibilidad y ayuda',ask:'Preguntar a la IA',listen:'Escuchar',stop:'Detener',text:'Tamaño del texto',contrast:'Alto contraste',calm:'Movimiento suave',spacing:'Espaciado de lectura',lang:'Idioma',close:'Cerrar',askTitle:'Pregunte a Panorama',askHint:'Pregunte con sus propias palabras. Recibirá fuentes y próximos pasos, sin iniciar sesión.',send:'Preguntar',placeholder:'p. ej., Necesito transporte a mi cita médica en Wichita',more:'Más opciones',reset:'Restablecer'},
};
function load():Prefs{try{return{...DEFAULT,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return DEFAULT;}}

export default function AccessDock(){
 const pathname=usePathname();
 const [hasJourneySkip,setHasJourneySkip]=useState(false);
 const [p,setP]=useState<Prefs>(DEFAULT),[ready,setReady]=useState(false),[panel,setPanel]=useState<'none'|'ask'|'access'>('none'),[speaking,setSpeaking]=useState(false),[q,setQ]=useState('');
 const [canSpeak,setCanSpeak]=useState(false);const inputRef=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{setP(load());setReady(true);setCanSpeak('speechSynthesis' in window);},[]);
 useEffect(()=>{const ownSkip=document.querySelector('a.journey-skip[href="#journey-main"]');const journeyMain=document.getElementById('journey-main');setHasJourneySkip(Boolean(ownSkip&&journeyMain));if(journeyMain&&ownSkip)return;
  if(!document.getElementById('main-content')){const m=document.querySelector('main');if(m&&!m.id){m.id='main-content';m.tabIndex=-1;}}},[pathname]);
 useEffect(()=>{if(!ready)return;try{localStorage.setItem(KEY,JSON.stringify(p));}catch{}
  const h=document.documentElement;h.style.fontSize=p.size+'%';h.lang=p.lang;h.dataset.contrast=p.contrast?'high':'';h.dataset.calm=p.calm?'on':'';h.dataset.spacing=p.spacing?'on':'';
  window.dispatchEvent(new CustomEvent('panorama:lang',{detail:p.lang}));},[p,ready]);
 useEffect(()=>{if(panel==='ask')setTimeout(()=>inputRef.current?.focus(),50);const k=(e:KeyboardEvent)=>{if(e.key==='Escape')setPanel('none');};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[panel]);
 const t=T[p.lang];
 const listen=()=>{if(!canSpeak)return;const s=window.speechSynthesis;if(speaking){s.cancel();setSpeaking(false);return;}
  const selected=String(window.getSelection()||'').trim();const main=document.querySelector('main')as HTMLElement|null;
  const text=(selected||main?.innerText||document.body.innerText).replace(/\s+/g,' ').slice(0,12000);
  const chunks=text.match(/[^.!?]{1,220}[.!?]?/g)||[text];s.cancel();
  chunks.forEach((c,i)=>{const u=new SpeechSynthesisUtterance(c);u.lang=p.lang==='es'?'es-US':'en-US';if(i===chunks.length-1)u.onend=()=>setSpeaking(false);s.speak(u);});setSpeaking(true);};
 const ask=(e:React.FormEvent)=>{e.preventDefault();const question=q.trim();if(!question)return;
  try{sessionStorage.setItem('dis:public-question',question);}catch{}
  if(location.pathname==='/'){window.dispatchEvent(new CustomEvent('dis:public-question',{detail:question}));location.hash='council';}else location.assign('/#council');
  setPanel('none');setQ('');};
 return <>
  {!hasJourneySkip&&<a className="pw-skip" href="#main-content">{p.lang==='es'?'Saltar al contenido principal':'Skip to main content'}</a>}
  <div className="pw-dock" role="region" aria-label={t.dock}>
   {panel==='ask'&&<form className="pw-dock-panel" onSubmit={ask} aria-labelledby="pw-ask-title">
    <h2 id="pw-ask-title">{t.askTitle}</h2><p>{t.askHint}</p>
    <textarea ref={inputRef} value={q} maxLength={1200} onChange={e=>setQ(e.target.value)} placeholder={t.placeholder} aria-label={t.askTitle}/>
    <div className="pw-dock-row"><button type="button" onClick={()=>setPanel('none')}>{t.close}</button><button type="submit" className="pw-next">{t.send}</button></div>
   </form>}
   {panel==='access'&&<div className="pw-dock-panel" role="group" aria-label={t.more}>
    <div className="pw-dock-row"><span>{t.text}</span><button type="button" aria-label="A−" onClick={()=>setP(x=>({...x,size:Math.max(90,x.size-10)}))}>A−</button><output aria-live="polite">{p.size}%</output><button type="button" aria-label="A+" onClick={()=>setP(x=>({...x,size:Math.min(160,x.size+10)}))}>A+</button></div>
    {([['contrast',t.contrast],['calm',t.calm],['spacing',t.spacing]] as const).map(([k,label])=><label key={k} className="pw-dock-toggle"><input type="checkbox" checked={p[k]} onChange={e=>setP(x=>({...x,[k]:e.target.checked}))}/>{label}</label>)}
    <label className="pw-dock-toggle">{t.lang}<select value={p.lang} onChange={e=>setP(x=>({...x,lang:e.target.value as Prefs['lang']}))}><option value="en">English</option><option value="es">Español</option></select></label>
    <div className="pw-dock-row"><button type="button" onClick={()=>setP(DEFAULT)}>{t.reset}</button><button type="button" onClick={()=>setPanel('none')}>{t.close}</button></div>
   </div>}
   <div className="pw-dock-bar">
    <button type="button" className="pw-dock-ai" aria-expanded={panel==='ask'} onClick={()=>setPanel(panel==='ask'?'none':'ask')}>✦ {t.ask}</button>
    {canSpeak&&<button type="button" aria-pressed={speaking} onClick={listen}>{speaking?'■ '+t.stop:'🔊 '+t.listen}</button>}
    <button type="button" aria-expanded={panel==='access'} aria-label={t.more} onClick={()=>setPanel(panel==='access'?'none':'access')}>Aa ♿</button>
   </div>
  </div>
 </>;
}
