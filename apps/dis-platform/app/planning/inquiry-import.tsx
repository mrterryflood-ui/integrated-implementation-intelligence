'use client';
import {useEffect,useRef,useState} from 'react';
import {validatePanoramaInquiryTransfer,validatePanoramaInquirySnapshot,canonicalInquiryJson,inquiryDigest,type InquiryTransfer} from '../../lib/panorama-inquiry-transfer';

type Props={organizationId:string;organizationName:string;disabled?:boolean;onImported:(record:any)=>void};
/** User-mediated local review followed by a single private, server-validated save. */
export default function InquiryImport(props:Props){return <ImportForOrganization key={props.organizationId} {...props}/>;}
function ImportForOrganization({organizationId,organizationName,disabled=false,onImported}:Props){
 const [bundle,setBundle]=useState<InquiryTransfer|null>(null),[filename,setFilename]=useState('');
 const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const requestId=useRef(''),lifetime=useRef(0),selection=useRef(0);
 useEffect(()=>{const epoch=++lifetime.current;return()=>{if(lifetime.current===epoch)lifetime.current++;};},[]);
 async function choose(file:File|undefined){
  const epoch=lifetime.current,revision=++selection.current;
  setBundle(null);setConfirmed(false);setError('');setNotice('');setFilename(file?.name||'');requestId.current='';
  if(!file)return;
  setBusy(true);
  try{
   if(file.size<1||file.size>1048576)throw Error('Choose an inquiry JSON file up to 1 MiB. Larger selections must be scoped in the originating investigation; no record will be silently shortened.');
   const parsed:unknown=JSON.parse(await file.text());
   const validated=await validatePanoramaInquiryTransfer(parsed);
   if(lifetime.current!==epoch||selection.current!==revision)return;
   setBundle(validated);requestId.current=crypto.randomUUID();
   setNotice('File checked locally. Review the complete included records before saving a private copy.');
  }catch(cause){if(lifetime.current===epoch&&selection.current===revision)setError(cause instanceof SyntaxError?'This file is not valid JSON. Export the inquiry bundle from its originating investigation and try again.':cause instanceof Error?cause.message:'The inquiry could not be read.');}
  finally{if(lifetime.current===epoch&&selection.current===revision)setBusy(false);}
 }
 async function save(){
  if(!bundle||!confirmed||busy||disabled||!requestId.current)return;
  const epoch=lifetime.current,revision=selection.current;setBusy(true);setError('');setNotice('Saving a private inquiry copy…');
  try{
   const response=await fetch('/api/organizations',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'import-panorama-inquiry',organizationId,requestId:requestId.current,confirmedPublicAggregate:true,bundle})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(data.error||'The private copy could not be confirmed. Retry keeps the same request identity.');
   const row=data.result,snapshot=await validatePanoramaInquirySnapshot(row?.body?.panoramaInquiry);
   const expectedHash=await inquiryDigest(canonicalInquiryJson(bundle));
   if(row?.kind!=='draft'||row.visibility!=='private'||row.organization_id!==organizationId||snapshot.bundle.bundleId!==bundle.bundleId||snapshot.custody.organizationId!==organizationId||snapshot.custody.bundleSha256!==expectedHash)throw Error('The returned draft did not match this inquiry and destination. Refresh the workspace to inspect any saved copy before retrying.');
   if(lifetime.current!==epoch||selection.current!==revision)return;
   setBundle(null);setConfirmed(false);setFilename('');requestId.current='';
   setNotice('Private copy saved. Review and edit the planning draft before choosing whether to share it.');onImported(row);
  }catch(cause){if(lifetime.current===epoch&&selection.current===revision){setNotice('');setError(cause instanceof Error?cause.message:'The private copy could not be confirmed.');}}
  finally{if(lifetime.current===epoch&&selection.current===revision)setBusy(false);}
 }
 return <section className="org-card" aria-label="Continue a scientific inquiry">
  <h3>Bring an investigation into the plan</h3>
  <p>Import the inquiry JSON exported by BetterScience or Panorama Rosetta. Review its question, selected evidence, perspectives, connections and limitations, then create a private draft in {organizationName}. The original investigation remains separate.</p>
  <label>Inquiry JSON file<input type="file" accept=".json,application/json" disabled={disabled||busy} onChange={event=>void choose(event.target.files?.[0])}/></label>
  {bundle&&<div className="org-import-review">
   <h4>{bundle.question}</h4><p>{bundle.purpose}</p>
   <p>{filename} · {bundle.records.length} included record(s), including dependencies · reported origin: {bundle.origin.application}, revision {bundle.origin.revision}.</p>
   <p>Exclusions and analytical choices remain within the original records. Their absence from a summary does not mean none were made. To change the selection, return to the original investigation and export a new complete bundle.</p>
   <details><summary>Review included records and limitations</summary>{bundle.records.map(record=><article key={record.id} className="org-source"><h4>{record.title}</h4><p>{record.kind} · revision {record.revision}</p><p>{record.summary}</p><p><strong>Limits:</strong> {record.limitations}</p><details><summary>Full original record</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{record.payloadJson}</pre></details></article>)}</details>
   <label className="org-check"><input type="checkbox" checked={confirmed} disabled={disabled||busy} onChange={event=>setConfirmed(event.target.checked)}/> I reviewed all included records and confirm that this complete copy contains only public aggregate or synthetic material. It contains no individual patient or confidential records.</label>
   <button type="button" disabled={disabled||busy||!confirmed} onClick={()=>void save()}>{busy?'Saving private inquiry…':'Create private inquiry draft'}</button>
  </div>}
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="org-alert">{error}</p>}
  <p className="org-muted">Checking a fingerprint does not authenticate the exporting application or verify a scientific claim. Saving is separate from sharing, AI review and organizational approval.</p>
 </section>;
}
