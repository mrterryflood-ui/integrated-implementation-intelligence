'use client';
import {useState} from 'react';
import {pathways,workParams,publicPlan,type Pathway} from '../../lib/community-work';
import tools from '../../lib/community-tools.json';
import {AUSTIN_RESOURCE_PATHWAYS as resources} from '../../lib/austin-resource-pathways';
import {AUSTIN_SOURCES,NATIONAL_SOURCES} from '../../lib/municipal-reference';
import {cityProfiles} from '../../lib/city-service-profiles';

const hub='https://www.austintexas.gov/emergency-management/active-emergency-information-hub';
const surveillance='https://www.austintexas.gov/health/programs/epidemiology-and-disease-surveillance';
const routes={
 shift:['Childcare and education','Transportation','Income and employment'],
 shelter:['Housing stability','Transportation'],
 health:['Health and accessibility','Community belonging'],
 care:['Health and accessibility','Financial security','Transportation'],
 improve:['Community belonging','Income and employment']
} as const;
function Sources({city,path}:{city:string;path:Pathway}){
 const emergency=path.id==='shelter';
 if(city==='austin')return <>
 <h3>Use Austin’s existing services</h3>
 {emergency&&<p><a href={hub} rel="noreferrer">City emergency instructions</a> · Confirm the current activation and intake point. A full site does not mean the whole system has closed. ECHO assessment is a separate housing pathway.</p>}
 <p><a href="/city">City dashboard</a> · <a href={AUSTIN_SOURCES[0].href} rel="noreferrer">Austin LEMI</a> · <a href="https://data.austintexas.gov/d/xwdj-i9he" rel="noreferrer">Austin 311</a> · <a href={surveillance} rel="noreferrer">Austin Public Health surveillance</a> · <a href={AUSTIN_SOURCES[4].href} rel="noreferrer">City performance measures</a></p>
 <p>Neighborhood conditions guide questions. A City ticket, a provider response and the resident’s outcome are separate records. Check eligibility and service boundaries directly.</p>
 {routes[path.id].map(k=><details key={k}><summary>{k}</summary><p>{resources[k].next}</p><ul>{resources[k].links.map(([name,url])=><li key={url}><a href={url} rel="noreferrer">{name}</a></li>)}</ul></details>)}
 </>;
 return <>
 {city==='sa'&&<><h3>San Antonio services</h3><p><a href="/san-antonio">Local care and service routes</a> · <a href={cityProfiles.sa.policy} rel="noreferrer">SA Forward 2021–2026</a> · <a href={cityProfiles.sa.area} rel="noreferrer">City context</a></p><p>Confirm current priorities with Metro Health. Bexar County and San Antonio have different boundaries.</p></>}
 <p>Verify local authority, accessibility, current hours and provider capacity. County selection does not establish a city or service area.</p>
 <ul>{NATIONAL_SOURCES.slice(0,2).map(s=><li key={s.href}><a href={s.href} rel="noreferrer">{s.label}</a> · {s.purpose}</li>)}</ul>
 </>;
}
function Exercise({path}:{path:Pathway}){
 const [index,move]=useState(0),[blocked,block]=useState(false);
 const [role,action,recovery]=path.steps[index];
 return <div className="work-drill">
 <b>Practice only · No messages, reservations or records</b>
 <div aria-live="polite" aria-atomic="true"><h3>{index+1} of {path.steps.length} · {role}</h3>
 <p>{blocked?'Unresolved · '+recovery:action}</p></div>
 <div className="work-buttons">
 {blocked?<button onClick={()=>block(false)}>Retry this step</button>:<>
 {index+1<path.steps.length&&<button onClick={()=>move(index+1)}>Practice next handoff</button>}
 <button onClick={()=>block(true)}>What if it fails?</button></>}
 <button onClick={()=>{move(0);block(false)}}>Start over</button></div>
 <details><summary>See all roles and backup actions</summary><ol>{path.steps.map(([r,a,b])=><li key={r}><b>{r}</b> · {a} {b}</li>)}</ol></details>
 </div>
}
export default function CommunityWork({id,city,path,onPath,connect,phase}:{id:string;city:string;path:Pathway;onPath:(id:string)=>void;connect:()=>void;phase:string}){
 const [search,filter]=useState(''),[all,showAll]=useState(false);
 const q=search.trim().toLowerCase();
 const listed=tools.filter(t=>q?(t.name+' '+t.action+' '+t.mode).toLowerCase().includes(q):all||t.paths.includes(path.id));
 const params=workParams(id,city,path.id);
 const plan=publicPlan(id,city,path.id)!;
 return <section id="coordinate" className="place-work" aria-labelledby="work-heading">
 <h2 id="work-heading" tabIndex={-1}>Coordinate local work</h2>
 <p>{plan.setting} · <a href="#tools">Platform manual</a> · <a href="#sources">Check public sources</a></p>
 <label>What needs to happen?<select value={path.id} onChange={e=>{onPath(e.target.value);filter('');showAll(false)}}>{pathways.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
 <p><b>{path.question}</b></p>
 <p><a href={city==='austin'?'/austin#housing-help':'/shelter'}>Find shelter now</a> · <a href="/get-help">Find personal support</a></p>
 <div className="county-grid"><div><Sources city={city} path={path}/></div>
 <Exercise key={path.id} path={path}/></div>
 <h3>Check conditions before deciding</h3>
 <p>Use Thriving Communities for county trends, HazardAware for historical FEMA context, and Better Science Lab for methods. Local outbreak status requires an official source. Missing readings mean unknown. Only public place codes or catalog requests are used.</p>
 <button disabled={phase==='Loading'} onClick={connect}>{phase==='Loading'?'Checking sources…':'Check county evidence'}</button>
 <p role="status">{phase==='Checked'?<a href="#source-results">Review returned and missing evidence</a>:null}</p>
 <h3>Make one team accountable</h3>
 <p>{plan.successMeasure}</p>
 <p>Compare intended service, actual delivery and the person’s experience. Identify who was missed, preserve what matters, test one change and set a review date. Check staff burden and access gaps before expanding.</p>
 <p><a href={'/planning?view=work&'+params}>Prepare a team work item</a> · <a href="#chain">Trace dependencies</a> · <a href="#impact">Compare outcomes</a> · <a href="/research-program/evidence-action">Review research</a></p>
 <p>Only the public area and example pathway carry into team planning. A member must review, assign and save. Practice steps, tract selections and household details are excluded.</p>
 <details><summary>Preview the team plan</summary><p>{plan.setting}</p><p style={{whiteSpace:'pre-line'}}>{plan.method}</p><p>{plan.resources} {plan.validationPlan}</p></details>
 <h3 id="tools">Platform manual</h3>
 <p>Choose a platform to see its role in this pathway. Separate services and planning roles do not establish live data exchange. Use the local contacts above to confirm availability.</p>
 <label>Search all {tools.length} entries<input type="search" value={search} onChange={e=>filter(e.target.value)} placeholder="Try transport, health or risk"/></label>
 <label><input type="checkbox" checked={all} onChange={e=>{showAll(e.target.checked);filter('')}}/> Show all platforms and roles</label>
 <p aria-live="polite">{listed.length} entries · {q?'Search results':all?'All pathways':path.title}</p>
 <div className="work-tools">{listed.map(t=><details key={t.id}><summary>{t.name}</summary><p><b>{t.mode}</b> · {t.action}</p>
 {t.id===10&&<a href="https://www.bettersciencelab.com/" rel="noreferrer">Open research site</a>}
 {t.id===5&&<a href="#sources">Check historical context</a>}
 {t.id===30&&<a href="#chain">View the handoff</a>}
 {t.id===24&&<a href="#impact">Review impact</a>}
 {t.id===19&&<a href="/marketplace?category=childcare">Explore child care</a>}
 <p>Related work</p>{pathways.filter(p=>t.paths.includes(p.id)).map(p=><button key={p.id} onClick={()=>{onPath(p.id);location.hash='coordinate';document.getElementById('work-heading')?.focus()}}>{p.title}</button>)}
 </details>)}</div>
 <p><a href={'/guide?'+params}>User guide and resources</a> · <a href="#place">Change location</a></p>
 </section>
}
