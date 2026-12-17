'use client';
import Link from 'next/link';
import {usePanoramaSession} from '../panorama-session';
import {addBoardTrack} from '../../lib/board-preferences';
import OrganizationMeasures from './organization-measures';

const perspectives = {
  Resident: {question:'Which need do I want help with, and whom can I reach?',owner:'You choose priorities and sharing. A named navigator follows the handoff once they accept.',href:'/get-help',action:'Choose the help I want'},
  Provider: {question:'Which part have I accepted, and what evidence can I return?',owner:'Each provider records its own receipt, decision and service report. The resident reports whether help worked.',href:'/dashboard',action:'Open my responsibilities'},
  'City operator': {question:'Where do residents report problems? Where are people waiting for a response?',owner:'A department owns its service requests. Compare local reporting practices, staffing and supply before interpreting a change.',href:'/planning?view=implementation',action:'Open implementation planning'},
  Researcher: {question:'Could transportation barriers explain missed follow-up?',owner:'Use clinical follow-up definitions and a defined comparison group. Request counts and tract scores can suggest a question. Testing it requires aligned geography, dates, denominators and permission.',href:'/cof-followup',action:'Inspect the 180-day colorectal follow-up measure'},
  Funder: {question:'Would resources address an actual gap in access or provider capacity?',owner:'A local operator confirms capacity. Residents assess whether support helped. Review reach, cost, service delivery and resident feedback separately.',href:'/rosetta',action:'Review the evidence for a funding decision'},
  Policymaker: {question:'Which rule or investment could change access, and for whom?',owner:'Review local policy, community interpretation, implementation authority and distribution of benefits before deciding.',href:'/planning?view=meetings',action:'Prepare a policy question'},
} as const;
export type CityLens=keyof typeof perspectives;
export function CityPerspectivePicker({lens,onChange}:{lens:CityLens;onChange:(lens:CityLens)=>void}){
 return <div className="city-perspective" id="city-perspectives"><span className="city-kicker">Perspective</span><div className="tabs" role="group" aria-label="Decision perspective">{(Object.keys(perspectives) as CityLens[]).map(k=><button type="button" key={k} aria-pressed={lens===k} onClick={()=>onChange(k)}>{k}</button>)}</div><a href="#decision-path">{perspectives[lens].question}</a></div>;
}
export default function CityDecision({identityEnabled,lens}:{identityEnabled:boolean;lens:CityLens}){
 const session=usePanoramaSession(),selected=perspectives[lens];
 return <section className="panel city-decisions" id="decision-path" aria-labelledby="decision-title">
   <h2 id="decision-title">What decision are you here to make?</h2>
   <p className="city-kicker">{lens} perspective</p>
   <h3>{selected.question}</h3><p>{selected.owner}</p>
   {session.communityCity==='austin'&&session.publicTract&&<p>Public place context · {session.publicTract.name} ({session.publicTract.geoid}). Individual needs come from the resident.</p>}
   <p><Link href={selected.href}>{selected.action}</Link> · <Link href="/dashboard" onClick={()=>{if(session.communityCity==='sa')addBoardTrack('sa-community');else{addBoardTrack('mobility-index');addBoardTrack('civic-requests');}}}>Add city data and this place to my dashboard</Link></p>
   <p><Link href="/get-help/rehearsal">Follow a fictional resident through two provider handoffs</Link></p>
   {(lens==='City operator'||lens==='Researcher'||lens==='Funder')&&<OrganizationMeasures identityEnabled={identityEnabled}/>}
 </section>;
}
