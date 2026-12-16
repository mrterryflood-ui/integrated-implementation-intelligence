'use client';
import PanoramaImpact from './panorama-impact';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useUser} from '@clerk/nextjs';
import CommunityVoicesPanel from './community-voices-panel';
import PanoramaStoryExplorer from './panorama-story-explorer';
import MunicipalReference from './municipal-reference';
import PanoramaFirstContact from './panorama-first-contact';
import PanoramaImplementationStory from './panorama-implementation-story';
import {perspectiveDetail,findCouncilStakeholder,findCouncilJourney,type CouncilStakeholderId,type CouncilJourneyId} from '../lib/council-stakeholder-journeys';
import {CHANNELS,CHANNELS_ES,HERO_PHOTO,ROLES,ROLES_ES,STATUS_LABEL,STORY,STORY_ES,UI,type Channel,type Lang,type RoleId} from '../lib/panorama-channels';

/** Panorama home: Roku-style channels, a personal board the visitor arranges
 * (MySpace), and a status/intelligence rail (Bloomberg). Public preferences stay
 * in this browser; verified signed-in board sync uses existing Clerk metadata. */
type Prefs={role:RoleId|null,place:string,board:string[],perspective:CouncilStakeholderId|null,additionalPerspectives:CouncilStakeholderId[],storyId:CouncilJourneyId};
const KEY='panorama:home:v1';
const EMPTY:Prefs={role:null,place:'',board:['ask','find-help','wrap-demo'],perspective:null,additionalPerspectives:[],storyId:'marcus'};
function normalizePrefs(value:unknown):Prefs{
 if(!value||typeof value!=='object'||Array.isArray(value))return EMPTY;
 const p=value as Record<string,unknown>;
 const perspective=typeof p.perspective==='string'?findCouncilStakeholder(p.perspective)?.id??null:null;
 const additionalPerspectives=Array.isArray(p.additionalPerspectives)?[...new Set(p.additionalPerspectives.filter((id:unknown):id is CouncilStakeholderId=>typeof id==='string'&&id!==perspective&&Boolean(findCouncilStakeholder(id))))].slice(0,2):[];
 return{role:ROLES.some(r=>r.id===p.role)?p.role as RoleId:null,place:typeof p.place==='string'?p.place.slice(0,60):'',board:Array.isArray(p.board)?[...new Set(p.board.filter((id:unknown):id is string=>typeof id==='string'&&CHANNELS.some(c=>c.id===id)))].slice(0,8):EMPTY.board,perspective,additionalPerspectives:perspective?additionalPerspectives:[],storyId:typeof p.storyId==='string'?findCouncilJourney(p.storyId)?.id??'marcus':'marcus'};
}
const REMEMBER='panorama:home:remember:v1';
const TEMP='panorama:home:tab:v1';
function portable(p:Prefs):Prefs{return {...normalizePrefs(p),place:''};}
function load():Prefs{try{const raw=localStorage.getItem(REMEMBER)==='yes'?localStorage.getItem(KEY):sessionStorage.getItem(TEMP);return raw?portable(JSON.parse(raw)):EMPTY;}catch{return EMPTY;}}

function Tile({c:base,pinned,onPin,lang}:{c:Channel,pinned:boolean,onPin:(id:string)=>void,lang:Lang}){
 const c=lang==='es'?{...base,...CHANNELS_ES[base.id]}:base;const u=UI[lang];
 return <article className="pw-tile">
  <a href={c.href} {...(c.external?{target:'_blank',rel:'noopener'}:{})} aria-label={`${c.title} — ${u.status[c.status]}${c.external?(lang==='es'?' (abre un sitio aliado)':' (opens partner site)'):''}`}>
   <div className="pw-tile-img"><img src={c.photo} alt={c.alt} loading="lazy" width={640} height={400}/><span className={`pw-badge pw-${c.status}`}>{u.status[c.status]}</span></div>
   <h3>{c.title}{c.external&&<span aria-hidden="true"> ↗</span>}</h3><p>{c.blurb}</p>{c.note&&<small>{c.note}</small>}
  </a>
  <button type="button" className="pw-pin" aria-pressed={pinned} onClick={()=>onPin(c.id)}>{pinned?u.on:u.add}</button>
 </article>;
}

