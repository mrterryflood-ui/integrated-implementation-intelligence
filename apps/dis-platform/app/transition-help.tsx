'use client';
import {useState} from 'react';

export function supportPaths(q:string){
 const abuse=/\b(abusive|domestic violence|domestic abuse|unsafe at home|partner (hits|hit|threatens)|violencia domestica)\b/i.test(q);
 const food=/\b(no food|hungry|nothing to eat|food insecure|can't buy food|sin comida)\b/i.test(q);
 const housing=/\b(evict\w*|rent|homeless\w*|unhoused|sleeping outside|desalojo)\b/i.test(q);
 const pregnancy=/\b(pregnan\w*|embarazada)\b/i.test(q);
 const veteran=/\b(veterans?|veteran[oa]s?)\b/i.test(q)&&(housing||/\b(suicid\w*|medication|crisis|arrest\w*|hostile|want to die|kill myself)\b/i.test(q));
 const youth=/\b(ag(?:e|ing) out|ageing out|foster care|foster youth|foster child|mckinney[ -]?vento|unaccompanied (minor|youth|student)|school counselor|student|teenager)\b/i.test(q)&&(/ag(?:e|ing) out|ageing out|foster|mckinney|nowhere|no (safe )?(place|home)|sleep|shelter|placement|unaccompanied/i.test(q)||housing);
 const change=/\b(placement fell through|nobody called|no one called|no reply from my|ride.{0,45}(cancel\w*|fell through)|shift changed|turn (18|eighteen).{0,50}no place)\b/i.test(q);
 const community=!youth&&!veteran&&!abuse&&!pregnancy&&!food&&!housing&&/\b(crime|crimes|policing|arrests|thefts|police reports)\b/i.test(q)&&/pattern|trend|correlat|compare|analy[sz]|north austin|overlay/i.test(q);
 return {youth,community,abuse,food,housing,pregnancy,veteran,show:change||community||youth||veteran||abuse&&(food||housing||pregnancy)||food&&housing||pregnancy&&(food||housing)};
}

export default function TransitionHelp({question}:{question:string}){
 const {youth,community,abuse,food,housing,pregnancy,veteran,show}=supportPaths(question);
 const [checked,mark]=useState<string[]>([]);
 const [barrier,setBarrier]=useState('');
 if(!show)return null;
 if(community)return <section lang="en"><h3>Check a neighborhood pattern</h3>
 <p>For immediate danger, call <a href="tel:911">911</a>. For a study, start with a question. This guide has not queried police or school records.</p>
 <p>In North Austin, define the area. Compare events from 3 to 5 a.m. with other hours, similar areas and the same weekdays over time. Use when events happened. Count reports and arrests separately. Check unknown times, reporting changes and patrol hours.</p>
 <p><a href="https://data.austintexas.gov/d/fdj4-gpfu">Austin incident reports</a> · <a href="https://tea.texas.gov/data-reports/student-data/discipline-data-products/discipline-reports">Texas school discipline summaries</a> · <a href="/city">Explore neighborhood conditions</a></p>
 <p>Compare only consistent areas and periods. Separate property loss and harm to people. Ask residents about unmet needs, lighting and transport. A school trend cannot identify an offender or explain a motive. Never link student files or use need to target people.</p>
 <p>Test one change with residents, schools and safety teams. Check harm, help received, neighboring areas, complaints and differences across groups. Do not count arrests as success.</p></section>;
 const plan=veteran?[
 ['Today','Ask for a safe place to stay, a meal and a ride. Ask a clinician or pharmacist to review missed medicine today.'],
 ['Before the call ends','Ask the first helper to stay while you speak with the next team. Ask who will call back, when and how. If nobody accepts, ask the first helper to keep trying.'],
 ['Within 7 days','Check that you reached care. Ask about stable housing, benefits, ID and transportation. Choose one income or training goal.'],
 ['30, 90 and 180 days','Review safe housing, care, hours worked, take-home pay, costs and whether the job fits. If a plan falls through, reconnect with the same helper and change it.']
 ]:youth?[
 ['Before dismissal','Stay with the student in a safe, supervised place. Ask which adult feels safe. Explain who needs to know. Bring in the school lead now.'],
 ['Make the call together','Ask an authorized adult to accept the next step. Confirm who will meet the student, how they will get there, food and safe sleep. If no one accepts, escalate to the duty supervisor now.'],
 ['Tonight and tomorrow','Confirm arrival with the receiving adult. Agree on a safe check-in and a ride to school. Ask the liaison about meals, school stability and enrollment.'],
 ['Within a week and at 30 days','Check housing, a trusted adult, attendance, health and what the student still needs. Keep a backup.'],
 ['Start today, even six months before leaving care','Choose a trusted adult. Ask the caseworker about the actual exit date, extended care, documents, benefits and a safe home with a backup. Pick a school, training or paid work goal.'],
 ['90, 60 and 30 days before leaving','Build the plan with the young person. Meet the next team. Check ID, insurance, care, rent, food, a phone, rides and income. Test the backup before exit.'],
 ['After leaving','Agree who will check in at 24 hours, 7, 30, 90, 180 and 365 days. Review permissions, safe housing, school, pay after costs and a way back if help fails.']
 ]:!abuse&&!food&&!housing&&!pregnancy?[
 ['What changed?','Is there a safe place tonight? Is a ride, a deadline or a call the next problem? Tell your helper which one cannot wait.'],
 ['Who can help today?','Try the person who agreed to help and the backup. If you are a student without a safe home, stay with school staff and ask for the duty supervisor now.'],
 ['What depends on this?','Review the next appointment, shift, food and safe sleep. If leaving foster care, ask for a transition meeting today and follow-up for 365 days.']
 ]:[
 ['Before you hang up','Ask for one helper to stay with you until another person agrees to help. Agree on a safe time and way to check back.'],
 ['Today','Ask about a ride, a phone visit or a new appointment. Ask work about changing your shift. Check care and pickup together.'],
 ['At the next check-in','Did food arrive? Is there a safe place to stay? Did the appointment and shift work? Keep any missed step open.']
 ];
 return <section lang="en" aria-label="My next steps" style={{overflowWrap:'anywhere'}}>
 <p><strong>In the U.S., if someone may be hurt now or cannot stay safe, call <a href="tel:911">911</a> now.</strong> Move to safety if you can. Do not wait for this site.</p>
 {abuse&&<p>Use a safe device if you can. You do not have to contact the person hurting you. <a href="tel:18007997233">National Domestic Violence Hotline · 800-799-7233</a>. In Austin, <a href="tel:15122677233">SAFE · 512-267-7233</a>. Ask for a safe plan for you and your children. Calls may appear in your history.</p>}
 {veteran&&<><p><strong>Talk with someone now.</strong> <a href="tel:988">Call 988 and press 1</a> or text <a href="sms:838255">838255</a> for the Veterans Crisis Line. You can call for someone else.</p>
 <p>In Austin and Travis County, call <a href="tel:15124724357">Integral Care · 512-472-4357</a> and ask about mobile crisis help. Tell them about immediate danger or missed medicine.</p>
 <p><a href="tel:18774243838">Call VA homeless services · 877-424-3838</a>. Ask to speak with a local housing and care team while you are on the line.</p></>}
 {youth&&<><h3>A safe place for a student tonight</h3><p>You can say “I have nowhere safe to sleep. Please stay with me while we find help.” Do not post names or an address here.</p>
 <p>Ask the district homeless education liaison to review the current living situation. Foster care alone does not decide McKinney-Vento eligibility. If in care, contact the caseworker and foster care liaison immediately. Follow safeguarding and mandatory reporting rules without waiting for a reply.</p>
 <p>In Austin ISD, call <a href="tel:15124143690">Project HELP · 512-414-3690</a> (<a href="https://www.austinisd.org/project-help">district contacts</a>). For ages 13 to 17 call <a href="tel:15127352400">LifeWorks · 512-735-2400</a> and ask about <a href="https://www.lifeworksaustin.org/housing-basic-needs/housing">emergency shelter</a>. Confirm eligibility, permission and space before travel. In Texas, report suspected child abuse or neglect to <a href="tel:18002525400">800-252-5400</a>. Elsewhere use your local child protection service and district liaison.</p></>}
 {youth&&<><h3>Start my plan for leaving care today</h3><p><a rel="noreferrer" target="_blank" href="https://thrivingcommunitiesforall.com/foster-youth/transition-plan">Build a plan I can print</a> · <a rel="noreferrer" target="_blank" href="https://thrivingcommunitiesforall.com/foster-youth">Find my toolkit and state benefits</a> · <a rel="noreferrer" target="_blank" href="https://lifetransitionsaid.org/my-plan">Keep a plan in LifeBridge (email sign-in)</a> · <a rel="noreferrer" target="_blank" href="https://lifetransitionsaid.org/resources">Look for local help</a>. Pick one plan with your helper. These links open separate sites. They do not send your answers or confirm a placement.</p></>}
 {pregnancy&&<p>Pregnant? <a href="https://www.cdc.gov/hearher/maternal-warning-signs/" rel="noreferrer">Check urgent warning signs</a>. Get medical care right away for warning signs such as heavy bleeding, trouble breathing or a severe headache. Tell the care team you are pregnant.</p>}
 {food&&<p><strong>Food today.</strong> <a href="tel:211">Call 211</a> and ask for food you can get without a car. <a href="https://www.centraltexasfoodbank.org/find-food-now" rel="noreferrer">Find food in Central Texas</a>. Check hours and transport before going.</p>}
 {housing&&!veteran&&!youth&&<p><strong>Rent or eviction.</strong> Ask for legal help today. Tell them the exact date on any notice. <a href="https://www.austintexas.gov/housing/rental-assistance" rel="noreferrer">Austin legal help</a> · <a href="/shelter">A place to stay tonight</a>.</p>}
 <h3>{veteran?'My plan after the crisis':'Keep the next steps together'}</h3>
 <p>Proposed check-ins. No one has been contacted. Check a step for yourself only. These marks clear when you leave this view.</p>
 <label>What changed? <select style={{maxWidth:'100%'}} value={barrier} onChange={e=>{setBarrier(e.target.value);mark([])}}><option value="">Review the plan</option><option value="home">No safe place</option><option value="reply">Nobody answered</option><option value="time">Ride or time changed</option><option value="money">Money changed</option></select></label>
 {barrier&&<p role="status"><strong>Review the plan again.</strong> {barrier==='home'?(youth?'Stay with school staff or a safe adult. Contact the caseworker and duty supervisor now. Verify a safe placement and transport before leaving.':'Ask a safe helper about shelter now. Check access, transport, food and the next visit.'):barrier==='reply'?'A message is not a handoff. Ask the first helper and their backup to reach another team today. Agree on the next safe contact time.':barrier==='time'?'Check arrival against each deadline again. Ask for a backup ride or remote visit. Confirm care and work before changing either.':'Check what remains after rent, food, care and travel. Ask about benefits and alternatives before dropping a service.'} No message was sent.</p>}
 {plan.map(([when,what])=><p key={when}><label><input type="checkbox" checked={checked.includes(when)} onChange={e=>mark(e.target.checked?[...checked,when]:checked.filter(x=>x!==when))}/> <strong>{when}</strong> · {what}</label></p>)}
 <p role="status">{plan.length-checked.length} steps left to review. A check mark does not confirm service.</p>
 {veteran&&<p><a href="https://department.va.gov/homeless/employment/" rel="noreferrer">Ask VA about a community employment coordinator</a>. If you have a pending case, ask your lawyer about <a href="https://www.traviscountytx.gov/courts/criminal/specialty/vets" rel="noreferrer">Travis County Veterans Treatment Court</a>. You can seek help without an arrest.</p>}
 <p><a href="/get-help#navigator-heading">Choose help and what to share</a> · <a href="/dashboard">Check my follow-up</a></p>
 </section>;
}
