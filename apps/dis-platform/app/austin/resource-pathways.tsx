'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import CheckIn from './check-in';
import {AUSTIN_RESOURCE_PATHWAYS,isAustinPriority,type AustinPriority,type AustinLead} from '../../lib/austin-resource-pathways';
import {austinHandoffChoices,writeAustinPlan,describeCheck,austinRelocation,relocationPlace,relocationResources,AUSTIN_PLAN_STATUSES,validAustinPlanStatus,type AustinCheck,type AustinRelocation} from '../../lib/austin-plan-handoff';
type SearchResult={state:string;leads:AustinLead[];retrievedAt:string|null;limitations:string[]};
export default function AustinResourcePathways({priorities}:{priorities:readonly string[]}){
 const selected=priorities.filter(isAustinPriority);
 const [topic,setTopic]=useState<AustinPriority|null>(null),[result,setResult]=useState<SearchResult|null>(null),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false);
 const [progress,setProgress]=useState<Record<string,string>>({});
 const [checks,setChecks]=useState<Partial<Record<AustinPriority,AustinCheck>>>({});
 function includeCheck(need:AustinPriority,check?:AustinCheck){
  setChecks(previous=>{const next={...previous};if(check)next[need]=check;else delete next[need];return next;});
 }
 const [handoffError,setHandoffError]=useState('');
 const [move,setMove]=useState<AustinRelocation|null>(null);
 const [city,setCity]=useState(''),[state,setState]=useState(''),[moveError,setMoveError]=useState('');
 function applyMove(){
  const next=austinRelocation({city,state});if(!next){setMoveError('Enter a city name and a two-letter US state abbreviation. Do not enter a street address.');return;}
  epoch.current++;controller.current?.abort();setTopic(null);setResult(null);setBusy(false);setConsent(false);setMoveError('');setMove(next);
 }
 function returnToAustin(){setMove(null);setCity('');setState('');setMoveError('');}
 const relocationPicker= <details className="austin-search-box" open={move?true:undefined}><summary>Moving or changing location?</summary>
  <p>Keep your needs and earlier updates. Recheck local services when you move; no location is detected automatically.</p>
  <label>New city<input value={city} maxLength={80} autoComplete="off" onChange={e=>setCity(e.target.value)} placeholder="Pflugerville"/></label>
  <label>New state (two-letter abbreviation)<input value={state} maxLength={2} autoComplete="off" onChange={e=>setState(e.target.value)} placeholder="TX"/></label>
  <button type="button" className="journey-button" onClick={applyMove}>Reassess my needs in this location</button>{moveError&&<p role="alert">{moveError}</p>}
  {move&&<button type="button" className="austin-quiet" onClick={returnToAustin}>Return to my earlier Austin plan</button>}
 </details>;

 function continuePrivately(){setHandoffError('');try{const nonce=crypto.randomUUID();writeAustinPlan(window.sessionStorage,nonce,austinHandoffChoices(selected,progress,checks),Date.now(),move??undefined);window.location.assign('/planning?view=plans&austinDraft='+encodeURIComponent(nonce));}catch{setHandoffError('This browser could not prepare the private handoff. Download your plan to keep a copy.');}}
 const epoch=useRef(0),controller=useRef<AbortController|null>(null);
 const active=!move&&topic&&selected.includes(topic)?topic:null;
 const signature=selected.join('|');
 useEffect(()=>{
  setChecks(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>signature.split('|').includes(key))));
 },[signature]);
 useEffect(()=>{epoch.current++;controller.current?.abort();setConsent(false);setResult(null);setBusy(false);},[signature,topic]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function search(){
  if(move||!active||!consent||busy)return;
  controller.current?.abort();const current=new AbortController();controller.current=current;const token=++epoch.current;setResult(null);setBusy(true);
  try{const res=await fetch('/api/community/austin/resources',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({priority:active,externalConsent:true}),signal:current.signal});const data=await res.json();
   if(token===epoch.current&&res.ok&&typeof data.state==='string'&&Array.isArray(data.leads))setResult(data);
   else if(token===epoch.current)setResult({state:'PROVIDER_UNAVAILABLE',leads:[],retrievedAt:null,limitations:[]});
  }catch{if(token===epoch.current)setResult({state:'PROVIDER_UNAVAILABLE',leads:[],retrievedAt:null,limitations:[]});}
  finally{if(token===epoch.current)setBusy(false);}
 }
 function chooseSearch(p:AustinPriority){epoch.current++;controller.current?.abort();setBusy(false);setTopic(p);setConsent(false);setResult(null);document.getElementById('austin-live-search')?.scrollIntoView({behavior:'auto',block:'start'});}
 function downloadMovedPlan(){
  if(!move)return;
  const parts=['PANORAMA — MY RESOURCE CONTINUITY PLAN','New user-declared locality: '+relocationPlace(move),'All selected needs require reassessment. Earlier Austin updates are history, not verified new local services.',''];
  for(const p of selected){const status=progress[p];parts.push(p,'Current: Needs reassessment','Prior Austin update: '+AUSTIN_PLAN_STATUSES[validAustinPlanStatus(status)?status:'exploring'],'Next step: '+AUSTIN_RESOURCE_PATHWAYS[p].next,'');}
  const national=relocationResources(move);
  if(national)parts.push(...national.map(s=>s.label+': '+s.href));
  else for(const p of selected)parts.push(...AUSTIN_RESOURCE_PATHWAYS[p].links.map(([label,href])=>label+': '+(href.startsWith('/')?window.location.origin+href:href)));
  parts.push('Confirm jurisdiction, access, availability and any continuing provider arrangements. No referral, service or eligibility was confirmed.');
  const url=URL.createObjectURL(new Blob([parts.join('\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Panorama-Resource-Continuity-Plan.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 if(move){
  const national=relocationResources(move);
  return <section className="journey-card" aria-labelledby="austin-resource-plan"><h2 id="austin-resource-plan">Your resource and follow-through plan</h2>{relocationPicker}
   <div className="austin-plan-summary" aria-live="polite"><h3>Reassess support in {relocationPlace(move)}</h3><p>{selected.length} selected {selected.length===1?'need requires':'needs require'} reassessment after the move. Previous arrangements may continue, but none are confirmed for the new locality.</p></div>
   {selected.length===0?<p>Choose the needs you want to carry forward above.</p>:<>
    <div className="austin-resource-grid">{selected.map(p=>{const status=progress[p];return <article className="austin-resource-card" key={p}><h4>{p}</h4><p><strong>Current:</strong> Needs reassessment</p><p>Prior Austin update: {AUSTIN_PLAN_STATUSES[validAustinPlanStatus(status)?status:'exploring']}</p>{checks[p]&&<p>Prior {describeCheck(checks[p]!)}</p>}<p>{AUSTIN_RESOURCE_PATHWAYS[p].next} Check whether your previous arrangement can continue or you need a different provider.</p>{!national&&<ul>{AUSTIN_RESOURCE_PATHWAYS[p].links.map(([label,href])=><li key={href}>{href.startsWith('/')?<Link href={href}>{label}</Link>:<a href={href} target="_blank" rel="noopener noreferrer">{label} (opens in new tab)</a>}</li>)}</ul>}</article>;})}</div>
    {national&&<div className="austin-search-box"><h4>Find resources in your new community</h4><p>These official national directories can help you find the appropriate local office or provider. Austin-specific providers and search are not used for this new locality.</p><ul>{national.map(s=><li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label} (opens in new tab)</a> — {s.purpose}</li>)}</ul></div>}
    <p>Reconfirm timing, cost, transportation, eligibility and care arrangements together. Your chosen city and state and historical updates stay in this tab unless you explicitly download or continue in your private workspace. Before saving, preparation remains in this tab for up to 20 minutes; closing the tab, using another device or opening a new tab may lose it. Download a copy if needed. Earlier public-source search permission is not reused. No partner is contacted.</p>
    <button type="button" className="austin-quiet" onClick={downloadMovedPlan}>Download my continuity plan</button>{' '}<button type="button" className="journey-button" onClick={continuePrivately}>Continue in my private workspace</button>
    {handoffError&&<p role="alert">{handoffError}</p>}
   </>}
  </section>;
 }
 function downloadPlan(){
  const statuses:Record<string,string>={exploring:'Exploring options',contact:'Plan to contact a source',waiting:'Waiting for a response',barrier:'Encountered a barrier','self-confirmed':'Self-reported addressed'};
  const parts=['PANORAMA AUSTIN — MY RESOURCE PLAN','Public resource leads; no referral, booking, eligibility or service availability is confirmed.',''];
  for(const p of selected){parts.push(p,'Status: '+(statuses[progress[p]||'exploring']),'Next step: '+AUSTIN_RESOURCE_PATHWAYS[p].next,...AUSTIN_RESOURCE_PATHWAYS[p].links.map(([label,href])=>label+': '+(href.startsWith('/')?window.location.origin+href:href)),'');}
  parts.push('Check the schedule, cost, childcare, accessibility and transportation together. Confirm each provider response and change the plan if a barrier remains.','For public resource navigation, call 2-1-1.');
  const url=URL.createObjectURL(new Blob([parts.join('\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Panorama-Austin-Resource-Plan.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const addressed=selected.filter(p=>progress[p]==='self-confirmed').length;const barriers=selected.filter(p=>progress[p]==='barrier').length;
 return <section className="journey-card" aria-labelledby="austin-resource-plan"><h2 id="austin-resource-plan">Your resource and follow-through plan</h2><p>Find a practical first step, then connect it with the rest of your day. These public resources work without an account or AI.</p>{selected.length>0&&<div className="austin-plan-summary" aria-live="polite"><strong>{addressed} of {selected.length} needs reported addressed · {barriers} barrier{barriers===1?'':'s'} to revisit</strong><p>Update each need below as you make contact. Nothing is marked complete on your behalf.</p><button type="button" className="austin-quiet" onClick={downloadPlan}>Download my resource plan</button>{selected.map(n=>checks[n]&&<p key={n}>{n} · {describeCheck(checks[n]!)} <button type="button" className="austin-quiet" onClick={()=>includeCheck(n)}>Remove {n.toLowerCase()} check-in from private plan</button></p>)}<button type="button" className="journey-button" onClick={continuePrivately}>Continue in my private workspace</button><p>Review these choices before saving them to your signed-in account. Before saving, the preparation stays in this tab for up to 20 minutes; closing the tab, using a different device or opening the link in a new tab may lose it. Download the plan if you need a copy. Your external-source search permission is not carried or reused. No referral is sent.</p>{handoffError&&<p role="alert">{handoffError}</p>}</div>}
 {selected.length>0&&<CheckIn key={JSON.stringify(selected.map(n=>[n,progress[n]]))} needs={selected} progress={progress} search={chooseSearch} include={includeCheck} checks={checks}/>}
 {selected.length===0?<p>Pick one or more needs above to see your next steps.</p>:<div className="austin-resource-grid">{selected.map(p=><article className="austin-resource-card" key={p}><h4>{p}</h4><ul>{AUSTIN_RESOURCE_PATHWAYS[p].links.map(([label,href])=><li key={href}>{href.startsWith('/')?<Link href={href}>{label}</Link>:<a href={href} target="_blank" rel="noopener noreferrer">{label} (opens in new tab)</a>}</li>)}</ul><p><strong>Next step:</strong> {AUSTIN_RESOURCE_PATHWAYS[p].next}</p><button className="austin-quiet" type="button" onClick={()=>chooseSearch(p)}>Find more {p.toLowerCase()} options</button><label htmlFor={'austin-progress-'+Object.keys(AUSTIN_RESOURCE_PATHWAYS).indexOf(p)}>My follow-through for {p}</label><select id={'austin-progress-'+Object.keys(AUSTIN_RESOURCE_PATHWAYS).indexOf(p)} value={progress[p]||'exploring'} onChange={e=>setProgress(prev=>({...prev,[p]:e.target.value}))}><option value="exploring">Exploring options</option><option value="contact">I plan to contact a source</option><option value="waiting">I am waiting for a response</option><option value="barrier">I encountered a barrier</option><option value="self-confirmed">I report my need was addressed</option></select></article>)}</div>}
 {selected.length>0&&<div className="austin-search-box" id="austin-live-search"><h4>Find more local options</h4><label htmlFor="austin-live-topic">Choose one generic search topic</label><select id="austin-live-topic" value={active||''} onChange={e=>{setTopic(isAustinPriority(e.target.value)?e.target.value:null);setConsent(false);setResult(null);}}><option value="">Choose topic</option>{selected.map(p=><option key={p}>{p}</option>)}</select>
 <p>Search uses TinyFish to find public links for the selected topic. Your role, address and story are not sent.</p>
 <label><input type="checkbox" disabled={!active} checked={consent&&!!active} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){epoch.current++;controller.current?.abort();setBusy(false);setResult(null);}}}/> I choose to search public sources for this topic.</label><button className="journey-button" type="button" disabled={!consent||!active||busy} onClick={search}>{busy?'Searching…':'Search public resources'}</button>
 <div aria-live="polite">{result&&<><p>{result.state==='SOURCE_LEADS'?'Additional source leads returned.':result.state==='NO_ADMITTED_LEADS'?'No additional trusted links were returned. Start with the resources above.':result.state==='NOT_CONFIGURED'?'Live search is temporarily unavailable. The official resources above are still available.':result.state==='CREDENTIAL_REJECTED'?'Live search is temporarily unavailable. Use the official resources above.':result.state==='ALLOWANCE_UNAVAILABLE'?'Live search is busy. Try later or start with the official resources above.':'Live search could not finish. You can keep moving with the official resources above.'}</p>{result.retrievedAt&&<small>Search retrieved: {result.retrievedAt}</small>}<div className="austin-search-results">{result.leads.map(l=><article key={l.url}><h5><a href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a></h5><p>{l.snippet.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*/g,'')}</p></article>)}</div></>}</div></div>}
 {relocationPicker}
 <p>Check the timing, cost and transportation together. Your progress is temporary unless you choose to continue in your private workspace or download it; the plan does not send a referral or promise that a service is available.</p><Link href="/planning?view=connections">Review authorized connection and coordination options</Link> · <a href="tel:211">Call 2-1-1 Texas for navigation</a>
 </section>;
}