/** Signed-in visitors: the board follows their account across devices
 * (Clerk user metadata the person controls). Mounted only when Clerk is live. */
function BoardSync({prefs,setPrefs,onState}:{prefs:Prefs,setPrefs:(p:Prefs)=>void,onState:(s:string)=>void}){
 const {isLoaded,isSignedIn,user}=useUser();
 const subject=isLoaded&&isSignedIn?user?.id:null;
 const [busy,setBusy]=useState(false);
 const generation=useRef(0);
 const previous=useRef<string|null>(null);
 useEffect(()=>{
   if(!isLoaded)return;
   if(previous.current&&previous.current!==subject)setPrefs(EMPTY);
   previous.current=subject??null;
 },[isLoaded,subject,setPrefs]);
 useEffect(()=>{
   generation.current++;setBusy(false);onState('');
   return ()=>{generation.current++;};
 },[subject,onState]);
 if(!subject||!user)return null;
 const current=user;
 function restore(){
   const saved=(current.unsafeMetadata as {panoramaHome?:Prefs})?.panoramaHome;
   if(!saved||!Array.isArray(saved.board)){onState('No saved board found on this account.');return;}
   setPrefs({...portable(saved),place:prefs.place});
   onState('Loaded this account’s board. Changes stay here until you save again.');
 }
 async function write(){
   if(busy||current.id!==subject)return;
   const id=++generation.current;
   setBusy(true);onState('Saving the board to this account…');
   try{
     const result=await current.update({unsafeMetadata:{...current.unsafeMetadata,panoramaHome:portable(prefs)}});
     if(id===generation.current&&result.id===subject)onState('Board saved to this account.');
   }catch{if(id===generation.current)onState('Could not save the board. Your local changes remain.');}
   finally{if(id===generation.current)setBusy(false);}
 }
 return <div key={subject}><p>Loading replaces this board. Saving replaces the account copy with the roles, example and board you see here. Review them first, especially on a shared device.</p>
 <button type="button" disabled={busy} onClick={restore}>Load my account board</button>
 <button type="button" disabled={busy} onClick={write}>Save this board to my account</button></div>;
}

const DEFAULT_PERSPECTIVE:Record<RoleId,CouncilStakeholderId>={family:'family',veteran:'veterans',care:'care',community:'community',government:'policy',research:'research',employer:'employer'};
const TOUR=[
 {sel:"#panorama-stories",title:"Follow three households",body:"Choose a story and a distinct stakeholder perspective. See the relevant responsibilities, tools and proposed outcome measures."},
 {sel:'.pw-roles',title:'Tell us who you are',body:'Pick a role. Every row below re-orders around what matters to you. Change it any time.'},
 {sel:'.pw-story',title:'The whole idea in 30 seconds',body:'Who we serve, what we do, why it matters, how it works, and what is new.'},
 {sel:'#pw-channels',title:'Channels, like a TV home screen',body:'Each tile opens a service or tool. The badge tells you honestly whether it works today.'},
 {sel:'.pw-board-main',title:'Your board',body:'Pin the channels you use, put them in your order, and add your place. It is yours to arrange.'},
 {sel:'.pw-rail',title:'What works today',body:'A plain status of what is live, in preview, a demo, or waiting on sign-in or partners.'},
 {sel:'#pw-drawer-title',title:'The full workbench',body:'When you want depth — evidence, perspectives, planning — open the workbench. You never need it to get help.'},
];
function Tour({onClose}:{onClose:()=>void}){
 const [i,setI]=useState(0);const step=TOUR[i];
 useEffect(()=>{const el=document.querySelector(step.sel);el?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});el?.classList.add('pw-spot');return()=>el?.classList.remove('pw-spot');},[step]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[onClose]);
 return <div className="pw-tour" role="dialog" aria-modal="false" aria-labelledby="pw-tour-title" aria-live="polite">
  <small>STEP {i+1} OF {TOUR.length}</small><h3 id="pw-tour-title">{step.title}</h3><p>{step.body}</p>
  <div className="pw-tour-ctl"><button type="button" onClick={onClose}>Skip tour</button>{i>0&&<button type="button" onClick={()=>setI(i-1)}>Back</button>}<button type="button" className="pw-next" autoFocus onClick={()=>i===TOUR.length-1?onClose():setI(i+1)}>{i===TOUR.length-1?'Done':'Next'}</button></div>
 </div>;
}

