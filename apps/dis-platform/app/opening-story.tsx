/** The first ten seconds: who we are, what we do, how we do it. Every claim opens the tool that does it.
 * tests/site-shell.test.ts keeps the copy short and the four steps tied to real pages. */
const HOW=[
 ['/search','Ask','Say what is happening in your own words.'],
 ['/get-help','Connect','See the needs that affect each other.'],
 ['/planning','Act','Agree who does what, and by when.'],
 ['/dashboard','Follow through','Check back until it helped.'],
] as const;
export default function OpeningStory({signedIn}:{signedIn:boolean}){
 return <section className="panorama-intro opening" aria-labelledby="nationwide-title">
  <div className="opening-lead">
   <div>
    <p className="opening-name"><span className="opening-logo"><img src="/panorama-wraparound.png" width={512} height={512} alt="Panorama Wraparound"/></span></p>
    <h1 id="nationwide-title"><span>Life’s needs are connected.</span> <span>Help should be too.</span></h1>
    <p className="opening-line">One place where people, organizations and communities turn scattered help into one shared plan.</p>
    <nav className="landing-actions" aria-label="Start exploring">
     <a href="/get-help">Get help</a><a href="/county?fips=choose#coordinate">Coordinate local work</a>
     <a href="#choose-role">Choose a role</a><a href="#example">Try an example</a>
    </nav>
   </div>
   <figure><img src="/panorama/community-planning.webp" width={1024} height={683} fetchPriority="high" alt="Four neighbors and service workers trace one route together on a community map"/></figure>
  </div>
  <div className="opening-panels">
   <article><img className="opening-family" src="/austin/media/family" width={1200} height={675} alt="A mother sorts a stack of mail and a calendar while her daughter packs for school"/>
    <div><h2>Who we are</h2><p>Integrated Services &amp; Solutions, a service-disabled veteran-owned company. We built Panorama for families facing forms and deadlines from every direction.</p></div></article>
   <article><img src="https://images.unsplash.com/photo-1758273240360-76b908e7582a?auto=format&amp;fit=crop&amp;w=1000&amp;h=563&amp;q=72" width={1000} height={563} alt="A young woman explains her situation to a navigator who is taking notes"/>
    <div><h2>What we do</h2><p>We help you find support, put it in one plan and name who owns each step.</p></div></article>
   <article className="opening-how"><div><h2>How we do it</h2>
    <ol>{HOW.map(([href,step,line])=><li key={href}><a href={href}><strong>{step}</strong><span>{line}</span></a></li>)}</ol></div></article>
  </div>
  <p className="opening-more">{signedIn?<a href="/planning">Open your private workspace</a>:'No account needed to explore.'} <a href="/guide">User guide</a> <a href="/guide?lang=es" lang="es">Español</a> <a href="/guide">13 languages</a> <span>Pictures are illustrative, not real clients.</span></p>
 </section>;
}
