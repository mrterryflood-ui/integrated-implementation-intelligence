'use client';
import {useState} from 'react';

type Member={subject_id:string;display_name:string;note?:string;role?:string};
type ReviewProps={person:Member;busy:boolean;submit:(data:Record<string,unknown>)=>Promise<void>};
export function ReviewAccess({person,busy,submit}:ReviewProps){
 const [role,setRole]=useState('viewer');
 const pending=!person.role;
 const base={subject:person.subject_id,previousRole:person.role};
 return <details style={{borderTop:'1px solid #bacdd4',padding:'1rem 0',overflowWrap:'anywhere'}}>
  <summary style={{cursor:'pointer'}}>{person.display_name} · {person.role||'Pending review'}</summary>
  {person.note&&<p>Applicant’s statement (unverified) · {person.note}</p>}
  <p>Check the person’s identity and duties with an authorized contact using a directory or number you already trust. Check a license with its issuer if required. Keep supporting documents outside Panorama.</p>
  <form onSubmit={event=>{
   event.preventDefault();
   const data=new FormData(event.currentTarget);
   void submit({...base,action:pending?'admit-member':'change-member-role',role,expectedEmail:data.get('email'),method:data.get('method'),reference:data.get('reference'),confirmed:data.has('confirmed')});
  }}>
   <label>Authorized work or roster email<input type="email" required name="email" autoComplete="off" maxLength={254}/></label>
   <label>Independent check<select name="method" required defaultValue=""><option value="">Choose a source</option><option value="directory">Approved organization roster</option><option value="callback">Callback to an authorized official</option><option value="delegation">Verified assignment letter</option></select></label>
   <label>Review reference (6–100 characters, no personal details)<input name="reference" required minLength={6} maxLength={100} placeholder="HR-20468"/></label>
   <label>Workspace permission<select value={role} onChange={e=>setRole(e.target.value)}>
    <option value="viewer">Viewer · read shared work</option>
    <option value="contributor">Contributor · submit work</option>
    <option value="facilitator">Facilitator · reconcile submissions</option>
   </select></label>
   <label key={role} className="org-check"><input type="checkbox" name="confirmed" required/>I independently confirmed this person’s affiliation and permission to serve as {role}.</label>
   <button disabled={busy||role===person.role} type="submit">{pending?'Approve':'Change to'} {role}</button>
  </form>
  <button disabled={busy} type="button" onClick={()=>{if(confirm(pending?'Decline this request? A new request will require operator help.':'Revoke this membership? Previous exports cannot be recalled.'))void submit({...base,action:pending?'decline-member':'revoke-member'});}}>{pending?'Decline request':'Revoke access'}</button>
 </details>;
}

export function StartingPoint(){
 const [roles,setRoles]=useState<string[]>([]);
 const [group,setGroup]=useState('myself');
 const [goal,setGoal]=useState('/get-help');
 return <section className="org-card">
  <h2>What brings you here?</h2>
  <p>Choose as many perspectives as you need. These choices guide this visit only. They cannot grant access or confirm credentials.</p>
  <fieldset><legend>Who are you?</legend>
   {['Individual or family','Service provider','Researcher','Community leader','Employer','Other'].map(label=><label className="org-check" key={label}><input type="checkbox" checked={roles.includes(label)} onChange={e=>setRoles(e.target.checked?[...roles,label]:roles.filter(x=>x!==label))}/>{label}</label>)}
  </fieldset>
  <label>Who do you represent?<select value={group} onChange={e=>setGroup(e.target.value)}><option value="myself">Myself</option><option value="one">One organization</option><option value="many">Several organizations</option></select></label>
  <label>What do you want to do?<select value={goal} onChange={e=>setGoal(e.target.value)}><option value="/get-help">Find support</option><option value="/research-program">Investigate a problem</option><option value="/city">Compare neighborhoods</option><option value="#join-team">Coordinate work with a team</option><option value="/#implementation-purpose">Plan and evaluate a change</option></select></label>
  <p>{group==='myself'?'You can explore on your own.':'Request permission separately for each organization. Creating a workspace does not verify affiliation.'}</p>
  <a href={goal==="/research-program"?"/research-program":goal==="/city"?"/city":goal==="#join-team"?"#join-team":goal==="/#implementation-purpose"?"/#implementation-purpose":"/get-help"}>Continue with my goal</a>
  {roles.includes('Researcher')&&<p><a href="/research-program">Explore research methods</a></p>}
  {roles.includes('Service provider')&&<p><a href="/get-help#navigator-heading">Review the navigator’s role</a></p>}
  {roles.includes('Community leader')&&<p><a href="/city">Explore City Atlas</a></p>}
  {roles.includes('Employer')&&<p><a href="/?focus=enterprise-leadership#consult">Explore a business decision</a></p>}
  {roles.includes('Other')&&<p><a href="/#panorama-stories">Choose another perspective</a></p>}
 </section>;
}
