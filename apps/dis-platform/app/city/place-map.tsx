'use client';
import {useEffect,useMemo,useState} from 'react';
import {AUSTIN_DATASET,AUSTIN_MEASURES,type Tract} from '../../lib/austin-community';
import {LEMI_WEB_MAP,type TractBoundary} from '../../lib/austin-tract-map';
import {boundaryCenter,buildingsSceneEmbedLink,buildingsSceneLink,CELL_MINIMUM,CITY_MAP_SOURCES,formatMetric,MAP_METRICS,metricDifference,metricValue,siteInTract,streetViewLink,type HousingLayer,type LayerResult,type PublicLayer,type StreetLayer} from '../../lib/city-map-context';
import type {WindowDays} from '../../lib/city-pulse';
import AtlasMap,{type MapTool} from './atlas-map';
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
export default function PlaceMap({records,selected,onSelect,days,release,residentView,onDays,metricState}:{metricState: "loading"|"unavailable"|"ready";residentView:boolean;onDays:(days:WindowDays)=>void;records:Tract[];selected:string;onSelect:(id:string,name?:string)=>void;days:WindowDays;release?:string}){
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
  const scores=useMemo(()=>new Map(records.map(t=>[t.geoid,t.composite])),[records]);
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
  return <section className="city-workspace" aria-labelledby="map-title">
    <div className="city-workspace-head"><div><span className="city-kicker">Austin · public geography</span><h2 id="map-title">Explore Austin by census tract</h2></div><a href={LEMI_WEB_MAP} target="_blank" rel="noreferrer">City of Austin ArcGIS source map ↗</a></div>
    <div className="city-instrument-grid"><div className="city-main-map"><AtlasMap residentView={residentView} shapes={shapes} scores={scores} selected={selected} compare={peer} tool={tool} onPick={id=>pick(id,tool)} housing={housing.data} street={street.data}/>
      <div className="map-selection"><span>Map click</span><div className="tabs" role="group" aria-label="Map click action">{([['primary','Select primary tract'],['compare','Select comparison tract'],['parcel','Inspect public parcel']] as const).map(([key,title])=><button key={key} type="button" aria-pressed={tool===key} onClick={()=>setTool(key)}>{title}</button>)}</div></div>
      <p className="map-legend"><i className="swatch-a"/> Primary tract <i className="swatch-b"/> Comparison tract <span className="score-ramp"/> Lower to higher published LEMI <i className="swatch-null"/> {metricState==='loading'?'Measures loading':metricState==='unavailable'?'Measures unavailable':'Unreported'}</p>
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
      <label htmlFor="city-tract-metric">Comparison measure</label><select id="city-tract-metric" value={metric.id} onChange={e=>setMetricId(e.target.value)}>{MAP_METRICS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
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
    <TractAssociation records={records} primary={selected} peer={peer}/>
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
