'use client';
import {useId,useState,type CSSProperties} from 'react';
import {COUNCIL_JOURNEYS,PANORAMA_STAKEHOLDERS,findCouncilJourney,findCouncilStakeholder,perspectiveDetail,councilJourneyQuestion,type CouncilStakeholderId,type CouncilJourneyId} from '../lib/council-stakeholder-journeys';
import {CHANNELS,STATUS_LABEL,type Lang} from '../lib/panorama-channels';

const grid:CSSProperties={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,14rem),1fr))',gap:12};
const card:CSSProperties={minWidth:0,padding:16,border:'1px solid #b5cbd3',borderRadius:12,background:'#fff',color:'#163447',overflowWrap:'anywhere'};
const groupLabels={person:'Individuals and families',clinical:'Clinical and allied health',community:'Community and social services',institution:'Institutions, financing and public systems',science:'Research and implementation'} as const;
const storyLabels:Record<CouncilJourneyId,{name:string,place:string,goal:string}> = {
 marcus:{name:'Marcus',place:'Jackson, Mississippi',goal:'Get the medical and dental help he needs.'},
 danielle:{name:'Danielle',place:'Houston, Texas',goal:'Protect her pregnancy, family and future career.'},
 bennetts:{name:'The Bennetts',place:'Connecticut',goal:'Keep family life stable as employment changes.'}
};
/** One shared, fictional narrative; changing a public perspective does not grant
 * access, initiate research, create referrals or overwrite a saved investigation. */
