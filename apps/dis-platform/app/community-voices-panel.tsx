'use client';
import {useEffect,useState} from 'react';
import {TOPICS,type Voice} from '../lib/community-voices';

/** Lived experience, always labeled as experience and kept apart from evidence.
 * New posts go to a review queue; only approved posts are shown here. */
export default function CommunityVoicesPanel({signedIn}:{signedIn:boolean}){
 const [voices,setVoices]=useState<Voice[]|null>(null),[state,setState]=useState<'idle'|'error'>('idle');
 const [open,setOpen]=useState(false),[form,setForm]=useState({body:'',topic:TOPICS[0] as string,displayName:'',place:''}),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch('/api/community-voices').then(r=>r.ok?r.json():Promise.reject()).then(d=>setVoices(d.voices||[])).catch(()=>setState('error'));},[]);
 const send=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMsg('');
  try{const r=await fetch('/api/community-voices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'submit',...form})});const d=await r.json().catch(()=>({}));
   if(r.ok){setMsg('Thank you. Your story is in the review queue and will appear once a moderator approves it.');setForm(f=>({...f,body:''}));setOpen(false);}else setMsg(d.error||'Could not send right now.');}
  catch{setMsg('Could not send right now.');}finally{setBusy(false);}};
 return <div className="pw-voices">
  <h3>Community voices</h3>
  <p className="pw-voices-label">Lived experience — shared by real people, reviewed before it appears, and never counted as evidence.</p>
  {state==='error'?<p className="pw-note">Community Voices could not load right now.</p>:voices===null?<p className="pw-note">Loading voices…</p>:voices.length===0?<p className="pw-note">No stories have been approved yet. Be the first to share.</p>:
   <ul className="pw-voice-list">{voices.slice(0,4).map(v=><li key={v.id}><blockquote>{v.body}</blockquote><small>{v.display_name||'Community member'}{v.place?` · ${v.place}`:''} · {v.topic}</small></li>)}</ul>}
  {msg&&<p className="pw-note" role="status">{msg}</p>}
  {signedIn?(open?<form className="pw-voice-form" onSubmit={send}>
   <label>Topic<select value={form.topic} onChange={e=>setForm({...form,topic:e.target.value})}>{TOPICS.map(t=><option key={t}>{t}</option>)}</select></label>
   <label>Your story<textarea required minLength={20} maxLength={1500} value={form.body} onChange={e=>setForm({...form,body:e.target.value})} placeholder="What happened, and what helped or got in the way? Leave out health details, ID numbers or other people’s names."/></label>
   <label>Name to show (optional)<input maxLength={60} value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})} placeholder="e.g. first name or initials"/></label>
   <label>Place (optional)<input maxLength={80} value={form.place} onChange={e=>setForm({...form,place:e.target.value})} placeholder="City or county"/></label>
   <div className="pw-tour-ctl"><button type="button" onClick={()=>setOpen(false)}>Cancel</button><button type="submit" className="pw-next" disabled={busy}>{busy?'Sending…':'Send for review'}</button></div>
  </form>:<button type="button" className="pw-pin" onClick={()=>setOpen(true)}>Share your experience</button>):<p className="pw-note">Sign in to share your experience.</p>}
 </div>;
}
