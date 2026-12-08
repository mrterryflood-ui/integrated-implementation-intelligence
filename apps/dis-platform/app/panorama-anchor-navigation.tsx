'use client';
import {useEffect} from 'react';

/** Existing public deep links must reveal their tools before moving focus.
 * No query content is executed or transmitted by this navigation helper. */
export default function PanoramaAnchorNavigation(){
 useEffect(()=>{
  const reveal=()=>{
   const id=window.location.hash.slice(1);
   if(!['wraparound','consult','perspectives','possibilities'].includes(id))return;
   const target=document.getElementById(id);
   if(!target)return;
   let parent=target.parentElement;
   while(parent){if(parent instanceof HTMLDetailsElement)parent.open=true;parent=parent.parentElement;}
   requestAnimationFrame(()=>target.scrollIntoView({behavior:'auto',block:'start'}));
  };
  reveal();window.addEventListener('hashchange',reveal);
  return ()=>window.removeEventListener('hashchange',reveal);
 },[]);
 return null;
}
