'use client';
import LocalOfficeHelp from './local-office-help';
import TransitionHelp,{supportPaths} from './transition-help';
import ResidentHelp from './resident-help';
import FairHousingHelp from './fair-housing-help';
import {shelterQuestion} from '../lib/shelter-question';
import NextStep from './next-step';
import {communityClues} from '../lib/community-clues';
import Link from 'next/link';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {CONTACT_LIMIT,SELF_DESCRIBED_ROLES,routeFirstContact,type ContactDepth,type ContactIntent,type ContactRoute} from '../lib/panorama-first-contact';
import {publicQuestion} from '../lib/public-inquiry';
import {usePanoramaSession} from './panorama-session';

const examples=[
 'I am a veteran, single mother and CHW working evening shifts. I need childcare.',
 'I have had blood in my urine for six months and have no insurance.',
 'Why do patients keep returning after discharge even when insured?',
 'What grants could our Manor maternal-health nonprofit pursue?',
 'I want to recruit participants for a Chicago chronic-condition study.',
 'How can our city use evidence to prevent gun violence?',
];
const intentions:{id:ContactIntent;label:string}[]=[{id:'help',label:'Find help'},{id:'understand',label:'Understand a problem'},{id:'opportunities',label:'Find opportunities'},{id:'research',label:'Explore research'}];

