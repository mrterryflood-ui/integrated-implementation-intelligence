'use client';
import Link from 'next/link';
import FrontDoors from '../front-doors';
import {useEffect,useMemo,useState} from 'react';
import type {HousingKind,HousingPlace,LaneStatus} from '../../lib/housing-finder';
import {emptyHousingPreferences,evaluateHousingPreferences,type HousingPreferences} from '../../lib/housing-preferences';
import {HousingPreferenceControls,HousingRecordEvidence,HousingLocalSources} from './housing-preferences';

type Result={status:string;zip:string;retrievedAt?:string;counties?:{key:string;name:string|null}[];places?:HousingPlace[];lanes?:LaneStatus[];limits?:string[];message?:string};
const KIND_LABEL:Record<HousingKind,string>={'housing-authority':'Housing authority','public-housing':'Public housing','hud-multifamily':'HUD-assisted','tax-credit':'Income-restricted'};

function Place({p,source,retrieved,preferences}:{p:HousingPlace;source?:LaneStatus;retrieved?:string;preferences:HousingPreferences}){
 const where=[p.address,p.city,p.state,p.zip].filter(Boolean).join(', ');
 return <article className="panel card" aria-label={p.name}>
  <span className="chip">{KIND_LABEL[p.kind]}</span>
  <h3 style={{marginTop:8}}>{p.name}</h3>
  <p>{where}</p>
  {p.note&&<p className="muted">{p.note}</p>}
  <p className="muted">{source && <><a rel="noreferrer" href={source.dataset}>HUD · {source.label}</a>
    {p.sourceObjectId && <> · <a href={source.dataset+'/'+p.sourceObjectId}>View this HUD record</a></>}</>}{retrieved && <> · Directory read <time dateTime={retrieved}>{new Date(retrieved).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'America/Chicago'})}</time></>}. Contact the manager to confirm vacancies, accessibility and current application requirements.</p>
  <p className="muted">{[p.units!==null&&`${p.units} units`,p.affordableUnits!==null&&p.kind!=='housing-authority'&&`${p.affordableUnits} assisted or income-restricted`,p.affordableUnits!==null&&p.kind==='housing-authority'&&`${p.affordableUnits} vouchers`,p.monthsWaiting!==null&&`Recent move-ins waited about ${p.monthsWaiting} months (HUD-reported average)`].filter(Boolean).join(' · ')||'Unit counts not reported'}</p>
  <HousingRecordEvidence place={p} preferences={preferences}/>
  <div className="row" style={{marginTop:10}}>
   {p.phone&&<a className="btn" href={'tel:'+p.phone.replace(/\D/g,'')}>Call {p.phone}</a>}
   {p.email&&<a className="btn quiet" href={'mailto:'+p.email}>Email</a>}
   <a className="btn quiet" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(where)} target="_blank" rel="noreferrer">Directions</a>
  </div>
 </article>;
}

