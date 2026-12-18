import VisitorStory from "./visitor-story";
import PerspectiveStudio from "./perspective-studio";
import ConsultationStudio from "./consultation-studio";
import Link from "next/link";
import {auth} from "@clerk/nextjs/server";
import {SignInButton,UserButton} from "@clerk/nextjs";
import {productionIdentityBlocked,RELEASE_NOTICE} from "../lib/release-gates";
import {publicInquiryConfiguration} from "../lib/public-inquiry-configuration";
import CouncilLab from "./council-lab";
import {CONSULTATION_FOCUS_AREAS,consultationFocusHref} from "../lib/consultation-focus";
import {AUDIENCE_PATHS} from "../lib/audience-paths";
import WraparoundIntro from "./wraparound-intro";
import PanoramaHome from "./panorama-home";
import CivicBrief from "./city/civic-brief";
import FrontDoors, {PerspectiveEntry} from "./front-doors";
import WorkbenchDrawer from "./workbench-drawer";
export const dynamic="force-dynamic";
export const metadata={title:"Panorama Wraparound — The Unified Digital Experience Implementation and Coordination Platform",description:"Explore trusted sources, practical support, research and opportunities. Public exploration requires no account."};

export default async function Home({searchParams}:{searchParams?:Promise<Record<string,string|string[]|undefined>>}){
 const focusLink=Boolean((await searchParams)?.focus);
 const identityBlocked=productionIdentityBlocked(process.env);
 // Public features should never advertise private services as ready based only
 // on a preview environment where productionIdentityBlocked deliberately returns false.
 const privateReady=!identityBlocked&&Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_")&&process.env.CLERK_SECRET_KEY?.startsWith("sk_live_"));
 const {userId}=identityBlocked?{userId:null}:await auth();
 return <div className="dis-home">
 
 <main id="main-content" tabIndex={-1}><section className="panorama-landing panorama-intro" aria-labelledby="nationwide-title">
  <div className="panorama-landing-copy">
   <p>Panorama Wraparound</p>
   <h1 id="nationwide-title">One place to find help and coordinate action.</h1>
   <p>Panorama is a digital planning and coordination platform for people, organizations and communities.</p>
   <p>A family may need housing and a job. A city may need to know why services miss people. Compare options, decide who can help and check what changes.</p>
   <nav className="landing-actions" aria-label="Start exploring">
    <a href="/county?fips=choose#coordinate">Coordinate local work</a><a href="#choose-role">Choose a role</a><a href="#pw-all">Browse freely</a><a href="#example">Try an example</a>
   </nav>
   <p><a style={{textDecoration:'underline',fontWeight:700}} href="/guide">User guide</a> · <a style={{textDecoration:'underline'}} href="/guide#resources">Resources</a> · <a href="/county?fips=48453&city=austin#tools">Platform manual</a> · <a href="/guide?lang=es" lang="es" style={{textDecoration:'underline'}}>Español</a> · <a href="/guide" style={{textDecoration:"underline"}}>13 languages</a></p>
   <p>{userId?<a href="/planning">Open your private workspace</a>:"Explore without an account. Sign in to save your board or request team access."}</p>
  </div>
  <figure><img src="/panorama/community-planning.webp" width={1024} height={683} fetchPriority="high" alt="A group comparing routes and services on a community map"/></figure>
 </section>
 <p style={{padding:"12px 4%"}}><a style={{textDecoration:"underline",fontWeight:700}} href="/shelter">Need shelter tonight? · ¿Necesitas refugio?</a> · <a style={{textDecoration:"underline"}} href="/austin#housing-help">Austin / Travis County</a></p>
 <nav id="choose-role" aria-label="Public paths by role">
  <h2>What would you like to do?</h2>
  <p>Choose a starting point below. You can switch roles or describe your own. <a style={{textDecoration:"underline"}} href="#panorama-stories">Compare 28 perspectives on three household stories</a></p>
  <div>
   <a href="/get-help">Family or individual <span>Make a support plan</span></a>
   <a href="/get-help#navigator-heading">Navigator <span>Help someone weigh options</span></a>
   <a href="/city">City team <span>Compare neighborhoods</span></a>
   <a href="/?focus=clinical-health-systems#consult">Health professional <span>Explore a care barrier</span></a>
   <a href="/?focus=enterprise-leadership#consult">Business or nonprofit <span>Work through a decision</span></a>
   <a href="/research-program">Researcher <span>Investigate a problem</span></a>
   <a href="/?focus=policy-community#consult">Funder or policy team <span>Examine a community need</span></a>
   <a href="#possibilities">Another field <span>Explore all topics</span></a>
  </div>
 </nav>
 <VisitorStory/>
 <section className="panorama-welcome" aria-label="Explore other options"><details open><summary>More ways to explore</summary><FrontDoors/><PerspectiveEntry/><CivicBrief/></details></section>{identityBlocked&&<p role="status" className="pw-status-note" style={{fontSize:14,textAlign:"center",margin:0,padding:"10px 16px",background:"#111723",color:"#C9D2E0"}}>Public preview: channels, research search and demos work now. Private accounts open once production sign-in is verified.</p>}<section className="home-connected-paths" aria-label="Featured community"><Link prefetch={false} href="/austin"><strong>Featured community · Austin, Texas</strong><span>Explore your priorities, official community data and connected pathways.</span><small>Experience Austin Panorama →</small></Link><Link prefetch={false} href="/san-antonio"><strong>San Antonio, Texas</strong><span>Try a move-in request, explore care and review local priorities.</span><small>Explore San Antonio Panorama →</small></Link></section><PanoramaHome privateReady={privateReady} syncEnabled={privateReady&&Boolean(userId)} signedIn={Boolean(userId)}/>

 <section className="home-connected-paths" aria-label="Connected ways to take part">
  <Link prefetch={false} href="/coverage"><strong>Make a family coverage decision</strong><span>Compare official routes and prepare a next step.</span><small>Explore coverage support →</small></Link>
  <Link prefetch={false} href="/collaborate"><strong>Contribute knowledge or a tool</strong><span>Explore the governed contribution and review process.</span><small>Understand the contribution process →</small></Link>
  <Link prefetch={false} href="/showcase/connected-wraparound"><strong>See the whole story</strong><span>Compare fictional connected and usual-practice pathways, with explicit limits.</span><small>Explore the illustrative comparisons →</small></Link>
 </section>
 <section id="start" className="audience-section"><div className="section-heading"><span className="eyebrow">START WITH WHAT YOU NEED</span><h2>What brings you here?</h2><p>Choose a starting point. You can use the other tools whenever your work calls for them.</p></div><div className="audience-grid">{AUDIENCE_PATHS.map(path=><a className="audience-card" key={path.id} href={path.href}><span>{path.audience}</span><h3>{path.title}</h3><p>{path.description}</p><small>{path.tools}</small><strong>{path.action} <span aria-hidden="true">→</span></strong></a>)}</div></section>
 <WorkbenchDrawer initiallyOpen={focusLink}>
 <WraparoundIntro/>
 <section id="tools" className="home-tool-section"><div className="section-heading"><span className="eyebrow">THE RIGHT TOOL FOR THE QUESTION</span><h2>Explore, compare, prepare, and follow through.</h2></div><div className="home-tool-links"><Link prefetch={false} href="/rosetta"><strong>Panorama Rosetta Stone Explorer</strong><span>Describe any role or audience. Compare instruments, context, nested populations and routes in an interactive evidence-first canvas.</span></Link><a href="#consult"><strong>Investigate a question</strong><span>Guided inquiry, public research, and source review.</span></a><a href="#perspectives"><strong>Understand other perspectives</strong><span>Explore how people may frame the same issue.</span></a><a href="#council"><strong>Challenge a proposed answer</strong><span>Examine assumptions, uncertainty, and alternatives.</span></a><Link prefetch={false} href="/planning?view=meetings"><strong>Meetings and decisions</strong><span>Prepare an agenda item, a brief, and questions before voting.</span></Link><Link prefetch={false} href="/planning?view=implementation"><strong>Implementation planning</strong><span>Setting, adoption, delivery, measures, and adaptation.</span></Link><Link prefetch={false} href="/planning?view=knowledge"><strong>Ask your organization’s knowledge</strong><span>Inspect shared source passages; ask configured GPT or Gemini.</span></Link><Link prefetch={false} href="/research-program"><strong>Research programs</strong><span>Explore a research-to-implementation case.</span></Link><Link prefetch={false} href="/realty-atlas"><strong>Explore place and context</strong><span>Use the GIS Atlas to investigate geographic questions.</span></Link></div></section>



 <section id="possibilities" className="possibilities"><div className="section-heading"><span className="eyebrow">YOUR CURIOSITY HAS NO CATEGORY</span><h2>Big problems. Small questions. Everything between.</h2><p>Choose an area to start a guided investigation. Your question and decisions remain yours.</p></div><div className="possibility-grid">{CONSULTATION_FOCUS_AREAS.map(area=><a className="possibility-card" key={area.id} href={consultationFocusHref(area.id)} aria-label={"Explore "+area.title+" in DIS consultation"}><h3>{area.title}</h3><p>{area.description}</p><span className="possibility-action">Start here <span aria-hidden="true">→</span></span></a>)}</div></section>
 <PerspectiveStudio privateReady={privateReady}/><ConsultationStudio privateReady={privateReady}/><CouncilLab publicInquiry={publicInquiryConfiguration()} privateReady={privateReady} authenticated={Boolean(userId)}/>
 </WorkbenchDrawer>
</main>
 <header className="site-nav">
 <Link prefetch={false} href="/" className="brand"><span className="brand-mark">P</span><span>PANORAMA WRAPAROUND</span></Link>
 <nav aria-label="Main navigation"><Link prefetch={false} href="/austin">Austin</Link><Link prefetch={false} href="/san-antonio">San Antonio</Link><Link prefetch={false} href="/dashboard">My dashboard</Link><a href="#wraparound">How Wraparound works</a><Link prefetch={false} href="/integrations">Connected tools</Link><Link prefetch={false} href="/privacy">Privacy</Link></nav>
 <div className="nav-actions">{identityBlocked?<Link prefetch={false} href="/tour#available" className="nav-sign" title={RELEASE_NOTICE}>Explore what’s available</Link>:userId?<><Link prefetch={false} href="/workspace">My knowledge</Link><UserButton/></>:<SignInButton mode="modal"><button className="nav-sign">Sign in</button></SignInButton>}</div>
 </header>
 <footer className="site-footer"><strong>Panorama Wraparound · powered by DIS (Dynamic Intelligence) · Integrated Services &amp; Solutions LLC</strong><p>One picture of a person’s whole situation. One accountable plan.</p><small>Historical and contemporary names identify educational reasoning lenses inspired by documented work. No endorsement, affiliation, exact personal simulation, or real-person consultation is implied. AI-generated deliberation remains preliminary until evidence and outcomes are independently verified.</small></footer>
 </div>
}
