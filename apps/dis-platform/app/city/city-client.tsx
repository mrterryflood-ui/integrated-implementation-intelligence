'use client';
import CityTrends from './city-trends';
import ResidentTotals from './resident-totals';
import Link from 'next/link';
import FrontDoors from '../front-doors';
import PlaceMap from './place-map';
import AtlasMap from './atlas-map';
const emptyMapScores=new Map<string,number|null>();
import {usePanoramaSession} from '../panorama-session';
import CityDecision,{CityPerspectivePicker,type CityLens} from './city-decision';
import CityComparison from './city-comparison';
import {useEffect,useState} from 'react';
import type {Bucket,CityPulse,Facet,WindowDays} from '../../lib/city-pulse';

type Pulse=Partial<CityPulse>&{status:string;message?:string};
import type {Tract} from '../../lib/austin-community';
type Lemi={status:string;tracts?:Tract[];source?:string;release?:string;retrievedAt?:string;limitations?:string[];message?:string};
const fmt=(n:number)=>n.toLocaleString('en-US');
const pct=(c:number,t:number|null|undefined)=>t?(100*c/t).toFixed(1)+'%':'';

function Bars({title,rows,total,note}:{title:string;rows?:Bucket[];total?:number|null;note?:string}){
 if(!rows)return <section className="panel"><h2 style={{marginTop:0}}>{title}</h2><p className="chip bad">This view did not load from the City's data. Nothing is shown in its place.</p></section>;
 const max=Math.max(1,...rows.map(r=>r.count));
 return <section className="panel" aria-label={title}><h2 style={{marginTop:0}}>{title}</h2>{note&&<p className="muted">{note}</p>}
  <div className="bars">{rows.map(r=><div className="bar" key={r.key}><span>{r.key}</span><i style={{width:`${Math.max(2,100*r.count/max)}%`}} aria-hidden="true"/><span>{fmt(r.count)}{total?<span className="muted"> · {pct(r.count,total)}</span>:null}</span></div>)}</div>
 </section>;
}

