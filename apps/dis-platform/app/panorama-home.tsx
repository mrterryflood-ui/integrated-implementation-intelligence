'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useUser} from '@clerk/nextjs';
import {CHANNELS,HERO_PHOTO,ROLES,STATUS_LABEL,STORY,type Channel,type RoleId} from '../lib/panorama-channels';

/** Panorama home: Roku-style channels, a personal board the visitor arranges
 * (MySpace), and a status/intelligence rail (Bloomberg). Preferences stay in
 * this browser only; nothing is sent to a server. */
type Prefs={role:RoleId|null,place:string,board:string[]};
const KEY='panorama:home:v1';
const EMPTY:Prefs={role:null,place:'',board:['ask','find-help','wrap-demo']};
function load():Prefs{try{const raw=localStorage.getItem(KEY);if(!raw)return EMPTY;const p=JSON.parse(raw);return{role:ROLES.some(r=>r.id===p.role)?p.role:null,place:typeof p.place==='string'?p.place.slice(0,60):'',board:Array.isArray(p.board)?p.board.filter((id:unknown)=>CHANNELS.some(c=>c.id===id)).slice(0,8):EMPTY.board};}catch{return EMPTY;}}

function Tile({c,pinned,onPin}:{c:Channel,pinned:boolean,onPin:(id:string)=>void}){
 return <article className="pw-tile">
  <a href={c.href} {...(c.external?{target:'_blank',rel:'noopener'}:{})} aria-label={`${c.title} — ${STATUS_LABEL[c.status]}${c.external?' (opens partner site)':''}`}>
   <div className="pw-tile-img"><img src={c.photo} alt={c.alt} loading="lazy" width={640} height={400}/><span className={`pw-badge pw-${c.status}`}>{STATUS_LABEL[c.status]}</span></div>
   <h3>{c.title}{c.external&&<span aria-hidden="true"> ↗</span>}</h3><p>{c.blurb}</p>{c.note&&<small>{c.note}</small>}
  </a>
  <button type="button" className="pw-pin" aria-pressed={pinned} onClick={()=>onPin(c.id)}>{pinned?'✓ On my board':'+ Add to my board'}</button>
 </article>;
}

/** Signed-in visitors: the board follows their account across devices
 * (Clerk user metadata the person controls). Mounted only when Clerk is live. */
function BoardSync({prefs,setPrefs,onState}:{prefs:Prefs,setPrefs:(p:Prefs)=>void,onState:(s:string)=>void}){
 const {isLoaded,isSignedIn,user}=useUser();const pulled=useRef(false);
 useEffect(()=>{if(!isLoaded||!isSignedIn||!user||pulled.current)return;pulled.current=true;
  const saved=(user.unsafeMetadata as {panoramaHome?:Prefs})?.panoramaHome;
  if(saved&&Array.isArray(saved.board))setPrefs({role:ROLES.some(r=>r.id===saved.role)?saved.role:null,place:typeof saved.place==='string'?saved.place.slice(0,60):'',board:saved.board.filter(id=>CHANNELS.some(c=>c.id===id)).slice(0,8)});
  onState('Synced to your account');},[isLoaded,isSignedIn,user,setPrefs,onState]);
 useEffect(()=>{if(!isSignedIn||!user||!pulled.current)return;const t=setTimeout(()=>{user.update({unsafeMetadata:{...user.unsafeMetadata,panoramaHome:prefs}}).then(()=>onState('Synced to your account')).catch(()=>onState('Could not sync — saved in this browser'));},800);return()=>clearTimeout(t);},[prefs,isSignedIn,user,onState]);
 return null;
}

