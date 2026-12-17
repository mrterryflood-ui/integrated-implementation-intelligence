'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {getPageEvidence,EVIDENCE_REVIEWED_ON} from '../lib/panorama-page-evidence';
import {PANORAMA_NAME,PANORAMA_SUBTITLE} from '../lib/panorama-brand';
export default function PanoramaEvidenceFooter(){
 const pathname=usePathname()||'/',page=getPageEvidence(pathname);
 return <footer className="panorama-evidence" aria-labelledby="page-evidence-title" id="page-evidence">
  <div className="panorama-evidence-inner"><div className="panorama-evidence-heading"><div><span className="panorama-eyebrow">NO BLACK BOXES</span><h2 id="page-evidence-title">The evidence behind this experience</h2><p>{page.summary}</p></div><span className="panorama-status">{page.status==='co-build'?'Co-build':page.status==='pilot'?'Pilot validation':'Public exploration'}</span></div>
  <details><summary>Why this page was designed this way</summary><p>{page.designRationale}</p><p className="panorama-small">Product decisions are identified as decisions. A citation informs the design; it does not prove this page improves outcomes.</p></details>
  <details><summary>{page.guideUpdatedOn?'Sources for the Austin journey':'Evidence and original sources'} <span className="panorama-source-count">{page.sources.length}</span></summary>{page.sources.length?<ol className="panorama-source-list">{page.sources.map(source=><li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <span className="panorama-sr-only">(opens in a new tab)</span><span aria-hidden="true">→</span></a><p className="panorama-small">{source.publisher}{source.year?` · ${source.year}`:''} · {source.kind.replaceAll('-',' ')}</p><p><strong>What it supports:</strong> {source.supports}</p><p><strong>What it does not establish:</strong> {source.limits}</p></li>)}</ol>:<p>No page-specific scholarly claim is made here. The design rationale above describes the product decision. A citation will be added when a directly applicable source is reviewed.</p>}</details>
  <details><summary>Methods and capabilities underneath</summary><ul>{page.drivers.map(driver=><li key={driver}>{driver}</li>)}</ul><p>These are the relevant methods and capabilities. Their presence here does not mean each was executed for your visit.</p></details>
  <details><summary>Limitations and what still needs validation</summary><ul>{page.limitations.map(limit=><li key={limit}>{limit}</li>)}</ul><p>Technical tests, actual service delivery and recipient-confirmed benefit are separate forms of evidence.</p></details>
  <div className="panorama-evidence-bottom"><p>{page.guideUpdatedOn?`Source guide updated ${page.guideUpdatedOn}.`:`Sources reviewed ${EVIDENCE_REVIEWED_ON}.`} Service availability and outcomes require direct confirmation.</p><nav aria-label="Evidence and privacy"><Link prefetch={false} href="/collaborate">Suggest evidence or a correction</Link><Link prefetch={false} href="/privacy">My Data. My Decisions.</Link><Link prefetch={false} href="/tour">How Panorama works</Link></nav></div>
  <p className="panorama-signature"><strong>{PANORAMA_NAME}</strong><span>{PANORAMA_SUBTITLE}</span></p></div>
 </footer>;
}
