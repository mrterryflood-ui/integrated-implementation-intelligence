// A public, in-memory rehearsal. These fictional actors and grants never contact the private API.
import {providerTransitions,type NavigationDomain,type NavigationEpisode,type NavigationGrant,type ProviderStatus,type ResidentReport} from "./navigation-episodes";

const A="10000000-0000-4000-8000-000000000001", B="10000000-0000-4000-8000-000000000002";
const organizations:Record<string,string>={[A]:"Example Navigation Cooperative",[B]:"Example Community Housing"};
const resident="Resident example", navigator="Jordan Example", transit="Transit specialist example", housing="Housing specialist example";
type Event={actor:string;action:string;observation:string;org?:string;domain?:NavigationDomain;state?:ProviderStatus;outcome?:ResidentReport};
const events:Event[]=[
  {actor:resident,action:"Enroll",observation:"The resident chose housing and transportation. Nobody has yet accepted navigation."},
  {actor:resident,action:"Authorize navigation",org:A,observation:"The resident named the Cooperative and selected housing and transportation for the navigator."},
  {actor:navigator,action:"Claim navigation",org:A,observation:"One qualified person accepted responsibility and is identified to the resident."},
  {actor:resident,action:"Grant a provider",org:B,domain:"housing",observation:"The housing organization may see its housing task only."},
  {actor:resident,action:"Grant a provider",org:A,domain:"transportation",observation:"The transportation specialist receives separate permission, even though the navigator works at the same organization."},
  {actor:housing,action:"Provider report",org:B,domain:"housing",state:"acknowledged",observation:"The housing specialist acknowledged receipt. A placement has not been established."},
  {actor:transit,action:"Provider report",org:A,domain:"transportation",state:"acknowledged",observation:"The transit specialist acknowledged only the transportation request."},
  {actor:housing,action:"Provider report",org:B,domain:"housing",state:"accepted",observation:"The housing specialist accepted the task."},
  {actor:housing,action:"Provider report",org:B,domain:"housing",state:"service_reported",observation:"The housing specialist recorded service. The resident has a separate outcome to report."},
  {actor:resident,action:"Resident report",outcome:"still_need_help",observation:"The resident requested continued help. Jordan remains responsible for navigation."},
  {actor:resident,action:"Withdraw provider permission",org:B,domain:"housing",observation:"Housing access ended. The transit specialist retains only the transportation task and Jordan stays assigned."},
  {actor:transit,action:"Provider report",org:A,domain:"transportation",state:"accepted",observation:"The transit specialist accepted the still-authorized transportation task."},
  {actor:resident,action:"Resident report",outcome:"received_help",observation:"The resident reported receiving help and retains the ability to request follow-up again."},
];
export const rehearsalLength=events.length;
export interface NavigationRehearsal {
  steps:{actor:string;action:string;observation:string}[]; completed:number; resident:NavigationEpisode;
  providerA:NavigationEpisode|null; providerB:NavigationEpisode|null; navigator:NavigationEpisode|null;
}
export function runNavigationRehearsal(steps=rehearsalLength):NavigationRehearsal {
  const completed=Number.isFinite(steps)?Math.min(rehearsalLength,Math.max(0,Math.floor(steps))):0;
  const grants:NavigationGrant[]=[];let nav:NavigationEpisode["navigator"]={status:"waiting",organizationId:null,name:null,version:1};
  let version=0,report:ResidentReport|null=null;
  for(const e of events.slice(0,completed)){
    if(e.action==="Enroll")version=1;
    if(e.action==="Authorize navigation"){nav={status:"offered",organizationId:A,name:null,version:2};version++;}
    if(e.action==="Claim navigation"){
      if(e.actor!==navigator||nav.status!=="offered"||nav.organizationId!==e.org)throw Error("Invalid rehearsal assignment");
      nav={...nav,status:"assigned",name:e.actor,version:3};version++;
    }
    if(e.action==="Grant a provider"&&e.org&&e.domain&&e.actor===resident){
      grants.push({organizationId:e.org,organizationName:organizations[e.org],domain:e.domain,status:"requested",version:1});version++;
    }
    if(e.action==="Provider report"){
      const g=grants.find(x=>x.organizationId===e.org&&x.domain===e.domain);
      const allowed=e.actor===housing&&e.org===B&&e.domain==="housing"||e.actor===transit&&e.org===A&&e.domain==="transportation";
      if(!g||!allowed||!e.state||!providerTransitions[g.status].includes(e.state))throw Error("Invalid rehearsal responsibility");
      g.status=e.state;g.version++;
    }
    if(e.action==="Resident report"&&e.outcome&&e.actor===resident){report=e.outcome;version++;}
    if(e.action==="Withdraw provider permission"&&e.actor===resident){const i=grants.findIndex(g=>g.organizationId===e.org&&g.domain===e.domain);if(i>=0)grants.splice(i,1);version++;}
  }
  const episode:NavigationEpisode={id:"00000000-0000-4000-8000-000000000001",roles:["resident"],version,domains:version?["housing","transportation"]:[],navigator:nav,grants,residentReport:report,measurementConsent:false};
  function provider(org:string,area:NavigationDomain):NavigationEpisode|null{
    const own=grants.filter(g=>g.organizationId===org&&g.domain===area);if(!own.length)return null;
    return {id:episode.id,roles:["provider"],version:null,domains:[],grants:own.map(g=>({...g})),navigator:{status:"private",organizationId:null,name:null,version:null},residentReport:null,measurementConsent:null};
  }
  return {steps:events.slice(0,completed).map(({actor,action,observation})=>({actor,action,observation})),completed,
    resident:episode,providerA:provider(A,"transportation"),providerB:provider(B,"housing"),
    navigator:nav.status==="assigned"?{...episode,roles:["navigator"],version:null,measurementConsent:null,domains:["housing","transportation"],grants:grants.map(g=>({...g}))}:null};
}
