'use client';
import {spanish} from './plan-language';
import {useState} from 'react';
import Link from 'next/link';
import {AUSTIN_CHOICES,AUSTIN_PRIORITIES} from '../../lib/austin-community';

const storyNeeds=['Childcare and education','Transportation','Income and employment','Housing stability'] as const;
const links=[
 {need:'Childcare and education',title:'A reliable place for Lucy',owner:'Family + childcare navigator',description:'Find an option that fits the shift, budget and school schedule.',source:'Texas Child Care Connection',href:'https://www.childcare.texas.gov/for-families/finding-child-care'},
 {need:'Transportation',title:'A route that actually works',owner:'Family + transportation resource',description:'Check both directions, pickup time, cost and the connection to work.',source:'CapMetro trip planning',href:'https://www.capmetro.org/ride/plan/plan'},
 {need:'Income and employment',title:'Keep the job and build stability',owner:'Family + workforce partner',description:'Explore schedules, employment support and childcare assistance together.',source:'Workforce Solutions Capital Area',href:'https://wfscapitalarea.com/job-seekers/'},
 {need:'Housing stability',title:'Find shelter or keep housing secure',owner:'Family + housing or legal navigator',description:'If the family has nowhere safe tonight, check shelter first. For housing beyond tonight, ask about ECHO’s Coordinated Assessment.',source:'City of Austin renter resources',href:'https://www.austintexas.gov/housing/renter-resources'},
] as const;
const roleView:Record<string,{label:string,question:string,action:string,measure:string}>={
 family:{label:'Maya and her family',question:'Can I make a work shift without choosing between my child’s care and the rent?',action:'Choose what matters first; verify hours and costs; decide who is comfortable helping.',measure:'Did the plan fit our day, and was it actually useful?'},
 community:{label:'Community health worker',question:'What is keeping this family from following through, even when services exist?',action:'With permission, help Maya confirm intake, transportation and the next person responsible.',measure:'Were the next steps understood, reachable and completed?'},
 education:{label:'Educator or workforce partner',question:'How do a school schedule and a work schedule interact?',action:'Check childcare and shift timing together; identify a feasible training or employment option.',measure:'Did attendance and participation become more sustainable?'},
 business:{label:'Business or funder',question:'Where would investment remove a barrier instead of adding another program?',action:'Examine the cost of missed shifts, childcare gaps and transport delays; compare practical supports.',measure:'Did the intervention improve retention, access and family stability?'},
 research:{label:'Researcher or implementation scientist',question:'Which link in the chain changes outcomes, and how would we know?',action:'Compare intended, delivered and experienced support; test competing explanations with the family.',measure:'Track adoption, time to access, unmet needs and meaningful outcomes.'},
 care:{label:'Clinician or care team',question:'What could prevent Maya from attending a visit or following a care plan?',action:'Ask about childcare, transit and work constraints; coordinate only with consent.',measure:'Was the visit reachable and were barriers resolved without compromising safety?'},
 veteran:{label:'Veteran-serving partner',question:'If the household includes a veteran, which transition and family supports could fit?',action:'Ask before assuming military status; connect verified benefits and local resources when relevant.',measure:'Were the chosen supports appropriate, reachable and acknowledged?'},
 legal:{label:'Legal or justice professional',question:'Could a housing deadline or legal barrier disrupt the entire household?',action:'Identify the relevant deadline and appropriate qualified assistance, without assuming eligibility.',measure:'Was appropriate help reachable before the deadline?'},
 city:{label:'City or policy leader',question:'Where do the childcare, transportation, work and housing systems meet or miss each other?',action:'Inspect the community data and compare service pathways; bring the right organizations into a human-led plan.',measure:'Measure access, time to resolution, equity and unresolved system barriers.'},
};
const chapters=[
 {label:'Meet Maya',title:'A normal Tuesday shouldn’t be this hard.',body:'Maya lives in Austin with her daughter Lucy. She wants to keep her job, manage rent and make sure Lucy has a safe place to go after school. A childcare schedule changes, and suddenly her whole day has to change with it.'},
 {label:'See the connections',title:'One change can affect the whole family.',body:'If childcare ends before her shift, Maya may miss work. If transportation is unreliable, even an affordable program can be out of reach. Lost income can put rent and other essentials under pressure. These are linked problems—not four unrelated forms.'},
 {label:'Bring help together',title:'Build one plan around the day Maya actually lives.',body:'A community health worker could help Maya identify practical options, while a workforce partner, childcare navigator and transportation provider each contribute a piece. Maya chooses which options to pursue; each organization confirms what it can actually provide.'},
 {label:'Follow the outcome',title:'A referral is not the finish line.',body:'It matters whether Maya was able to reach the provider, whether the resource fit her schedule, and whether her family’s situation improved. If a step fails, adjust the plan instead of leaving her to start over.'},
] as const;

