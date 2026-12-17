import {CHANNELS} from './panorama-channels';

export type Track = {id:string;title:string;href:string;action:string;scope:string;group:string};
const disciplineTracks:Track[] = [
  {id:'housing-search',title:'Housing stability',href:'/housing',action:'Find properties and contact the manager',scope:'HUD directory · property and housing authority',group:'Housing'},
  {id:'mobility-index',title:'Economic mobility',href:'/city?community=austin#map-title',action:'Explore the City’s census tract map',scope:'City of Austin LEMI · public tract conditions',group:'Economic mobility'},
  {id:'civic-requests',title:'Civic services and 311',href:'/city?community=austin#city-requests',action:'Review reported service demand',scope:'Austin 311 · requests created in a dated window',group:'Civic life'},
  {id:'sa-community',title:'San Antonio services and priorities',href:'/san-antonio',action:'Open the San Antonio service guide',scope:'San Antonio Metro Health and local service providers',group:'Civic life'},
  {id:'clinical-followup',title:'Colorectal follow-up',href:'/cof-followup',action:'Inspect the follow-up definition and evidence',scope:'Clinical care · oncology · 180-day diagnostic completion measure',group:'Health'},
  {id:'workforce-help',title:'Workforce and employment',href:'/get-help',action:'Choose work and income support',scope:'Resident-chosen priorities · local employment resources',group:'Workforce'},
  {id:'education-help',title:'Education and childcare',href:'/get-help',action:'Choose education and childcare support',scope:'Resident-chosen priorities · local childcare resources',group:'Education'},
  {id:'finance-help',title:'Household finances',href:'/marketplace',action:'Explore financial and community resources',scope:'Resource leads · the program determines eligibility',group:'Finance'},
  {id:'community-safety',title:'Public safety and resilience',href:'/marketplace',action:'Explore public safety and preparedness resources',scope:'Public resources · local authorities own response decisions',group:'Safety and resilience'},
];
const channelTracks:Track[]=CHANNELS.map(c=>({id:c.id,title:c.title,href:c.href.startsWith('#')?'/'+c.href:c.href,action:c.blurb,
  scope:c.external?'External service · you choose whether to contact it':c.status==='demo'?'Synthetic example':c.status==='pending'?'Verified sign-in required':c.status==='preview'?'Public preview':'Panorama public tool',group:'Additional tools'}));
export const DASHBOARD_TRACKS:readonly Track[]=[...disciplineTracks,...channelTracks];
export function toggleTrack(ids:readonly string[],id:string):string[]{
 if(!DASHBOARD_TRACKS.some(t=>t.id===id))return [...ids];
 return ids.includes(id)?ids.filter(k=>k!==id):[...ids,id];
}
