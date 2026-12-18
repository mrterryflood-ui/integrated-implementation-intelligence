'use client';
import {useState} from 'react';
import {sendTotals} from '../../lib/progress-items';
const CHOICES=[['search.helped','Yes'],['search.notlocal','Not about my area'],['search.offtopic','Off topic'],['search.unclear','Hard to understand'],['search.wrong','Something is wrong']] as const;
/** One press adds one to a total. The question and answer are never sent. */
export default function SearchFeedback({austin}:{austin:boolean}){
 const [state,setState]=useState<'ready'|'sending'|'sent'|'failed'>('ready');
 return <section aria-labelledby="search-feedback"><h2 id="search-feedback">Did this help?</h2>{state==='sent'?<p role="status">Thank you. That was counted, without your question.</p>:<>
  <div className="search-next">{CHOICES.map(([id,label])=><button key={id} type="button" disabled={state==='sending'} onClick={async()=>{setState('sending');setState(await sendTotals(austin?'Austin':'Elsewhere',[id])?'sent':'failed');}}>{label}</button>)}</div>
  <p><small>We count your choice only. Your question is not sent with it.</small></p>{state==='failed'&&<p role="alert">That did not go through. Nothing was counted.</p>}</>}</section>;
}
