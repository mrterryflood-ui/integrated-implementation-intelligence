'use client';
import {useState} from 'react';
import Link from 'next/link';
import {COMPARISON_BOUNDARY,COMPARISON_MEASURES,JOURNEY_COMPARISONS} from '../../../lib/connected-journey';

export default function ComparisonExplorer(){
 const [id,setId]=useState(JOURNEY_COMPARISONS[0].id);
 const scenario=JOURNEY_COMPARISONS.find(item=>item.id===id)!;
 return <>
  <p className="journey-note"><strong>Illustrative design comparison.</strong> {COMPARISON_BOUNDARY}</p>
  <div className="journey-tabs" role="group" aria-label="Choose a fictional journey">{JOURNEY_COMPARISONS.map(item=><button type="button" key={item.id} aria-pressed={id===item.id} onClick={()=>setId(item.id)}>{item.name}</button>)}</div>
  <section aria-labelledby="comparison-person" aria-live="polite">
   <h2 id="comparison-person">{scenario.name}: the decision in context</h2><p>{scenario.context}</p><p><strong>What matters:</strong> {scenario.priority}</p>
   <table className="journey-comparison"><caption style={{textAlign:'left',padding:'12px 0'}}>Same people, information, and service capacity; different coordination workflow</caption><thead><tr><th scope="col">Decision point</th><th scope="col">Without this platform</th><th scope="col">With this capability</th><th scope="col">What must be observed</th></tr></thead><tbody>{scenario.rows.map(row=><tr key={row.stage}><th scope="row">{row.stage}</th><td data-label="Without this platform"><p>{row.without}</p></td><td data-label="With this capability"><p>{row.withPlatform}</p></td><td data-label="What must be observed"><p>{row.verify}</p></td></tr>)}</tbody></table>
   <div className="journey-actions"><Link className="journey-button" href={scenario.next.href}>{scenario.next.label}</Link><button className="journey-button secondary" type="button" onClick={()=>window.print()}>Print this comparison</button></div>
   <h3>The work still depends on people and services</h3><ul className="journey-plain-list">{scenario.dependencies.map(item=><li key={item}>{item}</li>)}</ul>
  </section>
  <section aria-labelledby="comparison-evidence"><h2 id="comparison-evidence">Test the difference before claiming benefit</h2><p>Use competent existing practice as the comparator. Keep the same eligibility, staffing, service capacity, follow-up period, and access to official information as far as the study design permits. Record changes and competing explanations.</p><div className="journey-cards">{COMPARISON_MEASURES.map(item=><article className="journey-card" key={item.construct}><h3>{item.construct}</h3><p>{item.measure}</p><p className="journey-source">{item.limit}</p></article>)}</div></section>
  <section className="journey-bottom"><h2>The two paths inform one another</h2><p>A service problem can reveal a research question. A reviewed contribution can improve a tool or pathway. A family’s experience can challenge the original design. People choose what to share, and official changes return through the approval process.</p><div className="journey-actions"><Link className="journey-button secondary" href="/planning?view=implementation">Plan and measure implementation</Link><Link className="journey-button secondary" href="/#council">Investigate an open question</Link></div></section>
 </>;
}
