'use client';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';

/** Pages load on request, so a tap used to look ignored. Say that the page is opening. */
export default function NavigationProgress(){
 const pathname=usePathname(),[opening,setOpening]=useState(false);
 useEffect(()=>setOpening(false),[pathname]);
 useEffect(()=>{
  let show:ReturnType<typeof setTimeout>|undefined,hide:ReturnType<typeof setTimeout>|undefined;
  const reset=()=>{clearTimeout(show);clearTimeout(hide);setOpening(false);};
  const click=(event:MouseEvent)=>{
   if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const link=event.target instanceof Element?event.target.closest('a[href]'):null;
   if(!(link instanceof HTMLAnchorElement)||link.target&&link.target!=='_self'||link.hasAttribute('download'))return;
   const to=new URL(link.href,location.href);
   if(to.origin!==location.origin||to.pathname===location.pathname)return;
   clearTimeout(show);clearTimeout(hide);
   show=setTimeout(()=>setOpening(true),180);hide=setTimeout(()=>setOpening(false),15000);
  };
  document.addEventListener('click',click);addEventListener('pageshow',reset);
  return()=>{clearTimeout(show);clearTimeout(hide);document.removeEventListener('click',click);removeEventListener('pageshow',reset);};
 },[pathname]);
 return <div className="nav-progress" role="status" data-active={opening||undefined}>{opening&&<span>Opening page…</span>}</div>;
}
