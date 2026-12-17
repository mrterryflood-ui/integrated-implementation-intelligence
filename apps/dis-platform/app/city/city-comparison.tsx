'use client';
import Link from 'next/link';
import {useState} from 'react';
import {AUSTIN_LEVERS} from '../../lib/municipal-reference';
import {AUSTIN_RESOURCE_PATHWAYS} from '../../lib/austin-resource-pathways';
import {cityProfiles} from '../../lib/city-service-profiles';
import {usePanoramaSession} from '../panorama-session';

export default function CityComparison({compact=false}:{compact?:boolean}){
 const session=usePanoramaSession();
 const [show,setShow]=useState(false);
 const city=session.communityCity,profile=cityProfiles[city],austin=city==='austin';
 const selected=session.navigationChoices;
 const localLinks=austin?[
   ...AUSTIN_RESOURCE_PATHWAYS['Housing stability'].links.slice(0,1),
   ...AUSTIN_RESOURCE_PATHWAYS.Transportation.links.slice(0,1),
 ]:[['Find San Antonio service routes','/san-antonio'],['San Antonio Water System move-in service','https://www.saws.org/service/start-stop-service/']];
 return <section className="city-comparison" aria-label="Compare Austin and San Antonio">
   <h2>{compact?'My community':'One household, two city pathways'}</h2>
   <div className="tabs" role="group" aria-label="Community">{(['austin','sa'] as const).map(code=><button key={code} onClick={()=>session.setCommunityCity(code)} aria-pressed={city===code}>{cityProfiles[code].name}</button>)}</div>
   <p aria-live="polite"><strong>{profile.name}</strong> · {austin?'18 economic-mobility levers at census-tract level.':'Metro Health’s SA Forward priorities and local service routes.'} {selected.length>0?'Your selected support tracks stay with this dashboard.':''}</p>
   <div className="columns"><div><strong>Resident and navigator</strong><p>{austin?'A resident can start with renter and transit help. Their own priorities determine what the navigator follows.':'A household can check city collection and water service after a move, or ask a navigator about reaching the mobile clinic.'}</p>
   {localLinks.map(([title,href])=><div key={href}>{href.startsWith('/')?<Link href={href}>{title}</Link>:<a href={href} rel="noreferrer">{title}</a>}</div>)}</div>
   <div><strong>Provider and organization</strong><p>{profile.action}</p><a href={profile.care} rel="noreferrer">{profile.facility}</a></div></div>
   {!compact&&<><p><strong>City, business and research teams</strong> can review the public context and specify which handoff should change. A provider’s report, the resident’s experience and changes in local service capacity each need their own evidence.</p>
    <button type="button" className="quiet" aria-expanded={show} onClick={()=>setShow(!show)}>{show?'Hide local framework':'See the local framework'}</button>
    {show&&<div><h3>{austin?'City of Austin · economic mobility':'San Antonio Metro Health · SA Forward'}</h3>
      <ul>{(austin?AUSTIN_LEVERS.map(l=>l.label):profile.priorities).map(p=><li key={p}>{p}</li>)}</ul>
      <a href={austin?profile.area:profile.policy} rel="noreferrer">Read the City’s framework</a>
      {!austin&&<><h3>Digital services · three operating layers</h3><ul><li>Constituent Experience</li><li>Government Operations</li><li>Communications and Transparency</li></ul><a href="https://webapp1.sanantonio.gov/RFPFiles/RFI_6375_202612160509540.pdf" rel="noreferrer">San Antonio’s published constituent services RFI</a></>}
    </div>}
   </>}
   <p><Link href={austin?'/austin':'/san-antonio'}>Go to the {profile.name} guide</Link> · <Link href="/dashboard">My dashboard</Link></p>
 </section>;
}
