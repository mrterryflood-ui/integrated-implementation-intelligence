'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';

/** Keeps the homepage short: the full workbench (Wraparound method, tools,
 * consultation, perspectives, council) stays closed until a visitor opens it.
 * Any link into it (#council, #consult, #perspectives, #wraparound, ?focus=)
 * opens it automatically and scrolls to the target, so no existing link breaks. */
export default function WorkbenchDrawer({children,initiallyOpen=false}:{children:ReactNode,initiallyOpen?:boolean}){
 const ref=useRef<HTMLDivElement>(null),[open,setOpen]=useState(initiallyOpen);
 useEffect(()=>{
  const reveal=(event?:Event)=>{
   const rawHash=location.hash.slice(1).split('=')[0];
   let hash:string;try{hash=decodeURIComponent(rawHash)}catch{return}
   const wanted=new URLSearchParams(location.search).has('focus')||hash==='community-research'||hash==='panorama-inquiry'||(hash&&ref.current?.querySelector('#'+CSS.escape(hash)));
   if(!wanted)return;
   setOpen(true);
   requestAnimationFrame(()=>{const target=hash?document.getElementById(hash):null;target?.scrollIntoView({block:'start'});if(event?.type==='hashchange'&&target instanceof HTMLElement){target.tabIndex=-1;target.focus({preventScroll:true});}});
  };
  const ask=()=>{setOpen(true);requestAnimationFrame(()=>document.getElementById('council')?.scrollIntoView({block:'start'}));};
  reveal();window.addEventListener('hashchange',reveal);window.addEventListener('dis:public-question',ask);
  return()=>{window.removeEventListener('hashchange',reveal);window.removeEventListener('dis:public-question',ask);};
 },[]);
 return <section className="pw-drawer" aria-labelledby="pw-drawer-title">
  <div className="pw-drawer-head">
   <div><span className="eyebrow">THE FULL WORKBENCH</span><h2 id="pw-drawer-title">How Panorama works, and every tool underneath</h2>
   <p>Ask with sources, compare perspectives, plan delivery and follow the outcome.</p>
   <nav className="pw-drawer-shortcuts" aria-label="Research and planning tools">
    <a href="#consult">Investigate a question</a>
    <a href="#perspectives">Explore stakeholder perspectives</a>
    <Link href="/rosetta" prefetch={false}>Translate a finding for another audience</Link>
   </nav></div>
   <button type="button" className="pw-primary" aria-expanded={open} aria-controls="pw-workbench" onClick={()=>setOpen(o=>!o)}>{open?'Close the workbench':'Open the workbench'}</button>
  </div>
  <div id="pw-workbench" ref={ref} hidden={!open}>{children}</div>
 </section>;
}
