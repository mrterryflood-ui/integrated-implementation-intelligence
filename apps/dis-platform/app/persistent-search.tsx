'use client';
import {supportPaths} from './transition-help';
import {panoramaAccessHelp} from '../lib/panorama-access-help';
import {coordinationQuestion} from '../lib/coordination-question';
import BrandPair from "./brand-pair";
import {serviceGuidance} from '../lib/service-guidance';
import {fairHousing} from '../lib/fair-housing';
import {shelterQuestion} from '../lib/shelter-question';
import {routeFirstContact} from '../lib/panorama-first-contact';
function localAnswer(q:string){const route=routeFirstContact(q);return supportPaths(q).show||!!panoramaAccessHelp(q)||coordinationQuestion(q)||!!serviceGuidance(q)||!!fairHousing(q)||shelterQuestion(q)||route.safety!=='routine'||!!route.need||!!communityClues(q);}
import EvidenceDesk from './evidence-desk';
import {communityClues} from '../lib/community-clues';
import Link from 'next/link';
import {useState,useEffect,useRef,useLayoutEffect} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {readProfessionalInquiry,usePanoramaSession} from './panorama-session';
export const PUBLIC_QUESTION_KEY='dis:public-question';
export default function PersistentSearch({signedIn=false,identityBlocked=false}:{signedIn?:boolean;identityBlocked?:boolean}){const pathname=usePathname(),router=useRouter(),session=usePanoramaSession();
 const trigger=useRef<HTMLElement|null>(null);
 const [prepared,setPrepared]=useState('');
 const [desk,openDesk]=useState<string|null>(null);
 // Restore focus during the close commit. A delayed animation frame can
 // steal the next edit from another input bound to the same question.
 useLayoutEffect(()=>{
  if(desk===null&&trigger.current){
   const target=trigger.current;
   trigger.current=null;
   const active=document.activeElement;
   // Native Escape can dismiss before the close event reaches React.
   if(active!==target&&active?.matches('input,textarea,select,[contenteditable="true"]'))return;
   if(target.isConnected)target.focus();
  }
 },[desk]);
 useEffect(()=>{openDesk(null);setPrepared('')},[pathname,session.resetVersion]);
 function publicSearch(question:string){session.clearProfessionalInquiry();session.setQuestion(question.trim());if(pathname==='/'){window.dispatchEvent(new CustomEvent('dis:public-question',{detail:question.trim()}));location.hash='council';}else {
  try{sessionStorage.setItem(PUBLIC_QUESTION_KEY,question.trim());}
  catch{setError('Your browser prevented the handoff. Your question is still here. Copy it before opening research.');return;}
  router.push('/#council');
 }}
 useEffect(()=>{
   function dock(e:Event){
     const q=(e as CustomEvent).detail;
     if(typeof q!=='string'||!q.trim()||q.length>1200)return;
     setError('');setPrepared('');setChoice({path:pathname,mode:'public'});
     session.clearProfessionalInquiry();session.setQuestion(q);
     if(localAnswer(q)){trigger.current=document.querySelector('.pw-dock-ai');openDesk(q);}else publicSearch(q);
   }
   window.addEventListener('panorama:ask-from-dock',dock);
   return ()=>window.removeEventListener('panorama:ask-from-dock',dock);
 });
 const professional=pathname==='/planning';
 const [choice,setChoice]=useState<{path:string|null;mode:'public'|'quick'|'deep'}|null>(null),[error,setError]=useState('');
 const mode=!signedIn?'public':choice?.path===pathname?choice.mode:professional?'quick':'public';
 const question=mode==='public'?session.question:session.professionalQuestion,setQuestion=mode==='public'?session.setQuestion:session.setProfessionalQuestion;

 return <>{pathname==="/austin"&&<a className="journey-skip" href="#journey-main">Skip to main content</a>}<form className="dis-persistent-search" aria-label="Persistent DIS question" onSubmit={e=>{e.preventDefault();setError('');if(!question.trim()){setError(mode==='public'?'Type a question first, or browse by role.':'Enter a question to search your workspace.');document.getElementById('persistent-dis-question')?.focus();return;}if(mode==='public'){if(question!==prepared&&localAnswer(question)){trigger.current=document.getElementById('persistent-dis-question');openDesk(question);return;}setPrepared('');publicSearch(question);return;}if(professional&&!session.professionalScope){setError('Open or create a workspace below before searching private records. To explore publicly, choose Ask now.');return;}const inquiry=readProfessionalInquiry({question,mode});if(!inquiry){setError(mode==='quick'?'Workspace search accepts up to 200 characters. Shorten the question or choose deep research.':'Use a question of 1–1,200 characters.');return;}session.queueProfessionalInquiry(inquiry,professional);if(!professional)router.push('/planning');}}>
 <Link className="persistent-brand" prefetch={false} href="/" aria-label="Panorama home"><BrandPair/></Link><Link className="persistent-account" prefetch={false} href={pathname==='/planning'&&!signedIn&&!identityBlocked?'#account-entry':'/planning'}>{signedIn?"My workspace":identityBlocked?"Account access":"Sign in"}</Link><label htmlFor="persistent-dis-question">Ask your next question</label><input id="persistent-dis-question" value={question} onChange={e=>{setPrepared('');setError('');if(mode!=='public')session.clearProfessionalInquiry();setQuestion(e.target.value)}} maxLength={mode==='quick'?200:1200} placeholder="What matters to you now?"/>{signedIn?<select className="persistent-mode" aria-label="Ask mode" value={mode} onChange={e=>{const next=e.target.value as 'public'|'quick'|'deep';if(mode==='public'&&next!=='public')session.setProfessionalQuestion(session.question);setError('');setChoice({path:pathname,mode:next});}}><option value="public">Ask a public question</option><option value="quick">Find in my workspace</option><option value="deep">Prepare deep research</option></select>:<a className="persistent-mode public-browse" href="/#choose-role">Browse by role</a>}<button className="persistent-ask" type="submit">{mode==='quick'?'Search workspace':mode==='deep'?'Prepare research':'Ask DIS'}</button><button type="button" className="evidence-open" onClick={()=>openDesk(mode==='public'?question:'')}>Sources &amp; updates</button><Link className="persistent-shortcut" prefetch={false} href="/get-help">Get help</Link><Link className="persistent-shortcut" prefetch={false} href={signedIn?"/dashboard":"/#pw-all"}>{signedIn?"My dashboard":"Browse freely"}</Link><Link className="persistent-shortcut" prefetch={false} href="/marketplace">Resources</Link><Link className="persistent-privacy" prefetch={false} href="/privacy">Your privacy</Link>{error&&<span role="alert">{error}</span>}
 </form>{desk!==null&&<EvidenceDesk key={JSON.stringify([pathname,session.resetVersion,desk])} initial={desk} close={()=>openDesk(current=>current===desk?null:current)} prepare={q=>{setPrepared(q);session.clearProfessionalInquiry();session.setQuestion(q);setChoice({path:pathname,mode:'public'});trigger.current=document.getElementById('persistent-dis-question');openDesk(null);}}/>}</>;
}