export default function CityClient({identityEnabled}:{identityEnabled:boolean}){
 const session=usePanoramaSession();
 const austin=session.communityCity==='austin';
 const [lens,setLens]=useState<CityLens>('City operator');
 const [days,setDays]=useState<WindowDays>(30),[pulse,setPulse]=useState<Pulse|null>(null),[lemi,setLemi]=useState<Lemi|null>(null);
 useEffect(()=>{if(!austin)return;let live=true;setPulse(null);fetch('/api/city/austin?days='+days,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(live)setPulse(j)}).catch(()=>{if(live)setPulse({status:'SOURCE_UNAVAILABLE',message:'Could not reach the 3-1-1 data.'})});return()=>{live=false}},[days,austin]);
 useEffect(()=>{if(!austin)return;let live=true;fetch('/api/community/austin',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(live)setLemi(j)}).catch(()=>{if(live)setLemi({status:'SOURCE_UNAVAILABLE',message:'Could not reach the LEMI dataset.'})});return()=>{live=false};},[austin]);
 const f=(k:Facet)=>pulse?.facets?.[k];
 const scored=(lemi?.tracts||[]).filter(t=>t.composite!==null).sort((a,b)=>(a.composite as number)-(b.composite as number));
 const zipRows=f('zip');
 return <main className="rd city-console" id="main-content">
  <header className="city-masthead"><div><span className="city-kicker">Panorama · {austin?'Austin, Texas':'San Antonio, Texas'}</span><h1>City intelligence</h1>{austin&&<a href="/county?fips=48453">Explore Travis County and U.S. tracts →</a>}<p>{austin?'Compare published census-tract conditions, public housing projects and municipal service requests.':'Explore SA Forward priorities, public services and the constituent experience.'}</p></div>
    <label className="city-location">Community<select aria-label="City intelligence community" value={session.communityCity} onChange={e=>session.setCommunityCity(e.target.value==='sa'?'sa':'austin')}><option value="austin">Austin</option><option value="sa">San Antonio</option></select></label></header>
  <nav className="city-nav" aria-label="City intelligence sections"><a href={austin?'/county?city=austin&fips='+(session.publicTract?.geoid.slice(0,5)||'48453')+(session.publicTract?'&tract='+session.publicTract.geoid:'')+'#coordinate':'/county?fips=48029&city=sa#coordinate'}>Coordinate local work</a><a href={austin?'/austin#housing-help':'/shelter'}>Emergency shelter</a>{austin&&<><a href="#map-title">Tract map</a><a href="#city-requests">Citywide 311</a></>}<a href="#compare-cities">Compare Austin and San Antonio</a><a href="#city-perspectives">Choose a perspective</a><Link href="/dashboard">My dashboard</Link></nav>
  <CityPerspectivePicker lens={lens} onChange={setLens}/>
  {austin&&<PlaceMap lens={lens} metricState={!lemi?"loading":lemi.tracts?.length?"ready":"unavailable"} residentView={lens==='Resident'} records={lemi?.tracts??[]} release={lemi?.release} days={days} onDays={setDays} selected={session.publicTract?.geoid??''} onSelect={(id,name)=>session.setPublicTract(id?{geoid:id,name:name??'Census tract '+id}:null)}/>}
  {!austin&&<section className="city-workspace sa-map" aria-labelledby="sa-map-title"><div className="city-workspace-head"><div><span className="city-kicker">San Antonio · public geography</span><h2 id="sa-map-title">Explore San Antonio</h2></div><a href="https://data.sanantonio.gov/" target="_blank" rel="noreferrer">City open data ↗</a></div><div className="city-main-map"><AtlasMap city="sa" residentView={lens==='Resident'} shapes={[]} scores={emptyMapScores} selected="" compare="" tool="primary" onPick={()=>{}} housing={null} street={null}/><p>San Antonio has federal aerial and street basemaps. Tract mobility measures, project locations and geocoded 311 overlays are unavailable in this view. <Link href="/san-antonio">Open the local service guide</Link>.</p></div></section>}
  <CityDecision identityEnabled={identityEnabled} lens={lens}/>
  <div className="panel" id="compare-cities"><CityComparison/></div>
  {austin&&<><section id="city-requests" aria-labelledby="city-requests-title"><span className="city-kicker">Municipal reporting · citywide</span><h2 id="city-requests-title">What residents are telling the city</h2>
  <p>All Austin 311 requests in the selected creation window. ZIP codes and council districts come from the City’s request records. These totals cover the city regardless of the selected tract.</p>
  <CityTrends/>
  <ResidentTotals/>
  <div className="tabs" role="group" aria-label="Time window">
   {([7,30,90] as const).map(d=><button key={d} type="button" aria-pressed={days===d} onClick={()=>setDays(d)}>Last {d} days</button>)}
  </div>
  <div aria-live="polite">
  {!pulse&&<p className="muted">Reading City of Austin 3-1-1 data…</p>}
  {pulse?.message&&<p className="chip bad" role="alert">{pulse.message}</p>}
  {pulse?.facets&&<>
   <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))'}}>
    <div className="panel"><div className="muted">Requests created</div><div className="kpi">{pulse.total!=null?fmt(pulse.total):'Not available'}</div><div className="muted">From {pulse.since?.slice(0,10)} to {pulse.until?.slice(0,10)} (end excluded, Austin time)</div></div>
    <div className="panel"><div className="muted">Created in the window and currently marked Closed</div><div className="kpi">{pulse.total===0?'0':f('status')?.some(s=>s.key.toLowerCase()==='closed')?fmt(f('status')!.find(s=>s.key.toLowerCase()==='closed')!.count):'Unavailable'}</div><small>Other closure categories are listed separately. Latest source update in this window: {pulse.sourceLatestRecordAt?.replace('T',' ')??'Unavailable'} (Austin local time).</small></div>
    <div className="panel"><div className="muted">Busiest department</div><div className="kpi" style={{fontSize:22}}>{f('department')?.[0]?.key||'—'}</div><div className="muted">{f('department')?.[0]?fmt(f('department')![0].count)+' requests':''}</div></div>
    <div className="panel"><div className="muted">Top request</div><div className="kpi" style={{fontSize:22}}>{f('type')?.[0]?.key||'—'}</div><div className="muted">{f('type')?.[0]?fmt(f('type')![0].count)+' requests':''}</div></div>
    <div className="panel"><div className="muted">How people reached 3-1-1</div><div className="kpi" style={{fontSize:22}}>{f('channel')?.[0]?.key||'—'}</div><div className="muted">most-used channel</div></div>
   </div>
   {pulse.status==='PARTIAL'&&<p className="muted">Some views did not load: {(pulse.unavailable||[]).join(', ')||'total'}. Those panels say so instead of showing estimates.</p>}
   <div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,340px),1fr))',marginTop:14}}>
    <Bars title="By owning department" rows={f('department')} total={pulse.total}/>
    <Bars title="Most common requests" rows={f('type')} total={pulse.total}/>
    <Bars title="By council district" rows={f('district')} total={pulse.total} note="District as recorded on the request."/>
    <Bars title="Request status now" rows={f('status')} total={pulse.total}/>
    <Bars title="How requests came in" rows={f('channel')} total={pulse.total}/>
    <section className="panel" aria-labelledby="zip-h"><h2 id="zip-h" style={{marginTop:0}}>By ZIP code</h2>
     {zipRows?<div style={{maxHeight:420,overflow:'auto'}}><table><thead><tr><th scope="col">ZIP</th><th scope="col">Requests</th><th scope="col">Share</th><th scope="col">Find housing</th></tr></thead><tbody>
      {zipRows.map(r=><tr key={r.key}><td>{r.key}</td><td>{fmt(r.count)}</td><td>{pct(r.count,pulse.total)}</td><td>{/^\d{5}$/.test(r.key)&&<Link href={'/housing?zip='+r.key}>Housing here</Link>}</td></tr>)}
     </tbody></table></div>:<p className="chip bad">ZIP view did not load.</p>}
    </section>
   </div>
  </>}
  </div>

  </section>
  <h2 style={{marginTop:32}}>Economic mobility by census tract (LEMI)</h2>
  {!lemi&&<p className="muted">Reading the City's LEMI release…</p>}
  {lemi?.message&&<p className="chip bad" role="alert">{lemi.message}</p>}
  {scored.length>0&&<div className="grid" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,340px),1fr))'}}>
   {[['Lowest published composite',scored.slice(0,10)],['Highest published composite',scored.slice(-10).reverse()]].map(([label,rows])=><section key={label as string} className="panel"><h3>{label as string}</h3>
    <table><thead><tr><th scope="col">Tract</th><th scope="col">LEMI composite / 100</th><th scope="col">Population</th></tr></thead><tbody>
     {(rows as Tract[]).map(t=><tr key={t.geoid}><td><a href="#map-title" onClick={()=>session.setPublicTract({geoid:t.geoid,name:t.name})}>{t.name}</a></td><td>{t.composite!.toFixed(1)}</td><td>{t.population!==null?fmt(t.population):'Not reported'}</td></tr>)}
    </tbody></table></section>)}
  </div>}
  {!!lemi?.tracts?.length&&<p className="muted">{scored.length} of {lemi.tracts.length} tracts have a published composite. The composite is the City's relative percentile index across 18 levers, not an individual score — see the City's definition for direction. Release {lemi.release}. <Link href="/austin">Explore a tract's 18 levers</Link>.</p>}

  <section className="panel" style={{marginTop:24}} aria-labelledby="read-h">
   <h2 id="read-h" style={{marginTop:0}}>How to read this together</h2>
   <p>Requests count reports residents made through City channels. The selected tract’s LEMI release measures structural conditions. A low reporting count can reflect how people reach the City as well as conditions on the ground.</p>
   <p className="muted">ZIP and council district totals cannot establish tract-level reporting rates. The map’s optional 311 grid covers only public street-light and pothole reports. A tract-level statistical comparison would require aligned geography, dates and denominators.</p>
  </section>
  <ul className="limits">{(pulse?.limits||[]).map(l=><li key={l}>{l}</li>)}{(lemi?.limitations||[]).map(l=><li key={l}>{l}</li>)}
   <li>Sources: <a href="https://data.austintexas.gov/d/xwdj-i9he" target="_blank" rel="noreferrer">Austin 311 Public Data</a>{pulse?.retrievedAt?` (read ${new Date(pulse.retrievedAt).toLocaleString()})`:''}; {lemi?.source&&<a href={lemi.source} target="_blank" rel="noreferrer">City of Austin LEMI release</a>}.</li></ul>
  </>}
  <FrontDoors current="/city"/>
 </main>;
}
