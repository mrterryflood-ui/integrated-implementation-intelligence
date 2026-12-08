import React from "react";
import {consultationFocusHref} from "../lib/consultation-focus";

const realities=[
 {title:"Ideal",meaning:"What is intended",body:"The purpose, the intended benefit and who defined success."},
 {title:"Real",meaning:"What actually happens",body:"Actual delivery, capacity, resources, incentives and constraints."},
 {title:"Feel",meaning:"What people experience",body:"People's own accounts of benefit, burden, trust, access and refusal."}
] as const;
const interactingSystems=[
 {title:"Biological",body:"Body functions, disease processes and recovery."},
 {title:"Clinical",body:"Prevention, diagnosis, treatment and access to care."},
 {title:"Behavioral",body:"Habits, decisions, coping and the conditions shaping them."},
 {title:"Social",body:"Family, relationships, education, work and household resources."},
 {title:"Environmental",body:"Natural and built surroundings, exposure and local access."},
 {title:"Institutional",body:"Policy, funding, incentives, staffing and service capacity."}
] as const;
const learningRoles=[
 {title:"Specialized platforms",body:"Contribute their own expertise within distinct purposes, responsibilities and permissions."},
 {title:"Panorama Research & Health",body:"Investigate health relationships, competing explanations and the strength of evidence."},
 {title:"RPLICE",body:"Connect research methods, evidence appraisal and implementation design."},
 {title:"DIS and MAP–GAP",body:"Compare intention, delivery and experience; identify gaps, owners and corrective actions."},
 {title:"Wraparound",body:"Bring the person's priorities and relevant service pathways into view. Provider acceptance and service completion need separate confirmation."},
 {title:"Thriving Communities",body:"Bring local context, community participation and service-navigation contributions into the work."},
 {title:"Panorama learning",body:"Compare observed outcomes and experience with the intended benefit, then revisit the evidence and the plan."},
 {title:"Local adaptation",body:"Agree what must stay consistent and what should change for each setting, with the people affected."},
 {title:"Sustainment",body:"Assign continuing ownership, workforce capacity, resources and review triggers before expansion."}
] as const;

/** Public explanation only. Existing services retain their own access and consent.
 * No participant data, provider calls, referrals, or outcome claims on this surface.
 */
