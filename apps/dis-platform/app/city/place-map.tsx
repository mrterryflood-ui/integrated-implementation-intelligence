'use client';
import {useEffect,useMemo,useState} from 'react';
import {LEMI_WEB_MAP,type TractBoundary} from '../../lib/austin-tract-map';
type Score={geoid:string;name:string;composite:number|null};
const colors=['#d9e7ec','#a7cad3','#6aa5b6','#397a91','#20566e'];
export default function PlaceMap({records,onSelect,selected}:{records:Score[];selected:string;onSelect:(geoid:string)=>void}){
  const [shapes,setShapes]=useState<TractBoundary[]>([]),[note,setNote]=useState('Loading public tract boundaries…');
  useEffect(()=>{let here=true;fetch('/api/city/austin/tracts').then(async r=>{if(!r.ok)throw Error(); const body=await r.json();if(here){setShapes(body.tracts);setNote('');}}).catch(()=>{if(here)setNote('Boundaries are unavailable. You can still select a tract or open the City’s map.');});return()=>{here=false;};},[]);
  const lookup=useMemo(()=>new Map(records.map(r=>[r.geoid,r])),[records]);
  const map=useMemo(()=>{
    if(!shapes.length)return null;
    const lonScale=Math.cos(30.3*Math.PI/180);
    let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
    const paths=shapes.map(t=>({id:t.geoid,d:t.paths.map(ring=>ring.map(([lon,lat],i)=>{
      const x=lon*lonScale*1000,y=-lat*1000;
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
      return (i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
    }).join('')+'Z').join('')}));
    return {paths,viewBox:[xmin-2,ymin-2,xmax-xmin+4,ymax-ymin+4].join(' ')};
  },[shapes]);
  const chosen=lookup.get(selected);
  return <section className="panel city-map" aria-labelledby="map-title"><h2 id="map-title">Explore Austin by census tract</h2>
    <label htmlFor="city-tract-choice">Choose a tract</label> <select id="city-tract-choice" value={selected} onChange={e=>onSelect(e.target.value)}><option value="">All published tracts</option>
      {[...records].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map(t=><option key={t.geoid} value={t.geoid}>{t.name}</option>)}</select>
    {note&&<p role="status">{note}</p>}
    {map&&<svg viewBox={map.viewBox} role="img" aria-label="Austin census tract boundaries colored by the City's published economic mobility index. The tract selector provides the same selection.">
      {map.paths.map(item=>{const t=lookup.get(item.id),score=t?.composite;return <path key={item.id} d={item.d} onClick={()=>onSelect(item.id)} fillRule="evenodd" stroke={selected===item.id?'#b2461c':'#fff'} strokeWidth={selected===item.id?2:0.55} fill={score==null?'#dedbd5':colors[Math.min(4,Math.max(0,Math.floor(score/20)))]}><title>{t?.name??item.id} · {score==null?'No published score':score.toFixed(1)+' / 100'}</title></path>;})}
    </svg>}
    <p aria-live="polite">{chosen?<><strong>{chosen.name}</strong> · {chosen.composite==null?'No published score':chosen.composite.toFixed(1)+' / 100 on the published index'} · GEOID {chosen.geoid}</>:'Select a tract to take its public context into your dashboard.'}</p>
    <small>Light to dark shows increasing published index value. Gray means a score is unavailable. Boundaries and tract scores are matched by the same 11-digit Census identifier. <a href={LEMI_WEB_MAP} rel="noreferrer">City of Austin ArcGIS source map</a>.</small>
  </section>;
}
