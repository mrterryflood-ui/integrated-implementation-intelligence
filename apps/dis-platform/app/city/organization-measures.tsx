'use client';
import {useState} from 'react';
import type {NavigationPartner} from '../../lib/navigation-episodes';
type Summary={periodStart:string;periodEnd:string;followUpDays:number;eligibleEpisodes:number|null;observed:Record<string,number|null>;interpretation:string};
const labels:Record<string,string>={providerAcknowledged:'Provider acknowledged receipt',providerReportedService:'Provider reported service',residentReportedHelp:'Resident reported help',residentRequestedFurtherHelp:'Resident requested more help'};
export default function OrganizationMeasures(){
 const [choices,setChoices]=useState<{id:string;name:string}[]>([]),[note,setNote]=useState(''),[result,setResult]=useState<Summary|null>(null),[busy,setBusy]=useState(false);
 async function load(id?:string){
  if(busy)return;setBusy(true);setNote('Checking authorized access…');setResult(null);
  try {
   const res=await fetch('/api/navigation/episodes'+(id?'?view=measures&organizationId='+encodeURIComponent(id):''),{cache:'no-store',credentials:'same-origin'});
   if(!res.ok){setNote(res.status===401?'Sign in with your organization to view its grouped follow-up measures.':res.status===403?'This account has no measurement role here.':'Organization measures are unavailable.');return;}
   const data=await res.json();
   if(id){if(!data.observed)throw Error();setResult(data);setNote('');}
   else {const allowed=(data.partners as (NavigationPartner&{canMeasure?:boolean})[]).filter(p=>p.canMeasure);
    setChoices(allowed);setNote(allowed.length?'Choose the organization to review.':'No organization has granted this account a measurement role.');}
  } catch {setNote('Private measures are unavailable.');} finally {setBusy(false);}
 }
 return <details><summary>Review authorized organization outcomes</summary>
  <p>These measures use consenting episodes and suppress small groups. A provider report and a resident’s account answer different questions.</p>
  <button className="quiet" disabled={busy} onClick={()=>void load()}>Check my access to measures</button>
  {choices.map(p=><button className="quiet" key={p.id} disabled={busy} onClick={()=>void load(p.id)}>{p.name}</button>)}
  <p role="status">{note}</p>
  {result&&<><p>Enrollment window {result.periodStart.slice(0,10)} to {result.periodEnd.slice(0,10)} (end excluded). Follow-up: {result.followUpDays} days.</p>
   <dl><dt>Eligible episodes</dt><dd>{result.eligibleEpisodes??'Count withheld'}</dd>
    {Object.entries(labels).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{result.observed[k]??'Count withheld'}</dd></div>)}</dl><p>{result.interpretation}</p></>}
 </details>;
}
