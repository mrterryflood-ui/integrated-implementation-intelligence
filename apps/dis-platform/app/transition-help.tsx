'use client';
import {useState} from 'react';

export function supportPaths(q:string){
 const abuse=/\b(abusive|domestic violence|domestic abuse|unsafe at home|partner (hits|hit|threatens)|violencia domestica)\b/i.test(q);
 const food=/\b(no food|hungry|nothing to eat|food insecure|can't buy food|sin comida)\b/i.test(q);
 const housing=/\b(evict\w*|rent|homeless\w*|unhoused|sleeping outside|desalojo)\b/i.test(q);
 const pregnancy=/\b(pregnan\w*|embarazada)\b/i.test(q);
 const veteran=/\b(veterans?|veteran[oa]s?)\b/i.test(q)&&(housing||/\b(suicid\w*|medication|crisis|arrest\w*|hostile|want to die|kill myself)\b/i.test(q));
 return {abuse,food,housing,pregnancy,veteran,show:veteran||abuse||food&&housing||pregnancy&&(food||housing)};
}

export default function TransitionHelp({question}:{question:string}){
 const {abuse,food,housing,pregnancy,veteran,show}=supportPaths(question);
 const [checked,mark]=useState<string[]>([]);
 if(!show)return null;
 const plan=veteran?[
 ['Today','Ask for a safe place to stay, a meal and a ride. Ask a clinician or pharmacist to review missed medicine today.'],
 ['Before the call ends','Ask the first helper to stay while you speak with the next team. Ask who will call back, when and how. If nobody accepts, ask the first helper to keep trying.'],
 ['Within 7 days','Check that you reached care. Ask about stable housing, benefits, ID and transportation. Choose one income or training goal.'],
 ['30, 90 and 180 days','Review safe housing, care, hours worked, take-home pay, costs and whether the job fits. If a plan falls through, reconnect with the same helper and change it.']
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
 {pregnancy&&<p>Pregnant? <a href="https://www.cdc.gov/hearher/maternal-warning-signs/" rel="noreferrer">Check urgent warning signs</a>. Get medical care right away for warning signs such as heavy bleeding, trouble breathing or a severe headache. Tell the care team you are pregnant.</p>}
 {food&&<p><strong>Food today.</strong> <a href="tel:211">Call 211</a> and ask for food you can get without a car. <a href="https://www.centraltexasfoodbank.org/find-food-now" rel="noreferrer">Find food in Central Texas</a>. Check hours and transport before going.</p>}
 {housing&&!veteran&&<p><strong>Rent or eviction.</strong> Ask for legal help today. Tell them the exact date on any notice. <a href="https://www.austintexas.gov/housing/rental-assistance" rel="noreferrer">Austin legal help</a> · <a href="/shelter">A place to stay tonight</a>.</p>}
 <h3>{veteran?'My plan after the crisis':'Keep the next steps together'}</h3>
 <p>Proposed check-ins. No one has been contacted. Check a step for yourself only. These marks clear when you leave this view.</p>
 {plan.map(([when,what])=><p key={when}><label><input type="checkbox" checked={checked.includes(when)} onChange={e=>mark(e.target.checked?[...checked,when]:checked.filter(x=>x!==when))}/> <strong>{when}</strong> · {what}</label></p>)}
 <p role="status">{plan.length-checked.length} steps left to review. A check mark does not confirm service.</p>
 {veteran&&<p><a href="https://department.va.gov/homeless/employment/" rel="noreferrer">Ask VA about a community employment coordinator</a>. If you have a pending case, ask your lawyer about <a href="https://www.traviscountytx.gov/courts/criminal/specialty/vets" rel="noreferrer">Travis County Veterans Treatment Court</a>. You can seek help without an arrest.</p>}
 <p><a href="/get-help#navigator-heading">Choose help and what to share</a> · <a href="/dashboard">Check my follow-up</a></p>
 </section>;
}