export default function PanoramaHome({privateReady,syncEnabled=false,signedIn=false}:{privateReady:boolean,syncEnabled?:boolean,signedIn?:boolean}){
 const [prefs,setPrefs]=useState<Prefs>(EMPTY),[ready,setReady]=useState(false),[tour,setTour]=useState(false),[syncState,setSyncState]=useState(''),[lang,setLang]=useState<Lang>('en');
 useEffect(()=>{const read=()=>setLang(document.documentElement.lang==='es'?'es':'en');read();const on=(e:Event)=>setLang((e as CustomEvent).detail==='es'?'es':'en');addEventListener('panorama:lang',on);return()=>removeEventListener('panorama:lang',on);},[]);
 const [remember,setRemember]=useState(false),[saveMessage,setSaveMessage]=useState('');
 const selectedPerspective=prefs.perspective;
 const u=UI[lang],story=lang==='es'?STORY_ES:STORY;
 useEffect(()=>{setPrefs(load());try{setRemember(localStorage.getItem(REMEMBER)==='yes')}catch{}setReady(true);},[]);
 useEffect(()=>{if(!ready)return;
 try{const data=JSON.stringify(portable(prefs));sessionStorage.setItem(TEMP,data);
 if(remember&&localStorage.getItem(REMEMBER)==='yes')localStorage.setItem(KEY,data);
 }catch{setSaveMessage('Storage unavailable. Preferences may not follow you.');}
 },[prefs,ready,remember]);
 function saveHere(on:boolean){try{
 if(on){localStorage.setItem(KEY,JSON.stringify(portable(prefs)));localStorage.setItem(REMEMBER,'yes');}
 else{localStorage.removeItem(REMEMBER);localStorage.removeItem(KEY);}
 setRemember(on);setSaveMessage(on?'Saved on this browser.':'Browser profile removed. This tab remains active.');
 }catch{setSaveMessage('Could not change storage. Check this browser’s site settings.');}}
 const role=ROLES.find(r=>r.id===prefs.role)||null;
 const perspective=selectedPerspective??(role?DEFAULT_PERSPECTIVE[role.id]:'family');
 const forYou=useMemo(()=>selectedPerspective?[...new Set([selectedPerspective,...prefs.additionalPerspectives].flatMap(id=>[...perspectiveDetail(id).channels]))].map(id=>CHANNELS.find(c=>c.id===id)).filter((c):c is Channel=>Boolean(c)):role?CHANNELS.filter(c=>c.roles.includes(role.id)):CHANNELS.slice(0,7),[role,selectedPerspective,prefs.additionalPerspectives]);
 const board=prefs.board.map(id=>CHANNELS.find(c=>c.id===id)).filter(Boolean) as Channel[];
 const pin=(id:string)=>setPrefs(p=>({...p,board:p.board.includes(id)?p.board.filter(x=>x!==id):[...p.board,id].slice(0,8)}));
 const move=(id:string,d:-1|1)=>setPrefs(p=>{const b=[...p.board],i=b.indexOf(id),j=i+d;if(i<0||j<0||j>=b.length)return p;[b[i],b[j]]=[b[j],b[i]];return{...p,board:b};});
 const counts=CHANNELS.reduce((a,c)=>(a[c.status]=(a[c.status]||0)+1,a),{} as Record<string,number>);

 return <div className="pw" data-panorama-hydrated={ready?'true':'false'}>

  {tour&&<Tour onClose={()=>setTour(false)}/>}
  <section className="pw-hero" aria-labelledby="pw-hero-title">
   <img className="pw-hero-bg" src={HERO_PHOTO.src} alt={HERO_PHOTO.alt} width={1800} height={1000}/>
   <div className="pw-hero-shade" aria-hidden="true"/>
   <div className="pw-hero-copy">
    <span className="pw-kicker">{u.kicker}</span>
    <h1 id="pw-hero-title">{u.h1a}<br/><span>{u.h1b}</span></h1>
    <p>{u.lede}</p>
    <div className="pw-roles" role="group" aria-label={u.hereAs}>
     <span>{u.hereAs}</span>{ROLES.map(r=><button key={r.id} type="button" aria-pressed={prefs.role===r.id} onClick={()=>setPrefs(p=>({...p,role:p.role===r.id?null:r.id,perspective:null,additionalPerspectives:[]}))}>{lang==='es'?ROLES_ES[r.id].label:r.label}</button>)}
    </div>
    <div className="pw-cta"><a className="pw-primary" href="#council">{u.askCta}</a><button type="button" className="pw-tour-btn" onClick={()=>setTour(true)}>{u.tour}</button><a className="pw-ghost" href="#panorama-stories">{lang==='es'?'Historias y perspectivas':'Follow the stories'}</a><a className="pw-ghost" href="#compare-support" onClick={()=>document.getElementById("compare-support")?.setAttribute("open","")}>{lang==="es"?"Comparar opciones (en inglés)":"Compare options"}</a><a className="pw-ghost" href="#implementation-purpose">{lang==='es'?'Por qué cambiar':'Why change?'}</a></div>
   </div>
  </section>

  <div className="pw-row-wrap"><PanoramaFirstContact/></div>
  <div className="pw-row-wrap"><PanoramaImpact role={perspective} others={prefs.additionalPerspectives} story={prefs.storyId}/></div>
  <PanoramaImplementationStory lang={lang}/>
  <MunicipalReference lang={lang}/>

  <PanoramaStoryExplorer lang={lang} perspective={perspective} additionalPerspectives={prefs.additionalPerspectives} storyId={prefs.storyId} onStory={id=>setPrefs(p=>({...p,storyId:id}))} onPerspective={id=>setPrefs(p=>({...p,perspective:id,role:perspectiveDetail(id).homeRole,additionalPerspectives:p.additionalPerspectives.filter(other=>other!==id)}))} onAdditional={ids=>setPrefs(p=>({...p,perspective,role:perspectiveDetail(perspective).homeRole,additionalPerspectives:ids}))}/>

  <section className="pw-story" aria-label="Panorama in 30 seconds">
   {story.map(s=><div key={s.k}><strong>{s.k}</strong><p>{s.v}</p></div>)}
  </section>

  <section id="pw-channels" className="pw-row-wrap" aria-labelledby="pw-foryou">
   <div className="pw-row-head"><h2 id="pw-foryou">{selectedPerspective?(lang==='es'?'Recursos para tu perspectiva':'Tools for your perspective'):role?(lang==='es'?ROLES_ES[role.id].headline:role.headline):u.popular}</h2><span>{selectedPerspective?`${u.pickedFor} ${findCouncilStakeholder(selectedPerspective)?.label}`:role?`${u.pickedFor} ${lang==='es'?ROLES_ES[role.id].label:role.label}`:u.choose}</span></div>
   <div className="pw-row" role="list">{forYou.map(c=><div role="listitem" key={c.id}><Tile c={c} pinned={prefs.board.includes(c.id)} onPin={pin} lang={lang}/></div>)}</div>
  </section>

  <section className="pw-board" aria-labelledby="pw-board-title">
   <div className="pw-board-main">
    <div className="pw-row-head"><h2 id="pw-board-title">{u.board}</h2><span role="status">{syncState||saveMessage}</span></div>
    <fieldset lang="en" style={{minWidth:0,border:'1px solid #839899',borderRadius:'0.8rem',padding:'1rem'}}>
     <legend>What should follow you?</legend>
     <p>This tab keeps your board, roles and example during this visit. Your place and written question are excluded from this profile. Other tabs or people on a shared device may see saved preferences.</p>
     <label><input type="checkbox" checked={remember} onChange={e=>saveHere(e.target.checked)}/> Remember board and perspectives on this browser</label>
     {syncEnabled&&ready&&<BoardSync prefs={prefs} setPrefs={setPrefs} onState={setSyncState}/>}
     <p><button type="button" onClick={()=>{setSyncState('');saveHere(false);setPrefs(EMPTY);}}>Clear board and browser profile</button> Account copies and separate accessibility or update settings are unaffected.</p>
    </fieldset>
    <label className="pw-place">{u.place} <input value={prefs.place} maxLength={60} placeholder={u.placePh} onChange={e=>setPrefs(p=>({...p,place:e.target.value}))}/></label>
    {board.length===0?<p className="pw-empty">{u.empty}</p>:
    <ol className="pw-board-list">{board.map((c,i)=><li key={c.id}><a href={c.href} {...(c.external?{target:'_blank',rel:'noopener'}:{})}><img src={c.photo} alt="" width={96} height={64}/><span><strong>{lang==='es'?CHANNELS_ES[c.id]?.title||c.title:c.title}</strong><small>{lang==='es'?CHANNELS_ES[c.id]?.blurb||c.blurb:c.blurb}</small></span><em className={`pw-badge pw-${c.status}`}>{u.status[c.status]}</em></a>
     <div className="pw-board-ctl"><button type="button" aria-label={`Move ${c.title} up`} disabled={i===0} onClick={()=>move(c.id,-1)}>↑</button><button type="button" aria-label={`Move ${c.title} down`} disabled={i===board.length-1} onClick={()=>move(c.id,1)}>↓</button><button type="button" aria-label={`Remove ${c.title}`} onClick={()=>pin(c.id)}>✕</button></div></li>)}</ol>}
    {prefs.place&&<p className="pw-note">Place for this page: “{prefs.place}”. Channel links do not carry your place to destination sites; a channel may ask you to enter it again. Confirm eligibility and availability with the provider.</p>}
   </div>
   <aside className="pw-rail" aria-label="What works today">
    <h3>{u.works}</h3>
    <ul>
     <li><span className="pw-badge pw-live">Live</span>{counts.live||0} channels open now, no sign-in</li>
     <li><span className="pw-badge pw-preview">Preview</span>Public source discovery and reviewed guidance; AI availability is checked in the Council</li>
     <li><span className="pw-badge pw-demo">Demo</span>Wraparound walkthrough uses a synthetic case</li>
     <li><span className="pw-badge pw-pending">Sign-in</span>{privateReady?'Private workspaces open with a verified account':'Private workspaces open once production sign-in is verified'}</li>
     <li><span className="pw-badge pw-pending">Partners</span>Live referrals start only when a receiving organization enrolls</li>
    </ul>
    <CommunityVoicesPanel signedIn={signedIn}/>
   </aside>
  </section>

  <section className="pw-row-wrap" aria-labelledby="pw-all">
   <div className="pw-row-head"><h2 id="pw-all">{u.all}</h2><span>{CHANNELS.length} {u.allNote}</span></div>
   <div className="pw-row" role="list">{CHANNELS.map(c=><div role="listitem" key={c.id}><Tile c={c} pinned={prefs.board.includes(c.id)} onPin={pin} lang={lang}/></div>)}</div>
  </section>
 </div>;
}
