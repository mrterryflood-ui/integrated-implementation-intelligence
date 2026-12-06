import React from "react";
import {consultationFocusHref} from "../lib/consultation-focus";

/** Public explanation only. Existing services retain their own access and consent.
 * No participant data, provider calls, referrals, or outcome claims on this surface.
 */
export default function WraparoundIntro(){
 const stages=[
  {title:"Start with a person",body:"A family may need stable housing, a medical appointment, childcare and a path to work at the same time."},
  {title:"See the connections",body:"Panorama brings health, education, benefits, finances and community context into one investigation. It names missing evidence and service gaps."},
  {title:"Choose the next step",body:"Thriving Communities and LifeBridge are the proposed unified navigation experience. Specialist services keep their own expertise, permissions and human decision authority."},
  {title:"Follow the outcome",body:"A referral sent is not help received. Acknowledgment, service delivery, participant experience and verified outcomes must remain distinct."}
 ];
 return <section id="wraparound" className="home-tool-section" aria-labelledby="wraparound-heading">
  <div className="section-heading"><span className="eyebrow">PANORAMA · WRAPAROUND</span><h2 id="wraparound-heading">One person. Connected needs. Accountable services.</h2><p>See the whole situation, not just the part that belongs to one organization. Understand how each service can contribute and what still needs to be verified.</p></div>
  <figure style={{margin:"0 0 24px",maxWidth:"100%"}}>
   <svg viewBox="0 0 320 244" width="100%" style={{display:"block",maxWidth:540,margin:"0 auto",height:"auto"}} role="img" aria-labelledby="wrap-diagram-title wrap-diagram-desc">
    <title id="wrap-diagram-title">The proposed Wraparound service journey</title>
    <desc id="wrap-diagram-desc">A person and family connect with a shared plan, specialist services, and verified follow-up. The four steps below explain the same journey in text.</desc>
    <rect x="7" y="7" width="306" height="230" rx="18" fill="#e9f3f4"/>
    <path d="M160 52 V72 M160 115 V135 M160 178 V198" stroke="#2b7180" strokeWidth="3" fill="none"/>
    {["Person and family","Panorama shared plan","Specialist services","Follow-up and learning"].map((label,i)=><g key={label}><rect x="34" y={14+i*63} width="252" height="38" rx="9" fill={i===0||i===3?"#174b64":"#fff"} stroke="#174b64"/><text x="160" y={38+i*63} textAnchor="middle" fill={i===0||i===3?"#fff":"#174b64"} fontSize="13" fontWeight="600">{label}</text></g>)}
   </svg>
   <figcaption style={{textAlign:"center",lineHeight:1.5}}>Illustration of the proposed service model, not a live case or completed integration.</figcaption>
  </figure>
  <ol style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:16,paddingLeft:24,lineHeight:1.6}}>{stages.map(stage=><li key={stage.title}><strong>{stage.title}</strong><p>{stage.body}</p></li>)}</ol>
  <div className="home-tool-links">
   <a href="https://thrivingcommunitiesforall.com/" rel="noreferrer"><strong>Thriving Communities</strong><span>Explore the existing community platform. Consolidation with LifeBridge is not yet verified.</span></a>
   <a href="https://lifetransitionsaid.org/" rel="noreferrer"><strong>Life Transitions Aid / LifeBridge</strong><span>Explore existing resource and life-transition navigation. No referral is sent by opening this link.</span></a>
   <a href={consultationFocusHref("clinical-health-systems")}><strong>Healthcare and veterans</strong><span>Explore women's health, men's health, maternal health, mental health and veteran service coordination using the existing guided inquiry. Protected records and clinical decisions stay with authorized people.</span></a>
   <a href={consultationFocusHref("policy-community")}><strong>Community and government</strong><span>Investigate service gaps, local context and public value using the existing consultation tools.</span></a>
   <a href={consultationFocusHref("social-health")}><strong>Social, educational and economic support</strong><span>Explore housing, food, transportation, learning, work and household stability as interconnected conditions.</span></a>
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
