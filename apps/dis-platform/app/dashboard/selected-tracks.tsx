'use client';
import Link from 'next/link';
import CivicBrief from '../city/civic-brief';
import CityComparison from '../city/city-comparison';
import {useEffect,useState} from 'react';
import {DASHBOARD_TRACKS,toggleTrack} from '../../lib/dashboard-tracks';
import {cityProfiles} from '../../lib/city-service-profiles';
import {load,portable,KEY,TEMP,REMEMBER,type Prefs} from '../../lib/board-preferences';
import {usePanoramaSession} from '../panorama-session';

export default function SelectedTracks(){
 const [prefs,setPrefs]=useState<Prefs|null>(null);
 const [error,setError]=useState('');
 const session=usePanoramaSession();
 useEffect(()=>{setPrefs(load());},[]);
 const ids=prefs?.board??[];
 function setTrack(id:string) {
   if(!prefs)return;
   const next={...prefs,board:toggleTrack(ids,id)};setPrefs(next);
   try {
    const data=JSON.stringify(portable(next));sessionStorage.setItem(TEMP,data);
    if(localStorage.getItem(REMEMBER)==='yes')localStorage.setItem(KEY,data);
   } catch {setError('This browser cannot remember your track selections when you leave this page.');}
 }
 function follow(id:string){
   if(id==='sa-community')session.setCommunityCity('sa');
   if(id==='mobility-index'||id==='civic-requests')session.setCommunityCity('austin');
   const need=id==='workforce-help'?'work-income':id==='education-help'?'childcare-education':null;
   if(need&&!session.navigationChoices.includes(need))session.setNavigationChoices([...session.navigationChoices,need]);
 }
 return <section className="panel dashboard-tracks" aria-labelledby="tracks-heading">
   <h2 id="tracks-heading">My tracks</h2>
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
       <a href={href} rel="noreferrer">{t.action}</a>}</div></li>;
   })}</ul>}
 </section>;
}
