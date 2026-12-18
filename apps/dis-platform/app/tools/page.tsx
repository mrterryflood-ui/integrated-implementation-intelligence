import Link from 'next/link';
import {SITE_MENU} from '../../lib/site-menu';
import {OWNED_SITES,OWNED_SITES_CHECKED} from '../../lib/owned-sites';
export const metadata={title:'Tools and sites | Panorama Wraparound',description:'Every Panorama tool and the connected websites, with one line on what each is for.'};
export default function Tools(){
 const groups=[...new Set(OWNED_SITES.map(site=>site.group))];
 return <main id="main-content" tabIndex={-1} className="plain-page">
  <h1>Tools and sites</h1>
  <p className="plain-lede">Start with the search bar above. It reads public sources, and some of the sites below, for you. Or open a tool directly.</p>
  <nav className="plain-jump" aria-label="On this page"><a href="#tools">Panorama tools</a><a href="#sites">Our other websites</a></nav>
  <section id="tools" aria-labelledby="tools-title"><h2 id="tools-title">Panorama tools</h2>
   {SITE_MENU.filter(group=>['Work through a question','My community','Find help'].includes(group.title)).map(group=><div key={group.title}><h3>{group.title}</h3>
    <ul className="plain-cards">{group.links.filter(([href])=>href!=='/tools').map(([href,label,hint])=><li key={href}><Link prefetch={false} href={href}><strong>{label}</strong><span>{hint}</span></Link></li>)}</ul></div>)}
  </section>
  <section id="sites" aria-labelledby="sites-title"><h2 id="sites-title">Our other websites</h2>
   <p>Each one is its own website and opens in a new tab. Nothing you typed here goes with you. “Search reads” marks what Panorama’s deep research can use from that site.</p>
   {groups.map(group=><div key={group}><h3>{group}</h3><ul className="plain-cards">{OWNED_SITES.filter(site=>site.group===group).map(site=><li key={site.href}>{site.paused
     ?<div><strong>{site.name}</strong><span>{site.line}</span><small>Website paused right now</small></div>
     :<a href={site.href} target="_blank" rel="noopener noreferrer"><strong>{site.name} <span aria-hidden="true">↗</span></strong><span>{site.line}</span>{site.connected&&<small>Search reads: {site.connected}</small>}</a>}</li>)}</ul></div>)}
   <p><small>Addresses opened and checked {OWNED_SITES_CHECKED}. Opening a site does not send a referral.</small></p>
  </section>
 </main>;
}
