import type {Lang} from '../lib/panorama-channels';
import {PANORAMA_IMPLEMENTATION_STORY,PANORAMA_IMPLEMENTATION_SOURCES} from '../lib/panorama-implementation-story';

/** No private data, inference, enrollment, booking, or referral dispatch in this public narrative. */
export default function PanoramaImplementationStory({lang}:{lang:Lang}){
 const c=PANORAMA_IMPLEMENTATION_STORY[lang];
 return <section id="implementation-purpose" className="pw-row-wrap pw-implementation" aria-labelledby="implementation-purpose-title" data-testid="implementation-purpose" lang={lang}>
  <header className="pw-implementation-head"><span className="pw-kicker">{c.kicker}</span><h2 id="implementation-purpose-title">{c.heading}</h2><p>{c.intro}</p><p>{c.purpose}</p></header>
  <details className="pw-implementation-more"><summary>{lang==='es'?'Ver las ocho barreras y cómo se comparan los enfoques':'See the eight barriers and how the approaches compare'}</summary>
  <h3 className="pw-implementation-subhead">{c.reasonsHeading}</h3>
  <ol className="pw-implementation-grid" aria-label={c.reasonsHeading}>{c.reasons.map(reason=><li key={reason.id} data-reason={reason.id}><h4>{reason.title}</h4><dl><dt>{c.reasonLabel}</dt><dd>{reason.challenge}</dd><dt>{c.responseLabel}</dt><dd>{reason.response}</dd><dt>{c.measureLabel}</dt><dd>{reason.measure}</dd></dl></li>)}</ol>
  <section className="pw-implementation-compare" aria-labelledby="implementation-comparison-title">
   <h3 id="implementation-comparison-title">{c.comparisonHeading}</h3><p>{c.comparisonIntro}</p>
   <div className="pw-implementation-pair"><article><h4>{c.usualTitle}</h4><p>{c.usual}</p></article><article><h4>{c.alternativeTitle}</h4><p>{c.alternative}</p></article></div>
   <p><strong>{c.measureLabel}:</strong> {c.compareMeasure}</p><p className="pw-implementation-limit" role="note">{c.boundary}</p>
   <a className="pw-ghost" href="/showcase/connected-wraparound">{c.compareLink}</a>
  </section>
  <section className="pw-implementation-rosetta" aria-labelledby="implementation-meanings-title"><h3 id="implementation-meanings-title">{c.meaningHeading}</h3><p>{c.meaning}</p><div className="pw-implementation-actions"><a className="pw-ghost" href="/rosetta#context-meanings">{c.meaningLink}</a><a className="pw-ghost" href="#first-contact">{c.findLink}</a></div></section>
  </details>
  <details className="pw-implementation-sources"><summary>{c.references}</summary><p>{c.referenceIntro}</p><ul>{PANORAMA_IMPLEMENTATION_SOURCES.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul></details>
 </section>;
}
