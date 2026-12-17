'use client';

import {useAuth} from '@clerk/nextjs';
import {useCallback,useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {NavigationRequestFence,navigationEndpoint,viewerHeader,watchNavigationWindow} from '../../lib/navigation-viewer-requests';

type Summary = {periodStart:string;periodEnd:string;followUpDays:number;eligibleEpisodes:number|null;observed:Record<string,number|null>;interpretation:string};
type Choice = {id:string;name:string};
const labels:Record<string,string> = {providerAcknowledged:'Provider acknowledged receipt',providerReportedService:'Provider reported service',residentReportedHelp:'Resident reported help',residentRequestedFurtherHelp:'Resident requested more help'};

function PrivateMeasures({actor}:{actor:string}) {
  const [choices,setChoices]=useState<Choice[]>([]);
  const [note,setNote]=useState('');
  const [result,setResult]=useState<Summary|null>(null);
  const [busy,setBusy]=useState(false);
  const [requests]=useState(()=>new NavigationRequestFence());
  const opened=useRef(false);
  const conceal=useCallback(()=>{
    requests.clear();
    setResult(null);setChoices([]);setNote('');setBusy(false);
  },[requests]);
  const load=useCallback(async(id?:string)=>{
    opened.current=true;
    const signal=requests.start();
    setResult(null);setChoices([]);setNote('Checking authorized access…');setBusy(true);
    try {
      const query=id ? new URLSearchParams({view:'measures',organizationId:id}) : new URLSearchParams({view:'measurement-organizations'});
      const response=await fetch(navigationEndpoint+'?'+query,{cache:'no-store',credentials:'same-origin',signal,headers:{[viewerHeader]:actor}});
      if(!requests.accepts(signal))return;
      if(!response.ok || response.headers.get(viewerHeader)!==actor) {
        setNote(response.status===403?'This account has no measurement role here.':'Access could not be confirmed. Sign in and check again.');
        return;
      }
      const data=await response.json();
      if(!requests.accepts(signal))return;
      if(id) {
        if(!data.observed)throw Error('Missing summary');
        setResult(data);setNote('');
      } else {
        if(!Array.isArray(data.organizations))throw Error('Missing organizations');
        setChoices(data.organizations);
        setNote(data.organizations.length?'Choose the organization to review.':'No organization has granted this account a measurement role.');
      }
    } catch {
      if(requests.accepts(signal))setNote('Private measures are unavailable.');
    } finally {
      if(requests.accepts(signal))setBusy(false);
    }
  },[actor,requests]);

  useEffect(()=>{
    const stop=watchNavigationWindow(()=>flushSync(conceal),()=>{if(opened.current)void load();});
    return ()=>{stop();requests.clear();};
  },[conceal,load,requests]);

  return <>
    <button className="quiet" disabled={busy} onClick={()=>void load()}>Check my access to measures</button>
    {choices.map(p=><button className="quiet" key={p.id} disabled={busy} onClick={()=>void load(p.id)}>{p.name}</button>)}
    <p role="status">{note}</p>
    {result&&<><p>Enrollment window {result.periodStart.slice(0,10)} to {result.periodEnd.slice(0,10)} (end excluded). Follow-up: {result.followUpDays} days.</p>
      <dl><dt>Eligible episodes</dt><dd>{result.eligibleEpisodes??'Count withheld'}</dd>
        {Object.entries(labels).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{result.observed[k]??'Count withheld'}</dd></div>)}</dl><p>{result.interpretation}</p></>}
  </>;
}

function AccountMeasures() {
  const {isLoaded,userId,sessionId}=useAuth();
  if(!isLoaded)return <p role="status">Checking your sign-in…</p>;
  if(!userId || !sessionId)return <p>Sign in with your organization to view its grouped follow-up measures.</p>;
  return <PrivateMeasures key={userId+'/'+sessionId} actor={userId}/>;
}

export default function OrganizationMeasures({identityEnabled}:{identityEnabled:boolean}) {
  return <details><summary>Review authorized organization outcomes</summary>
    <p>These measures use consenting episodes and suppress small groups. A provider report and a resident’s account answer different questions.</p>
    {identityEnabled ? <AccountMeasures/> : <p>Private organization measures require verified sign-in.</p>}
  </details>;
}