export default function WraparoundIntro(){
 const stages=[
  {title:"Start with a person",body:"Begin with the person's priorities. Health, family, learning, work, finances and community conditions can affect the same goal."},
  {title:"See the connections",body:"Compare ideal, real and feel. MAGNET brings the evidence and responsible people into a common picture; ChainWeb traces dependencies, gaps and possible cascading effects."},
  {title:"Choose the next step",body:"Use the existing research, community and specialist tools to compare options, resources and ownership. People decide whether to proceed, adapt, redirect, pause or stop."},
  {title:"Follow the outcome",body:"Check what was delivered, what people experienced and what changed. Keep service acknowledgment, measured benefit and the next learning question distinct."}
 ];
 return <section id="wraparound" className="home-tool-section" aria-labelledby="wraparound-heading">
  <div className="section-heading"><span className="eyebrow">PANORAMA · WRAPAROUND</span><h2 id="wraparound-heading">One person. Connected needs. Accountable services.</h2><p>Explore the existing tools that connect evidence, human experience and action. Wraparound brings the person's whole situation into view within the broader Panorama ecosystem.</p></div>
  <div className="home-tool-links">
   <a href="/coverage"><strong>Explore family coverage choices</strong><span>Connect the right Marketplace route with priorities, comparison questions, qualified help, and follow-up.</span></a>
   <a href="/collaborate"><strong>Help improve the shared work</strong><span>Contribute research, tools, service knowledge, and lived-experience insights through a governed review process.</span></a>
   <a href="/showcase/connected-wraparound"><strong>Compare the connected journey</strong><span>Follow fictional families and a contributing team. Examine the expected mechanism and the evidence needed to test it.</span></a>
   <a href="/planning?view=coverage"><strong>Continue a private coverage plan</strong><span>Return to your saved questions and next actions within your existing workspace.</span></a>
  </div>
  <section aria-labelledby="wraparound-realities-heading">
   <h3 id="wraparound-realities-heading">Ideal · Real · Feel</h3>
   <dl style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:20,margin:"20px 0 28px",lineHeight:1.6}}>
    {realities.map(reality=><div key={reality.title}><dt><strong>{reality.title} — {reality.meaning}</strong></dt><dd style={{margin:"8px 0 0"}}>{reality.body}</dd></div>)}
   </dl>
   <p>Differences are questions to investigate with the people involved. Reconsider the plan when the evidence calls for it; measure impact separately from activity or satisfaction.</p>
  </section>
  <figure style={{margin:"0 0 24px",maxWidth:"100%"}}>
   <svg viewBox="0 0 360 348" width="100%" style={{display:"block",maxWidth:540,margin:"24px auto",height:"auto"}} role="img" aria-labelledby="wrap-diagram-title wrap-diagram-desc">
    <title id="wrap-diagram-title">How Panorama connects evidence and action</title>
    <desc id="wrap-diagram-desc">Ideal, real and feel inform MAGNET's common operating picture. ChainWeb traces dependencies and evidence gaps. People choose actions, observe outcomes and experience, and feed learning back into the picture. This illustrates the existing method, not a live case.</desc>
    <rect x="2" y="2" width="356" height="344" rx="18" fill="#e9f3f4"/>
    <path d="M66 62 V80 H180 V96 M180 62 V96 M294 62 V80 H180 M180 142 V160 M180 204 V222 M180 266 V284 M30 306 H12 V119 H30" stroke="#2b7180" strokeWidth="2" fill="none"/>
    {realities.map((reality,i)=><g key={reality.title}><rect x={16+i*114} y="14" width="100" height="48" rx="9" fill="#fff" stroke="#174b64"/><text x={66+i*114} y="44" textAnchor="middle" fill="#174b64" fontSize="16" fontWeight="600">{reality.title}</text></g>)}
    {[{title:"MAGNET",detail:"Common operating picture"},{title:"ChainWeb",detail:"Dependencies, evidence and gaps"},{title:"People choose the next action",detail:"Resources, ownership and follow-through"},{title:"Outcomes, experience and learning",detail:"Reassess the picture and the plan"}].map((step,i)=><g key={step.title}><rect x="30" y={96+i*62} width="308" height="46" rx="9" fill={i===0||i===3?"#174b64":"#fff"} stroke="#174b64"/><text x="184" y={115+i*62} textAnchor="middle" fill={i===0||i===3?"#fff":"#174b64"} fontSize="14" fontWeight="600">{step.title}</text><text x="184" y={133+i*62} textAnchor="middle" fill={i===0||i===3?"#fff":"#174b64"} fontSize="13">{step.detail}</text></g>)}
   </svg>
   <figcaption style={{textAlign:"center",lineHeight:1.5}}>An explanation of the existing approach. Each live service connection and outcome requires its own evidence.</figcaption>
  </figure>
  <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:16,paddingLeft:24,lineHeight:1.6}}>{stages.map(stage=><li key={stage.title}><strong>{stage.title}</strong><p>{stage.body}</p></li>)}</ol>
  <section aria-labelledby="wraparound-system-heading" style={{margin:"28px 0"}}>
   <h3 id="wraparound-system-heading">See the broader system</h3>
   <p>Look across policy and funding, institutions and service capacity, community and environment, households and individual experience. Education, work, business, safety, technology and healthcare can shape one another. ChainWeb keeps a documented dependency, an observed association and an untested hypothesis distinguishable.</p>
   <h4>Six interacting systems</h4>
   <dl style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:16,lineHeight:1.6}}>
    {interactingSystems.map(system=><div key={system.title}><dt><strong>{system.title}</strong></dt><dd style={{margin:"6px 0 0"}}>{system.body}</dd></div>)}
   </dl>
   <p>Relationships can run in both directions. Examine their strength, direction, timing, possible mechanisms and competing explanations. An association does not establish causation; a person's experience can reveal a gap that an aggregate measure misses.</p>
   <div className="home-tool-links">
    <a href="/rosetta#instruments"><strong>Compare ideal, real and feel</strong><span>Use the existing Panorama inquiry workbench to examine what each source measures and what it misses.</span></a>
    <a href="/research-program"><strong>Explore ChainWeb and research</strong><span>Trace relationships, competing explanations and implementation pathways in the existing Research Studio.</span></a>
    <a href="#consult"><strong>Coordinate the wider ecosystem</strong><span>Bring the question to the existing consultation and capability tools to identify contributions, boundaries and next steps.</span></a>
   </div>
   <p><a href="https://www.bettersciencelab.com/reality-reconciliation" rel="noreferrer">Open the existing RPLICE Reality Reconciliation Studio</a> to compare alternatives, constraints and lived experience before the human decision.</p>
  </section>
  <section aria-labelledby="wraparound-learning-heading" style={{margin:"28px 0",lineHeight:1.6}}>
   <h3 id="wraparound-learning-heading">From research to local action and learning</h3>
   <p>Research should respond to people's priorities and operational problems. Evidence informs a locally workable action; delivery, outcomes and lived experience then inform the next research question. People, processes, policy and technology all shape whether the action works and lasts.</p>
   <details><summary>See each platform's role in the learning cycle</summary>
    <dl>{learningRoles.map(role=><div key={role.title} style={{margin:"16px 0"}}><dt><strong>{role.title}</strong></dt><dd style={{margin:"4px 0 0"}}>{role.body}</dd></div>)}</dl>
    <p>This role map explains the existing ecosystem and its intended use. It does not establish that every connection is operational, that a partner has agreed to participate, or that benefits have been demonstrated.</p>
   </details>
   <p><a href="/planning?view=implementation">Open the existing implementation planning tools</a> to examine setting, adoption, delivery, measures and adaptation.</p>
  </section>
  <div className="home-tool-links">
   <a href="https://thrivingcommunitiesforall.com/" rel="noreferrer"><strong>Thriving Communities</strong><span>Explore the existing community platform. Consolidation with LifeBridge is not yet verified.</span></a>
   <a href="https://lifetransitionsaid.org/" rel="noreferrer"><strong>Life Transitions Aid / LifeBridge</strong><span>Explore existing resource and life-transition navigation. No referral is sent by opening this link.</span></a>
   <a href={consultationFocusHref("clinical-health-systems")}><strong>Healthcare and veterans</strong><span>Explore women's health, men's health, maternal health, mental health and veteran service coordination using the existing guided inquiry. Protected records and clinical decisions stay with authorized people.</span></a>
   <a href={consultationFocusHref("policy-community")}><strong>Community and government</strong><span>Investigate service gaps, local context and public value using the existing consultation tools.</span></a>
   <a href={consultationFocusHref("social-health")}><strong>Social, educational and economic support</strong><span>Explore housing, food, transportation, learning, work and household stability as interconnected conditions.</span></a>
   <a href="https://lifetransitionsaid.org/navigator?category=transportation" rel="noreferrer"><strong>Find transportation assistance</strong><span>Open LifeBridge's existing transportation resource search for Kansas, including Wichita. Confirm eligibility, accessibility, availability and return travel directly. This does not book a ride or confirm a referral.</span></a>
   <a href="/showcase/wichita-wraparound"><strong>Walk through an illustrative case</strong><span>Follow the existing synthetic Wichita scenario from needs to accountable measures. Not client data or proof of delivered services.</span></a>
  </div>
  <section aria-labelledby="specialty-health-heading" style={{marginTop:32}}>
   <h3 id="specialty-health-heading">Explore specialist health and veteran services</h3>
   <p>These destinations are identified in the existing Thriving Communities ecosystem registry. Opening a site is public discovery, not a verified referral, a shared login, or proof of service availability.</p>
   <div className="home-tool-links">
    <a href="https://herhealthmatters2.com" rel="noreferrer"><strong>HerHealth Matters</strong><span>Women's and maternal health navigation.</span></a>
    <a href="https://malehealthmatters2.com" rel="noreferrer"><strong>MaleHealth Matters</strong><span>Men's health education and navigation.</span></a>
    <a href="https://mentalwellnesssupport.net" rel="noreferrer"><strong>Whole-Person Health</strong><span>Mental and emotional well-being support.</span></a>
    <a href="https://vetmissiontransition.com" rel="noreferrer"><strong>Mission Transition</strong><span>Military-to-civilian and veteran support.</span></a>
    <a href="https://thrivingcommunitiesforall.com/ecosystem" rel="noreferrer"><strong>Explore the existing ecosystem directory</strong><span>Discover other specialist and community platforms through their existing directory.</span></a>
   </div>
  </section>
  <p>Public discovery is available without a participant record. Availability, eligibility, consent, receiving-provider acknowledgment and completed outcomes must be verified separately. This introduction does not diagnose, send referrals or promise services.</p>
 </section>
}
