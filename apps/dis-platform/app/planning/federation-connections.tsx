'use client';
import {EXPERIENCE,type Experience} from '../../lib/referral-check-in';
import {useEffect,useState} from 'react';
const LABELS:Record<string,string>={PREPARED:'Prepared, not sent',DISPATCHING:'Dispatch in progress',UNCONFIRMED:'Delivery not confirmed',RECEIVED:'Received by the destination',ACCEPTED:'Responsibility accepted',APPLIED:'Applied to the destination workflow',OUTCOME_REPORTED:'Outcome reported, not independently verified',OUTCOME_VERIFIED:'Independently reviewed outcome',REJECTED:'Rejected',REVOKED:'Further use revoked'};
async function request(organizationId:string,action?:unknown){const response=await fetch('/api/organizations/federation'+(action?'':'?'+new URLSearchParams({organizationId})),action?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({organizationId,...action as object})}:{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error(data.error||'Connection unavailable');return data;}
function PrivateCheckIn({row,disabled,save}:{row:any;disabled:boolean;save:(experience:string)=>void}){
 const [value,setValue]=useState('');
 const current=row.checkIn;
 const label=EXPERIENCE[current?.experience as Experience];
 return <fieldset disabled={disabled}>
  <legend>My private service check-in</legend>
  {label&&<p>My last report · {label} · {current.updated_at}</p>}
  <p>Choose only what you experienced. Your private workspace keeps revisions. Saving does not notify the provider, close a task or verify an outcome.</p>
  <label>What happened with this referral?
   <select value={value} onChange={e=>setValue(e.target.value)}>
    <option value="">Choose an update</option>
    {Object.entries(EXPERIENCE).map(([id,name])=><option key={id} value={id}>{name}</option>)}
   </select>
  </label>
  <button type="button" disabled={!value||value===current?.experience} onClick={()=>save(value)}>Save my private update</button>
  {['waiting','blocked','received_open'].includes(current?.experience)&&<p>Ask the coordinator to confirm a backup and a follow-up date. In the U.S., <a href="tel:211">call 211</a> for other options.</p>}
 </fieldset>
}
type ConnectionProps={organizationId:string;subject:string;sourceRecord?:any;onInspect:(id:string)=>void};
export default function FederationConnections(props:ConnectionProps){
 return <ConnectionPanel key={JSON.stringify([props.organizationId,props.subject])} {...props}/>;
}
function ConnectionPanel({organizationId,subject,onInspect}:ConnectionProps){
 const [snapshot,setSnapshot]=useState<any>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[sources,setSources]=useState<any[]>([]),[sourceId,setSourceId]=useState(''),[linkId,setLinkId]=useState(''),[programId,setProgramId]=useState(''),[summary,setSummary]=useState(''),[reviewDate,setReviewDate]=useState(''),[consentDate,setConsentDate]=useState(''),[confirmed,setConfirmed]=useState(false),[requestId,setRequestId]=useState('');
 const [preview,setPreview]=useState<any>(null),[clock,setClock]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{if(!preview)return;const delay=Date.parse(preview.expiresAt)-Date.now();if(!Number.isFinite(delay)||delay<=0){setPreview(null);return;}const timer=setTimeout(()=>setPreview(null),Math.min(delay,30000));return()=>clearTimeout(timer);},[preview]);
 const source=sources.find(s=>s.id===sourceId),links=(snapshot?.links||[]).filter((l:any)=>l.sender_app==='dis'&&l.state==='VERIFIED'&&Date.parse(l.expires_at)>clock);
 const reload=async()=>{setPreview(null);setSnapshot(await request(organizationId));};
 async function execute(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work();}catch(e){setPreview(null);setError(e instanceof Error?e.message:'Connection action failed');}finally{setBusy(false);}}
 useEffect(()=>{let active=true;request(organizationId).then(data=>{if(active)setSnapshot(data);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[organizationId]);
 useEffect(()=>{setConfirmed(false);setRequestId('');},[sourceId,linkId,programId,summary,reviewDate,consentDate]);
 async function loadSources(){const r=await fetch('/api/organizations?'+new URLSearchParams({organizationId,kind:'draft,submission,baseline,evidence'}),{cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error||'Sources unavailable');setSources(data.records.filter((s:any)=>s.owner_subject===subject));}
 async function act(action:string,row?:any){const result=await request(organizationId,{action,...(row?{id:row.id,version:row.version}:{}),...(action==='accept-report'?{reviewedPayloadSha256:preview?.payloadSha256}:{})});if(action==='preview-report'){setPreview(result);return;}if(['revoke','accept-report'].includes(action)){setPreview(null);
  setNotice((action==='accept-report'?'Report saved privately.':'Further use withdrawn locally.')+' Receipt delivery still requires confirmation.');
  try{await request(organizationId,{action:'sync-receipts'});}
  catch{await reload();throw Error('Acknowledgment unavailable. Retry pending receipt delivery instead of repeating the original action.');}
 }await reload();setNotice(action==='dispatch'?'Dispatch attempted. Read the retained receipt status below; an unconfirmed transfer must not be assumed delivered.':action==='accept-report'?'The source report was added to your private evidence. It does not establish benefit.':'The action and available acknowledgments are recorded below.');}
 return <section className="org-card" aria-labelledby="federation-title"><h3 id="federation-title">Private care-coordination connections</h3><p>Transfer a specific referral through a verified connection. Your organization, identity, source record, purpose and consent remain attached to the handoff.</p>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {snapshot&&!snapshot.configured&&<p className="org-notice">Private handoffs are not configured for this application. Retained history remains visible; no live connection is claimed.</p>}
 <div className="org-actions"><button disabled={busy} onClick={()=>execute(reload)}>Refresh connections and receipts</button><button disabled={busy||!snapshot?.configured} onClick={()=>execute(()=>act('sync-receipts'))}>Retry pending receipt delivery</button></div>
 {snapshot?.receiptDelivery&&<p>Receipt delivery: {snapshot.receiptDelivery.acknowledged} acknowledged; {snapshot.receiptDelivery.pending} pending, including {snapshot.receiptDelivery.exhausted} requiring operator investigation after the retry limit. This count is separate from service outcomes.</p>}
 <details><summary>Prepare a referral</summary>
 {!links.length?<p>Your organization has not established a verified outbound connection for this account. Account ownership and destination authority must be confirmed before information can move.</p>:<>
 <button disabled={busy} onClick={()=>execute(loadSources)}>Load my source records</button>
 <div className="org-form-grid"><label>My exact source record<select value={sourceId} onChange={e=>setSourceId(e.target.value)}><option value="">Choose a record</option>{sources.map(s=><option key={s.id} value={s.id}>{s.title} · v{s.version}</option>)}</select></label>
 <label>Verified destination<select value={linkId} onChange={e=>setLinkId(e.target.value)}><option value="">Choose a connection</option>{links.map((l:any)=><option key={l.id} value={l.id}>{l.recipient_app} · {l.recipient_tenant}</option>)}</select></label>
 <label>Destination program identifier<input value={programId} maxLength={128} onChange={e=>setProgramId(e.target.value)}/></label>
 <label>Requested review by<input type="datetime-local" value={reviewDate} onChange={e=>setReviewDate(e.target.value)}/></label><label>Consent expires<input type="datetime-local" value={consentDate} onChange={e=>setConsentDate(e.target.value)}/></label></div>
 <label>The exact request the destination will receive<textarea value={summary} maxLength={2000} onChange={e=>setSummary(e.target.value)}/></label>
 <p>The destination receives this request, program identifier and review date, together with a reference to the selected source version. The full source document and your sign-in credentials are not included. The destination checks program availability; this request does not establish eligibility.</p>
 {source&&<p><button onClick={()=>onInspect(source.id)}>Inspect source before sharing</button> <small className="org-digest">v{source.version} · {source.digest}</small></p>}
 <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed this exact request and authorize its use by this destination for care coordination until the stated expiry.</label>
 <button disabled={busy||!snapshot?.configured||!confirmed||!source||!linkId||!programId.trim()||!summary.trim()||!reviewDate||!consentDate} onClick={()=>execute(async()=>{const id=requestId||crypto.randomUUID();setRequestId(id);await request(organizationId,{action:'prepare',disclosure:{requestId:id,linkId,confirmed:true,consentExpiresAt:new Date(consentDate).toISOString(),payload:{schemaVersion:'iss.care-referral.v1',serviceProgramId:programId,requestSummary:summary,reviewBy:new Date(reviewDate).toISOString(),sourceRecord:{id:source.id,version:source.version,sha256:source.digest}}}});await reload();setNotice('Prepared and retained. Review the exact handoff below, then choose Send within its five-minute dispatch window.');})}>Prepare for final review</button>
 </>}
 </details>
 <h4>Transfer history</h4>{snapshot?.transfers?.length===0&&<p>No transfers are recorded for this account in this organization.</p>}
 {(snapshot?.transfers||[]).map((row:any)=><details key={row.id}><summary>{row.direction==='OUTBOUND'?'To '+row.envelope.recipientAppId:'From '+row.envelope.senderAppId} — {LABELS[row.state]||row.state}</summary><p>Purpose: care coordination. Consent expires {row.envelope.consent.expiresAt}.</p><p>Transfer: <small>{row.id}</small></p><p>{row.bodyRetained?'Transfer body available until '+row.payload_retention_until:'Transfer body unavailable; signed history remains.'} {row.payload_purge_reason||''}</p>{row.payload&&<pre className="org-json">{JSON.stringify(row.payload,null,2)}</pre>}{preview?.transferId===row.id&&Date.parse(preview.expiresAt)>clock&&<section><p>Source consent was rechecked for this preview. It expires {preview.expiresAt}.</p><pre className="org-json">{JSON.stringify(preview.payload,null,2)}</pre></section>}<p className="org-digest">Payload fingerprint: {row.envelope.payloadSha256}</p>
 <div className="org-actions">{row.direction==='OUTBOUND'&&['PREPARED','UNCONFIRMED'].includes(row.state)&&<button disabled={busy||!snapshot.configured||!row.bodyRetained||Date.parse(row.envelope.expiresAt)<=clock} onClick={()=>execute(()=>act('dispatch',row))}>Send this exact handoff</button>}{row.direction==='OUTBOUND'&&row.state==='DISPATCHING'&&row.dispatch_lease_until&&Date.parse(row.dispatch_lease_until)<=clock&&<button disabled={busy||!snapshot.configured} onClick={()=>execute(()=>act('recover-dispatch',row))}>Recover interrupted dispatch</button>}{row.direction==='OUTBOUND'&&row.state!=='REVOKED'&&<button disabled={busy||!snapshot.configured} onClick={()=>execute(()=>act('revoke',row))}>Withdraw further-use consent and notify destination</button>}{row.direction==='INBOUND'&&row.state==='RECEIVED'&&row.bodyRetained&&<><button disabled={busy||!snapshot.configured} onClick={()=>execute(()=>act('preview-report',row))}>Check consent and preview report</button><button disabled={busy||!snapshot.configured||preview?.transferId!==row.id||Date.parse(preview?.expiresAt||'')<=clock||!preview?.payloadSha256} onClick={()=>execute(()=>act('accept-report',row))}>Accept responsibility and retain this exact report</button></>}</div>
 {row.direction==='OUTBOUND'&&['RECEIVED','ACCEPTED','APPLIED','OUTCOME_REPORTED','OUTCOME_VERIFIED'].includes(row.state)&&
  <PrivateCheckIn key={row.checkIn?.version??0} row={row} disabled={busy||Date.parse(row.envelope.consent.expiresAt)<=clock}
   save={experience=>execute(async()=>{
    await request(organizationId,{action:'check-in',checkIn:{transferId:row.id,expectedVersion:row.checkIn?.version??0,experience,confirmed:true}});
    setNotice('Your update was saved privately. No partner was contacted.');
    await reload();
   })}/>}
 {row.direction==='OUTBOUND'&&row.state==='PREPARED'&&<p>Dispatch expires {row.envelope.expiresAt}. If it expires, inspect the history before preparing a fresh request.</p>}
 <ul>{(snapshot.receipts||[]).filter((r:any)=>r.transfer_id===row.id).map((r:any)=><li key={r.receipt.receiptId}>{LABELS[r.receipt.status]||r.receipt.status} · {r.receipt.issuedAt} · {r.receipt.actorRef}{r.delivery_state&&` · receipt delivery: ${r.delivery_state}`}{r.receipt.issuerAppId==='dis'&&r.receipt.status==='APPLIED'&&<button onClick={()=>onInspect(r.receipt.evidence.recordId)}>Open retained source report</button>}<details><summary>Evidence receipt</summary><pre className="org-json">{JSON.stringify({receipt:r.receipt,signature:r.signature,sha256:r.sha256},null,2)}</pre></details></li>)}</ul>
 </details>)}<p className="org-muted">A received referral does not prove an appointment, delivered service, diagnosis or improved outcome. Those require their own evidence and review.</p></section>;
}
