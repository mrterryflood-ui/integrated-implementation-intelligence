'use client';
import Link from 'next/link';
import FrontDoors from '../front-doors';
import QuickExit from '../get-help/quick-exit';
import {usePanoramaSession} from '../panorama-session';
import {useMemo,useRef,useState} from 'react';
import {NEEDS_DOMAINS,STANDING_TEXT,providerSummary,scoreSelected,type Answer,type Answers,type DomainId} from '../../lib/needs-check';

const ANSWER_LABEL:Record<Answer,string>={often:'Yes, often',sometimes:'Sometimes',never:'No'};
const STANDING_CHIP={'needs-help':'bad','at-risk':'warn','doing-ok':'ok','unanswered':''} as const;

export default function NeedsClient(){
 const session=usePanoramaSession();
 const [selected,setSelected]=useState<DomainId[]>(session.navigationChoices),[step,setStep]=useState(0),[answers,setAnswers]=useState<Answers>({});
 const [share,setShare]=useState<DomainId[]>([]),[safetyOk,setSafetyOk]=useState(false),[copied,setCopied]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null);
 const chosen=NEEDS_DOMAINS.filter(d=>selected.includes(d.id));
 const done=step>chosen.length;
 const results=useMemo(()=>done?scoreSelected(selected,answers):[],[done,selected,answers]);
 const summary=providerSummary(results,share,safetyOk);
 const go=(n:number)=>{setStep(n);requestAnimationFrame(()=>{heading.current?.focus();window.scrollTo({top:0})});};
 const toggle=(id:DomainId)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
 const safetyChosen=selected.includes('safety');

 return <main className="rd" id="main-content">
  <QuickExit clear={()=>{setAnswers({});setSelected([]);setShare([]);setSafetyOk(false);}}/>
  <span className="eyebrow">Private self-check · nothing is saved or sent</span>
  {step===0&&<>
   <h1 ref={heading} tabIndex={-1}>Where do you stand — and what would help?</h1>
   <p className="lede">Pick every area you want help with. You'll answer a few short questions for each one, then get one plan with places to call — all at once.</p>
   <div className="row" style={{marginBottom:12}}>
    <button type="button" className="quiet" onClick={()=>setSelected(selected.length===NEEDS_DOMAINS.length?[]:NEEDS_DOMAINS.map(d=>d.id))}>{selected.length===NEEDS_DOMAINS.length?'Clear all':'Check everything'}</button>
    <span className="muted">{selected.length} of {NEEDS_DOMAINS.length} chosen</span>
   </div>
   <div className="grid" role="group" aria-label="Areas you want help with">
    {NEEDS_DOMAINS.map(d=><label key={d.id} className="choice" data-on={selected.includes(d.id)}>
     <input type="checkbox" checked={selected.includes(d.id)} onChange={()=>toggle(d.id)}/>
     <span><strong>{d.label}</strong><br/><span className="muted">{d.short}</span></span></label>)}
   </div>
   {safetyChosen&&<p className="muted" style={{marginTop:12}}>Quick exit clears Panorama’s choices in this browser and opens the weather. Someone with access to your device may still see your browsing history.</p>}
   <div className="row" style={{marginTop:20}}><button type="button" disabled={!selected.length} onClick={()=>go(1)}>Start ({selected.length} {selected.length===1?'area':'areas'})</button></div>
  </>}

  {step>0&&!done&&(()=>{const d=chosen[step-1];return <>
   <div className="progress" aria-hidden="true"><span style={{width:`${100*(step-1)/chosen.length}%`}}/></div>
   <p className="muted">Area {step} of {chosen.length}</p>
   <h1 ref={heading} tabIndex={-1}>{d.label}</h1>
   <div className="panel">
    {d.questions.map(q=><fieldset key={q.id}><legend>{q.text}</legend><div className="answers">
     {(Object.keys(ANSWER_LABEL) as Answer[]).map(a=><label key={a}><input type="radio" name={q.id} checked={answers[q.id]===a} onChange={()=>setAnswers(x=>({...x,[q.id]:a}))}/>{ANSWER_LABEL[a]}</label>)}
    </div></fieldset>)}
    <p className="muted">You can skip any question.</p>
   </div>
   <div className="row" style={{marginTop:16}}>
    <button type="button" className="quiet" onClick={()=>go(step-1)}>Back</button>
    <button type="button" onClick={()=>go(step+1)}>{step===chosen.length?'See my plan':'Next'}</button>
   </div>
  </>})()}

  {done&&<>
   <h1 ref={heading} tabIndex={-1}>Your plan</h1>
   <p className="lede">Here's where you stand in the areas you chose, with the first places to reach out. Start with the areas at the top.</p>
   <div className="grid">
    {results.map(r=><section key={r.id} className="panel card" aria-labelledby={'r-'+r.id}>
     <span className={'chip '+STANDING_CHIP[r.standing]}>{STANDING_TEXT[r.standing]}</span>
     <h3 id={'r-'+r.id} style={{marginTop:8}}>{r.label}</h3>
     <ul style={{paddingLeft:18,margin:'6px 0'}}>{r.resources.map(x=><li key={x.label}>{x.href.startsWith('/')?<Link href={x.href}>{x.label}</Link>:<a href={x.href} target={x.href.startsWith('http')?'_blank':undefined} rel="noreferrer">{x.label}</a>} — <span className="muted">{x.detail}</span></li>)}</ul>
    </section>)}
   </div>

   <section className="panel" style={{marginTop:24}} aria-labelledby="share-h">
    <h2 id="share-h" style={{marginTop:0}}>Share with a provider (optional)</h2>
    <p>Choose what a case manager, clinic or counselor may see. Only the areas you tick go into the note. Nothing is sent from this page — you copy or print it yourself.</p>
    <div className="grid" role="group" aria-label="Areas to share">
     {results.filter(r=>r.standing!=='unanswered').map(r=><label key={r.id} className="choice" data-on={share.includes(r.id)}>
      <input type="checkbox" checked={share.includes(r.id)} onChange={()=>setShare(s=>s.includes(r.id)?s.filter(x=>x!==r.id):[...s,r.id])}/>
      <span><strong>{r.label}</strong><br/><span className="muted">{STANDING_TEXT[r.standing]}</span></span></label>)}
    </div>
    {share.includes('safety')&&<label className="choice" style={{marginTop:12}} data-on={safetyOk}>
     <input type="checkbox" checked={safetyOk} onChange={e=>setSafetyOk(e.target.checked)}/>
     <span><strong>Yes, include personal safety.</strong> <span className="muted">Only do this if the person you're giving it to is someone you trust and the note won't be seen by anyone who could harm you.</span></span></label>}
    {summary?<>
     <pre className="summary" aria-label="Note for your provider">{summary}</pre>
     <div className="row"><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(summary);setCopied(true);setTimeout(()=>setCopied(false),2500)}catch{setCopied(false)}}}>{copied?'Copied':'Copy note'}</button><button type="button" className="quiet" onClick={()=>window.print()}>Print</button></div>
    </>:<p className="muted">Tick at least one area to build a note.</p>}
   </section>

   <div className="row" style={{marginTop:20}}>
    <button type="button" className="quiet" onClick={()=>go(1)}>Change my answers</button>
    <button type="button" className="quiet" onClick={()=>{setAnswers({});setShare([]);setSafetyOk(false);go(0)}}>Start over</button>
    <Link className="btn" prefetch={false} href="/dashboard" onClick={()=>session.setNavigationChoices(selected)}>View these needs on my dashboard</Link>
    <Link className="btn quiet" href="/housing">Find housing</Link>
   </div>
   <ul className="limits">
    <li>These are short plain-language questions organized by the areas CMS uses for health-related social needs (housing, food, transportation, utilities and safety), plus family, school, work, health care and legal help. They are not a validated screening score, a diagnosis or an eligibility decision.</li>
    <li>Your answers stay in this browser tab and disappear when you close it.</li>
    <li>In an emergency, call 911. For emotional crisis support, call or text 988.</li>
   </ul>
  </>}
  <details className="panel" style={{marginTop:20}}><summary>Use the official CMS screening tool</summary><p>Clinics and navigators can open the original screening instrument and its translations directly from CMS. Panorama’s private self-check uses its own questions.</p><a href="https://www.cms.gov/files/document/ahcm-screeningtoolpdf.pdf" rel="noreferrer">Original English screening form (PDF)</a> · <a href="https://www.cms.gov/priorities/innovation/innovation-models/ahcm" rel="noreferrer">CMS screening tools, Spanish and other translations</a></details><FrontDoors current="/needs"/>
 </main>;
}
