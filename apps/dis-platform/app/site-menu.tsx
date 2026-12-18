'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import {SITE_MENU} from '../lib/site-menu';

/** One menu on every page. The panel is mounted only while open, so it adds nothing to the reading order. */
export default function SiteMenu({openSources}:{openSources:()=>void}){
 const pathname=usePathname(),[open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 useEffect(()=>setOpen(false),[pathname]);
 useEffect(()=>{
  if(!open)return;
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);button.current?.focus();}};
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};
  document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside);
  return()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);};
 },[open]);
 return <div className="site-menu" ref={root}>
  <button ref={button} type="button" className="site-menu-button" aria-expanded={open} aria-controls="site-menu-panel" onClick={()=>setOpen(value=>!value)}><span aria-hidden="true">{open?'✕':'☰'}</span> Menu</button>
  {open&&<nav id="site-menu-panel" className="site-menu-panel" aria-label="All of Panorama">
   {SITE_MENU.map(group=><section key={group.title}><h2>{group.title}</h2><ul>{group.links.map(([href,label,hint])=><li key={href}>
    <Link prefetch={false} href={href} aria-current={pathname===href?'page':undefined} onClick={()=>setOpen(false)}><strong>{label}</strong><span>{hint}</span></Link></li>)}</ul></section>)}
   <p><button type="button" onClick={()=>{setOpen(false);openSources();}}>Sources and updates</button></p>
  </nav>}
 </div>;
}
