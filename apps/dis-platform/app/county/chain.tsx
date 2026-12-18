import JourneyVisual from '../journey-visual';
import {useState} from 'react';
const roles=[
 ['Resident','What would make the next step possible?','Choose an accessible time, language or contact method. Decide whether to accept a referral.','Confirm whether the service met the need and what remains unresolved.'],
 ['Navigator','Where did the connection stop?','Check service area and eligibility with the provider. With permission, make a warm introduction and agree on a follow-up date.','Track time to first contact, unresolved requests and resident-reported burden.'],
 ['Community organization','Can we actually deliver?','Confirm capacity, cost, language access and an appointment. If unavailable, return the reason and an alternative to the navigator.','Track accepted referrals separately from services delivered.'],
 ['Department','What process can we change?','Assign a service owner. Review repeated denials with frontline staff and test one change in intake or scheduling.','Compare wait time, repeat paperwork and completed connections by service channel.'],
 ['City','Where should we invest?','Compare peer practices and neighborhood conditions. Invite residents to review a proposed change before reallocating resources.','Monitor reach, cost per additional completion and differences between neighborhoods.'],
 ['County','Who is outside the city service area?','Confirm jurisdiction and coordinate a county alternative for residents outside city limits. Do not infer eligibility from a tract.','Compare access inside and outside the city with separate eligible denominators.'],
 ['Evaluator','Did the intervention work as intended?','Define the eligible population, baseline and comparison before launch. Check competing explanations and review adaptations with residents.','Review reach, fidelity, outcomes and cost at 30 and 90 days. Suppress small groups.']
];
const programs=[
 ['Community health workers for diabetes management','Keep trained community health workers involved in education, ongoing support and connection to the care team.','For participating adults with diabetes, measure engagement and follow-up separately from clinical outcomes.','https://www.thecommunityguide.org/findings/diabetes-management-interventions-engaging-community-health-workers.html'],
 ['Reducing barriers to colorectal screening by fecal occult blood testing','Remove a documented obstacle to completing the stool test with a clinical partner. Confirm eligibility and follow-up arrangements.','Track completed tests per eligible participant and follow-up for abnormal results. The recommendation here is specific to fecal occult blood testing.','https://thecommunityguide.org/findings/cancer-screening-reducing-structural-barriers-clients-colorectal-cancer.html'],
 ['Social-service referral improvement · local hypothesis','Check capacity before referral, confirm consent and return service status to the resident.','Measure confirmed service connections per eligible referral. Test locally before expansion.','']
];
const steps=['Need identified','Introduction agreed','Provider acknowledged','Service delivered','Resident confirmed'];
const fixes=['Ask the resident which barrier matters and whether to proceed.','Navigator checks for acknowledgment. If capacity is unavailable, offer another provider.','Organization checks scheduling, accessibility and transportation. Return any unresolved barrier.','Navigator asks if the service helped. Allow decline or no response without assuming success.','Review remaining needs and report aggregate lessons to department and community partners.'];
export default function Chain({tract,condition,cities,suggestion}:{tract:string;condition:string;cities:string;suggestion:string}){
 const [role,setRole]=useState(0),[step,setStep]=useState(0),[program,setProgram]=useState(2),[mode,setMode]=useState(0);
 const r=roles[role],p=programs[program];
 return <section id="chain"><h2>ChainWeb · one problem, seven perspectives</h2>
 <p>Tract {tract} · {condition}</p>{cities&&<p>Peer discussion · {cities}. Confirm alignment with the selected tract separately.</p>}
 <p>Planning exercise only. Changing perspectives grants no permissions and sends no referral.</p>
 <div className="county-controls">
 <label>Stakeholder perspective<select value={role} onChange={e=>setRole(Number(e.target.value))}>{roles.map(([label],i)=><option value={i} key={label}>{label}</option>)}</select></label>
 <label>Last confirmed step in the scenario<select value={step} onChange={e=>setStep(Number(e.target.value))}>{steps.map((label,i)=><option value={i} key={label}>{label}</option>)}</select></label></div>
 <div aria-live="polite"><h3>{r[1]}</h3><p>{r[2]}</p><p>{r[3]}</p><h3>Next handoff</h3><p>{fixes[step]}</p></div>
 <details><summary>Explore this handoff · Mermaid and printable journey</summary>
 <JourneyVisual goal={r[0]+' perspective · tract '+tract} steps={[steps[step],fixes[step],programs[program][0],r[3]]}/>
 </details>
 <details><summary>See what every partner owns</summary>{roles.map(([who,,action])=><p key={who}><b>{who}</b> · {action}</p>)}</details>
 <h3>Adapt an intervention</h3>
 <label>Intervention to review<select value={program} onChange={e=>setProgram(Number(e.target.value))}>{programs.map(([label],i)=><option value={i} key={label}>{label}</option>)}</select></label>
 <label>Proposed local adaptation<select value={mode} onChange={e=>setMode(Number(e.target.value))}><option value={0}>Access and delivery</option><option value={1}>Language and communication</option><option value={2}>Agency coordination</option></select></label>
 <div aria-live="polite"><p><b>Preserve</b> · {p[1]}</p><p><b>Test with residents</b> · {[suggestion,'Co-design plain-language materials with local speakers and confirm understanding.','Arrange one consented introduction with a named receiving team and a response deadline.'][mode]}</p><p><b>Check fidelity and effect</b> · {p[2]} Record what changed, who requested it and whether the core service was delivered. Pause if burden or unequal access increases.</p></div>
 {p[3]&&<a href={p[3]}>Review the Community Preventive Services Task Force finding</a>}
 <details><summary>Use government tools in this decision</summary>
 {['48453','48209','48491'].includes(tract.slice(0,5))&&<p><a href="https://experience.arcgis.com/experience/434987ac1a83488cb9e81442fa9e0bcd">Austin LEMI</a> · Locate structural barriers and discuss investments with residents in the City’s published area.</p>}
 <p><a href="https://www.atsdr.cdc.gov/place-health/php/svi/svi-frequently-asked-questions-faqs.html">CDC/ATSDR SVI</a> · Compare area vulnerability for preparedness and outreach. A tract percentile cannot predict a person’s needs.</p>
 <p><a href="https://www.cdc.gov/evaluation/php/evaluation-framework/">CDC Program Evaluation Framework</a> · Assess context, describe the intervention, focus questions, gather credible evidence, draw conclusions and act on findings with partners.</p>
 <p><a href="/research-program/evidence-action">Open Panorama’s evidence-to-action workspace</a> · Review the intervention and its assumptions. This exercise stays here.</p></details>
 </section>
}
