'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
type Summary={total:number;closed:number;since:string;until:string;sourceLatestRecordAt:string|null};
export default function CivicBrief(){
 const [data,setData]=useState<Summary|null>(null),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{let current=true;fetch('/api/city/austin?summary=1',{cache:'default'}).then(async r=>{
   if(!r.ok)throw Error();const d=await r.json();if(typeof d.total!=='number'||typeof d.closed!=='number')throw Error();
   if(current)setData(d);
 }).catch(()=>{if(current)setUnavailable(true);});return()=>{current=false;};},[]);
 return <aside className="civic-brief" aria-label="Civic Signal public 311 data"><Link href="/city?community=austin#city-requests">Civic Signal · Austin 311</Link>
   {data?<span> <strong>{data.total.toLocaleString('en-US')} created</strong> · {data.closed.toLocaleString('en-US')} currently marked Closed. {data.since.slice(0,10)} through {new Date(Date.parse(data.until.slice(0,10)+'T00:00:00Z')-86400000).toISOString().slice(0,10)}. Latest source update {data.sourceLatestRecordAt?.replace('T',' ').slice(0,19)??'unavailable'} (Austin time).</span>:<span> {unavailable?'The City’s counts are unavailable.':'Reading the City’s last 30 complete days…'}</span>}
 </aside>;
}
