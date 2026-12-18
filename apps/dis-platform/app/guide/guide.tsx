'use client';
import {useState} from 'react';
import {journeySource} from '../journey-visual';
import languages from '../../lib/guide-languages.json';
export default function Guide({lang,context}:{lang:string;context:string}){
 const county='/county?'+(context||'fips=invalid');
 const paths=['/get-help',county+'#map-data',county+'#peers',county+'#chain',county+'#impact'];
 const [step,pick]=useState(0);
 const t=languages.find(row=>row[0]===lang)??languages[0];
 const local=new URLSearchParams(context);
 const example=local.get('fips')==='48453';
 const steps=paths.map((path,i)=>[t[6+i*2],i===2&&!example?(t[0]==='es'?'Elige una localidad y revisa los límites y la incertidumbre antes de comparar.':t[0]==='en'?'Choose a place and a peer. Check boundaries, uncertainty and local resources before adapting a service.':t[11].replace(/^[^。.।။።]+[。.।။።]\s*/u,'')):t[7+i*2],path]);
 const source=journeySource(t[2],steps.map(s=>s[0]));
 return <main className="county-view" lang={t[0]} dir={['ar','ps'].includes(t[0])?'rtl':'ltr'}>
 <nav aria-label="Languages" dir="ltr" className="guide-languages">{languages.map(([code,label])=><a key={code} href={'/guide?lang='+code+'&'+context} lang={code} aria-current={code===t[0]?'page':undefined}>{label}</a>)}
 <a lang="en" href="https://austintexas.gov/sites/default/files/files/iSpeak/iSpeak_WalletCard-2021-ASL-Print.pdf">ASL · iSpeak</a></nav>
 <h1>{t[2]}</h1>
 <div className="guide-paths"><a href="/get-help">{t[3]}</a><a href={county+'#coordinate'}>{t[4]}</a></div>
 <p>{t[5]}</p><p><a lang={t[0]==='es'?'es':'en'} href={county+'#tools'}>{t[0]==='es'?'Manual de plataformas (en inglés)':'Platform manual · English'}</a></p>
 <div className="county-grid"><section aria-label={t[22]}>
 {steps.map(([label],i)=><button aria-pressed={step===i} key={label} onClick={()=>pick(i)}>{i+1} · {label} {i<4?'↓':'✓'}</button>)}
 </section><section aria-live="polite"><h2>{steps[step][0]}</h2><p>{steps[step][1]}</p><a href={steps[step][2]}>{t[16]} →</a></section></div>
 <section id="resources"><h2>{t[2]}</h2>
 <p><a href="/shelter">{t[17]}</a> · <a href="tel:211">211</a> · <a href="https://www.hud.gov/reporthousingdiscrimination">{t[18]}</a> · <a href="tel:18006699777"><bdi>HUD 800-669-9777</bdi></a></p>
 <p><a href={local.get('city')==='sa'?'/san-antonio':example?'/city':county+'#coordinate'}>{t[19]}</a> · {example&&<><a href="https://experience.arcgis.com/experience/434987ac1a83488cb9e81442fa9e0bcd">Austin LEMI</a> · </>} <a href="https://www.cdc.gov/places/">CDC PLACES</a> · <a href="https://www.thecommunityguide.org/">The Community Guide</a></p>
 <p>{t[20]}</p>
 <button onClick={()=>window.print()}>{t[21]}</button>
 <details><summary>{t[22]}</summary>{steps.map(([title,body,url])=><p key={url}><a href={url}>{title}</a> · {body}</p>)}</details>
 <details><summary>Mermaid</summary><pre dir="ltr" style={{whiteSpace:'pre-wrap'}}>{source}</pre><a download="Panorama.mmd" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(source)}>{t[23]}</a></details>
 </section></main>
}
