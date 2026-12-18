'use client';
import {useEffect,useMemo,useState} from 'react';
import {directory,isCounty,censusRoot,councilUrl,type Shape} from '../../lib/county-shapes';
import {MAP_METRICS,metricValue,formatMetric} from '../../lib/city-map-context';
import {AUSTIN_DATASET,AUSTIN_RELEASE,type Tract} from '../../lib/austin-community';
import './county.css';
import CommunityWork from './community-work';
import {austinArea,serviceArea,validPath,workParams,pathways} from '../../lib/community-work';
import Peers from './peers';
import Chain from './chain';
import Impact from './impact';
import {barriers} from '../../lib/tract-comparison';

const entries=Object.entries(directory).sort((a,b)=>a[1].localeCompare(b[1]));
const states=Array.from(new Set(Object.values(directory).map(v=>v.slice(0,2)))).sort();
type Context={history:string[];regional:string[];warning:string;methods:string[];hazards?:{summary:string;retrievedAt:string;url:string}[]};
function projection(rows:Shape[]){
 let west=Infinity,east=-Infinity,north=-Infinity,south=Infinity;
 const wrap=rows.some(t=>t.rings.some(r=>r.some(([x])=>x>160)))&&rows.some(t=>t.rings.some(r=>r.some(([x])=>x< -160)));
 const lon=(x:number)=>wrap&&x<0?x+360:x;
 for(const t of rows)for(const r of t.rings)for(const [x,y] of r){
  west=Math.min(west,lon(x));east=Math.max(east,lon(x));north=Math.max(north,y);south=Math.min(south,y);
 }
 const k=Math.cos((north+south)*Math.PI/360),w=k*(east-west),h=north-south,scale=980/Math.max(w,h,0.00001);
 const path=(t:Shape)=>t.rings.map(r=>'M'+r.map(([x,y])=>[(500+scale*((lon(x)-west)*k-w/2)).toFixed(2),(500+scale*(north-y-h/2)).toFixed(2)].join(',')).join('L')+'Z').join('');
 return path;
}
async function read(url:string,signal?:AbortSignal){
 const res=await fetch(url,{signal});
 if(!res.ok)throw Error('Source unavailable');
 return res.json();
}
export default function County(){
 const [id,setId]=useState('');
 const [city,setCity]=useState(''),[goal,setGoal]=useState('shift');
 const [invalid,warn]=useState(false),[region,pickRegion]=useState('');
 useEffect(()=>{
  const q=new URLSearchParams(location.search),f=q.get('fips')??'48453',c=q.get('city')||'';
  if(!isCounty(f)){setGoal(validPath(q.get('goal')||'')?.id||'shift');warn(true);return}
  setId(f);setCity(serviceArea(f,c));setGoal(validPath(q.get('goal')||'')?.id||'shift');
 },[]);
 function change(f:string,c='',g=goal){
  if(!isCounty(f))return;
  const area=serviceArea(f,c);
  history.replaceState(history.state,'','?'+workParams(f,area,g));
  setId(f);setCity(area);setGoal(g);warn(false);
 }
 if(invalid)return <main className="county-view"><h1>Choose a county or equivalent</h1><p>Choose a local service area or start with a city example.</p><div className="county-controls"><button onClick={()=>change('48453','austin')}>Austin · Travis County</button><button onClick={()=>change('48029','sa')}>San Antonio · Bexar County</button></div>
 <label>State or territory<select value={region} onChange={e=>pickRegion(e.target.value)}><option value="">Choose a state or territory</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>County or equivalent<select disabled={!region} value="" onChange={e=>change(e.target.value)}><option value="">Select an area</option>{entries.filter(([,n])=>n.startsWith(region)).map(([f,n])=><option key={f} value={f}>{n}</option>)}</select></label></main>;
 if(!id)return <main>Loading county directory…</main>;
 const state=directory[id].slice(0,2);
 return <main className="county-view">
  <nav id="place"><a href="/">Home</a> <a href="/city">City examples</a> <a href={'/guide?'+workParams(id,city,goal)}>User guide</a> <a lang="es" href={'/guide?lang=es&'+workParams(id,city,goal)}>Español</a></nav>
  <h1>{directory[id].slice(5)} · {state}</h1>
  <p>Choose a tract or follow a referral. The 2020 Census lists {entries.length.toLocaleString('en-US')} counties and equivalents. Local measures vary.</p>
  <nav><a href="#map-data">Tract map</a> <a href="#coordinate">Coordinate work</a> <a href="#tools">Platform manual</a> <a href="#peers">Compare cities</a> <a href="#chain">Stakeholder perspectives</a> <a href="#impact">Measure impact</a></nav>
  <div className="county-controls">
   <label>State or territory<select value={state} onChange={e=>change(entries.find(([,n])=>n.startsWith(e.target.value))![0])}>{states.map(s=><option key={s}>{s}</option>)}</select></label>
   <label>County or equivalent<select value={id} onChange={e=>change(e.target.value)}>{entries.filter(([,n])=>n.startsWith(state)).map(([f,n])=><option key={f} value={f}>{n.slice(5)} · {f}</option>)}</select></label>
  </div>
  {(austinArea(id)||id==='48029')&&<label>Service area<select value={city} onChange={e=>change(id,e.target.value)}><option value="">County only</option>{austinArea(id)?<option value="austin">Austin pilot · check City limits</option>:<option value="sa">San Antonio · check City limits</option>}</select></label>}
  <Workspace key={id+city} id={id} city={city} goal={goal} onPath={g=>change(id,city,g)}/>
 </main>
}
function Workspace({id,city,goal,onPath}:{id:string;city:string;goal:string;onPath:(g:string)=>void}){
 const local=['48453','48209','48491'].includes(id);
 const [rows,setRows]=useState<Shape[]>([]),[failed,fail]=useState(false),[tracts,setTracts]=useState<Tract[]|null>(null);
 const [selected,select]=useState(''),[metric,setMetric]=useState('people');
 const [cities,setCities]=useState('');
 const [stats,setStats]=useState<Record<string,(number|null)[]>>({}),[peer,compare]=useState('');
 const [context,setContext]=useState<Context>(),[districts,setDistricts]=useState<Shape[]>([]),[show,toggle]=useState(false);
 const [phase,setPhase]=useState(''),[district,setDistrict]=useState('');
 const url='/api/county?fips='+id;
 useEffect(()=>{
  const controller=new AbortController(),signal=controller.signal;
  read(url,signal).then(d=>{if(d.id!==id||!d.rows.length)throw Error();setRows(d.rows);setStats(d.estimates);
   if(Object.keys(d.estimates).length)setMetric('acs0');
   const requested=new URLSearchParams(location.search).get('tract');
   const first=d.rows.find((t:Shape)=>t.id===requested)?.id??d.rows[0].id;
   select(first);compare(d.rows.find((t:Shape)=>t.id!==first)?.id??'')}).catch(()=>{if(!signal.aborted)fail(true)});
  if(local)read('/api/community/austin',signal).then(d=>setTracts(d.tracts.filter((t:Tract)=>t.geoid.startsWith(id)))).catch(()=>{if(!signal.aborted)setTracts([])});
  return ()=>controller.abort();
 },[id,local,url]);
 async function connect(){
  setPhase('Loading');setContext(undefined);setDistricts([]);toggle(false);
  await Promise.all([read(url+'&layer=context').then(d=>{if(d.id===id)setContext(d)}).catch(()=>{}),
   id==='48453'&&read(url+'&layer=council').then(d=>{if(d.id===id){setDistricts(d.rows);toggle(true)}}).catch(()=>{})]);
  setPhase('Checked');
 }
 useEffect(()=>{
  const anchor=location.hash.slice(1);
  if((rows.length&&['chain','peers','impact','map-data'].includes(anchor))||(!rows.length&&['coordinate','tools','sources'].includes(anchor)))document.getElementById(anchor)?.scrollIntoView();
 },[rows]);
 const path=useMemo(()=>projection(rows),[rows]);
 const outlines=useMemo(()=>rows.map(path),[rows,path]);
 const council=useMemo(()=>districts.map(path),[districts,path]);
 const index=new Map(tracts?.map(t=>[t.geoid,t]));
 const current=rows.find(t=>t.id===selected),measure=MAP_METRICS.find(m=>m.id===metric);
 const item=metric.startsWith('acs')?Number(metric.slice(3)):-1;
 const other=rows.find(t=>t.id===peer&&peer!==selected);
 const rank=(t:Shape)=>stats[t.id]?.[12]??null;
 const value=(t:Shape)=>metric==='svi'?rank(t):item>=0?stats[t.id]?.[2*item]??null:metric==='people'?t.people:metric==='housing'?t.housing:metricValue(index.get(t.id),metric);
 const values=rows.map(value).filter((v):v is number=>v!==null);
 const low=Math.min(...values),high=Math.max(...values);
 const color=(n:number|null)=>n===null?'#d7dfe5':'hsl(179 65% '+(80-57*(n-low)/(high-low||1))+'%)';
 const unit=metric==='svi'?'national rank (0–1)':item>=0?'%':measure?.unit??(metric==='people'?'people':'housing units');
 const label=metric==='svi'?'Social vulnerability · 2022':item>=0?barriers[item][0]:measure?.name??(metric==='people'?'2020 population':'2020 housing units');
 const display=(t:Shape)=>{
  if(metric==='svi')return rank(t)===null?'Not reported':rank(t)!.toFixed(4)+' national rank';
  const margin=stats[t.id]?.[item*2+1];
  return formatMetric(value(t),unit)+(item>=0&&value(t)!==null?' · '+(margin==null?'margin unavailable':'± '+margin+' percentage points'):'');
 };
 function choose(next:string){if(next===peer)compare(selected);select(next)}
 return <>
 <CommunityWork id={id} city={city} path={validPath(goal)||pathways[0]} onPath={onPath} connect={connect} phase={phase}/>
 <p id="map-data" role="status">{failed?'Tract geometry unavailable. Retry or check the Census source.':!rows.length?'Loading Census geography…':rows.length+' census tracts · '+values.length+' with a reported value.'} {local&&(tracts===null?'Checking City coverage…':!tracts.length?'City measures unavailable.':tracts.length+' Austin LEMI records in this county.')}</p>
 <div className="county-grid">
 <section>
 <label>Map measure<select value={metric} onChange={e=>setMetric(e.target.value)}>{Object.keys(stats).length>0&&<option value="svi">Social vulnerability · 2022 national rank</option>}{Object.keys(stats).length>0&&barriers.map(([name],i)=><option key={i} value={'acs'+i}>ACS · {name}</option>)}<option value="people">2020 population</option><option value="housing">2020 housing units</option>{local&&MAP_METRICS.map(m=><option key={m.id} value={m.id}>Austin · {m.name}</option>)}</select></label>
 {current&&<svg viewBox="0 0 1000 1000" role="img" aria-label={label+' by tract. Use the tract selector to inspect each value.'}>
 {rows.map((t,i)=><path key={t.id} d={outlines[i]} fillRule="evenodd" fill={color(value(t))} stroke="#fff" strokeWidth="1.3" onClick={()=>choose(t.id)}><title>{t.id+' · '+formatMetric(value(t),unit)}</title></path>)}
 {show&&districts.map((d,i)=>(!district||district===d.id)&&<path key={d.id} d={council[i]} pointerEvents="none" stroke="#6b21a8" fill="none" strokeWidth="3"/>)}
 {other&&<path d={outlines[rows.indexOf(other)]} fill="none" stroke="#aa4205" strokeWidth="5" pointerEvents="none"/>}
 <path d={outlines[rows.indexOf(current)]} fill="none" stroke="#122b40" strokeWidth="6" pointerEvents="none"/>
 </svg>}
 <p>{values.length>0&&<>Light to dark teal · {formatMetric(low,unit)} to {formatMetric(high,unit)}. </>}Gray indicates missing data. Outlines are simplified.</p>
 </section>
 <section>
 <label>Census tract<select value={selected} onChange={e=>choose(e.target.value)}>{rows.map(t=><option key={t.id} value={t.id}>{t.id} · {metric==='svi'?display(t):formatMetric(value(t),unit)}</option>)}</select></label>
 {current&&<div aria-live="polite"><h2>{label}</h2><strong>{display(current)}</strong>
 <label>Comparison tract · orange outline<select value={peer} onChange={e=>compare(e.target.value)}><option value="">Choose another tract</option>{rows.filter(t=>t.id!==selected).map(t=><option key={t.id} value={t.id}>{t.id} · {metric==='svi'?display(t):formatMetric(value(t),unit)}</option>)}</select></label>
 {other&&<p>{other.id} · {display(other)}</p>}
 {item>=0&&<p>2018–2022 ACS estimates with published margins of error. Differences may reflect sampling uncertainty. Ask residents before acting.</p>}
 <p><b>CDC/ATSDR social vulnerability</b> · {rank(current)===null?'Not reported':(rank(current)!*100).toFixed(1)+' national percentile (2022)'}. Higher values indicate greater relative vulnerability to disruptions. This is an area measure, never an individual risk or eligibility score.</p>
 <p>{measure?.definition}</p><p>2020 Census · {formatMetric(current.people,'people')} and {formatMetric(current.housing,'housing units')}</p>
 {local&&(index.has(selected)?<a href={'/austin#lemi='+selected}>Open this tract in Austin →</a>:<p>No matched City estimate loaded for this tract.</p>)}</div>}
 <h2 id="sources">Compare public sources</h2>
 <p>Check Thriving Communities for county estimates and regional plans, HazardAware for historical county evidence, Better Science Lab for methods{id==='48453'?' and Civic Signal for Austin council districts':''}. Only public place codes or catalog requests leave Panorama.</p>
 <button disabled={phase==='Loading'} onClick={connect}>{phase==='Loading'?'Checking…':phase?'Refresh connections':'Connect sources'}</button>
 {phase==='Checked'&&id==='48453'&&<div role="status">{districts.length?<><label><input type="checkbox" checked={show} onChange={e=>toggle(e.target.checked)}/> Civic Signal · 10 Austin districts in purple</label>
 <select aria-label="Austin council district" value={district} onChange={e=>setDistrict(e.target.value)}><option value="">All districts</option>{districts.map(d=><option key={d.id} value={d.id}>District {d.id}</option>)}</select>
 <p>City districts can cross county and tract lines. Confirm jurisdiction separately. <a href={councilUrl}>Source geometry</a></p></>:'Civic Signal district outlines unavailable.'}</div>}
 </section></div>
 {phase==='Checked'&&<section id="source-results" aria-live="polite"><h2>HazardAware · county history</h2>
 <p>Historical or modeled FEMA context only. Check current warnings with local officials.</p>
 {context?.hazards?.length?context.hazards.map((h,i)=><p key={i}>{h.summary} <a href={h.url} rel="noreferrer">Source</a> · retrieved {h.retrievedAt}</p>):<p>County hazard history unavailable. Current safety is unknown.</p>}
 <h2>Thriving Communities · county context</h2>
 {context?.history.length?context.history.map(s=><p key={s}>{s}</p>):<p>County estimates unavailable.</p>}
 <p>{context?.regional.length?context.regional.join(' '):context?.warning??'Regional information unavailable.'}</p>
 <h2><a href="https://www.bettersciencelab.com/">Better Science Lab · RPLICE</a></h2>
 <p>{context?.methods.length?'Reported framework catalog · '+context.methods.join(', '):'Framework catalog unavailable. No research method has been validated for this selection.'}</p></section>}
 <Peers onPair={setCities} stateCode={directory[id].slice(0,2)} initialPlace={city==='sa'?'4865000':city==='austin'||id==='48453'?'4805000':''}/>
 <div id="chain-start">{current?<Chain key={selected+goal} tract={selected} condition={label+' · '+display(current)} cities={cities} suggestion={item>=0?barriers[item][1]+'.':'Ask residents to select a convenient time, channel or location.'}/>:<p id="chain">Select a county with available tracts to explore handoffs.</p>}</div>
 <section id="impact"><h2>Test a service change</h2>
 <p>Use {label.toLowerCase()} as context. Ask residents in tract {selected||'areas under review'} which barrier delays service.  {item>=0?barriers[item][1]:'Offer a warm handoff'} if residents confirm the need. Compare with the current referral process over the same period.</p>
 <p>Track completed connections within 30 days per eligible referral, missing follow-ups and staff minutes per completion. Compare changes against a similar area, review differences with residents and report costs per additional completion. Area estimates alone cannot establish impact.</p>
 {current&&<Impact key={selected+peer+metric} area={selected} other={peer}/>}
 <p><a href="https://www.atsdr.cdc.gov/place-health/php/svi/svi-data-documentation-download.html">CDC/ATSDR · 2022 U.S. tract file</a> · Estimates appear for matching tract IDs. Connecticut planning regions and territories require separate geography.</p>
 <a href={censusRoot}>Census TIGERweb · 2020</a>{local&&<> · <a href={AUSTIN_DATASET}>Austin LEMI · {AUSTIN_RELEASE}</a></>}</section>
 </>
}
