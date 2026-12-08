'use client';
import {useCallback,useEffect,useState} from 'react';
import type {Voice} from '../../../lib/community-voices';
type Data={reviewer:boolean,owner:boolean,queue:Voice[],moderators:{subject_id:string,display_name:string}[]};

/** Owner and approved moderators decide what appears in Community Voices. */
export default function ReviewClient(){
 const [d,setD]=useState<Data|null>(null),[err,setErr]=useState(''),[mod,setMod]=useState({subjectId:'',name:''}),[busy,setBusy]=useState(false);
 const load=useCallback(()=>fetch('/api/community-voices?view=review').then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Unavailable');setD(j);setErr('');}).catch(e=>setErr(e.message)),[]);
 useEffect(()=>{load();},[load]);
 const post=async(payload:object)=>{setBusy(true);try{const r=await fetch('/api/community-voices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const j=await r.json().catch(()=>({}));if(!r.ok)setErr(j.error||'Could not save.');else await load();}finally{setBusy(false);}};
 return <div style={{maxWidth:900,margin:'0 auto'}}>
  <a href="/" style={{color:'#2DD4BF'}}>← Panorama home</a>
  <h1 style={{fontSize:34,margin:'16px 0 6px'}}>Community Voices review</h1>
  <p style={{color:'#A9B4C6'}}>Nothing appears publicly until you approve it. Approve stories that are respectful and free of health details, ID numbers or other people’s private information.</p>
  {err&&<p role="alert" style={{color:'#FF7A59'}}>{err}</p>}
  {d&&!d.reviewer&&<p>You are signed in but not a moderator. Ask the owner to add your DIS user ID.</p>}
  {d?.reviewer&&<>
   <h2 style={{fontSize:22,marginTop:28}}>Waiting for review ({d.queue.length})</h2>
   {d.queue.length===0&&<p style={{color:'#A9B4C6'}}>The queue is empty.</p>}
   <ul style={{listStyle:'none',padding:0,display:'grid',gap:12}}>{d.queue.map(v=><li key={v.id} style={{background:'#111723',border:'1px solid #232C3B',borderRadius:14,padding:16}}>
    <p style={{margin:'0 0 8px',lineHeight:1.5}}>{v.body}</p><small style={{color:'#A9B4C6'}}>{v.display_name||'No name'}{v.place?` · ${v.place}`:''} · {v.topic} · {new Date(v.created_at).toLocaleString()}</small>
    <div className="pw-tour-ctl"><button type="button" disabled={busy} onClick={()=>post({action:'decide',id:v.id,decision:'REJECTED'})}>Reject</button><button type="button" className="pw-next" disabled={busy} onClick={()=>post({action:'decide',id:v.id,decision:'APPROVED'})}>Approve</button></div></li>)}</ul>
   {d.owner&&<section style={{marginTop:32}}><h2 style={{fontSize:22}}>Moderators</h2>
    <ul>{d.moderators.map(m=><li key={m.subject_id}>{m.display_name} <code>{m.subject_id}</code> <button type="button" onClick={()=>post({action:'remove-moderator',subjectId:m.subject_id})}>Remove</button></li>)}</ul>
    <form onSubmit={e=>{e.preventDefault();post({action:'add-moderator',...mod});}} style={{display:'flex',gap:8,flexWrap:'wrap'}}>
     <input aria-label="Moderator DIS user ID" placeholder="user_… (from their account page)" value={mod.subjectId} onChange={e=>setMod({...mod,subjectId:e.target.value})} style={{minHeight:44,flex:'1 1 260px'}}/>
     <input aria-label="Moderator name" placeholder="Name" value={mod.name} onChange={e=>setMod({...mod,name:e.target.value})} style={{minHeight:44}}/>
     <button type="submit" className="pw-next" style={{minHeight:44}}>Add moderator</button></form></section>}
  </>}
 </div>;
}