export default function AustinStoryExperience({role,priorities,onRole,onPriorities,onOwnPlan,onStoryPlan}:{role:string;priorities:readonly string[];onRole:(value:string)=>void;onPriorities:(values:string[])=>void;onOwnPlan:()=>void;onStoryPlan:()=>void}){
 const [chapter,setChapter]=useState(0);
 const perspective=roleView[role]??roleView.family;
 const current=chapters[chapter];
 const chooseStory=()=>{setChapter(0);onStoryPlan();};
 function goChapter(index:number){setChapter(index);requestAnimationFrame(()=>{const heading=document.getElementById('austin-chapter-heading');heading?.focus({preventScroll:true});heading?.scrollIntoView({behavior:'auto',block:'start'});});}
 function toggle(need:string){onPriorities(priorities.includes(need)?priorities.filter(item=>item!==need):[...priorities,need]);}
 function jumpToPlan(){if(!priorities.length)onPriorities([...storyNeeds]);document.getElementById('austin-resource-plan')?.scrollIntoView({behavior:'auto',block:'start'});}
 const image=chapter===0?'/austin/media/family':chapter===2?'/austin/media/coordination':null;
 return <>
  <header className="austin-story-hero">
   <div className="austin-hero-copy"><p className="austin-kicker">Panorama · Austin, Texas</p><h1>One Austin. Connected support.</h1><p className="austin-hero-lede">See how existing city services, nonprofits, schools and employers can work together around a family’s needs — and how Austin can identify gaps using public data.</p><div className="austin-actions"><button className="austin-primary" onClick={chooseStory} type="button">Follow Maya’s story <span aria-hidden="true">→</span></button><button className="austin-quiet" onClick={onOwnPlan} type="button">Find help for myself</button><Link className="austin-quiet" href="/city">City Atlas</Link></div><small>Public exploration: no account needed. The family story is fictional; resource links and city data are real public sources.</small></div>
   <figure className="austin-hero-photo"><img src="/panorama/austin-skyline.webp" alt="Actual Austin skyline and Lady Bird Lake viewed from above" width={1280} height={853} fetchPriority="high"/><figcaption>Austin, March 2026 · <a href="https://commons.wikimedia.org/wiki/File:Skyline_of_Austin,_Texas.jpg" target="_blank" rel="noreferrer">Quintin Soloviev</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · resized</figcaption></figure>
  </header>
  <section className="austin-demo-paths" aria-labelledby="austin-demo-title"><h2 id="austin-demo-title">Experience Austin from three perspectives</h2><div className="austin-demo-grid">
   <button type="button" onClick={chooseStory}><strong>Resident</strong><span>Follow a family’s childcare, work, transit and housing story.</span><b>Start the walkthrough →</b></button>
   <Link href="/city"><strong>City leadership</strong><span>Compare neighborhoods, housing projects and 311 requests on the public map.</span><b>Open City Atlas →</b></Link>
   <Link href="/planning"><strong>Organization or partner</strong><span>Set up a secure workspace, add your team and coordinate an accountable plan.</span><b>Sign in to onboard →</b></Link>
  </div></section>
  <section id="austin-story" className="austin-story" aria-labelledby="austin-story-heading">
   <div className="austin-section-intro"><div><h2 id="austin-story-heading">Maya’s journey</h2><p>Follow the same household from an everyday problem to an accountable plan.</p></div><label className="austin-perspective">View the journey as<select aria-label="View Maya's journey as" value={role} onChange={e=>onRole(e.target.value)}>{AUSTIN_CHOICES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label></div>
   <div className="austin-chapter-tabs" role="group" aria-label="Journey chapters">{chapters.map((item,i)=><button type="button" aria-pressed={chapter===i} key={item.label} onClick={()=>goChapter(i)}><span aria-hidden="true">{i+1}</span>{item.label}</button>)}</div>
   <div className="austin-chapter" aria-live="polite">
    <div className="austin-chapter-copy"><h3 id="austin-chapter-heading" tabIndex={-1}>{current.title}</h3><p>{current.body}</p><aside className="austin-perspective-card"><strong>Through the eyes of {perspective.label}</strong><p>{perspective.question}</p><b>Next action</b><p>{perspective.action}</p><b>How we know it helped</b><p>{perspective.measure}</p></aside></div>
    {image?<figure className="austin-chapter-photo"><img src={image} width={1200} height={675} alt={chapter===0?'Illustrative household preparing for school and work':'Illustrative neighborhood navigator reviewing a plan with Maya and Lucy'} loading="lazy"/><figcaption>Fictional illustration</figcaption></figure>:<div className="austin-chain" aria-label="Connected household needs"><p className="austin-kicker">One household · Connected needs</p>{links.map((item,i)=><div className="austin-chain-node" key={item.need}><button type="button" aria-pressed={priorities.includes(item.need)} onClick={()=>toggle(item.need)}><strong>{item.need}</strong><span>{item.description}</span><small>{priorities.includes(item.need)?'In the plan':'Add to the plan'}</small></button>{i<links.length-1&&<span className="austin-chain-arrow" aria-hidden="true">↓</span>}</div>)}</div>}
   </div>
   {chapter===2&&<div className="austin-partners" aria-label="Proposed coordination steps">{links.map(item=><article key={item.need}><h4>{item.title}</h4><p>{item.description}</p><p className="austin-owner">Who could help: {item.owner}</p> {item.need==='Housing stability'&&<p><a href="#housing-help">Emergency shelter and ECHO</a></p>}<a href={item.href} target="_blank" rel="noopener noreferrer">{item.source} ↗</a></article>)}</div>}
   {chapter===3&&<div className="austin-outcome"><div><h4>Intended</h4><p>Childcare, a reliable route, a manageable shift and stable housing.</p></div><div><h4>Delivered</h4><p>Confirm each provider response, actual service and unresolved barrier.</p></div><div><h4>Experienced</h4><p>Ask Maya whether the plan fit her circumstances and helped her reach her goal.</p></div></div>}
   <div className="austin-chapter-bottom"><div>{chapter>0&&<button type="button" className="austin-quiet" onClick={()=>goChapter(chapter-1)}>← Previous</button>}</div><div className="austin-actions">{chapter<chapters.length-1?<button type="button" className="austin-primary" onClick={()=>goChapter(chapter+1)}>Next: {chapters[chapter+1].label} →</button>:<button className="austin-primary" type="button" onClick={jumpToPlan}>Follow the resource plan →</button>}{chapter===2&&<button className="austin-quiet" type="button" onClick={jumpToPlan}>Open the connected plan</button>}</div></div>
  </section>
 </>;
}

export function PriorityPicker({priorities,onPriorities,es=false}:{es?:boolean;priorities:readonly string[];onPriorities:(values:string[])=>void}){
 const notes=es?['Conserva tu hogar','Busca cuidado infantil o apoyo escolar','Encuentra atención que te convenga','Busca trabajo, capacitación e ingresos','Llega a tu destino','Cubre los gastos esenciales','Busca apoyo cerca de casa']:['Keep a stable home','Find child care or learning support','Reach care that fits your life','Find work, training and income','Get where you need to go','Cover essential costs','Find support close to home'];
 return <fieldset className="austin-priorities"><legend>{es?"Tus prioridades":"Your priorities"}</legend>{AUSTIN_PRIORITIES.map((p,i)=><label key={p} className={priorities.includes(p)?'austin-priority chosen':'austin-priority'}><input type="checkbox" aria-label={es?spanish(p):p} checked={priorities.includes(p)} onChange={()=>onPriorities(priorities.includes(p)?priorities.filter(x=>x!==p):[...priorities,p])}/><span><strong>{es?spanish(p):p}</strong><small>{notes[i]}</small></span></label>)}</fieldset>;
}

