'use client';
import {useState} from 'react';
import {journeySource} from '../journey-visual';
export default function Guide({spanish}:{spanish:boolean}){
 const [step,pick]=useState(0);
 const t=(en:string,es:string)=>spanish?es:en;
 const steps=[
 [t('Find help','Buscar ayuda'),t('Start with what you need. If you face housing discrimination, choose housing help and check the local and federal reporting options. You can ask for help without sharing your story publicly.','Empieza con tu necesidad. Si sufriste discriminación en la vivienda, revisa las opciones locales y federales para presentar una queja. No publiques datos personales.'),'/get-help'],
 [t('Compare neighborhoods','Comparar vecindarios'),t('Choose two census tracts. Check households without a vehicle, the margin of error and the area vulnerability percentile. Switch to Austin LEMI for measures the City reports. Gray means unavailable.','Elige dos sectores censales. Revisa los hogares sin vehículo, el margen de error y el percentil de vulnerabilidad del área. LEMI muestra las medidas de Austin. El gris indica datos no disponibles.'),'/county?fips=48453'],
 [t('Compare cities','Comparar ciudades'),t('Choose Austin and Fort Worth. Peers are within 25% of the home population in 2020. Look at insurance access and uncertainty. Ask what local services differ before adopting another city’s approach.','Elige Austin y Fort Worth. La población de las ciudades comparables en 2020 difiere como máximo un 25 %. Compara el acceso a seguros y la incertidumbre. Pregunta qué servicios locales son diferentes.'),'/county?fips=48453#peers'],
 [t('Trace the handoff','Seguir la derivación'),t('Switch from Resident to Navigator to County. Set the last confirmed step. If an agency acknowledged a referral, check whether the service happened and whether it helped. Review a research finding before adapting delivery.','Cambia de residente a orientador y luego a condado. Elige el último paso confirmado. Si una agencia aceptó la derivación, comprueba si prestó el servicio y si ayudó. Revisa la evidencia antes de adaptar la intervención.'),'/county?fips=48453#chain'],
 [t('Measure results','Medir resultados'),t('Try the example first. Clear the sample, then use aggregate before and after counts for both areas. Check whether completion improved, who was left out and what each additional connection cost. No personal records.','Prueba el ejemplo y borra las cifras. Usa totales de ambas áreas antes y después. Revisa si aumentaron las conexiones efectivas, quién quedó fuera y cuánto costó cada conexión adicional. No ingreses datos personales.'),'/county?fips=48453#impact']
 ];
 const source=journeySource(t('Service access','Acceso a servicios'),steps.map(s=>s[0]));
 return <main className="county-view" lang={spanish?'es':'en'}>
 <nav><a href="/">{t('Home','Inicio')}</a> · <a href={spanish?'/guide':'/guide?lang=es'} lang={spanish?'en':'es'}>{spanish?'English':'Español'}</a></nav>
 <h1>{t('User guide & resources','Guía y recursos')}</h1>
 <div className="county-controls"><a href="/get-help">{t('I need help now','Necesito ayuda')}</a><a href="/county?fips=48453">{t('I work with communities','Trabajo con comunidades')}</a></div>
 <p>{t('Choose a step to see what to do. Public exploration needs no account.','Elige un paso. Puedes explorar sin una cuenta. Algunas herramientas se abren en inglés.')}</p>
 <div className="county-grid"><section aria-label={t('Journey','Recorrido')}>
 {steps.map(([label],i)=><button aria-pressed={step===i} key={label} onClick={()=>pick(i)}>{i+1} · {label} {i<4?'↓':'✓'}</button>)}
 </section><section aria-live="polite"><h2>{steps[step][0]}</h2><p>{steps[step][1]}</p><a href={steps[step][2]}>{t('Open this step','Abrir este paso')} →</a></section></div>
 <section id="resources"><h2>{t('Tools and sources','Herramientas y fuentes')}</h2>
 <p><a href="/shelter">{t('Find shelter tonight','Buscar refugio esta noche')}</a> · <a href="https://www.211.org/">211</a> · <a href="https://www.hud.gov/reporthousingdiscrimination">{t('Report housing discrimination','Denunciar discriminación en la vivienda')}</a></p>
 <p><a href="/city">{t('Austin service requests and housing','Solicitudes de servicio y vivienda en Austin')}</a> · <a href="https://experience.arcgis.com/experience/434987ac1a83488cb9e81442fa9e0bcd">Austin LEMI</a> · <a href="https://www.cdc.gov/places/">CDC PLACES</a> · <a href="https://www.thecommunityguide.org/">The Community Guide</a></p>
 <p>{t('In the county map, select Connect sources to check city districts and county history. Availability varies. A map cannot determine individual eligibility.','En el mapa del condado, elige Connect sources para consultar distritos e información histórica. La disponibilidad varía. El mapa no determina la elegibilidad personal.')}</p>
 <button onClick={()=>window.print()}>{t('Print or save as PDF','Imprimir o guardar como PDF')}</button>
 <details><summary>{t('See every step','Ver todos los pasos')}</summary>{steps.map(([title,body,url])=><p key={url}><a href={url}>{title}</a> · {body}</p>)}</details>
 <details><summary>Mermaid</summary><pre style={{whiteSpace:'pre-wrap'}}>{source}</pre><a download="Panorama.mmd" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(source)}>{t('Download diagram','Descargar diagrama')}</a></details>
 </section></main>
}
