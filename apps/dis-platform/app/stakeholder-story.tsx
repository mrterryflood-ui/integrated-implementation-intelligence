'use client';
import Link from 'next/link';
import {useState} from 'react';
import {STARTERS} from '../lib/starter-dashboards';
/** The same family through each helper's eyes, ending in a dashboard that person can change. */
export default function StakeholderStory(){
 const [index,setIndex]=useState(0),view=STARTERS[index];
 return <section id="many-views" className="many-views" aria-labelledby="many-views-title">
  <h2 id="many-views-title">One family. Many people who can help. One shared story.</h2>
  <p>Today each office sees one piece. Choose a person to see what they notice, what they do and who they pass it to.</p>
  <div className="many-views-who" role="group" aria-label="Whose view">{STARTERS.map((item,at)=><button key={item.id} type="button" aria-pressed={at===index} onClick={()=>setIndex(at)}>{item.who}</button>)}</div>
  <div className="many-views-card" aria-live="polite">
   <dl><div><dt>Sees</dt><dd>{view.sees}</dd></div><div><dt>Does</dt><dd>{view.does}</dd></div><div><dt>Then involves</dt><dd>{view.next}</dd></div></dl>
   <div className="many-views-act"><Link prefetch={false} href={'/dashboard?start='+view.id}>Set up this dashboard</Link><Link prefetch={false} href={view.tool[0]}>{view.tool[1]}</Link>
    <button type="button" onClick={()=>setIndex((index+1)%STARTERS.length)}>Next person</button></div>
  </div>
  <p><small>Maya is fictional. These views show possible roles; no organization is contacted, and nobody’s records are shared.</small></p>
 </section>;
}
