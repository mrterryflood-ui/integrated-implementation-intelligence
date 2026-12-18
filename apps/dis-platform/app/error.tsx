'use client';
export default function PageError({reset}:{error:Error;reset:()=>void}){
 return <main className="shell-message"><h1>This page didn’t load</h1>
  <p role="alert">Something went wrong on our side. Try again. If you were entering information, check it before you continue.</p>
  <nav aria-label="Where to go next"><button type="button" onClick={reset}>Try again</button><a href="/get-help">Get help</a><a href="/">Panorama home</a></nav>
 </main>;
}
