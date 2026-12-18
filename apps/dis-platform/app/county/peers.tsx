import {useState,useEffect} from 'react';
import type {Place} from '../../lib/place-peers';
type Summary=[string,string,string,number,number];
const name=(p:Place|Summary)=>p[2]+', '+p[1]+' · '+p[3].toLocaleString('en-US')+(p[4]?'':' · other place');
function measure(p:Place,index:number){
 const v=p[index+5];
 return Array.isArray(v)?v[0]+'% ('+v[1]+'–'+v[2]+')':'Not reported';
}
const indicators=['Uninsured adults 18–64','Diagnosed diabetes among adults','Colorectal screening among adults 45–75','Transportation barriers','Food insecurity','Housing insecurity','Utility shutoff threat'];
export default function Peers({onPair,stateCode,initialPlace}:{onPair:(s:string)=>void;stateCode:string;initialPlace:string}){
 const [places,list]=useState<Summary[]>([]),[state,region]=useState(stateCode),[id,pick]=useState(initialPlace),[include,expand]=useState(false);
 const [pair,load]=useState<{origin:Place;options:Place[]}>(),[index,select]=useState(0),[error,fail]=useState(false);
 useEffect(()=>{fetch('/api/peers?list=1').then(r=>r.json()).then(d=>{if(Array.isArray(d))list(d.sort((a,b)=>a[2].localeCompare(b[2]))) }).catch(()=>list([]))},[]);
 useEffect(()=>{
  let active=true;fail(false);load(undefined);select(0);
  if(!id)return;
  fetch('/api/peers?id='+id+'&includePlaces='+Number(include)).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(active)load(data)}).catch(()=>{if(active)fail(true)});
  return ()=>{active=false};
 },[id,include]);
 const a=pair?.origin,b=pair?.options[index];
 useEffect(()=>{onPair(a&&b?name(a)+' and '+name(b):'')},[a,b,onPair]);
 return <section id="peers">
 <h2>Compare cities nationwide</h2>
 <p>This comparison uses place boundaries independently of the county map. Up to 15 peers are ordered by the smallest 2020 population difference within ±25%. Check governance, service area, demographics and resources before adapting a program.</p>
 {places.length>0?<div className="county-controls">
 <label>Comparison state<select value={state} onChange={e=>{region(e.target.value);pick(places.find(p=>p[1]===e.target.value)?.[0]||'')}}>{!places.some(p=>p[1]===state)&&<option value={state}>{state} · no places reported</option>}{Array.from(new Set(places.map(p=>p[1]))).sort().map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Home city or place<select value={id} onChange={e=>pick(e.target.value)}>{!id&&<option value="">Choose a place in {state}</option>}{places.filter(p=>p[1]===state).map(p=><option key={p[0]} value={p[0]}>{name(p)}</option>)}</select></label>
 </div>:<p>National directory pending or unavailable.</p>}
 <label><input type="checkbox" checked={include} onChange={e=>expand(e.target.checked)}/> Include other Census places alongside incorporated peers</label>
 {pair&&a&&b?<><label>Similar population<select value={index} onChange={e=>select(Number(e.target.value))}>{pair.options.map((p,i)=><option key={p[0]} value={i}>{name(p)}</option>)}</select></label>
 <table><caption>Age-adjusted estimates and 95% intervals · CDC PLACES 2025</caption><thead><tr><th scope="col">Measure</th><th scope="col">{a[2]}, {a[1]}</th><th scope="col">{b[2]}, {b[1]}</th></tr></thead>
 <tbody>{indicators.map((label,i)=><tr key={label}><th scope="row">{label}</th><td>{measure(a,i)}</td><td>{measure(b,i)}</td></tr>)}</tbody></table>
 <p>Ask {b[2]} how referrals are accepted and followed up. Confirm its actual practices before testing a change in {a[2]}. These estimates do not identify a peer’s interventions or establish effectiveness.</p></>:<p role="status">{!id?'Choose a city to compare.':error?'Peer data unavailable.':pair?'No comparable place in this population band.':'Loading peer data…'}</p>}
 <p><a href="https://data.cdc.gov/d/vgc8-iyc4">CDC PLACES</a> uses 2022 survey data for colorectal screening and 2023 for the other measures here. <a href="https://www.cdc.gov/places/faqs/index.html">Use modeled estimates for planning</a>. Avoid health rankings or program evaluation from this table.</p>
 </section>
}