const TOUR=[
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

export default function PanoramaHome({privateReady,syncEnabled=false}:{privateReady:boolean,syncEnabled?:boolean}){
 const [prefs,setPrefs]=useState<Prefs>(EMPTY),[ready,setReady]=useState(false),[tour,setTour]=useState(false),[syncState,setSyncState]=useState('');
 useEffect(()=>{setPrefs(load());setReady(true);},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}},[prefs,ready]);
 const role=ROLES.find(r=>r.id===prefs.role)||null;
 const forYou=useMemo(()=>role?CHANNELS.filter(c=>c.roles.includes(role.id)):CHANNELS.slice(0,7),[role]);
 const board=prefs.board.map(id=>CHANNELS.find(c=>c.id===id)).filter(Boolean) as Channel[];
 const pin=(id:string)=>setPrefs(p=>({...p,board:p.board.includes(id)?p.board.filter(x=>x!==id):[...p.board,id].slice(0,8)}));
 const move=(id:string,d:-1|1)=>setPrefs(p=>{const b=[...p.board],i=b.indexOf(id),j=i+d;if(i<0||j<0||j>=b.length)return p;[b[i],b[j]]=[b[j],b[i]];return{...p,board:b};});
 const counts=CHANNELS.reduce((a,c)=>(a[c.status]=(a[c.status]||0)+1,a),{} as Record<string,number>);

 return <div className="pw">
  {syncEnabled&&ready&&<BoardSync prefs={prefs} setPrefs={setPrefs} onState={setSyncState}/>}
  {tour&&<Tour onClose={()=>setTour(false)}/>}
  <section className="pw-hero" aria-labelledby="pw-hero-title">
   <img className="pw-hero-bg" src={HERO_PHOTO.src} alt={HERO_PHOTO.alt} width={1800} height={1000}/>
   <div className="pw-hero-shade" aria-hidden="true"/>
   <div className="pw-hero-copy">
    <span className="pw-kicker">PANORAMA WRAPAROUND</span>
    <h1 id="pw-hero-title">Every part of a life.<br/><span>One picture. One plan.</span></h1>
    <p>Panorama brings the people, services and evidence around a person or community into one view — health, family, money, work, housing, safety — so the right help is chosen, delivered, and followed until the need is met.</p>
    <div className="pw-roles" role="group" aria-label="I am here as">
     <span>I’m here as</span>{ROLES.map(r=><button key={r.id} type="button" aria-pressed={prefs.role===r.id} onClick={()=>setPrefs(p=>({...p,role:p.role===r.id?null:r.id}))}>{r.label}</button>)}
    </div>
    <div className="pw-cta"><a className="pw-primary" href="#council">Ask a question — no sign-in</a><button type="button" className="pw-tour-btn" onClick={()=>setTour(true)}>Take the 30-second tour</button><a className="pw-ghost" href="#pw-channels">Browse channels</a></div>
   </div>
  </section>

  <section className="pw-story" aria-label="Panorama in 30 seconds">
   {STORY.map(s=><div key={s.k}><strong>{s.k}</strong><p>{s.v}</p></div>)}
  </section>

  <section id="pw-channels" className="pw-row-wrap" aria-labelledby="pw-foryou">
   <div className="pw-row-head"><h2 id="pw-foryou">{role?role.headline:'Popular channels'}</h2><span>{role?`Picked for: ${role.label}`:'Choose who you are above to personalize'}</span></div>
   <div className="pw-row" role="list">{forYou.map(c=><div role="listitem" key={c.id}><Tile c={c} pinned={prefs.board.includes(c.id)} onPin={pin}/></div>)}</div>
  </section>

  <section className="pw-board" aria-labelledby="pw-board-title">
   <div className="pw-board-main">
    <div className="pw-row-head"><h2 id="pw-board-title">My board</h2><span className={syncState?'pw-sync':undefined}>{syncState||(syncEnabled?'Arrange it your way. Syncing to your account…':'Arrange it your way. Saved in this browser — sign in to keep it on every device.')}</span></div>
    <label className="pw-place">My place <input value={prefs.place} maxLength={60} placeholder="City or county (optional)" onChange={e=>setPrefs(p=>({...p,place:e.target.value}))}/></label>
    {board.length===0?<p className="pw-empty">Your board is empty. Use “+ Add to my board” on any channel.</p>:
    <ol className="pw-board-list">{board.map((c,i)=><li key={c.id}><a href={c.href} {...(c.external?{target:'_blank',rel:'noopener'}:{})}><img src={c.photo} alt="" width={96} height={64}/><span><strong>{c.title}</strong><small>{c.blurb}</small></span><em className={`pw-badge pw-${c.status}`}>{STATUS_LABEL[c.status]}</em></a>
     <div className="pw-board-ctl"><button type="button" aria-label={`Move ${c.title} up`} disabled={i===0} onClick={()=>move(c.id,-1)}>↑</button><button type="button" aria-label={`Move ${c.title} down`} disabled={i===board.length-1} onClick={()=>move(c.id,1)}>↓</button><button type="button" aria-label={`Remove ${c.title}`} onClick={()=>pin(c.id)}>✕</button></div></li>)}</ol>}
    {prefs.place&&<p className="pw-note">Place-aware results use “{prefs.place}” where a channel supports it. Always confirm eligibility and availability with the provider.</p>}
   </div>
   <aside className="pw-rail" aria-label="What works today">
    <h3>What works today</h3>
    <ul>
     <li><span className="pw-badge pw-live">Live</span>{counts.live||0} channels open now, no sign-in</li>
     <li><span className="pw-badge pw-preview">Preview</span>Research search works; AI answers switched off until a model is configured</li>
     <li><span className="pw-badge pw-demo">Demo</span>Wraparound walkthrough uses a synthetic case</li>
     <li><span className="pw-badge pw-pending">Sign-in</span>{privateReady?'Private workspaces open with a verified account':'Private workspaces open once production sign-in is verified'}</li>
     <li><span className="pw-badge pw-pending">Partners</span>Live referrals start only when a receiving organization enrolls</li>
    </ul>
    <h3>Community voices</h3>
    <p>Lived experience will appear here, always labeled as experience and kept separate from verified evidence. It opens with the first enrolled pilot partner — nothing is shown until real people contribute.</p>
   </aside>
  </section>

  <section className="pw-row-wrap" aria-labelledby="pw-all">
   <div className="pw-row-head"><h2 id="pw-all">All channels</h2><span>{CHANNELS.length} channels · badges show what works today</span></div>
   <div className="pw-row" role="list">{CHANNELS.map(c=><div role="listitem" key={c.id}><Tile c={c} pinned={prefs.board.includes(c.id)} onPin={pin}/></div>)}</div>
  </section>
 </div>;
}
