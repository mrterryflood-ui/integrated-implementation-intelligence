'use client';
import {useState} from 'react';
import {AUSTIN_LEVERS} from '../lib/municipal-reference';
import {AUSTIN_CHOICES,AUSTIN_PRIORITIES} from '../lib/austin-community';
import {publicPanoramaHandoff} from '../lib/public-inquiry';

const profiles={
 austin:{name:'Austin',link:'/Austin_Service_Guide.html',other:'/san-antonio',peer:'San Antonio',
  plan:'Austin Public Health strategic plan, 2026–2031',policy:'https://www.austintexas.gov/health/news/strategic-plan-highlights-public-health-roadmap-austin-and-travis-county',
  priorities:['Public trust','Easier service navigation with partners','Data modernization','Workforce readiness','Emergency preparedness'],
  facility:'CommUnityCare • North Central Health Center',care:'https://communitycaretx.org/all-locations/north-central-health-center/',action:'Ask about a primary care appointment, language support and whether telehealth fits your needs.',
  area:'https://www.austintexas.gov/equity-inclusion/economic-mobility',data:'Austin’s 18 economic mobility levers describe community conditions. Open the neighborhood section below for local tract data.'},
 sa:{name:'San Antonio',link:'/San_Antonio_Service_Guide.html',other:'/austin#city-guide',peer:'Austin',
  plan:'Metro Health SA Forward blueprint, 2021–2026',policy:'https://www.sa.gov/Directory/Departments/SAMHD/About/SA-Forward',
  priorities:['Access to care','Data and technology infrastructure','Food insecurity and nutrition','Health equity and social justice','Mental health and community resilience','Violence prevention'],
  facility:'University Health • healthyUexpress Mobile Family Health',care:'https://www.universityhealth.com/services/primary-care/mobile-family-health',action:'Check the mobile clinic schedule and ask about eligibility, cost and language support before traveling.',
  area:'https://www.census.gov/quickfacts/sanantoniocitytexas',data:'San Antonio city, Census QuickFacts 2020–2024: median household income $65,056 in 2024 dollars. Broadband subscription 91.0% of households. These city figures cannot describe a particular family. The 18 questions below adapt Austin’s framework for exploration. They do not represent a San Antonio index.'}
};
const barriers=[
 ['Transportation','Can the clinic offer another location, a remote visit or transportation help?'],
 ['Cost','What would I pay and is financial assistance available?'],
 ['Childcare','Can we arrange a visit around school or care hours?'],
 ['Work schedule','What hours fit my shift and how long should I plan to be away?'],
 ['Language or access','Can you provide an interpreter or the accessibility support I request?'],
 ['Food','Can a navigator connect me to a nearby food program?']
];
const states=['I am exploring','I contacted the provider','I have an appointment','I received care','I still need help'];
const follow=['Check the provider’s current options.','Ask who will follow up and when.','Confirm the time, travel plan and costs.','Check whether the need was met and arrange any follow-up.','Ask a navigator about an alternative and a date to check back.'];
export default function CommunityJourney({place}:{place:keyof typeof profiles}){
 const c=profiles[place];
 const [needs,setNeeds]=useState<string[]>([]),[status,setStatus]=useState(0),[role,setRole]=useState('family'),[focus,setFocus]=useState<string[]>([]),[lever,setLever]=useState(0);
 const selected=AUSTIN_LEVERS[lever],choice=AUSTIN_CHOICES.find(v=>v.id===role)??AUSTIN_CHOICES[0];
 const inquiry='Explore '+c.name+', Texas, from the perspective of '+choice.label+'. '+choice.question+' '+selected.question+' Priorities: '+focus.join(', ')+'. Use current local evidence and preserve source geography. Separate proposed support, confirmed access and experienced benefit. Do not infer individual eligibility.';
 const handoff=publicPanoramaHandoff(inquiry,'Deep');
 const toggle=(v:string,a:string[])=>a.includes(v)?a.filter(x=>x!==v):[...a,v];
 return <section className="journey-card" id="city-guide" aria-label={c.name+' service and care guide'} style={{margin:'1rem auto',maxWidth:'65rem',padding:'clamp(16px,4vw,44px)',overflowWrap:'anywhere',background:'#f3f6f0',color:'#143539',borderRadius:18}}>
 <style>{`#city-guide a{color:#00574c;text-decoration:underline}#city-guide label,#city-guide summary{display:block;padding:10px 0;cursor:pointer}#city-guide summary{display:list-item;font-weight:bold}#city-guide select,#city-guide button{max-width:100%;color:#123b40;background:white;border:1px solid #35645e;padding:12px;border-radius:7px;font:inherit}#city-guide input{width:20px;height:20px;vertical-align:middle}#city-guide h2,#city-guide h3,#city-guide p,#city-guide summary,#city-guide label{color:inherit}#city-guide :focus-visible{outline:3px solid #a43a00;outline-offset:3px}#city-guide details{border-top:1px solid #87a39c;padding:8px 0}#city-guide fieldset{min-width:0;border:none;padding:0}`}</style>
 <h2>Getting settled in {c.name}</h2>
 <p>Try a move with sample information, or make a plan for getting care. You decide which details matter.</p>
 <p><a href={c.link}>Try the trash and water simulation in English or Spanish</a></p>
 <details><summary>Find care around my daily life</summary>
 <p><a href={c.care} rel="noreferrer" target="_blank">{c.facility}</a></p><p>{c.action}</p>
 <fieldset><legend>What could make a visit difficult?</legend>{barriers.map(([n])=><label key={n}><input type="checkbox" checked={needs.includes(n)} onChange={()=>setNeeds(toggle(n,needs))}/> {n}</label>)}</fieldset>
 {needs.length>0&&<><h3>Questions to take to the provider</h3><ul>{barriers.filter(([n])=>needs.includes(n)).map(([n,q])=><li key={n}>{q}</li>)}</ul></>}
 <label>Where are you now? <select value={status} onChange={e=>setStatus(Number(e.target.value))}>{states.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
 <p role="status">{follow[status]}</p><p>Only your report, on this page. No appointment, referral or provider confirmation occurs here. <a href="https://www.211texas.org/" rel="noreferrer" target="_blank">Explore 211 Texas for other support</a>.</p>
 <button type="button" onClick={()=>{setNeeds([]);setStatus(0)}}>Clear care plan</button></details>
 <details><summary>See what {c.name} prioritizes</summary><a href={c.policy}>{c.plan}</a><ul>{c.priorities.map(v=><li key={v}>{v}</li>)}</ul><p>{c.data}</p><a href={c.area}>{place==='sa'?'Review Census QuickFacts':'Review the official mobility framework'}</a>
 {place==='sa'&&<p><a href="https://www.sa.gov/Directory/Departments/EDD/Dashboards-Plans-Reports">Local economic development dashboards</a></p>}</details>
 <details><summary>Explore 18 community questions</summary><p>{place==='sa'?'Panorama uses Austin’s 18 topics as questions here. Local measures need separate validation.':'These questions interpret Austin’s economic mobility levers.'}</p>
 <label>Whose perspective? <select value={role} onChange={e=>setRole(e.target.value)}>{AUSTIN_CHOICES.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
 <fieldset><legend>Choose priorities for your inquiry</legend>{AUSTIN_PRIORITIES.map(n=><label key={n}><input type="checkbox" checked={focus.includes(n)} onChange={()=>setFocus(toggle(n,focus))}/> {n}</label>)}</fieldset>
 <label>Community topic <select value={lever} onChange={e=>setLever(Number(e.target.value))}>{AUSTIN_LEVERS.map((l,i)=><option key={l.label} value={i}>{l.label}</option>)}</select></label>
 <p>{selected.theme}</p><h3>{selected.question}</h3>
 {focus.length>0&&<><p>{inquiry}</p>{handoff.ok&&<a href={handoff.href}>Review this question in Panorama research</a>}</>}
 <p><a href="/planning?view=implementation">Explore implementation planning</a></p></details>
 <p><a href={c.other}>Explore {c.peer} with a fresh plan</a></p><small>Independent ISS guide. Local organizations have not endorsed this demonstration.</small>
 </section>
}
