'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {AUSTIN_DATASET,AUSTIN_RELEASE,type Tract} from '../lib/austin-community';
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:1}),money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const show=(value:number|null,format:(value:number)=>string)=>value===null?'Not published':format(value);
/** Working Austin example on the home page. The same City data and links the full Austin page uses; nothing is made up. */
export default function AustinDemo(){
 const root=useRef<HTMLElement>(null);
 const [tracts,setTracts]=useState<Tract[]>([]),[chosen,setChosen]=useState(''),[state,setState]=useState<'waiting'|'loading'|'ready'|'failed'>('waiting');
 async function load(){
  setState('loading');
  try{const response=await fetch('/api/community/austin');const data=await response.json();
   if(!response.ok||data.status!=='SOURCE_RETURNED'||!Array.isArray(data.tracts)||!data.tracts.length)throw Error();
   setTracts(data.tracts);setChosen(current=>current||data.tracts[0].geoid);setState('ready');
  }catch{setState('failed');}
 }
 // Wait until someone scrolls here, so the home page never spends time on it otherwise.
 useEffect(()=>{const node=root.current;if(!node)return;
  const watch=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){watch.disconnect();void load();}},{rootMargin:'200px'});
  watch.observe(node);return()=>watch.disconnect();
 },[]);
 const tract=tracts.find(item=>item.geoid===chosen)??null;
 return <section ref={root} id="austin-demo" className="austin-demo" aria-labelledby="austin-demo-title">
  <div><p className="austin-demo-tag">Live demo</p><h2 id="austin-demo-title">See it work in Austin, Texas</h2>
   <p>Pick an area to see what the City’s own data says about it. Then find support, or see what residents are reporting to 3-1-1.</p>
   <nav aria-label="Austin demo"><Link prefetch={false} href="/austin#austin-choices">Find Austin support</Link><Link prefetch={false} href="/city">Open the city dashboard</Link><Link prefetch={false} href="/austin">Full Austin page</Link><Link prefetch={false} href="/county?fips=48453&city=austin#coordinate">Coordinate local work</Link></nav>
   <p><small>Independent demonstration. Not a City of Austin service or partnership.</small></p></div>
  <div className="austin-demo-card">
   {state==='ready'?<><label htmlFor="austin-demo-tract">Austin area (census tract)</label>
    <select id="austin-demo-tract" value={chosen} onChange={event=>setChosen(event.target.value)}>{tracts.map(item=><option key={item.geoid} value={item.geoid}>{item.name}</option>)}</select>
    {tract&&<dl aria-live="polite">{([['People',show(tract.population,value=>number.format(Math.round(value)))],['Median household income',show(tract.income,money.format)],['Living with a disability',show(tract.disability,value=>number.format(value)+'%')],['Eviction filing rate',show(tract.eviction,value=>number.format(value)+'%')]]).map(([term,value])=><div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>}
    <p><small>City estimates, release {AUSTIN_RELEASE}. They describe an area, not a person. <a href={AUSTIN_DATASET} target="_blank" rel="noopener noreferrer">See the City’s data</a></small></p></>
   :state==='failed'?<div role="status"><p>The City’s data did not load. The Austin tools still work.</p><button type="button" onClick={()=>void load()}>Try again</button></div>
   :<p role="status">Loading City of Austin data…</p>}
  </div>
 </section>;
}
