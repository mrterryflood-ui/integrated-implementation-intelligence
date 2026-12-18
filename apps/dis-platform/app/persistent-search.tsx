'use client';
import {supportPaths} from './transition-help';
import {panoramaAccessHelp} from '../lib/panorama-access-help';
import {coordinationQuestion} from '../lib/coordination-question';
import SiteMenu from './site-menu';
import BrandPair from "./brand-pair";
import {serviceGuidance} from '../lib/service-guidance';
import {fairHousing} from '../lib/fair-housing';
import {researchFirst} from '../lib/search-intent';
import {SEARCH_EVENT,SEARCH_KEY} from '../lib/search-handoff';
import {shelterQuestion} from '../lib/shelter-question';
import {routeFirstContact} from '../lib/panorama-first-contact';
function localAnswer(q:string){const route=routeFirstContact(q);return supportPaths(q).show||!!panoramaAccessHelp(q)||coordinationQuestion(q)||!!serviceGuidance(q)||!!fairHousing(q)||shelterQuestion(q)||route.safety!=='routine'||!!route.need||!!communityClues(q);}
// A written pathway always wins. Otherwise a general research question goes to search.
const opensHelp=(q:string,deep:boolean)=>supportPaths(q).show||(localAnswer(q)&&!researchFirst(q,deep));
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
 const [deep,setDeep]=useState(false);
 /** One live search from every page. The question stays in this tab and never enters the address. */
 function publicSearch(question:string){
  const detail={question:question.trim(),deep};
  session.clearProfessionalInquiry();session.setQuestion(detail.question);
  if(pathname==='/search'&&!window.dispatchEvent(new CustomEvent(SEARCH_EVENT,{detail,cancelable:true})))return;
  try{sessionStorage.setItem(SEARCH_KEY,JSON.stringify(detail));}
  catch{setError('Your browser blocked this step. Your question is still here. Open Search from the menu and ask it there.');return;}
  if(pathname==='/search')location.reload();else router.push('/search');
 }
 useEffect(()=>{
   function dock(e:Event){
     const q=(e as CustomEvent).detail;
     if(typeof q!=='string'||!q.trim()||q.length>1200)return;
     setError('');setPrepared('');setChoice({path:pathname,mode:'public'});
     session.clearProfessionalInquiry();session.setQuestion(q);
     if(opensHelp(q,deep)){trigger.current=document.querySelector('.pw-dock-ai');openDesk(q);}else publicSearch(q);
   }
   window.addEventListener('panorama:ask-from-dock',dock);
   return ()=>window.removeEventListener('panorama:ask-from-dock',dock);
 });
 const professional=pathname==='/planning';
 const [choice,setChoice]=useState<{path:string|null;mode:'public'|'quick'|'deep'}|null>(null),[error,setError]=useState('');
 const mode=!signedIn?'public':choice?.path===pathname?choice.mode:professional?'quick':'public';
 const question=mode==='public'?session.question:session.professionalQuestion,setQuestion=mode==='public'?session.setQuestion:session.setProfessionalQuestion;

 return <>{pathname==="/austin"&&<a className="journey-skip" href="#journey-main">Skip to main content</a>}<form className="dis-persistent-search" aria-label="Persistent DIS question" onSubmit={e=>{e.preventDefault();setError('');if(!question.trim()){setError(mode==='public'?'Type a question first, or browse by role.':'Enter a question to search your workspace.');document.getElementById('persistent-dis-question')?.focus();return;}if(mode==='public'){if(question!==prepared&&opensHelp(question,deep)){trigger.current=document.getElementById('persistent-dis-question');openDesk(question);return;}setPrepared('');publicSearch(question);return;}if(professional&&!session.professionalScope){setError('Open or create a workspace below before searching private records. To explore publicly, choose Ask now.');return;}const inquiry=readProfessionalInquiry({question,mode});if(!inquiry){setError(mode==='quick'?'Workspace search accepts up to 200 characters. Shorten the question or choose deep research.':'Use a question of 1–1,200 characters.');return;}session.queueProfessionalInquiry(inquiry,professional);if(!professional)router.push('/planning');}}>
 <Link className="persistent-brand" prefetch={false} href="/" aria-label="Panorama home"><BrandPair/></Link><label htmlFor="persistent-dis-question">Ask your next question</label><input id="persistent-dis-question" value={question} onChange={e=>{setPrepared('');setError('');if(mode!=='public')session.clearProfessionalInquiry();setQuestion(e.target.value)}} maxLength={mode==='quick'?200:1200} placeholder="Ask or search anything"/>{signedIn?<select className="persistent-mode" aria-label="Ask mode" value={mode} onChange={e=>{const next=e.target.value as 'public'|'quick'|'deep';if(mode==='public'&&next!=='public')session.setProfessionalQuestion(session.question);setError('');setChoice({path:pathname,mode:next});}}><option value="public">Ask a public question</option><option value="quick">Find in my workspace</option><option value="deep">Prepare private research</option></select>:null}{mode==='public'&&<select className="persistent-depth" aria-label="Search depth" value={deep?'deep':'quick'} onChange={e=>setDeep(e.target.value==='deep')}><option value="quick">Quick answer</option><option value="deep">Deep research</option></select>}<button className="persistent-ask" type="submit">{mode==='quick'?'Search workspace':mode==='deep'?'Prepare research':'Ask'}</button><Link className="persistent-shortcut" prefetch={false} href="/get-help">Get help</Link><SiteMenu openSources={()=>{trigger.current=document.querySelector<HTMLElement>('.site-menu-button');openDesk(mode==='public'?question:'');}}/>{error&&<span role="alert">{error}</span>}
 <Link className="persistent-account" prefetch={false} href={pathname==='/planning'&&!signedIn&&!identityBlocked?'#account-entry':'/planning'}>{signedIn?"My workspace":identityBlocked?"Account access":"Sign in"}</Link></form>{desk!==null&&<EvidenceDesk key={JSON.stringify([pathname,session.resetVersion,desk])} initial={desk} close={()=>openDesk(current=>current===desk?null:current)} prepare={q=>{setPrepared(q);session.clearProfessionalInquiry();session.setQuestion(q);setChoice({path:pathname,mode:'public'});trigger.current=document.getElementById('persistent-dis-question');openDesk(null);}}/>}</>;
}
