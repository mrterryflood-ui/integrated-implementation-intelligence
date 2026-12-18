'use client';
import {useState} from 'react';
import {journeySource} from '../journey-visual';
import languages from '../../lib/guide-languages.json';
const directory = [
  [
    "Start with the person",
    [
      [
        "/",
        "Home",
        "Choose a goal, explore a role or ask a question. Change perspectives without changing your permissions."
      ],
      [
        "/guide",
        "Guide",
        "Walk through five steps in 13 written languages and return to the selected county. The detailed directory is in English."
      ],
      [
        "/tour",
        "Tour",
        "Follow a suggested sequence through the platform before using your own situation."
      ],
      [
        "/needs",
        "Private self-check",
        "Identify needs on this device. A self-check does not enroll you in services."
      ],
      [
        "/get-help",
        "Get help",
        "Choose priorities, consider a navigator and decide what to share with each participating organization."
      ],
      [
        "/dashboard",
        "My dashboard",
        "Return to selected tracks, next steps and follow-up. Account access is required for private server records."
      ],
      [
        "/housing",
        "Housing",
        "Search by ZIP and contact property managers. A listing does not establish a current vacancy."
      ],
      [
        "/shelter",
        "Emergency shelter",
        "Find official routes for immediate shelter and housing assistance. Verify intake directly before travel."
      ],
      [
        "/coverage",
        "Family coverage",
        "Compare questions and official coverage options. The responsible program decides eligibility."
      ],
      [
        "/marketplace",
        "Find support",
        "Explore sources for childcare, veterans, community resources and funding."
      ],
      [
        "/privacy",
        "My data",
        "Review data choices. Manage individual sharing decisions in the support plan."
      ]
    ]
  ],
  [
    "Understand a place and the evidence",
    [
      [
        "/county",
        "County coordination",
        "Choose a county and goal, compare indicators, search tools, rehearse a handoff and take a task into team planning."
      ],
      [
        "/city",
        "Austin city view",
        "Compare Austin 311 requests and economic mobility by location. Reports reflect who reached the system."
      ],
      [
        "/austin",
        "Austin mobility",
        "Inspect local economic mobility indicators and the selected tract. Area averages cannot classify a household."
      ],
      [
        "/san-antonio",
        "San Antonio",
        "Explore local service and care pathways. Confirm the responsible agencies before adapting the Austin workflow."
      ],
      [
        "/realty-atlas",
        "Realty Atlas",
        "Inspect aerial imagery and regional geographic evidence in a sandbox."
      ],
      [
        "/rosetta",
        "Rosetta",
        "Translate a question into populations, measures, instruments and possible routes for investigation."
      ],
      [
        "/council",
        "Council",
        "Ask a public question and review source support. If generation fails, use the sources and flag the unanswered question."
      ],
      [
        "/decision-lab",
        "Decision Lab",
        "Test evidence quality, timing and alternative explanations before acting."
      ],
      [
        "/research-program",
        "Research program",
        "Frame a population problem, investigate causes and plan a test."
      ],
      [
        "/research-program/evidence-action",
        "Evidence to action",
        "Connect a research question to an action and a way to review the result."
      ],
      [
        "/research-program/method-validation",
        "Method validation",
        "Examine how to test whether ChainWeb improves decisions. This is a research question."
      ]
    ]
  ],
  [
    "Coordinate, verify and rehearse",
    [
      [
        "/planning",
        "Team planning",
        "Sign in to create or request a workspace. Review people, work, evidence, implementation, connections and governance."
      ],
      [
        "/planning/owner",
        "Access reviews",
        "Review your memberships and authorized administrative duties. The console is scoped to your workspaces."
      ],
      [
        "/workspace",
        "Private workspace",
        "Sign in to work with saved material. Signed-out visitors return home."
      ],
      [
        "/workspace/case",
        "Case workspace",
        "Open a specific authorized case from saved work. A case link alone grants no access."
      ],
      [
        "/collaborate",
        "Contribute",
        "Explore how to offer evidence, tools or services for review."
      ],
      [
        "/integrations",
        "Connections",
        "Inspect what systems connect, what information moves and what requires approval."
      ],
      [
        "/voices/review",
        "Community Voices",
        "Review community contributions through the moderation workflow. Follow reviewer access requirements."
      ],
      [
        "/get-help/rehearsal",
        "Navigation rehearsal",
        "Follow a sample request through handoffs without sending a real referral."
      ],
      [
        "/showcase/connected-wraparound",
        "Connected journey",
        "Compare illustrative paths for the same household and identify missed follow-up."
      ],
      [
        "/showcase/wichita-wraparound",
        "Wichita example",
        "Study a place-specific service model. Confirm participating providers locally."
      ],
      [
        "/cof-followup",
        "Colorectal follow-up",
        "Examine a completion example and the limits of its printable evidence."
      ]
    ]
  ]
] as const;
const permissions = [
  [
    "Choose a perspective",
    "The home page offers family, navigator, city, health, business or nonprofit, research, funding or policy, and another field. These change the starting question. A city name, job title or map selection grants no access."
  ],
  [
    "Select people for the work",
    "For a shelter exercise, invite a resident representative, intake lead, City duty officer, navigator, transport contact, authorized data owner and evaluator. Ask each organization to name a primary and backup. This is a proposed pilot roster."
  ],
  [
    "Request membership",
    "Sign in at Team planning. Choose Join an existing workspace. Enter the organization identifier and your role and reason, then request membership. Requests stay pending until reviewed. Ask separately for each team."
  ],
  [
    "Check identity and duties",
    "In Governance & access, open Authenticated membership requests. An administrator matches the verified account to a work or roster email, checks a trusted roster, callback or delegation letter, records a reference and confirms the role. An administrator may also preapprove an email for verified sign-in. The request itself sends no email."
  ],
  [
    "Limit responsibility",
    "Viewers read shared work. Contributors submit work. Facilitators reconcile submissions. Administrators manage membership and can change or revoke ordinary roles. Creating a workspace makes you its administrator. Formal decisions require separate authority. Revocation cannot recall exports."
  ],
  [
    "Authorize each handoff",
    "A resident chooses an enabled navigation organization. Eligible staff must claim the request. The resident separately names each provider and need, can withdraw access and separately opts into measurement. Staff and partner scopes must match. Membership alone is insufficient."
  ],
  [
    "Verify the result",
    "A provider can acknowledge, accept, decline, report service or say it could not help. Ask the resident whether help arrived. If needs remain, keep responsibility visible, name the next person and set a review time. Never infer success from a referral."
  ]
] as const;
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
 <details lang="en" dir="ltr" id="access-guide" style={{overflowWrap:'anywhere'}}>
  <summary>Who can see or change my work? · English</summary>
  <ol>{permissions.map(([title,body])=><li key={title}><p><strong>{title}</strong> — {body}</p></li>)}</ol>
  <p><a href="/planning">Request membership</a> · <a href="/planning/owner">Review my access</a> · <a href="/get-help/rehearsal">Practice a handoff</a></p>
 </details>
 <details lang="en" dir="ltr" id="page-directory" style={{overflowWrap:'anywhere'}}>
  <summary>What each page does · English</summary>
  <p><a href={county+'#coordinate'}>Return to local tools and five practice pathways</a>. Austin and San Antonio pages open their own locations. Sign-in and permissions still apply.</p>
  {directory.map(([group,pages])=><section key={group}><h2>{group}</h2>{pages.map(([path,title,body])=><p key={path}>{path==='/workspace/case'?<strong>{title}</strong>:<a href={path==='/county'?county+'#coordinate':path==='/guide'?'#resources':path}>{title}</a>} — {body}</p>)}</section>)}
 </details>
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
