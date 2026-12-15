'use client';
import {useState} from 'react';
import {AUSTIN_RESOURCE_PATHWAYS,type AustinPriority} from '../../lib/austin-resource-pathways';
import {AUSTIN_PLAN_STATUSES,validAustinPlanStatus,CHECK_TIMES,type AustinCheck} from '../../lib/austin-plan-handoff';

const questions:Record<AustinPriority,string>={
 Transportation:'Would the return trip or pickup time make the ride difficult?',
 'Housing stability':'Is there a deadline to stay in your home, or do you need a place to stay today?',
 'Childcare and education':'Does care need to cover travel time as well as work or class?',
 'Health and accessibility':'Would an accessible location, language support or a different appointment time help?',
 'Income and employment':'Would a different shift or help getting to work make the opportunity workable?',
 'Financial security':'Is there a bill or basic expense that cannot wait?',
 'Community belonging':'Would you prefer a nearby group, one person to talk to, or help getting there?'
};
const support={
 'Cost':'Could you check fees and whether there is a lower-cost option before I travel?',
 'Timing':'Could we check the hours, wait time and what happens if the first time offered does not work?',
 'Getting there':'Can you help me plan a round trip or find a closer option?',
 'Access or language':'What accommodations or interpretation can you arrange?',
 'No reply yet':'Who can check on my earlier request, and when should I expect a reply?',
 'Something else or unsure':'Can we talk through what would make this work for me?'
};
export default function CheckIn({needs,progress,search,include,checks}:{include:(need:AustinPriority,check?:AustinCheck)=>void;checks:Partial<Record<AustinPriority,AustinCheck>>;needs:AustinPriority[];progress:Record<string,string>;search:(need:AustinPriority)=>void}){
 const [first,setFirst]=useState<AustinPriority|null>(null);
 const [timing,setTiming]=useState<AustinCheck['timing']|''>('');
 const [barrier,setBarrier]=useState<keyof typeof support|null>(null);
 const [confirmed,setConfirmed]=useState(false);
 const [enough,setEnough]=useState(false);
 function restart(){if(first)include(first);setTiming('');setBarrier(null);setConfirmed(false);setEnough(false);}
 const status=first?progress[first]:undefined;
 const links=first?AUSTIN_RESOURCE_PATHWAYS[first].links:[];
 return <section className="austin-search-box austin-check-in" aria-label="Talk through my options">
 <h3>What would make today easier?</h3>
 <p>You selected {new Intl.ListFormat('en').format(needs)}. Did I get that right? You can change the list or skip these questions. Your plan includes your selected needs and updates. You can add each confirmed check-in to your private plan. Check-in answers stay out of searches and downloads.</p>
 <a href="#austin-choices">Change or add a need</a>
 <p>Which would you like help with first?</p>
 <div>{needs.map(n=><button key={n} type="button" className="austin-quiet" aria-pressed={first===n} onClick={()=>{if(n!==first){const prior=checks[n];setTiming(prior?.timing??'');setBarrier(prior&&prior.barrier!=='Nothing else right now'?prior.barrier:null);setConfirmed(!!prior);setEnough(!!prior?.hasNextStep);setFirst(n);}}}>{n}</button>)}</div>
 <div aria-live="polite">
 {first&&<>
 <p>{validAustinPlanStatus(status)&&<>Your update for {first} is “{AUSTIN_PLAN_STATUSES[status]}”. </>}{status==='self-confirmed'?'Is that still working for you, or would another option help?':questions[first]}</p>
 <label>When would help be useful?
 <select value={timing} onChange={e=>{restart();setTiming(CHECK_TIMES.find(t=>t===e.target.value)??'');}}>
 <option value="">Choose a time</option>{CHECK_TIMES.map(t=><option key={t}>{t}</option>)}</select></label>
 {timing&&<>
 {timing==='Today'&&<p>If you need a person now, <a href="tel:211">call 2-1-1</a> for resource navigation. You can ask about the other needs on your list in the same call.</p>}
 <p>{status==='waiting'?'While you wait, what would help you take the next step?':'What could get in the way, if anything?'}</p>
 {(Object.keys(support) as (keyof typeof support)[]).map(b=><button key={b} type="button" className="austin-quiet" aria-pressed={barrier===b} onClick={()=>{include(first);setBarrier(b);setConfirmed(false);setEnough(false);}}>{b}</button>)}
 <button type="button" className="austin-quiet" onClick={()=>{include(first);setBarrier(null);setConfirmed(true);setEnough(false);}}>Nothing else right now</button>
 {barrier&&!confirmed&&<><p>I heard that {first.toLowerCase()} comes first. {timing==="Unsure"?"You’re still working out the timing.":"You’d like help "+timing.toLowerCase()+"."} You chose “{barrier}”. Does that sound right? Would you like help finding a service that fits?</p>
 <button type="button" className="journey-button" onClick={()=>setConfirmed(true)}>Yes, show my options</button>
 <button type="button" className="austin-quiet" onClick={restart}>Let me correct that</button></>}
 {confirmed&&<>
 <label><input type="checkbox" checked={!!checks[first]} onChange={e=>include(first,e.target.checked?{timing,barrier:barrier??'Nothing else right now',hasNextStep:enough}:undefined)}/> Include this check-in in my private plan</label>
 <p>Here’s a way to start the conversation</p>
 <blockquote>“I’m looking for help with {first.toLowerCase()}. {timing==='Unsure'?'I’m unsure about timing.':'I need help '+timing.toLowerCase()+'.'} {barrier&&support[barrier]} If you can’t help, could you connect me with someone who can?”</blockquote>
 <p>{AUSTIN_RESOURCE_PATHWAYS[first].next}</p>
 {links.slice(0,1).map(([name,url])=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{name} (opens in new tab)</a>)}
 <p><button type="button" className="journey-button" onClick={()=>search(first)}>Help me find more services</button></p>
 <p>You decide whether to search or call. No one has been contacted. Availability still needs confirmation.</p>
 <p>Does this cover what you need, or have we missed something?</p>
 <button type="button" className="austin-quiet" onClick={()=>{setEnough(true);if(checks[first])include(first,{...checks[first]!,hasNextStep:true});}}>I have a next step</button>
 <button type="button" className="austin-quiet" onClick={()=>{setFirst(null);setTiming('');setBarrier(null);setConfirmed(false);setEnough(false);}}>Talk through another need</button>
 <a href="#austin-choices">Something is missing</a>
 {enough&&<p>When you hear back, update the status below. If the arrangement falls through, choose “I encountered a barrier” and we can revisit it. Nothing was marked complete.</p>}
 </>}
 </>}
 </>}
 </div></section>;
}