export default function PanoramaFirstContact(){
 const session=usePanoramaSession();
 const question=session.question,setQuestion=session.setQuestion;
 const [depth,setDepth]=useState<ContactDepth>('guided'),[entry,setEntry]=useState<{question:string;route:ContactRoute}|null>(null),[clarity,setClarity]=useState(''),[notice,setNotice]=useState('');
 const result=entry?.question===question?entry.route:null;
 const clue=result?.safety==="routine"&&!result.need?communityClues(question):null;
 const response=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>{setReady(true)},[]);
 // One memory-only question state. A delayed session effect must never overwrite a newer mobile edit.
 useEffect(()=>{setEntry(null);setNotice('');},[session.resetVersion]);
 function route(value:string,intent?:ContactIntent,associatedQuestion=value){setClarity('');setNotice('');setEntry({question:associatedQuestion,route:routeFirstContact(value,intent)});}
 // Focus when the result commits. A delayed frame can steal focus during the next mobile edit.
 useLayoutEffect(()=>{if(entry&&result)response.current?.focus();},[entry,result]);
 // Read the actual form value at the deliberate interaction boundary. Do not
 // route a stale render's question if a mobile input event is still settling.
 function submitCurrent(intent?:ContactIntent){if(!ready)return;const value=input.current?.value??question;setQuestion(value);route(value,intent);}
 function askCouncil(){const checked=publicQuestion(question,depth==='simple'?'Quick':depth==='professional'?'Deep':'Standard');if(!checked.ok){setNotice(checked.message);return;}
  window.dispatchEvent(new CustomEvent('panorama:public-question',{detail:{question:checked.question,depth:depth==='simple'?'Quick':depth==='professional'?'Deep':'Standard'}}));
  location.hash='council';requestAnimationFrame(()=>{document.getElementById('council')?.scrollIntoView({behavior:'auto'});document.getElementById('mission')?.focus();});
 }
 return <section className="panorama-inquiry" id="first-contact" data-panorama-first-contact-ready={ready?"true":"false"} aria-labelledby="inquiry-title">
  <div className="panorama-inquiry-top"><span className="panorama-eyebrow">START WITH WHAT MATTERS TO YOU</span><span className="panorama-status">No account required</span></div>
  <h2 id="inquiry-title">What would you like help with today?</h2>
  <p className="panorama-small">For a life-threatening emergency in the United States, <a href="tel:911">call 911 immediately</a>. Do not wait for this navigation tool.</p>
  <form aria-busy={!ready} onSubmit={event=>{event.preventDefault();submitCurrent();}}>
   <label className="panorama-sr-only" htmlFor="first-question">Describe what you would like help with</label>
   <textarea id="first-question" ref={input} disabled={!ready} rows={3} value={question} maxLength={CONTACT_LIMIT} placeholder="I need childcare that fits my evening shifts…" aria-describedby="question-privacy" onChange={e=>{setQuestion(e.target.value);setEntry(null);setNotice('');}}/>
   <div className="panorama-inquiry-actions"><p id="question-privacy">Your first step stays in this page’s memory. Leave out names, contact details and private records.</p><button className="panorama-primary" type="submit" disabled={!ready}>Find my starting point <span aria-hidden="true">→</span></button></div>
  </form>
  <div className="panorama-intents" aria-label="Choose a direction">{intentions.map(item=><button key={item.id} type="button" disabled={!ready} onClick={()=>submitCurrent(item.id)}>{item.label}<span aria-hidden="true">→</span></button>)}</div>
  <details className="panorama-examples"><summary>Try an example</summary><p>Fictional examples for exploring navigation; no person or provider is contacted.</p><ul>{examples.map(example=><li key={example}><button type="button" disabled={!ready} onClick={()=>{setQuestion(example);route(example);}}>{example}</button></li>)}</ul></details>
  {result&&<div className={'panorama-response '+(result.safety==='routine'?'':'panorama-safety')} tabIndex={-1} ref={response} aria-live="polite" aria-labelledby="response-heading">
   <span className="panorama-eyebrow">{result.safety==='routine'?'YOUR NEXT STEP':'SAFETY COMES FIRST'}</span><h3 id="response-heading" lang={clue?.question.startsWith('¿')||result.need?.es?'es':'en'}>{clue?.title??result.heading}</h3>
    {supportPaths(entry?.question||'').show&&<TransitionHelp key={entry?.question} question={entry?.question||''}/>}
    {shelterQuestion(entry?.question||'')&&['routine','social-crisis'].includes(result.safety)&&<p><a href="tel:211">Call 211</a> · <a href="/shelter">U.S. shelter help / Refugios</a></p>}
    {['routine','social-crisis'].includes(result.safety)&&<ResidentHelp question={entry?.question||''}/>}
    <FairHousingHelp question={entry?.question||""}/>
    <LocalOfficeHelp question={entry?.question||""}/>
    {clue?<section lang={clue.question.startsWith('¿')?'es':'en'}><p>{clue.explanation}</p><p>{clue.conflict}</p><strong>{clue.question}</strong>{clue.sources.map(s=><p key={s.href}><a href={s.href} rel="noreferrer" target="_blank">{s.label}</a></p>)}</section>:result.need?<NextStep key={question} need={result.need}/>:<p>{result.message}</p>}
   {result.safety!=='routine'?<>
    <p className="panorama-small">This guidance does not determine a diagnosis or safely rule out an emergency. Local navigation rules are not a clinically validated triage tool.</p>
    <div className="panorama-actions">{result.safety==='potential-emergency'?<a className="panorama-primary" href="tel:911">Call 911 in the U.S.</a>:result.safety==='urgent-maternal'?<a className="panorama-primary" href="https://www.cdc.gov/hearher/maternal-warning-signs/index.html" rel="noreferrer">Read urgent maternal guidance →</a>:result.safety==='safeguarding'?<a className="panorama-primary" href="https://www.thehotline.org/" rel="noreferrer">Official safety support →</a>:result.safety==='social-crisis'?<a className="panorama-primary" href={shelterQuestion(question)?"/shelter":"https://www.211texas.org/"} rel="noreferrer">Find immediate local support →</a>:<a className="panorama-primary" href="https://findahealthcenter.hrsa.gov/" rel="noreferrer">Find a health center →</a>}<Link href="/coverage">Explore coverage support</Link></div>
    {result.safety==='safeguarding'&&<><button type="button" onClick={()=>{session.reset();window.location.replace('https://www.weather.gov/');}}>Leave this page</button><p className="panorama-small">Leaving does not erase browser history, network records or activity on a shared device.</p></>}
    <details><summary>Why this guidance appeared</summary><p>{result.reason}</p><p>Public health and safety references are in the evidence section below. A source supports the guidance, not the clinical accuracy of a keyword rule.</p></details>
   </>:<>
    {!result.need&&!clue&&result.primary&&<div className="panorama-primary-path"><h4>{result.primary.title}</h4><p>{depth==='simple'?(result.primary.id==='prevention'?'Start with a prevention question, compare evidence and choose a next step.':'Start here. Check whether the option fits your needs, schedule and location.'):result.primary.description}</p>{result.primary.id==='understand'?<button className="panorama-primary" onClick={askCouncil}>Prepare my inquiry →</button>:result.primary.id==='prevention'?<a className="panorama-primary" href="#consult" onClick={()=>session.setQuestion(question)}>Prepare my prevention investigation →</a>:<Link className="panorama-primary" href={result.primary.href} onClick={()=>session.setQuestion(question)}>Explore this starting point →</Link>}</div>}
    {!result.need&&!clue&&result.related.length>0&&<div className="panorama-related"><p className="panorama-eyebrow">YOU MIGHT ALSO FIND USEFUL</p><div>{result.related.map(path=>path.id==='prevention'?<a href="#consult" key={path.id} onClick={()=>session.setQuestion(question)}><strong>{path.title} <span aria-hidden="true">→</span></strong><span>{path.description}</span></a>:<Link href={path.href} key={path.id} onClick={()=>session.setQuestion(question)}><strong>{path.title} <span aria-hidden="true">→</span></strong><span>{path.description}</span></Link>)}</div></div>}
    <div className="panorama-response-controls"><label>Explanation depth <select value={depth} onChange={e=>setDepth(e.target.value as ContactDepth)}><option value="simple">Simple</option><option value="guided">Guided</option><option value="professional">Professional</option></select></label><button type="button" onClick={()=>{setEntry(null);input.current?.focus();}}>Change my starting point</button></div>
    <details open={depth==='professional'}><summary>Why these paths? What is working underneath?</summary><p>{result.reason}</p><p>DIS keeps the person’s stated goal in view. MAGNET connects relevant existing capabilities. Rosetta supports clearer explanation. MAP–GAP separates intended, actual and experienced service. This first step uses local rules; it has not run an AI analysis, checked eligibility or sent a referral.</p><p>{result.limits}</p></details>
    <details><summary>Your roles are yours to define</summary>{result.mentionedRoles.length>0&&<p>You mentioned {result.mentionedRoles.join(', ')}. These have not been added automatically. Select only what you want carried in this open tab.</p>}<fieldset className="panorama-role-options"><legend>Optional, self-described roles</legend>{SELF_DESCRIBED_ROLES.map(role=><label key={role}><input type="checkbox" checked={session.roles.includes(role)} onChange={e=>session.setRoles(e.target.checked?[...session.roles,role]:session.roles.filter(r=>r!==role))}/>{role}</label>)}</fieldset><p>No role establishes income, disability, credentials or program eligibility. You can hold several roles at once.</p></details>
    {!result.need&&!clue&&result.primary&&['childcare','community','assistance','veteran','coverage'].includes(result.primary.id)&&
     <p>Would help with timing, cost or getting there make this easier? <Link prefetch={false} href="/austin#austin-choices">Talk through connected needs and services in Austin</Link>. You choose what to share. No referral is sent.</p>}
    <fieldset className="panorama-clarity"><legend>How clear was our response?</legend>{['Clear as mud','Clear as tea','Clear as water'].map(choice=><button key={choice} type="button" aria-pressed={clarity===choice} onClick={()=>{setClarity(choice);if(choice==='Clear as mud')setDepth('simple');}}>{choice}</button>)}</fieldset>
    {clarity==='Clear as mud'&&<p className="panorama-clarified">Let’s make this simpler: {result.primary?(result.primary.id==='prevention'?'open the prevention investigation, review its evidence plan, and decide which questions to investigate.':`open ${result.primary.title.toLowerCase()}, compare the options, and ask the provider about schedule, cost and availability.`):'choose one of the four directions above.'} You do not need to make an account or share your personal story to explore. No connection has been sent.</p>}
    {clarity&&<p className="panorama-small">This changes the explanation locally. It is not submitted as feedback or used to train a model.</p>}
   </>}
   {notice&&<p role="alert">{notice}</p>}
  </div>}
  <p className="panorama-safety-link"><button type="button" disabled={!ready} onClick={()=>route('I am unsure about medical symptoms',undefined,question)}>Need urgent help or unsure about safety?</button></p>
 </section>;
}