export default function HousingClient(){
 const [zip,setZip]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null),[filter,setFilter]=useState<HousingKind|'all'>('all');
 const [preferences,setPreferences]=useState<HousingPreferences>(emptyHousingPreferences);
 async function search(value:string){
  const z=value.trim();if(!/^\d{5}$/.test(z)){setResult({status:'NEEDS_ZIP',zip:z,message:'Enter a five-digit ZIP code.'});return;}
  setBusy(true);setFilter('all');
  try{const r=await fetch('/api/housing?zip='+z,{cache:'no-store'});setResult(await r.json());}
  catch{setResult({status:'SOURCE_UNAVAILABLE',zip:z,message:'We could not reach HUD records. Check your connection and try again.'});}
  finally{setBusy(false);}
  try{history.replaceState(null,'','/housing?zip='+z)}catch{}
 }
 useEffect(()=>{const z=new URLSearchParams(location.search).get('zip');if(z&&/^\d{5}$/.test(z)){setZip(z);search(z);}},[]);
 const places=result?.places||[];
 const assessed=useMemo(()=>places.filter(p=>filter==='all'||p.kind===filter).map(place=>({
   place,status:evaluateHousingPreferences(place,preferences).status,
 })),[places,filter,preferences]);
 const hasPreferences=preferences.bedrooms!==null||preferences.incomeElection!==null||preferences.voucher||preferences.accessibility||preferences.transit;
 const matches=assessed.filter(row=>row.status==='match').map(row=>row.place);
 const unknown=assessed.filter(row=>row.status==='unknown').map(row=>row.place);
 const inZip=matches.filter(p=>p.scope==='zip'),nearby=matches.filter(p=>p.scope==='county');
 const countyNames=(result?.counties||[]).map(c=>c.name).filter((n):n is string=>!!n).map(n=>/(county|parish|borough)$/i.test(n)?n:n+' County').join(' and ');
 const card=(p:HousingPlace)=><Place key={p.kind+p.name+p.address} p={p} source={result?.lanes?.find(l=>l.kind===p.kind)} retrieved={result?.retrievedAt} preferences={preferences}/>;
 return <main className="rd" id="main-content">
  <span className="eyebrow">Find a home</span>
  <h1>Affordable housing near you</h1>
  <p><a style={{fontWeight:750,textDecoration:'underline'}} href="/shelter">Need emergency shelter tonight?</a> Call <a href="tel:211">211</a> or find local intake help without a ZIP code. The listings below do not show emergency beds.</p>
  <p className="lede">Type a ZIP code anywhere in the U.S. We show public housing, HUD-assisted apartments, income-restricted buildings and the housing authority that runs vouchers and waitlists — with a number to call.</p>
  <form className="panel row" onSubmit={e=>{e.preventDefault();search(zip)}} role="search" aria-label="Search housing by ZIP code">
   <label htmlFor="housing-zip" style={{fontWeight:600}}>ZIP code</label>
   <input id="housing-zip" inputMode="numeric" autoComplete="postal-code" pattern="\d{5}" maxLength={5} value={zip} onChange={e=>setZip(e.target.value.replace(/\D/g,''))} placeholder="78702"/>
   <button type="submit" disabled={busy}>{busy?'Searching HUD records…':'Show housing'}</button>
   <span className="muted">Only the ZIP code is sent. Nothing is saved.</span>
  </form>
  <HousingPreferenceControls value={preferences} onChange={setPreferences}/>
  <div aria-live="polite">
  {result?.message&&<p className="chip bad" role="alert" style={{marginTop:16}}>{result.message}</p>}
  {result?.lanes&&<>
   <div className="row" style={{marginTop:18}}>
    {result.lanes.map(l=><span key={l.kind} className={'chip '+(l.status==='UNAVAILABLE'?'bad':l.status==='RETURNED'?'ok':'')} title={l.about}>
     {l.label}: {l.status==='UNAVAILABLE'?'source not reachable':l.count?l.count+' found':'none listed'}</span>)}
   </div>
   {result.status==='PARTIAL'&&<p className="muted">Some HUD sources did not answer. Results below are only from the sources that did — nothing was filled in.</p>}
   <div className="tabs" role="group" aria-label="Filter by type">
    {(['all','housing-authority','public-housing','hud-multifamily','tax-credit'] as const).map(k=><button key={k} type="button" aria-pressed={filter===k} onClick={()=>setFilter(k)}>{k==='all'?'All':KIND_LABEL[k]}</button>)}
   </div>
   {!places.length&&result.status!=='SOURCE_UNAVAILABLE'&&<div className="panel"><h2 style={{marginTop:0}}>The responding HUD sources returned no listings for {result.zip}</h2><p>Call <a href="tel:211">211</a> for local rental help, or ask your county housing authority about vouchers you can use with private landlords.</p></div>}
   {hasPreferences&&assessed.length>0&&<p role="status">
     {matches.length ? `${matches.length} ${matches.length===1?'record documents':'records document'} your selected details.` : 'No records document all your selected details.'}{' '}
     {unknown.length>0&&<>{unknown.length} {unknown.length===1?'record has':'records have'} details to confirm. {!preferences.includeUnknown&&<button type="button" className="btn quiet" onClick={()=>setPreferences({...preferences,includeUnknown:true})}>Show records to confirm</button>}</>}
   </p>}
   {inZip.length>0&&<section aria-labelledby="in-zip"><h2 id="in-zip">In {result.zip}</h2><div className="grid">{inZip.map(card)}</div></section>}
   {nearby.length>0&&<section aria-labelledby="nearby"><h2 id="nearby">Elsewhere in {countyNames||'the same county'}</h2><div className="grid">{nearby.map(card)}</div></section>}
   {preferences.includeUnknown&&unknown.length>0&&<section aria-labelledby="unverified-housing"><h2 id="unverified-housing">Housing records with details to confirm</h2>
    <p>These leads have missing information for at least one preference. Each card lists what the source reports and what to ask next.</p>
    <div className="grid">{unknown.map(card)}</div></section>}
   {places.length>0&&!assessed.length&&<p>There are no records of this housing type in the returned directory results.</p>}
   <section className="panel" style={{marginTop:24}} aria-labelledby="next">
    <h2 id="next" style={{marginTop:0}}>What to do next</h2>
    <ol>
     <li><strong>Call the housing authority first.</strong> Ask which waitlists are open — public housing, Housing Choice Vouchers (Section 8) and project-based units each have their own.</li>
     <li><strong>Apply to more than one place.</strong> HUD-assisted and income-restricted buildings take applications at their own leasing offices.</li>
     <li><strong>Need help now?</strong> Call <a href="tel:211">211</a> for emergency rent, deposits and shelter. <Link href="/needs">Check what else you could get help with</Link> in one place.</li>
    </ol>
   </section>
   <ul className="limits">{(result.limits||[]).map(l=><li key={l}>{l}</li>)}<li>Checked {result.retrievedAt?new Date(result.retrievedAt).toLocaleString():''} from <a href="https://hudgis-hud.opendata.arcgis.com/" target="_blank" rel="noreferrer">HUD's public GIS data</a>.</li></ul>
  </>}
  </div>
  <HousingLocalSources zip={result?.zip??''} places={places}/>
  <FrontDoors current="/housing"/>
 </main>;
}
