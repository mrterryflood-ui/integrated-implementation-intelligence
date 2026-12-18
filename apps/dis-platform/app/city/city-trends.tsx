'use client';
import {useEffect,useState} from 'react';
import type {CityTrend,TrendRow} from '../../lib/city-pulse';
const count=(value:number)=>value.toLocaleString('en-US');
const dayBefore=(stamp:string)=>new Date(Date.parse(stamp.slice(0,10)+'T00:00:00Z')-86400000).toISOString().slice(0,10);
const line=(row:TrendRow)=>row.key+': '+count(row.before)+' → '+count(row.now)+' ('+(row.change>0?'+':'−')+count(Math.abs(row.change))+')';
/** What changed this month, and a brief the reader chooses to take. Nothing is sent to anyone. */
export default function CityTrends(){
 const [data,setData]=useState<CityTrend|null>(null),[failed,setFailed]=useState(false),[said,setSaid]=useState('');
 useEffect(()=>{let live=true;fetch('/api/city/austin?trend=1').then(async response=>{const body=await response.json();if(!response.ok||!Array.isArray(body.up)||!Array.isArray(body.down)||typeof body.now!=='number')throw Error();if(live)setData(body);}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[]);
 const brief=data?['Austin 3-1-1: what changed',data.middle.slice(0,10)+' to '+dayBefore(data.until)+', compared with the 30 days before','All requests: '+count(data.before)+' → '+count(data.now),'','Reported more:',...data.up.map(line),'','Reported less:',...data.down.map(line),'','Counts show what people reported, not why, or every condition that exists.','Source: '+data.source].join('\n'):'';
 const list=(title:string,rows:TrendRow[])=><div><h3>{title}</h3>{rows.length?<ul>{rows.map(row=><li key={row.key}><span>{row.key}</span><span>{count(row.before)} → {count(row.now)}</span></li>)}</ul>:<p>No clear change.</p>}</div>;
 return <section className="panel city-trends" aria-labelledby="city-trends-title" style={{marginTop:14}}><h2 id="city-trends-title" style={{marginTop:0}}>What changed this month</h2>
  {failed?<p role="status">The City’s data did not load, so no comparison is shown.</p>:!data?<p role="status">Comparing two months of City data…</p>:<>
   <p>The last 30 days beside the 30 before. All requests went from {count(data.before)} to {count(data.now)}.</p>
   <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))'}}>{list('Reported more',data.up)}{list('Reported less',data.down)}</div>
   <p className="muted">These are reports, not causes. Seasons, outreach and language access also change the numbers.</p>
   <p><button type="button" onClick={()=>navigator.clipboard.writeText(brief).then(()=>setSaid('Brief copied. You decide who sees it.'),()=>setSaid('Could not copy. Print this page instead.'))}>Copy my monthly brief</button> <button type="button" onClick={()=>window.print()}>Print</button></p><p role="status">{said}</p></>}
 </section>;
}
