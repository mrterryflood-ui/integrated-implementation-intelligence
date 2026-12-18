'use client';
import {useEffect,useMemo,useState} from 'react';
import {AUSTIN_DATASET,AUSTIN_MEASURES,type Tract} from '../../lib/austin-community';
import {LEMI_WEB_MAP,type TractBoundary} from '../../lib/austin-tract-map';
import {boundaryCenter,buildingsSceneEmbedLink,buildingsSceneLink,CELL_MINIMUM,CITY_MAP_SOURCES,formatMetric,MAP_METRICS,metricDifference,metricValue,siteInTract,streetViewLink,type HousingLayer,type LayerResult,type PublicLayer,type StreetLayer} from '../../lib/city-map-context';
import type {WindowDays} from '../../lib/city-pulse';
import AtlasMap,{type MapTool} from './atlas-map';
import {compareTracts,bivarColors} from '../../lib/city-overlap';
import {perspectives,type CityLens} from './city-decision';
import TractAssociation from './tract-association';

type LayerLoad<T>={key:string;data?:T;error?:boolean};
function useMapLayer<T extends LayerResult>(kind:PublicLayer,enabled:boolean,days:number){
  const [attempt,setAttempt]=useState(0),[receipt,setReceipt]=useState<LayerLoad<T>|null>(null);
  const url='/api/city/austin/map-layers?layer='+kind+(kind==='streets311'?'&days='+days:''),key=url+'#'+attempt;
  useEffect(()=>{
    if(!enabled)return;
    const ctrl=new AbortController();
    fetch(url,{signal:ctrl.signal}).then(async res=>{if(!res.ok)throw Error();const data=await res.json();if(data.kind!==kind)throw Error();if(!ctrl.signal.aborted)setReceipt({key,data});})
      .catch(()=>{if(!ctrl.signal.aborted)setReceipt({key,error:true});});
    return()=>ctrl.abort();
  },[enabled,url,key,kind]);
  return {data:enabled&&receipt?.key===key?receipt.data??null:null,error:enabled&&receipt?.key===key&&receipt.error,retry:()=>setAttempt(n=>n+1)};
}
export default function PlaceMap({lens,records,selected,onSelect,days,release,residentView,onDays,metricState}:{lens:CityLens;metricState: "loading"|"unavailable"|"ready";residentView:boolean;onDays:(days:WindowDays)=>void;records:Tract[];selected:string;onSelect:(id:string,name?:string)=>void;days:WindowDays;release?:string}){
  const [shapes,setShapes]=useState<TractBoundary[]>([]),[note,setNote]=useState('Loading public tract boundaries…'),[boundaryAttempt,setBoundaryAttempt]=useState(0);
  const [peer,setPeer]=useState(''),[metricId,setMetricId]=useState('composite'),[tool,setTool]=useState<MapTool>('primary'),[selectionNote,setSelectionNote]=useState('');
  const [streetOn,setStreetOn]=useState(false),[housingOn,setHousingOn]=useState(false);
  const street=useMapLayer<StreetLayer>('streets311',streetOn,days),housing=useMapLayer<HousingLayer>('housing',housingOn,0);
  useEffect(()=>{
    const ctrl=new AbortController();setNote('Loading public tract boundaries…');
    fetch('/api/city/austin/tracts',{signal:ctrl.signal}).then(async res=>{if(!res.ok)throw Error();const data=await res.json();if(!Array.isArray(data.tracts)||!data.tracts.length)throw Error();if(!ctrl.signal.aborted){setShapes(data.tracts);setNote('');}})
      .catch(()=>{if(!ctrl.signal.aborted){setShapes([]);setNote('The City’s boundaries are unavailable. You can still choose published tracts and compare their measures.');}});
    return()=>ctrl.abort();
  },[boundaryAttempt]);
  useEffect(()=>{if(peer&&peer===selected)setPeer('');},[peer,selected]);
  const lookup=useMemo(()=>new Map(records.map(t=>[t.geoid,t])),[records]);
  const [second,setSecond]=useState('');
  const [waste,setWaste]=useState(false);
  const secondMetric=MAP_METRICS.find(m=>m.id===second&&second!==metricId);
  const pair=useMemo(()=>compareTracts(records,metricId,second),[records,metricId,second]);
  const scores=pair.scores;
  const [spoken,setSpoken]=useState('');
  useEffect(()=>()=>{if('speechSynthesis' in window&&spoken==='Reading')window.speechSynthesis.cancel();},[spoken]);
  useEffect(()=>setSpoken(''),[selected,peer,lens,metricId,second,waste]);
  const boundaries=useMemo(()=>new Map(shapes.map(t=>[t.geoid,t])),[shapes]);
  const choices=useMemo(()=>{const names=new Map(records.map(t=>[t.geoid,t.name]));for(const {geoid} of shapes)if(!names.has(geoid))names.set(geoid,'Census tract '+geoid);return [...names].sort((a,b)=>a[1].localeCompare(b[1],undefined,{numeric:true}));},[records,shapes]);
  const chosen=lookup.get(selected),other=lookup.get(peer),aShape=boundaries.get(selected),bShape=boundaries.get(peer);
  const aCenter=boundaryCenter(aShape),bCenter=boundaryCenter(bShape),metric=MAP_METRICS.find(m=>m.id===metricId)??MAP_METRICS[0];
  const a=metricValue(chosen,metric.id),b=metricValue(other,metric.id),coverage=records.filter(t=>metricValue(t,metric.id)!==null).length;
  const primaryName=chosen?.name||(selected?'Census tract '+selected:'Choose a primary tract');
  const peerName=other?.name||(peer?'Census tract '+peer:'Choose a comparison tract');
  function pick(id:string,target:MapTool){
    if(target==='compare'&&id&&id===selected){setSelectionNote('Choose a different tract for the comparison.');return;}
    setSelectionNote('');
    if(target==='compare')setPeer(id);else{if(id&&id===peer)setPeer('');onSelect(id,lookup.get(id)?.name);}
  }
  const metricText=(value:number|null,unit:string)=>metricState==='loading'?'Loading…':metricState==='unavailable'?'Source unavailable':formatMetric(value,unit);
  const coverageText=metricState==='loading'?'Reading the City’s published measures…':records.length?`${coverage} of ${records.length} published tracts report this metric.`:'Published tract metric coverage is unavailable.';
  function siteCount(shape:TractBoundary|undefined){return shape&&housing.data?String(housing.data.sites.filter(s=>siteInTract(s,shape)).length):'Unavailable';}
  const names=['Neither above','First only','Second only','Both above'];
  const describe=(id:string,title:string)=>{
    const row=lookup.get(id),group=pair.groups.get(id);
    return id?title+' · '+metric.name+' '+metricText(metricValue(row,metric.id),metric.unit)+(secondMetric?', '+secondMetric.name+' '+metricText(metricValue(row,secondMetric.id),secondMetric.unit)+(group===undefined?' · incomplete pair':' · '+names[group]+' relative to the medians'):''):'';
  };
  const story=[describe(selected,primaryName),describe(peer,peerName)].filter(Boolean).join('. ')||'Select a tract on the map or use the list to compare two places.';
  const association=secondMetric?metric.name+' and '+secondMetric.name+' across '+pair.groups.size+' complete tracts. '+(pair.r===null?'Correlation unavailable. Check coverage and variation.':'Pearson r = '+pair.r.toFixed(2)+'. '+pair.counts[3]+' tracts above both medians. Descriptive only. Check time periods, shared inputs and geographic clustering.'):'';
  const speak=()=>{
    if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){setSpoken('Use the written summary or your screen reader.');return;}
    window.speechSynthesis.cancel();
    if(spoken==='Reading'){setSpoken('');return;}
    const message=new SpeechSynthesisUtterance([lens,perspectives[lens].question,story,association,perspectives[lens].owner,waste?'Waste weights are not mapped. Verify routes, dates and households served with Austin Resource Recovery.':'','Area patterns do not identify household needs or establish causes.'].join('. '));
    message.lang='en-US';message.onend=()=>setSpoken('');message.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))setSpoken('Audio unavailable. Read the summary below.');};
    setSpoken('Reading');window.speechSynthesis.speak(message);
  };
  return <section className="city-workspace" aria-labelledby="map-title">
    <div className="city-workspace-head"><div><span className="city-kicker">Austin · public geography</span><h2 id="map-title">Explore Austin by census tract</h2></div><a href={LEMI_WEB_MAP} target="_blank" rel="noreferrer">City of Austin ArcGIS source map ↗</a></div>
    <section aria-label="Place and decision" style={{padding:'1rem',border:'1px solid currentColor',borderRadius:12,marginBottom:12,overflowWrap:'anywhere'}}>
      <div className="tabs">
       <button type="button" aria-pressed={waste} onClick={()=>{setWaste(!waste);if(!waste){setMetricId('poverty_pct');setSecond('low_phys_activity');}}}>Investigate waste collection</button>
       <button type="button" onClick={()=>{setMetricId('energy_burden');setSecond('no_internet_pct');setWaste(false)}}>Compare access barriers</button>
       <button type="button" onClick={()=>{setMetricId('composite');setSecond('');setWaste(false)}}>Reset map measures</button>
       <button type="button" onClick={speak}>{spoken==='Reading'?'Stop reading':'Read this comparison aloud'}</button>
      </div>
      <p><strong>{lens} · {perspectives[lens].question}</strong> {perspectives[lens].owner} <a href={perspectives[lens].href}>{perspectives[lens].action}</a></p>
      <p aria-live="polite">{story} {association} {spoken}</p>
      <details><summary>Prepare a question for an analyst or AI</summary>
       <p>Review this public summary before sharing. Nothing is sent automatically. AI service can be unavailable.</p>
       <textarea aria-label="Public analysis prompt" readOnly rows={5} style={{width:'100%',maxWidth:'100%',boxSizing:'border-box'}} value={['Austin public tract data',release||'Check release date',lens,perspectives[lens].question,story,association,waste?'Waste weights and service denominators are missing.':'','What might we be missing? Compare competing explanations, flag missing data and propose an intervention with evidence, a responsible party and an outcome test. Avoid individual inference.'].join(' ')}/>
      </details>
      {waste&&<div><strong>Are collection differences explained by service conditions?</strong>
       <p>This map starts with two context measures. Neither measures waste. Ask Austin Resource Recovery for pounds per served household per pickup, dates and a route-to-tract crosswalk. Check route changes, missed pickups and housing mix before drawing conclusions.</p>
       <details><summary>Check the missing connections and choose a test</summary>
        <p><a href="https://data.austintexas.gov/d/mbnu-4wq9">Daily loads</a> · <a href="https://data.austintexas.gov/d/brxe-dmqm">Collection routes</a>. A drop-off facility does not identify where waste originated. A ZIP code is not a tract.</p>
        <p>Separate sources to validate and align before mapping include <a href="https://data.austintexas.gov/d/fdj4-gpfu">reported incidents</a>, <a href="https://www.epa.gov/smartgrowth/national-walkability-index-user-guide-and-methodology">walkability</a> and <a href="https://www.cdc.gov/places/about/index.html">modeled health estimates</a>. Low activity does not measure obesity or walkability.</p>
        <p>Ask residents and crews what differs. If pickup instructions are unclear, test accessible reminders on comparable routes. Compare the change in missed pickups per 1,000 scheduled stops against the change on usual-service routes. Check prior trends, workload and who was missed.</p>
       </details></div>}
    </section>
    <div className="city-instrument-grid"><div className="city-main-map"><AtlasMap groups={secondMetric?pair.groups:undefined} residentView={residentView} shapes={shapes} scores={scores} selected={selected} compare={peer} tool={tool} onPick={id=>pick(id,tool)} housing={housing.data} street={street.data}/>
      <div className="map-selection"><span>Map click</span><div className="tabs" role="group" aria-label="Map click action">{([['primary','Select primary tract'],['compare','Select comparison tract'],['parcel','Inspect public parcel']] as const).map(([key,title])=><button key={key} type="button" aria-pressed={tool===key} onClick={()=>setTool(key)}>{title}</button>)}</div></div>
      <p className="map-legend"><i className="swatch-a"/> Primary tract <i className="swatch-b"/> Comparison tract {secondMetric?<span>Above the respective medians · {metric.name} ({metricText(pair.mx,metric.unit)}) and {secondMetric.name} ({metricText(pair.my,secondMetric.unit)})</span>:<><span className="score-ramp"/> {metric.id==='composite'?'Lower to higher published LEMI':metric.name+' · '+metricText(pair.min,metric.unit)+' to '+metricText(pair.max,metric.unit)}</>} <i className="swatch-null"/> {metricState==='loading'?'Measures loading':metricState==='unavailable'?'Measures unavailable':'Unreported'}</p>
      {secondMetric&&<div role="status"><p>{names.map((label,i)=><span key={label} style={{display:'inline-block',marginRight:14}}><span aria-hidden="true" style={{color:bivarColors[i],fontSize:22}}>■ </span>{label} · {pair.counts[i]}</span>)}</p><p>{pair.groups.size} of {records.length} published tracts have both values. Ties count as at or below the median. Dark gray areas lack a pair. Tracts count equally. Check dates and uncertainty. Shared patterns cannot establish cause or describe a family.</p></div>}
      {note&&<p role="status">{note} {note.includes('unavailable')&&<button type="button" onClick={()=>setBoundaryAttempt(v=>v+1)}>Retry boundaries</button>}</p>}
      <fieldset className="map-layers"><legend>Public map layers</legend>
        <label className="map-window">311 creation window <select aria-label="Map and citywide 311 creation window" value={days} onChange={e=>onDays(Number(e.target.value) as WindowDays)}>{([7,30,90] as const).map(d=><option key={d} value={d}>Last {d} days</option>)}</select></label>
        <label className="layer-check"><input type="checkbox" checked={streetOn} onChange={e=>setStreetOn(e.target.checked)}/> 311 street reports · orange grid</label>
        <label className="layer-check"><input type="checkbox" checked={housingOn} onChange={e=>setHousingOn(e.target.checked)}/> Housing projects · green points</label>
      </fieldset>
      {streetOn&&<div className="layer-note" role="status">{street.error?<><strong>311 street-report layer unavailable.</strong> <button onClick={street.retry}>Retry 311 layer</button></>:street.data?<><strong>{street.data.mapped.toLocaleString()} of {street.data.total.toLocaleString()} street-light and pothole requests shown.</strong> {street.data.cells.length} cells of 0.02° include at least {CELL_MINIMUM} reports each. {street.data.withCoordinates} requests had coordinates inside the Austin map region. Citywide creation window {street.data.since.slice(0,10)} to {street.data.until.slice(0,10)} (end excluded, Austin time). Grid cells can cross tract lines.</>:'Reading the City’s 311 street-report grid…'} <a href={CITY_MAP_SOURCES.streets311} target="_blank" rel="noreferrer">Austin 311 source</a></div>}
      {housingOn&&<div className="layer-note" role="status">{housing.error?<><strong>Housing project layer unavailable.</strong> <button onClick={housing.retry}>Retry housing layer</button></>:housing.data?<><strong>{housing.data.sites.length} of {housing.data.total} completed multifamily rental projects mapped.</strong> Points show project coordinates in Austin’s affordable housing inventory. Availability and eligibility require a current property check. Read {housing.data.readAt.slice(0,10)}.</>:'Reading the City’s housing project inventory…'} <a href={CITY_MAP_SOURCES.housing} target="_blank" rel="noreferrer">Austin Housing source</a></div>}
      <PublicBuildingScene key={aCenter?selected:'downtown'} center={aCenter??[30.2672,-97.7431]} area={aCenter?primaryName:'Downtown Austin'} />
    </div><aside className="tract-inspector" aria-labelledby="tract-inspector-title"><span className="city-kicker">Selected geography</span><h3 id="tract-inspector-title">Tract comparison</h3>
      <label htmlFor="city-tract-choice">Choose a tract</label><select id="city-tract-choice" value={selected} onChange={e=>pick(e.target.value,'primary')}><option value="">All published tracts</option>{choices.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
      <label htmlFor="city-tract-peer">Compare with a second tract</label><select id="city-tract-peer" value={peer} onChange={e=>pick(e.target.value,'compare')}><option value="">Choose comparison tract</option>{choices.map(([id,name])=><option key={id} value={id} disabled={id===selected}>{name}</option>)}</select>
      <label htmlFor="city-tract-metric">Comparison measure</label><select id="city-tract-metric" value={metric.id} onChange={e=>{setMetricId(e.target.value);if(second===e.target.value)setSecond('');}}>{MAP_METRICS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <label htmlFor="city-tract-second">Overlay a second measure</label><select id="city-tract-second" value={second} onChange={e=>setSecond(e.target.value)}><option value="">One measure</option>{MAP_METRICS.filter(m=>m.id!==metricId).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
      {secondMetric&&<p>{secondMetric.definition}</p>}
      <div className="comparison-readout" aria-live="polite"><p className="city-kicker">{metric.name}</p><dl><div><dt><b>A</b> {primaryName}</dt><dd>{selected?metricText(a,metric.unit):'—'}</dd></div><div><dt><b>B</b> {peerName}</dt><dd>{peer?metricText(b,metric.unit):'—'}</dd></div><div className="delta"><dt>Difference · B minus A</dt><dd>{selected&&peer?(metricState==='ready'?metricDifference(a,b,metric.unit):metricText(null,metric.unit)):'Choose two tracts'}</dd></div></dl>
        {selectionNote&&<p>{selectionNote}</p>}
        {aCenter&&bCenter&&aCenter[1]!==bCenter[1]&&<p>The primary tract’s boundary midpoint lies <strong>{aCenter[1]>bCenter[1]?'east':'west'}</strong> of the comparison tract’s midpoint. Each covers one selected tract.</p>}
        {housingOn&&housing.data&&<p>Mapped housing projects inside tract boundaries · A {siteCount(aShape)} · B {siteCount(bShape)}. Counts use the published project coordinates and simplified tract boundaries.</p>}
      </div><p className="map-detail">{metric.definition} {coverageText} {release&&<>City release {release}.</>}</p>
      {selected&&<p className="map-detail">GEOID {selected}{chosen&&<> · {formatMetric(chosen.population,'people')}</>}</p>}
      {aCenter&&<><a href={buildingsSceneLink(aCenter)} target="_blank" rel="noreferrer">Open City of Austin 3D buildings in ArcGIS ↗</a><small>External City web scene at the selected tract. Modeled building coverage and dates vary.</small></>}
      {aCenter&&<a href={streetViewLink(aCenter)} rel="noreferrer" target="_blank">Open nearby street-level imagery in Google Maps ↗</a>}
      {aCenter&&<small>Opens the public tract’s boundary midpoint. Street View coverage and capture dates vary.</small>}
      <a href={AUSTIN_DATASET} rel="noreferrer" target="_blank">City of Austin LEMI release ↗</a>
    </aside></div>
    {selected&&<details className="all-levers"><summary>All 18 published levers for {primaryName}</summary><div className="table-scroll"><table><thead><tr><th scope="col">Measure</th><th scope="col">A · {primaryName}</th>{peer&&<th scope="col">B · {peerName}</th>}</tr></thead><tbody>{AUSTIN_MEASURES.map(([,name,id,unit])=><tr key={id}><th scope="row">{name}</th><td>{metricText(metricValue(chosen,id),unit)}</td>{peer&&<td>{metricText(metricValue(other,id),unit)}</td>}</tr>)}</tbody></table></div></details>}
    {secondMetric?<section className="tract-association" aria-label="Selected measures across Austin">
     <div><h3>{metric.name} and {secondMetric.name}</h3><p><strong>{association}</strong></p>
     <p>Each point represents one tract. Use the comparison controls for exact values. Periods can differ. A composite and its components can correlate by construction.</p>
     <details><summary>Review the data behind the map</summary><div style={{maxHeight:280,overflow:'auto'}}><table><thead><tr><th>Tract</th><th>{metric.name}</th><th>{secondMetric.name}</th></tr></thead><tbody>{records.map(t=><tr key={t.geoid}><th scope="row">{t.name}</th><td>{metricText(metricValue(t,metric.id),metric.unit)}</td><td>{metricText(metricValue(t,second),secondMetric.unit)}</td></tr>)}</tbody></table></div></details></div>
     {pair.points.length>0&&<svg viewBox="0 0 560 280" role="img" aria-label={'Vertical axis '+secondMetric.name+', horizontal axis '+metric.name+'. '+association}>
      <text x="56" y="18">{secondMetric.name}</text><text x="290" y="273" textAnchor="middle">{metric.name}</text>
      <path d="M56 30V232H535" stroke="currentColor" fill="none"/>
      {pair.points.map(pt=><circle key={pt.id} cx={56+pt.x*479} cy={232-pt.y*202} r={pt.id===selected||pt.id===peer?7:3.5} fill={bivarColors[pair.groups.get(pt.id)!]} stroke={pt.id===selected?'#fff174':pt.id===peer?'#ff95dd':'none'} strokeWidth={3}/>)}
      <text x="56" y="251">{pair.x0.toLocaleString()}</text><text x="535" y="251" textAnchor="end">{pair.x1.toLocaleString()}</text>
      <text x="50" y="39" textAnchor="end" fontSize="10">{pair.y1.toLocaleString()}</text><text x="50" y="228" textAnchor="end" fontSize="10">{pair.y0.toLocaleString()}</text>
     </svg>}
    </section>:<TractAssociation records={records} primary={selected} peer={peer}/>}
  </section>;
}

/** The isolated, optional City scene receives only public geography. */
function PublicBuildingScene({center,area}:{center:[number,number];area:string}){
  const [open,setOpen]=useState(false);
  return <section className="city-building-scene" aria-labelledby="building-scene-title">
    <h3 id="building-scene-title">3D building explorer · {area}</h3>
    <p>City of Austin’s public building geometry, viewed in ArcGIS. This is a model, not live imagery. Coverage varies. Opening it connects to ArcGIS using only public map coordinates.</p>
    <button type="button" aria-expanded={open} aria-controls="building-scene-view" onClick={()=>setOpen(!open)}>{open?'Close 3D building explorer':'Open 3D building explorer'}</button>
    <div id="building-scene-view" hidden={!open}>{open&&<iframe title="City of Austin interactive 3D building scene" src={buildingsSceneEmbedLink(center)} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" allowFullScreen/>}</div>
    <a href={buildingsSceneLink(center)} target="_blank" rel="noreferrer">Open the source scene in a separate tab ↗</a>
  </section>;
}
