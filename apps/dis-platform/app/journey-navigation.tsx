import Link from 'next/link';

/** Shared orientation for the connected public and private journeys. */
export default function JourneyNavigation({current}:{current?:'coverage'|'collaborate'|'story'|'connections'|'marketplace'|'privacy'|'tour'}){
 const links=[['marketplace','/marketplace','Find support'],['coverage','/coverage','Coverage'],['collaborate','/collaborate','Co-build'],['tour','/tour','Guided tour']] as const;
 return <header className="journey-navigation">
  <a className="journey-skip" href="#journey-main">Skip to main content</a>
  <Link className="journey-brand" href="/"><span aria-hidden="true">P</span><strong>Panorama Wraparound<small>The SDOH Marketplace</small></strong></Link>
  <nav aria-label="Panorama journeys">{links.map(([id,href,label])=><Link key={id} href={href} aria-current={current===id?'page':undefined}>{label}</Link>)}<Link href="/planning">My workspace</Link></nav>
 </header>;
}
