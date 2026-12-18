'use client';
export default function GlobalError({reset}:{error:Error;reset:()=>void}){
 return <html lang="en"><head><title>Panorama didn’t load</title></head><body style={{margin:0,font:'1.05rem/1.6 system-ui',color:'#173a42',background:'#f6f8fc'}}><main style={{maxWidth:640,margin:'12vh auto',padding:24}}>
  <h1>Panorama didn’t load</h1><p role="alert">Something went wrong on our side.</p>
  <p>In an emergency, call <a href="tel:911">911</a>. For local help, call <a href="tel:211">211</a>.</p>
  <button type="button" onClick={reset} style={{minHeight:44,padding:'0 20px',font:'inherit'}}>Try again</button></main></body></html>;
}
