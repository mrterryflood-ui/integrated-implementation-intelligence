import Link from 'next/link';
import JourneyNavigation from '../journey-navigation';
import {CONNECTOR_REGISTRY} from '../../lib/integration-registry';
import {driveReadiness} from '../../lib/integrations/google-drive';
import {marketplaceCapability} from '../../lib/integrations/marketplace';

export const dynamic='force-dynamic';
export const metadata={title:'Connections and Integrations | Panorama Wraparound'};
const labels={PUBLIC_NO_KEY:'Public source',OWN_OAUTH_REQUIRED:'Individual authorization',CHATGPT_PLUGIN_CONTEXT:'Separate ChatGPT workflow',PARTNER_CREDENTIALS_REQUIRED:'Platform connection'} as const;

export default function Integrations(){
 const drive=driveReadiness(),marketplace=marketplaceCapability();
 return <><JourneyNavigation current="connections"/><main id="journey-main" className="journey-main">
  <header className="journey-hero"><p className="journey-eyebrow">PANORAMA & WRAPAROUND · CONNECTION CENTER</p>
   <h1>Keep the next step within reach.</h1>
   <p>Guidance, private planning, evidence review and approval belong in one journey. Each connection below explains what is available and what still needs to be verified.</p>
  </header>
  <p><Link className="journey-button" href="/tools#sites">See our websites and what Panorama reads from each</Link></p>
  <section aria-labelledby="connection-paths"><h2 id="connection-paths">Start with the work you need to do</h2><div className="journey-grid">
   <article className="journey-card"><p className="journey-eyebrow">FAMILY COVERAGE</p><h3>Explore benefits and keep follow-up together</h3>
    <p>Official state and coverage-year routes, comparison questions and a private follow-up checklist are available. A live plan preview needs the CMS connection.</p>
    <p role="status"><strong>{marketplace.configured?'CMS key configured · review scoped evidence in your workspace':'CMS plan previews · setup needed'}</strong></p>
    <p>{marketplace.notice}</p><Link className="journey-button" href="/coverage">Find coverage support</Link>
   </article>
   <article className="journey-card"><p className="journey-eyebrow">GOVERNED COLLABORATION</p><h3>Submit a contribution and follow its review</h3>
    <p>A contributor can save a private draft and submit a fixed version for review. Approval and release require Terry or a currently authorized delegate for that specific use.</p>
    <p role="status"><strong>{drive.configured?'Drive intake configured · review scoped evidence in your workspace':'Drive capture · setup needed'}</strong></p>
    <p>Link and pasted-text submissions work without Drive capture. Shared organization intake requires a dedicated service identity and access to the selected folder.</p>
    <Link className="journey-button" href="/collaborate">Contribute to the work</Link>
   </article>
   <article className="journey-card"><p className="journey-eyebrow">CONTINUITY</p><h3>Return to your own workspace</h3>
    <p>Saved private work requires the platform’s verified sign-in and approved database. Coverage checklists stay private to their author, including within a shared organization.</p>
    <p>Public guidance remains available when private workspace access is unavailable. A configuration label is never proof that a connection or service has succeeded.</p>
    <Link className="journey-button" href="/planning">Open my workspace</Link>
   </article>
  </div></section>
  <section className="journey-card" aria-labelledby="activation-heading"><h2 id="activation-heading">Connection setup and acceptance</h2>
   <p>The platform can be explored before credentials are supplied. The platform owner adds credentials to protected server settings when ready, then verifies each connection with a controlled example.</p>
   <p>The verified owner can retain a controlled synthetic exchange, record the completed adverse-case review, and withdraw or renew acceptance in the existing workspace. These records are scoped to the organization, deployment, exact source and configuration; the public page does not expose them.</p>
   <Link className="journey-button" href="/planning?view=connections">Open connection evidence in my workspace</Link>
   <details><summary>For the platform owner: what the two connections require</summary>
    <h3>CMS Marketplace preview</h3><p>Use an authorized CMS Marketplace API key. Verify supported years, the selected county, plan details and failure recovery before relying on live previews. A preview is an estimate; official Marketplace decisions and insurer confirmation remain separate steps.</p>
    <p><a href="https://developer.cms.gov/marketplace-api" target="_blank" rel="noopener noreferrer">CMS Marketplace API documentation</a></p>
    <h3>Google Drive intake</h3><p>Configure a dedicated service account, signing key, organization identifier and intake folder identifier. Share only an organization intake folder whose contents are authorized for its contributing members with that service identity. The adapter does not verify the requesting person’s separate Google permissions. The adapter reads direct children of that folder and never changes Google sharing permissions.</p>
    <p>Text exports preserve the captured text and its version, with representation limits recorded. Binary files remain private and cannot be submitted to the shared review workflow until the approved scanning and custody path is available.</p>
    <p><a href="https://developers.google.com/identity/protocols/oauth2/service-account" target="_blank" rel="noopener noreferrer">Google service-account authorization</a></p>
    <h3>Approval authority and private storage</h3><p>The verified owner’s platform identity must be provisioned separately. Ordinary workspace administration does not grant approval authority. Apply the reviewed database migrations through the existing operator process; verify isolation, recovery and revocation before live use.</p>
    <p>Successful connection tests, first-time user observations and release approval are separate acceptance records. No external enrollment, message, repository publication or deployment is implied by this page.</p>
   </details>
  </section>
  <section aria-labelledby="source-catalog"><h2 id="source-catalog">Sources and tools across the ecosystem</h2>
   <p>The catalog describes implementation and permission boundaries. It does not certify current provider availability or inherit connected accounts from ChatGPT.</p>
   <div className="journey-grid">{CONNECTOR_REGISTRY.map(c=><article className="journey-card" key={c.id}>
    <p className="journey-eyebrow">{c.category}</p><h3>{c.name}</h3>
    <p><strong>{c.configured?'Implementation listed as configured':'Setup or authorization required'}</strong> · {labels[c.access]}</p>
    <p>{c.policy}</p><a href={c.site} target="_blank" rel="noopener noreferrer">Provider documentation</a>
   </article>)}</div>
  </section>
  <section className="journey-card"><h2>See how the experience fits together</h2><p>Compare a family or team’s current journey with the proposed coordinated workflow. The comparison describes changes in work and accountability; it does not claim measured improvements in health or cost.</p><Link href="/showcase/connected-wraparound">Explore the illustrated journeys</Link></section>
 </main></>;
}
