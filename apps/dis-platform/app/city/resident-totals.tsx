'use client';
import {useEffect,useState} from 'react';
import type {ProgressTotals} from '../../lib/progress-totals';
const LABEL:Record<string,string>={'need.warm':'Warming or cooling center','need.food':'Food','need.clothes':'Clothing or a blanket','need.wash':'Shower or laundry','need.phone':'Phone charging or contact','need.health':'Medicine or a clinic','need.id':'ID or papers','need.ride':'A ride','result.yes':'Got help','result.partly':'Got some of it','result.waiting':'Still waiting','result.no':'Did not get help','barrier.full':'It was full','barrier.noanswer':'No one answered','barrier.ride':'Could not get there','barrier.papers':'Did not have the papers','barrier.rules':'Did not qualify','barrier.language':'Language or access','barrier.unsafe':'Did not feel safe'};
const TITLES:Record<string,string>={needs:'What people needed',result:'Whether they got help',barrier:'What got in the way'};
/** What people chose to share from the Austin safety plan. Small totals are withheld by the server. */
export default function ResidentTotals(){
 const [data,setData]=useState<ProgressTotals|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/progress').then(async response=>{const body=await response.json();if(!response.ok||!body.groups)throw Error();if(live)setData(body);}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[]);
 const groups=data?Object.keys(TITLES).map(key=>({key,rows:(data.groups[key]??[]).filter(row=>row.about!==null).sort((a,b)=>b.about!-a.about!)})).filter(group=>group.rows.length):[];
 return <section className="panel city-trends" aria-labelledby="resident-totals-title" style={{marginTop:14}}><h2 id="resident-totals-title" style={{marginTop:0}}>Did people get help?</h2>
  {failed?<p role="status">These totals did not load.</p>:!data?<p role="status">Loading totals…</p>:groups.length?<div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))'}}>{groups.map(({key,rows})=><div key={key}><h3>{TITLES[key]}</h3><ul>{rows.map(row=><li key={row.id}><span>{LABEL[row.id]}</span><span>{row.about}+</span></li>)}</ul></div>)}</div>:<p>Not enough people have shared yet. A number appears here once the same answer has been chosen at least 10 times.</p>}
  <p className="muted">Shared by choice from the Austin safety plan over the last 90 days, without names. One person can answer more than once. Numbers are rounded down, smaller ones are hidden, and they do not represent everyone in Austin.</p></section>;
}
