'use client';
import {useState} from 'react';

export default function VisitorStory(){
 const [minutes, setMinutes] = useState(45);
 const gap = minutes - 30;
 return <section id="example" className="panorama-landing" aria-labelledby="story-title">
  <div className="panorama-landing-copy">
   <p>One example from Austin, Texas</p>
   <h2 id="story-title">A parent has a job and childcare. Why is pickup still out of reach?</h2>
   <p>Maya has 30 minutes to get from work to childcare. The trip takes 45. A list of services misses the conflict between her shift, the route and the pickup deadline.</p>
   <p>Try a shorter trip. Then consider who could confirm the route, adjust the shift or change the pickup arrangement.</p>
   <a href="/city">Explore neighborhood conditions on the city map</a>
  </div>
  <div className="visitor-story">
   <img src="/austin/media/family" alt="Maya and Lucy getting ready for the day" width={1200} height={675} loading="lazy"/>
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
