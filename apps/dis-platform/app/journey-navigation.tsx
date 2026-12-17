import Link from 'next/link';
import {PANORAMA_NAME,PANORAMA_SUBTITLE} from '../lib/panorama-brand';

/** Shared orientation for the connected public and private journeys. */
export default function JourneyNavigation({current}:{current?:'coverage'|'collaborate'|'story'|'connections'|'marketplace'|'privacy'|'tour'}){
 const links=[['marketplace','/marketplace','Find support'],['coverage','/coverage','Find coverage support'],['collaborate','/collaborate','Contribute to the work'],['story','/showcase/connected-wraparound','See the whole journey'],['tour','/tour','Guided tour']] as const;
 return <header className="journey-navigation">
  <a className="journey-skip" href="#journey-main">Skip to main content</a>
  <Link prefetch={false} className="journey-brand" href="/"><span aria-hidden="true">P</span><strong>{PANORAMA_NAME}<small>{PANORAMA_SUBTITLE}</small></strong></Link>
  <nav aria-label="Panorama journeys">{links.map(([id,href,label])=><Link prefetch={false} key={id} href={href} aria-current={current===id?'page':undefined}>{label}</Link>)}<Link prefetch={false} href="/planning">My workspace</Link></nav>
 </header>;
}
