'use client';
import {useState} from 'react';

// Public visitors ask without signing in: the question is carried to the
// public Council on the home page. Workspace search and deep research stay
// behind sign-in on /planning, and are labeled as such before submission.
export const PUBLIC_QUESTION_KEY='dis:public-question';

export default function PersistentSearch(){const [question,setQuestion]=useState(''),[mode,setMode]=useState('public');
 return <form className="dis-persistent-search" aria-label="Persistent DIS question" onSubmit={e=>{e.preventDefault();if(!question.trim())return;const detail={question:question.trim(),mode};
  if(mode==='public'){try{sessionStorage.setItem(PUBLIC_QUESTION_KEY,detail.question);}catch{}if(location.pathname==='/'){window.dispatchEvent(new CustomEvent('dis:public-question',{detail:detail.question}));location.hash='council';}else location.assign('/#council');return;}
  if(location.pathname==='/planning')window.dispatchEvent(new CustomEvent('dis:question',{detail}));else{try{sessionStorage.setItem('dis:pending-question',JSON.stringify(detail));}catch{}location.assign('/planning');}}}>
 <a href="/" aria-label="DIS home">DIS</a><label htmlFor="persistent-dis-question">Ask your next question</label><input id="persistent-dis-question" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={1200} placeholder="What are you trying to understand or accomplish?"/><select aria-label="Where to ask" value={mode} onChange={e=>setMode(e.target.value)}><option value="public">Ask now (no sign-in)</option><option value="quick">Search my workspace (sign-in)</option><option value="deep">Deep research (sign-in)</option></select><button type="submit">Ask DIS</button><a href="/planning">Organization terminal</a>
 </form>;
}