export default function PanoramaStoryExplorer({lang,perspective,onPerspective}:{lang:Lang;perspective:CouncilStakeholderId;onPerspective:(id:CouncilStakeholderId)=>void}){
 const uid=useId(),[storyId,setStoryId]=useState<CouncilJourneyId>('marcus'),[context,setContext]=useState(''),[showQuestion,setShowQuestion]=useState(false);
 const story=findCouncilJourney(storyId)!,stakeholder=findCouncilStakeholder(perspective)!,detail=perspectiveDetail(perspective);
 const question=councilJourneyQuestion(story.id,stakeholder.id);
 const resources=detail.channels.map(id=>CHANNELS.find(channel=>channel.id===id)).filter((channel):channel is NonNullable<typeof channel>=>Boolean(channel));
 const groups=Object.entries(groupLabels);
 function openInquiry(){// Deliberate action, never a provider call; user reviews the question and consents in Council.
   const value=question+(context.trim()?'\nPublic role/setting context: '+context.trim():'');
   window.dispatchEvent(new CustomEvent('dis:public-question',{detail:value}));
   document.getElementById('mission')?.focus();
 }
 return <section id="panorama-stories" aria-labelledby={uid+'-title'} data-testid="panorama-story-explorer" className="pw-row-wrap">
   <div className="pw-row-head"><div><span className="eyebrow">PANORAMA WRAPAROUND</span><h2 id={uid+'-title'}>Three lives. One connected future.</h2><p>Life does not happen in separate systems. Follow one household and see what changes when you look through another stakeholder’s eyes.</p></div></div>
   {lang==='es'&&<p lang="es">Las historias y perspectivas detalladas se muestran en inglés; la navegación de canales conserva el idioma seleccionado.</p>}
   <p><small>Fictional illustrative households. No services or outcomes have been observed. Goals are illustrative, not testimony.</small></p>
   <div style={grid} role="group" aria-label="Choose a fictional household">
    {COUNCIL_JOURNEYS.map(item=>{const info=storyLabels[item.id];return <button type="button" key={item.id} aria-pressed={storyId===item.id} data-testid={'story-'+item.id} onClick={()=>{setStoryId(item.id);setShowQuestion(false)}} style={{...card,textAlign:'left',minHeight:130,borderWidth:storyId===item.id?3:1,borderColor:storyId===item.id?'#28616b':'#b5cbd3'}}>
     <span style={{display:'block',fontWeight:700,fontSize:'1.2rem'}}>{info.name}</span><small>{info.place}</small><span style={{display:'block',marginTop:12}}>{info.goal}</span><span style={{display:'block',fontWeight:650,marginTop:8}}>{storyId===item.id?'Following this story':'Follow this story →'}</span>
    </button>})}
   </div>
   <article style={{...card,marginTop:14}} aria-live="polite" data-testid="panorama-story-context"><h3>{story.title}</h3><p>{story.context}</p><details><summary>What we still need to understand</summary><p>{story.unknowns}</p></details></article>
   <div style={{...card,marginTop:14}}>
    <label htmlFor={uid+'-role'}><strong>See this journey as a…</strong></label>
    <select id={uid+'-role'} data-testid="panorama-perspective-picker" value={perspective} onChange={e=>{const next=findCouncilStakeholder(e.target.value);if(next){onPerspective(next.id);setShowQuestion(false)}}} style={{display:'block',width:'100%',minHeight:44,fontSize:16,margin:'8px 0',color:'#163447',background:'#fff',border:'1px solid #8ea8b5',borderRadius:8}}>
    {groups.map(([group,label])=><optgroup key={group} label={label}>{PANORAMA_STAKEHOLDERS.filter(item=>perspectiveDetail(item.id).group===group).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
    </select>
    <label htmlFor={uid+'-context'}>Setting or role context (optional, public information only)</label>
    <input id={uid+'-context'} value={context} maxLength={80} onChange={e=>{setContext(e.target.value);setShowQuestion(false)}} placeholder="e.g. community clinic, rural county" style={{display:'block',width:'100%',minHeight:44,marginTop:6,fontSize:16}}/>
    <small>Do not enter a real patient, employee, student or confidential record. Choosing a perspective changes discovery, never permissions.</small>
   </div>
   <article style={{...card,marginTop:14}} aria-live="polite" data-testid="panorama-role-detail"><span className="eyebrow">YOUR PERSPECTIVE · {stakeholder.label}</span><h3>{stakeholder.decision}</h3><p>{stakeholder.questions[story.id]}</p>
    <div style={grid}>
     <div><h4>Your existing pathway</h4><p>{detail.usual}</p><small>A plausible pathway to investigate, not a claim about every organization.</small></div>
     <div><h4>What better looks like</h4><p>{story.ideal}</p><p>{detail.proposed}</p><small>Proposed Panorama contribution, not observed improvement.</small></div>
    </div>
    <h4>What you need from the ecosystem</h4><p>{stakeholder.usefulOutput}</p>
    <p><strong>Collaborators:</strong> {stakeholder.collaborators}</p>
    <details><summary>Responsibilities, authority and boundaries</summary><p><strong>You contribute:</strong> {stakeholder.contribution}</p><p><strong>Who decides:</strong> {stakeholder.authority}</p><p>{stakeholder.systems}</p></details>
    <h4>Your tools and resources</h4><div style={grid} aria-label="Role-specific channels">{resources.map(channel=><a key={channel.id} href={channel.href} {...(channel.external?{target:'_blank',rel:'noopener noreferrer'}:{})} style={{...card,padding:12,textDecoration:'none'}}><strong>{channel.title} →</strong><p>{channel.blurb}</p><small>{STATUS_LABEL[channel.status]}{channel.note?' · '+channel.note:''}</small></a>)}</div>
    <details style={{marginTop:14}}><summary>How we would measure the difference</summary><p><strong>Candidate stakeholder outcome:</strong> {detail.measure}</p><p><strong>Shared family outcome:</strong> {story.nextObservation}</p><p>Compare change from baseline to follow-up for an appropriate Panorama pilot and comparable usual practice. Difference-in-differences = pilot change minus comparison change. Verify pre-intervention trends, adoption timing, case mix, missingness, spillovers, resources and uncertainty; inspect burden shifted to others. Baselines and effects are not established.</p></details>
    <div style={{marginTop:16}}><button type="button" className="pw-primary" aria-expanded={showQuestion} onClick={()=>setShowQuestion(v=>!v)}>Prepare a question for this perspective</button>{showQuestion&&<div style={{marginTop:12}}><p>{question}{context.trim()&&<><br/>Public role/setting context: {context.trim()}</>}</p><p><small>Opening inquiry replaces the current editable question with this example; it does not submit it or change a saved investigation.</small></p><button type="button" className="pw-primary" onClick={openInquiry}>Use this question — review before sending</button></div>}</div>
   </article>
   <p><strong>Help shape this ecosystem.</strong> If your profession, setting or responsibility is missing, select “Other stakeholder” and describe it in public terms. Contributions and changes require authorized review.</p>
 </section>
}
