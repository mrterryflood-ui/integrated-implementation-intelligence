'use client';
import {useState} from 'react';

export default function VisitorStory(){
 const [minutes, setMinutes] = useState(45);
 const gap = minutes - 30;
 return <section className="panorama-landing" aria-labelledby="nationwide-title">
  <div className="panorama-landing-copy">
   <p>Panorama Wraparound</p>
   <h1 id="nationwide-title">What would make the plan work?</h1>
   <p>Panorama helps you see what’s getting in the way, compare options and decide who can help.</p>
   <nav className="landing-actions" aria-label="Explore without an account">
    <a href="#choose-role">Choose a role</a><a href="#pw-all">Browse freely</a><a href="/get-help">Find help</a>
   </nav>
   <p>Explore without signing in. An account lets you save your board across devices. Shared work requires membership.</p>
  </div>
  <div className="visitor-story">
   <img src="/austin/media/family" alt="Maya and Lucy getting ready for the day" width={1200} height={675} fetchPriority="high"/>
   <div>
    <strong>Can Maya get to childcare by 5:30?</strong>
    <p>Her shift ends at 5:00. Try a different trip time.</p>
    <div role="group" aria-label="Travel time in minutes">
     {[45,30,25].map(n=><button key={n} type="button" aria-pressed={minutes===n} onClick={()=>setMinutes(n)}>{n} min</button>)}
    </div>
    <p role="status">Arrival at 5:{minutes}. {gap>0?gap+' minutes late.':gap<0?(-gap)+' minutes to spare.':'Right on time, with no time to spare.'}</p>
    <a href="/austin#austin-story">See who can help Maya</a>
    <small>Fictional Austin family. Confirm travel options with a provider.</small>
   </div>
  </div>
 </section>;
}
