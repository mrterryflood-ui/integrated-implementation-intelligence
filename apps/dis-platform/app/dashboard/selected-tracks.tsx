'use client';
import Link from 'next/link';
import CivicBrief from '../city/civic-brief';
import CityComparison from '../city/city-comparison';
import {useEffect,useState} from 'react';
import {DASHBOARD_TRACKS,toggleTrack} from '../../lib/dashboard-tracks';
import {cityProfiles} from '../../lib/city-service-profiles';
import {load,portable,KEY,TEMP,REMEMBER,type Prefs} from '../../lib/board-preferences';
import {STARTERS,type Starter} from '../../lib/starter-dashboards';
import {usePanoramaSession} from '../panorama-session';

export default function SelectedTracks(){
 const [prefs,setPrefs]=useState<Prefs|null>(null);
 const [error,setError]=useState('');
 const session=usePanoramaSession();
 const [suggested,setSuggested]=useState<Starter|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{setPrefs(load());setSuggested(STARTERS.find(item=>item.id===new URLSearchParams(location.search).get('start'))??null);},[]);
 const ids=prefs?.board??[];
 function save(next:Prefs){
   setPrefs(next);
   try {
    const data=JSON.stringify(portable(next));sessionStorage.setItem(TEMP,data);
    if(localStorage.getItem(REMEMBER)==='yes')localStorage.setItem(KEY,data);
   } catch {setError('This browser cannot remember your track selections when you leave this page.');}
 }
 function setTrack(id:string){if(prefs)save({...prefs,board:toggleTrack(ids,id)});}
 function move(id:string,by:-1|1){
   if(!prefs)return;const board=[...ids],from=board.indexOf(id),to=from+by;
   if(from<0||to<0||to>=board.length)return;[board[from],board[to]]=[board[to],board[from]];save({...prefs,board});
 }
 /** Adds to what is there. A suggested view never removes a track someone chose. */
 function start(item:Starter){if(!prefs)return;save({...prefs,role:item.role,board:[...new Set([...ids,...item.tracks])]});setSuggested(null);setNotice('Added the tracks for: '+item.who+'. Change, reorder or remove any of them.');}
 function follow(id:string){
   if(id==='sa-community')session.setCommunityCity('sa');
   if(id==='mobility-index'||id==='civic-requests')session.setCommunityCity('austin');
   const need=id==='workforce-help'?'work-income':id==='education-help'?'childcare-education':null;
   if(need&&!session.navigationChoices.includes(need))session.setNavigationChoices([...session.navigationChoices,need]);
 }
 return <section className="panel dashboard-tracks" aria-labelledby="tracks-heading">
   <h2 id="tracks-heading">My tracks</h2>
   <div className="dashboard-start">{suggested?<><p>Start with the tracks that fit: <strong>{suggested.who}</strong>? You can change everything.</p><div><button type="button" disabled={!prefs} onClick={()=>start(suggested)}>Add these tracks</button><button type="button" onClick={()=>setSuggested(null)}>No thanks</button></div></>
     :<details><summary>Start from a role</summary><div>{STARTERS.map(item=><button key={item.id} type="button" disabled={!prefs} onClick={()=>start(item)}>{item.who}</button>)}</div></details>}
     <p role="status">{notice}</p></div>
   <details><summary>Choose or change tracks</summary>
     <p>Select as many as you need. Track choices are saved with this browser’s board. Your answers and private follow-up stay separate.</p>
     <div className="compact-grid">{DASHBOARD_TRACKS.map(t=><label key={t.id} className="choice">
       <input type="checkbox" disabled={!prefs} checked={ids.includes(t.id)} onChange={()=>setTrack(t.id)}/>{t.title}
     </label>)}</div>
   </details>
   {error&&<p role="status">{error}</p>}
   {prefs&&ids.length===0&&<p>Choose the tracks you want on this dashboard.</p>}
   {!!ids.length&&<ul className="plan-list" aria-label="Selected tracks">{ids.map(id=>{
     const t=DASHBOARD_TRACKS.find(row=>row.id===id);if(!t)return null;
     const href=t.href;
     return <li key={t.id}><h3>{t.title}</h3><small>{t.scope}</small>
       {id==='civic-requests'&&<CivicBrief/>}
       {id==='sa-community'&&<>
         <p><Link href="/city?community=sa" prefetch={false} onClick={()=>follow(id)}>Explore San Antonio on the city map</Link></p>
         <details><summary>San Antonio’s six Metro Health priorities</summary>
           <ul>{cityProfiles.sa.priorities.map(label=><li key={label}>{label}</li>)}</ul>
           <a href={cityProfiles.sa.policy} rel="noreferrer">Read the SA Forward blueprint</a>
         </details>
       </>}
       {id==='clinical-followup'&&<p>Count documented diagnostic completions among eligible people with an abnormal screening test. The public example carries no observed Hinds or Harris county rate.</p>}
       {id==='mobility-index'&&<CityComparison compact/>}
       {id==='mobility-index'&&session.communityCity==='austin'&&session.publicTract&&<p>Selected place · {session.publicTract.name} ({session.publicTract.geoid})</p>}
       <div>{href.startsWith('/')?<Link href={href} prefetch={false} onClick={()=>follow(id)}>{t.action}</Link>:
       <a href={href} rel="noreferrer">{t.action}</a>}</div>
       <div className="dashboard-order"><button type="button" aria-label={'Move '+t.title+' up'} disabled={ids.indexOf(id)===0} onClick={()=>move(id,-1)}>↑</button><button type="button" aria-label={'Move '+t.title+' down'} disabled={ids.indexOf(id)===ids.length-1} onClick={()=>move(id,1)}>↓</button><button type="button" aria-label={'Remove '+t.title} onClick={()=>setTrack(id)}>Remove</button></div></li>;
   })}</ul>}
 </section>;
}
