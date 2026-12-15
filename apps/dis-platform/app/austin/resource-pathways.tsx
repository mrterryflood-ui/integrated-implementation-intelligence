'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {AUSTIN_RESOURCE_PATHWAYS,isAustinPriority,type AustinPriority,type AustinLead} from '../../lib/austin-resource-pathways';
type SearchResult={state:string;leads:AustinLead[];retrievedAt:string|null;limitations:string[]};
export default function AustinResourcePathways({priorities}:{priorities:readonly string[]}){
 const selected=priorities.filter(isAustinPriority);
 const [topic,setTopic]=useState<AustinPriority|null>(null),[result,setResult]=useState<SearchResult|null>(null),[busy,setBusy]=useState(false),[consent,setConsent]=useState(false);
 const [progress,setProgress]=useState<Record<string,string>>({});
 const epoch=useRef(0),controller=useRef<AbortController|null>(null);
 const active=topic&&selected.includes(topic)?topic:null;
 const signature=selected.join('|');
 useEffect(()=>{epoch.current++;controller.current?.abort();setConsent(false);setResult(null);setBusy(false);},[signature,topic]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function search(){
  if(!active||!consent||busy)return;
  controller.current?.abort();const current=new AbortController();controller.current=current;const token=++epoch.current;setResult(null);setBusy(true);
  try{const res=await fetch('/api/community/austin/resources',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({priority:active,externalConsent:true}),signal:current.signal});const data=await res.json();
   if(token===epoch.current&&res.ok&&typeof data.state==='string'&&Array.isArray(data.leads))setResult(data);
   else if(token===epoch.current)setResult({state:'PROVIDER_UNAVAILABLE',leads:[],retrievedAt:null,limitations:[]});
  }catch{if(token===epoch.current)setResult({state:'PROVIDER_UNAVAILABLE',leads:[],retrievedAt:null,limitations:[]});}
  finally{if(token===epoch.current)setBusy(false);}
 }
 return <section className="journey-card" aria-labelledby="austin-resource-plan"><h3 id="austin-resource-plan">Your resource and follow-through plan</h3><p>Start with the priorities you chose. Review official pathways now, then decide which ones fit together. No account or AI is required for these links.</p>
 {selected.length===0?<p>Choose one or more priorities above to build your plan.</p>:<div>{selected.map(p=><article className="journey-card" key={p}><h4>{p}</h4><ul>{AUSTIN_RESOURCE_PATHWAYS[p].links.map(([label,href])=><li key={href}>{href.startsWith('/')?<Link href={href}>{label}</Link>:<a href={href} target="_blank" rel="noopener noreferrer">{label} (opens in new tab)</a>}</li>)}</ul><p>{AUSTIN_RESOURCE_PATHWAYS[p].next}</p><label htmlFor={'austin-progress-'+Object.keys(AUSTIN_RESOURCE_PATHWAYS).indexOf(p)}>My follow-through for {p}</label><select id={'austin-progress-'+Object.keys(AUSTIN_RESOURCE_PATHWAYS).indexOf(p)} value={progress[p]||'exploring'} onChange={e=>setProgress(prev=>({...prev,[p]:e.target.value}))}><option value="exploring">Exploring options</option><option value="contact">I plan to contact a source</option><option value="waiting">I am waiting for a response</option><option value="barrier">I encountered a barrier</option><option value="self-confirmed">I report my need was addressed</option></select></article>)}</div>}
 {selected.length>0&&<><h4>Find additional public sources with TinySearch</h4><label htmlFor="austin-live-topic">Choose one generic search topic</label><select id="austin-live-topic" value={active||''} onChange={e=>{setTopic(isAustinPriority(e.target.value)?e.target.value:null);setConsent(false);setResult(null);}}><option value="">Choose topic</option>{selected.map(p=><option key={p}>{p}</option>)}</select>
 <p>Only a predefined Austin topic is sent to TinyFish, not your role, tract, address, or personal story. Results are links to inspect, not confirmed availability.</p>
 <label><input type="checkbox" disabled={!active} checked={consent&&!!active} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){epoch.current++;controller.current?.abort();setBusy(false);setResult(null);}}}/> I choose to search public sources for this topic.</label><button className="journey-button" type="button" disabled={!consent||!active||busy} onClick={search}>{busy?'Searching…':'Search public resources'}</button>
 <div aria-live="polite">{result&&<><p>{result.state==='SOURCE_LEADS'?'Additional source leads returned.':result.state==='NO_ADMITTED_LEADS'?'No results passed the source screen.':result.state==='NOT_CONFIGURED'?'Live search is not configured; use the official resources above.':result.state==='CREDENTIAL_REJECTED'?'Live search credentials were rejected; use official resources above.':result.state==='ALLOWANCE_UNAVAILABLE'?'Live search allowance is unavailable; use official resources above.':'Live search could not be confirmed; use official resources above.'}</p>{result.retrievedAt&&<small>Search retrieved: {result.retrievedAt}</small>}{result.leads.map(l=><article key={l.url}><h5><a href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a></h5><p>{l.snippet}</p></article>)}</>}</div></>}
 <p>Coordinate timing, transportation, childcare, cost and accessibility across your chosen resources. These follow-through choices stay on this page; they are self-reported and do not send a referral or establish delivery.</p><Link href="/planning?view=connections">Review authorized connection and coordination options</Link> · <a href="tel:211">Call 2-1-1 Texas for navigation</a>
 </section>;
}
