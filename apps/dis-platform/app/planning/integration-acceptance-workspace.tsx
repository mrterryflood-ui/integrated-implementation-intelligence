'use client';
import {useEffect,useRef,useState} from 'react';
import {INTEGRATION_CHECKS,type IntegrationAcceptanceWorkspace,type IntegrationProvider,type IntegrationStatus} from '../../lib/integrations/acceptance-contract';

async function request(organizationId:string,body?:unknown,signal?:AbortSignal){
 const url='/api/organizations/integrations'+(body?'':'?'+new URLSearchParams({organizationId}));
 const response=await fetch(url,{cache:'no-store',credentials:'same-origin',signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({error:'The connection record could not be read.'}));
 if(!response.ok)throw Error(data.error||'The connection record could not be saved.');return data.result;
}
const names:Record<IntegrationProvider,string>={cms_marketplace:'CMS Marketplace preview',google_drive:'Google Drive intake'};
const labels:Record<IntegrationStatus['state'],string>={SETUP_REQUIRED:'Setup needed',DEPLOYMENT_IDENTITY_REQUIRED:'Deployment identity needed',NOT_OBSERVED:'No exchange recorded',EXCHANGE_FAILED:'Latest check did not succeed',REVIEW_REQUIRED:'Exchange observed · owner review pending',RECORDED_ACCEPTANCE:'Scoped acceptance recorded',STALE:'New evidence needed',REVOKED:'Acceptance withdrawn'};

export default function IntegrationAcceptanceWorkspace({organizationId}:{organizationId:string}){
 const [workspace,setWorkspace]=useState<IntegrationAcceptanceWorkspace|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const mounted=useRef(true),generation=useRef(0);
 useEffect(()=>{mounted.current=true;const version=++generation.current,controller=new AbortController();setWorkspace(null);setError('');setLoading(true);
  request(organizationId,undefined,controller.signal).then(value=>{if(mounted.current&&generation.current===version)setWorkspace(value);}).catch(e=>{if(mounted.current&&generation.current===version&&!controller.signal.aborted)setError(e.message);}).finally(()=>{if(mounted.current&&generation.current===version)setLoading(false);});
  return()=>{mounted.current=false;generation.current++;controller.abort();};
 },[organizationId]);
 const refresh=async()=>{const version=generation.current;const value=await request(organizationId);if(mounted.current&&version===generation.current)setWorkspace(value);};
 return <section className="org-card" aria-labelledby="connection-acceptance-heading"><h3 id="connection-acceptance-heading">Connection evidence and acceptance</h3>
  <p>Keep a successful controlled exchange separate from the owner’s review of the remaining cases. Acceptance applies only to the recorded organization, running revision and configuration.</p>
  {loading&&<p role="status">Loading this workspace’s connection evidence…</p>}{error&&<p role="alert">{error} <button disabled={busy} onClick={()=>{setBusy(true);setError('');void refresh().catch(e=>setError(e.message)).finally(()=>setBusy(false));}}>Try again</button></p>}
  {workspace&&<><p>{workspace.notice}</p>{workspace.canRecord&&workspace.statuses.map(status=><Connection key={organizationId+':'+status.provider} organizationId={organizationId} status={status} refresh={refresh}/>)}</>}
 </section>;
}
function Connection({organizationId,status,refresh}:{organizationId:string;status:IntegrationStatus;refresh:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[synthetic,setSynthetic]=useState(false),[state,setState]=useState('TX'),[year,setYear]=useState(new Date().getUTCFullYear()+1),[zip,setZip]=useState('78701'),[source,setSource]=useState('');
 const [checked,setChecked]=useState<string[]>([]),[completed,setCompleted]=useState(''),[reference,setReference]=useState(''),[fingerprint,setFingerprint]=useState(''),[days,setDays]=useState(7),[expiresAt,setExpiresAt]=useState(()=>new Date(Date.now()+7*86400000-5000).toISOString()),[attested,setAttested]=useState(false),[reason,setReason]=useState('operator_hold');
 const mounted=useRef(true),pending=useRef<{identity:string;body:Record<string,unknown>}|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{setChecked([]);setAttested(false);setCompleted('');setReference('');setFingerprint('');pending.current=null;},[status.observation?.id,status.binding?.configurationSha256,status.binding?.sourceRevision,status.binding?.deploymentId,status.review?.revoked_at]);
 const submit=async(action:string,fields:Record<string,unknown>)=>{
  // Reuse an identical request after an ambiguous transport failure; edits get a new identity.
  const identity=JSON.stringify({action,organizationId,provider:status.provider,...fields});
  if(pending.current?.identity!==identity)pending.current={identity,body:{action,organizationId,provider:status.provider,requestId:crypto.randomUUID(),...fields}};
  setBusy(true);setError('');setNotice('');
  try{const result=await request(organizationId,pending.current.body);if(!mounted.current)return;pending.current=null;setNotice(action==='probe'?(result.observation.state==='observed_success'?'The synthetic exchange was observed. Review the remaining cases before recording acceptance.':'The exchange did not succeed. The safe failure code was retained; correct the cause before a new check.'):action==='accept'?'Your scoped acceptance and separate owner attestation were retained.':'Acceptance was withdrawn; its history remains available.');await refresh();}
  catch(e){if(mounted.current)setError(e instanceof Error?e.message:'The request could not be confirmed. Retrying unchanged inputs reuses the same request.');}finally{if(mounted.current)setBusy(false);}
 };
 const observed=status.observation,review=status.review,canProbe=status.configured&&status.bindingReady;
 const canAccept=!!observed&&observed.state==='observed_success'&&status.state==='REVIEW_REQUIRED'&&canProbe;
 return <article className="org-card"><h4>{names[status.provider]}</h4><p role="status"><strong>{labels[status.state]}</strong></p><p>{status.notice}</p>
  {observed&&<p>Server observation: {observed.state==='observed_success'?'successful synthetic exchange':'unsuccessful exchange'} · {new Date(observed.observed_at).toLocaleString()} · {String(observed.result.code)}</p>}
  {review&&<p>Owner’s review recorded {new Date(review.created_at).toLocaleString()} · expires {new Date(review.expires_at).toLocaleString()}{review.revoked_at?' · withdrawn':''}. Review cases are owner-reported; the evidence reference and hash are retained without automatically validating the report’s truth.</p>}
  <details><summary>Inspect scope and retained evidence</summary><p>Configuration fingerprints identify changes; they contain no credential values. No acceptance here approves a document, completes enrollment, proves actual-user acceptance or grants deployment authority.</p>
   {status.binding?<dl><dt>Environment</dt><dd>{status.binding.environmentId}</dd><dt>Deployment</dt><dd>{status.binding.deploymentId}</dd><dt>Source revision</dt><dd style={{overflowWrap:'anywhere'}}>{status.binding.sourceRevision}</dd><dt>Configuration fingerprint</dt><dd style={{overflowWrap:'anywhere'}}>{status.binding.configurationSha256}</dd></dl>:<p>Current deployment identity is unavailable.</p>}
   {review&&<p style={{overflowWrap:'anywhere'}}>Owner evidence: {review.evidence_reference}<br/>SHA-256: {review.evidence_sha256}</p>}
   {observed&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(observed.result,null,2)}</pre>}
  </details>
  <details><summary>Run a controlled connection check</summary><p>This makes a real provider request only when you press the button. Use a synthetic example and keep real household, research-participant and private client information out of it.</p>
   <fieldset disabled={busy||!canProbe}><legend>Synthetic example</legend>{status.provider==='cms_marketplace'?<><p>The request uses one fictional 40-year-old nonsmoker and no financial-help request. Only year and result counts enter the receipt.</p><label>State abbreviation<input aria-label="Connection check state" value={state} maxLength={2} onChange={e=>setState(e.target.value.toUpperCase())}/></label><label>Coverage year<input aria-label="Connection check year" type="number" min={2014} max={2100} value={year} onChange={e=>setYear(Number(e.target.value))}/></label><label>ZIP code<input aria-label="Connection check ZIP" inputMode="numeric" value={zip} maxLength={5} onChange={e=>setZip(e.target.value)}/></label></>:<><label>Sanitized test-file link<input aria-label="Connection check Drive file" type="url" value={source} onChange={e=>setSource(e.target.value)} maxLength={1000}/></label><p>Use a direct file in the dedicated shared intake folder. Content is read for this controlled check; only its representation, byte count and fingerprint are retained here. The file’s name, link and content are not retained in this receipt.</p></>}
   <label className="org-check"><input type="checkbox" checked={synthetic} onChange={e=>setSynthetic(e.target.checked)}/> I have authorized this synthetic test and confirmed it contains no real family or private client information.</label>
   <button disabled={!synthetic||busy} onClick={()=>void submit('probe',{sanitizedFixture:true,fixture:status.provider==='cms_marketplace'?{state,year,zipcode:zip}:{sourceUrl:source}})}>Run and retain controlled exchange</button></fieldset>
   {!canProbe&&<p>Configure the provider and bind this running deployment first. Credentials belong in the protected host settings.</p>}
  </details>
  <details><summary>Record the completed owner review</summary><p>Execute every case below against this same configuration. Leave cases unchecked until completed successfully. Record the sanitized evidence file and its exact fingerprint; no private records or keys belong in that file.</p>
   <fieldset disabled={busy||!canAccept}><legend>Required cases</legend>{INTEGRATION_CHECKS[status.provider].map(([id,label])=><label key={id} className="org-check"><input type="checkbox" checked={checked.includes(id)} onChange={e=>setChecked(current=>e.target.checked?[...current,id]:current.filter(value=>value!==id))}/> Executed and passed: {label}</label>)}
    <label>When this case batch finished (your local time)<input aria-label="Connection case completion time" type="datetime-local" value={completed} onChange={e=>setCompleted(e.target.value)}/></label>
    <label>Sanitized repository evidence path<input aria-label="Connection evidence path" value={reference} placeholder="docs/assurance/connection-checks.json" maxLength={240} onChange={e=>setReference(e.target.value)}/></label>
    <label>Evidence file SHA-256<input aria-label="Connection evidence SHA-256" value={fingerprint} maxLength={64} onChange={e=>setFingerprint(e.target.value.toLowerCase())}/></label>
    <label>Review again within<select value={days} onChange={e=>{const value=Number(e.target.value);setDays(value);setExpiresAt(new Date(Date.now()+value*86400000-5000).toISOString());}}><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label>
    <label className="org-check"><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)}/> I inspected the referenced evidence and confirm these cases actually passed. This is my recorded review, separate from the server’s synthetic exchange observation.</label>
    <button disabled={busy||!attested||checked.length!==INTEGRATION_CHECKS[status.provider].length||!completed||!reference||!/^[a-f0-9]{64}$/.test(fingerprint)} onClick={()=>{const time=new Date(completed);if(!Number.isFinite(time.getTime())){setError('Enter the actual completed case time.');return;}void submit('accept',{observationId:observed?.id,evidenceReference:reference,evidenceSha256:fingerprint,checks:checked.map(id=>({id,result:'passed',executedAt:time.toISOString()})),expiresAt,ownerAttestation:true});}}>Record scoped acceptance</button>
   </fieldset>{!canAccept&&<p>A successful fresh exchange for this configuration is required before the remaining review can be accepted.</p>}
  </details>
  {review&&!review.revoked_at&&<details><summary>Withdraw this acceptance</summary><label>Reason<select value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}><option value="operator_hold">Operator hold</option><option value="evidence_invalid">Evidence is no longer valid</option><option value="permissions_changed">Permissions changed</option><option value="configuration_changed">Configuration changed</option><option value="source_changed">Source changed</option></select></label><button disabled={busy} onClick={()=>void submit('revoke',{acceptanceId:review.id,reason})}>Withdraw acceptance and retain history</button></details>}
  {busy&&<p role="status">Saving the connection record…</p>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 </article>;
}
