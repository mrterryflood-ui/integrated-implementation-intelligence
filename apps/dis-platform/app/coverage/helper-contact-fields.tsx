'use client';
import {useState} from 'react';
import {COVERAGE_HELPER_PLAN_SCHEMA,type CoveragePlan} from '../../lib/coverage/contracts';
import {emptyHelperContact,HELPER_CHANNELS,HELPER_RESPONSES,HELPER_REPLY_SOURCES,HELPER_NEXT_STEPS,helperContactStatus,helperConversationBrief,type HelperContact} from '../../lib/coverage/helper-contact';
import {coverageRoute} from '../../lib/coverage/navigation';
import {coverageUtcDay} from '../../lib/coverage/calendar';
import styles from './coverage.module.css';

export default function HelperContactFields({value,onChange,disabled=false}:{value:CoveragePlan;onChange:(value:CoveragePlan)=>void;disabled?:boolean}){
 const now=new Date(),today=coverageUtcDay(now);
 const h=value.helperContact??emptyHelperContact(),view=helperContactStatus(h,now);
 const [notice,setNotice]=useState(''),[error,setError]=useState('');
 function update(patch:Partial<HelperContact>){setError('');setNotice('');onChange({...value,schemaVersion:COVERAGE_HELPER_PLAN_SCHEMA,helperContact:{...h,...patch}});}
 function response(response:string){update({response,responseDate:response==='not-recorded'?'':h.responseDate,responseSource:response==='not-recorded'?'none':h.responseSource,nextActor:'household',nextStep:response==='can-help'?'confirm-next-step':response==='waitlisted'?'check-waitlist':['unavailable','declined'].includes(response)?'find-another-helper':'wait-for-reply'});}
 function exportBrief(){try{const content=helperConversationBrief(value,coverageRoute(value.state,value.year)),url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='my-coverage-conversation.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setError('');setNotice('Conversation brief downloaded to your device. No helper was contacted. Review the copy before you choose to share it.');}catch(e){setError(e instanceof Error?e.message:'The conversation brief could not be prepared.');}}
 return <details><summary>Plan and follow up with a helper · {view.label}</summary>
  <p>Choose a helper through the official assistance service, then contact them yourself. This private record helps you remember their reply and who acts next. Saving or exporting it does not send a referral or reserve help.</p>
  <p className={styles.muted}>Checklist dates use Coordinated Universal Time (UTC), which may differ from your device’s calendar day. Today is {today} UTC. Use that calendar when recording contact and follow-up dates.</p>
  <p className={view.overdue?styles.warning:styles.notice}><strong>{view.label}.</strong> {view.capacity} <strong>Next:</strong> {view.next}{h.followUpDate&&!h.stoppedDate?` · Follow up ${h.followUpDate}.`:''}</p>
  <fieldset disabled={disabled}><legend>Your choice and contact plan</legend>
   <label className={styles.check}><input type="checkbox" checked={h.sharingChoice==='contact-chosen'} onChange={e=>update(e.target.checked?{sharingChoice:'contact-chosen',choiceDate:coverageUtcDay(),nextActor:'household',nextStep:'contact-helper'}:{sharingChoice:'not-chosen',choiceDate:'',contactDate:'',response:'not-recorded',responseDate:'',responseSource:'none',stoppedDate:'',nextActor:'unassigned',nextStep:'none',followUpDate:''})}/><span>I choose to contact a helper and decide what information to share with them.</span></label>
   <p className={styles.muted}>This records your choice for a manual conversation. It does not authorize Panorama to contact anyone or give a helper access to your checklist. Prior saved revisions are retained when you change this choice.</p>
   <div className={styles.grid}>
    <label className={styles.field}><span>Helper role to contact</span><select value={h.helperRole} onChange={e=>update({helperRole:e.target.value})}><option value="unassigned">Choose a helper role</option><option value="assister">Certified assister</option><option value="broker">Licensed agent or broker</option><option value="care-team">Care or service team</option></select></label>
    <label className={styles.field}><span>Planned contact method</span><select value={h.channel} onChange={e=>update({channel:e.target.value})}>{HELPER_CHANNELS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className={styles.field}><span>Date I chose to contact a helper</span><input type="date" max={today} value={h.choiceDate} disabled={disabled||h.sharingChoice!=='contact-chosen'} onChange={e=>update({choiceDate:e.target.value})}/></label>
    <label className={styles.field}><span>Date I actually contacted the helper</span><input type="date" max={today} value={h.contactDate} disabled={disabled||h.sharingChoice!=='contact-chosen'} onChange={e=>update({contactDate:e.target.value,nextActor:'household',nextStep:e.target.value?'wait-for-reply':'contact-helper',response:'not-recorded',responseDate:'',responseSource:'none'})}/></label>
   </div>
  </fieldset>
  <fieldset disabled={disabled||!h.contactDate}><legend>The reply I received</legend><p className={styles.muted}>Record a reply only after speaking with the helper or reviewing their written response. A public listing, sent request or unanswered call does not show availability.</p>
   <div className={styles.grid}>
    <label className={styles.field}><span>Helper’s reply about availability</span><select value={h.response} onChange={e=>response(e.target.value)}>{HELPER_RESPONSES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className={styles.field}><span>Reply source I reviewed</span><select value={h.responseSource} disabled={disabled||h.response==='not-recorded'} onChange={e=>update({responseSource:e.target.value})}>{HELPER_REPLY_SOURCES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className={styles.field}><span>Date of the helper’s reply</span><input type="date" max={today} value={h.responseDate} disabled={disabled||h.response==='not-recorded'} onChange={e=>update({responseDate:e.target.value})}/></label>
   </div>
   <p className={styles.muted}>This remains your record of their reply. Panorama has not authenticated the helper, verified their capacity or confirmed an appointment. Keep their name, contact details and reply in your own appropriate secure records.</p>
  </fieldset>
  <fieldset disabled={disabled}><legend>Agree the next step and follow through</legend><div className={styles.grid}>
   <label className={styles.field}><span>Who will act next on helper contact?</span><select value={h.nextActor} onChange={e=>update({nextActor:e.target.value as HelperContact['nextActor']})}><option value="unassigned">Not agreed yet</option><option value="household">Me / household</option><option value="helper" disabled={h.response!=='can-help'}>Helper — I recorded their agreement</option></select></label>
   <label className={styles.field}><span>Next step for helper contact</span><select value={h.nextStep} onChange={e=>update({nextStep:e.target.value})}>{HELPER_NEXT_STEPS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label className={styles.field}><span>Helper contact follow-up date</span><input type="date" value={h.followUpDate} onChange={e=>update({followUpDate:e.target.value})}/></label>
   <label className={styles.field}><span>Date I stopped this contact plan, if applicable</span><input type="date" max={today} value={h.stoppedDate} disabled={disabled||h.sharingChoice!=='contact-chosen'} onChange={e=>update({stoppedDate:e.target.value})}/></label>
  </div><p className={styles.muted}>If help is unavailable or a reply is late, use the official assistance route to find another option. A waiting list is an unresolved capacity gap. Stopping the plan keeps its earlier record but does not cancel an appointment or notify the helper.</p></fieldset>
  <div className={styles.actions}><button type="button" className={styles.secondary} disabled={disabled||h.sharingChoice!=='contact-chosen'||!!h.stoppedDate} onClick={exportBrief}>Download my conversation brief</button></div>
  <p className={styles.muted}>The brief contains your state, coverage year, selected priorities and questions to ask. It excludes saved progress, household pathways and reply details. You control whether to share the downloaded copy.</p>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p role="status" className={styles.notice}>{notice}</p>}
 </details>;
}
