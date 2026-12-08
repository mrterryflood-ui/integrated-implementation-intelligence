# Panorama and Wraparound — connected workstreams and full MAP–GAP

Triage: L4, planned feature work. Evidence: direct inspection of canonical repository source and governing instructions. Confidence: high for the inspected source contracts; live configuration, live service operation and actual participant experience remain unverified. This is an implementation audit, not a production or clinical acceptance receipt.

## 1. Mission and authorized scope

Terry has authorized a thorough build of two connected workstreams: (1) governed collaboration, with Google Drive contribution intake and approval only by Terry or explicitly scoped delegates; and (2) family health-coverage navigation, comparison preparation and accountable assistance follow-through. The homepage and end-to-end experience must make these part of the existing whole-life platform. API credentials will be obtained and entered by Terry at the end, followed by connected testing. The existing presentation will then show honest with/without-platform journeys.

The build can implement server contracts, protected storage, authority checks, states, interfaces, external-provider adapters, synthetic/contract tests, offline useful guidance and documentation before credentials. A missing credential is an operational dependency; it must not become a fake successful connection or fabricated plan result. Real participant acceptance, organizational capacity, production identity, an approved database, partner enrollment authority and observed outcomes retain their own evidence requirements.

The December 7, 2026 America/Chicago continuation authorizes operating items 1–5 and 8; Terry retains credential entry and the actual connected-provider tests, items 6–7, for the morning. The current source additions below prepare those operating paths and the participant protocol. They do not supply actual operator appointments, partner capacity, credentialed provider receipts or human acceptance.

No external messages, paid agents, new Vercel deployments, production data migration, broad Drive sharing or repository-visibility changes are authorized by this audit. Source push/merge has standing authority subject to applicable passing gates; deployment is distinct. User instruction governs any conflict with subordinate documents.

## 2. Exact inspected baseline

- Repository: `mrterryflood-ui/integrated-implementation-intelligence`.
- Base revision: `6437983595cbcd5ce6ed03877ffabeda0d8fb005`.
- Isolated implementation checkout: `/workspace/scratch/feaccba3d98f/panorama-build`.
- Candidate branch: `feat/governed-collaboration-coverage-20261208`.
- Application: `apps/dis-platform`, Next.js 16 / React 19, TypeScript, Clerk identity, PostgreSQL, organization RLS, optional object storage and bounded source adapters.
- `apps/dis-web` is the earlier static/serverless surface, not the main authenticated product to rebuild.
- The audit began before implementation. The final validation receipt is recorded separately in the connected-workstreams acceptance record; source claims below distinguish implementation from live and human acceptance.

### Governing source hashes

| Document | Version / SHA-256 |
| --- | --- |
| `docs/engineering/IRON-ENG-001.md` | 1.0.0 plus controlling December 4 amendment; `f4f6682764ddf7ef63494d72af732f83ce1fbdb32b358427a99760259fdf23e3` |
| `docs/engineering/ISS-EBEAS-1.1.md` | 1.1.0 with subsequent supplements; `7119522c4db4b7e388fb52fe47e55c8267c8fabd59adcb855767cb9d8ede4c7a` |
| `docs/dis/GPT-SESSION-AND-AGENT-OPERATING-CONTRACT.md` | 2026-12-04.3; `c7cb1302ec1a9efb3662177666ef91a77a699a2fb83160bd88f25c9f4859cfca` |
| `docs/engineering/ISS-UCD-IS-SUPPLEMENT-2026-12-03.md` | 2026-12-03 plus owner amendment; `7c5c8572fc72eb23c351268d75b5d455bbe9516e405cf77ba3c16afdb8f2b4b8` |

Read for this audit: AGENTS; IRON; Closed-Loop Execution; ISS-EBEAS standard, release checklist, portfolio register, validation mirror and UCD supplement; platform stakeholder standard; platform doctrine; integrated implementation doctrine; MAGNET; enterprise campaign and funding/agent operating system; correspondence gate; federated evidence standard; stack-agnostic inquiry protocol; GPT operating contract; relevant domain profiles, OPEN-ITEMS and ADIS constitution. Existing build-ledger continuation records were inspected for current implementation/release constraints.

## 3. Reuse report

**Exists and reused:** organization actor/origin checks, restricted transaction, membership, RLS, immutable version history, exact-version records, organization planning and task accountability, bounded HTTP transport, source/provenance concepts, integration registry and public-only identity mode.

**Exists and extended:** homepage/navigation/audience paths, Wraparound introduction, organization terminal, organization service and additive schema, scoped authority, integration status and source adapters, existing browser/native fixtures and exports.

**New, because no existing implementation serves the request:** a contribution-specific contract for research/tools/services/experience with named-use approval and release; a Google Drive adapter bound to one organization, direct children of one intake folder, and preserved snapshots; a Marketplace routing/comparison contract and family coverage journey. These are consumed vertical features of the existing application, not a new application or generic connector framework.

**Not touching:** specialist products, legal entity identities, actual partner agreements, insurer or Exchange eligibility decisions, production records, external correspondence, source governance standards, secrets, current hosting and unrelated research.

**Environment facts:** actual app uses Next/TypeScript and ordinary route handlers, not the Replit monorepo/codegen layout described by generic doctrine examples. Use native app conventions; do not introduce OpenAPI/codegen/React wrappers merely to mirror those examples. Package lock exists. Existing native tests use PGlite with actual SQL/RLS and synthetic actors. Live provider credentials are intentionally deferred.

## 4. Architecture map and useful exact paths

| Boundary | Existing source | What it already establishes in code | Extension / caution |
| --- | --- | --- | --- |
| Public discovery | `app/page.tsx`, `app/home.css`, `app/wraparound-intro.tsx`, `lib/audience-paths.ts` | Purpose-led entry, public inquiry, role starting points, links to shared planning | Make coverage and contributions discoverable with at most three competing primary actions; preserve broad ecosystem scope |
| Organization entry | `app/planning/page.tsx`, `lib/planning-navigation.ts` | Sign-in return path restricted to reviewed views and UUID organization ID | Add any new view to allowed return paths and consume it in terminal; no arbitrary redirects |
| Shared work | `app/planning/terminal.tsx`, `planning.css` and child panels | Drafts, proposals, evidence, people, files, meetings, tasks, governance, channels | Avoid growing one giant screen; add consumed panels with one main task and explicit states |
| Request identity | `lib/organizations/http.ts`, `proxy.ts`, `lib/release-gates.ts` | Server Clerk actor, same-origin bounded POST, no-store errors, public-only mode when production identity absent | New private routes must get both proxy gating and per-route identity; client role switches never authorize |
| Database transaction | `lib/organizations/database.ts`, `lib/database-policy.ts` | One transaction, restricted role check, actor-local session, time/lock budgets, rollback, approved destination | Reuse; do not bypass RLS with a convenience service account or expose retired database path |
| Organization records | `lib/organizations/service.ts`, `db/003_organization_workflow.sql` | Active membership, per-org lock, optimistic version conflicts, append history, immutable submissions/baselines/decisions | New record kinds require schema + service allowlist + tested projection; preserve former records |
| Decision authority | `dis_organization_authority`, `requireAuthority`, `confirm-governance`, `vote`, `publish-baseline` | Technical admin is not authority; ballots bind exact digest and policy; active grants/expiry checked | General planning scopes are insufficient for Terry’s contribution lane/use/audience delegation. Add bounded express authority without rewriting existing scope meanings |
| Onboarding | `lib/organizations/onboarding.ts`, `db/004_verified_email_invites.sql` | Server-verified primary email, opt-in approved bootstrap, contributor membership only, no emails | Do not treat membership preapproval as release delegation or send an invitation |
| Original file custody | `lib/organizations/storage.ts`, `object-upload.ts`, `object-store.ts`, existing uploads routes | Private original reservation, bounded size, one-time token, archive receipt, extraction/mapping review | Drive document links are mutable; imported bytes/exports need immutable digest and version metadata; scanning state must remain honest |
| Optional OAuth pattern | `lib/organizations/decisions-connection.ts`, `lib/integrations/decisions-oauth.ts`, `db/005_decisions_connections.sql` | Per-member connection, generation binding, encryption, one-time pending state, token refresh, disconnect and events | Retain this pattern for a future separately authorized personal-Drive feature. The implemented shared-intake adapter uses a dedicated service account and the narrower organization/folder boundary described below |
| Network | `lib/ecosystem/transport.ts` | Fixed HTTPS origin, redirect refusal, real-byte limit, time/request budget, typed errors, digest | Server-only credentials; never put query URL containing API key into logs or result source URI |
| Ecosystem orchestration | `lib/ecosystem/orchestrator.ts` | Existing scoped source execution, external-consent gates, explicit partial/failed/not-connected receipts | Do not create parallel unrestricted invoker; source search is not insurer enrollment |
| Integrations view | `lib/integration-registry.ts`, `app/integrations/page.tsx` | Describes configured/source status and access classes; Drive currently catalog-only | Add runtime truth for actual new paths; configured cannot mean connected or exercised |
| Personal saved work | `app/api/cases/route.ts`, case/workspace components | Owner-bound records, version checks, event checkpoints, restore history | Personal household data must not be shared into general collaboration or general AI context; use narrow typed payloads and permitted data classification |
| Follow-through | `lib/task-accountability.ts`, `app/planning/task-workspace.tsx`, `referral-evidence.tsx` | Assignment, acceptance, reported delivery and separately delegated outcome review | Coverage milestones need comparable distinctions; a selected plan is not active coverage or care received |
| Evidence/claims | `lib/council-evidence-mesh.ts`, `decision-assurance.ts`, existing exports | Source/time/scope/dissent and exact receipt concepts | Reuse source semantics; do not create universal readiness/causality score |
| Schema operations | `scripts/execution-schema.ts`, `db/006`–`010` | Explicit plan/apply/verify, pinned bundle/receipt and catalog privilege verification | Additive schema prepared/tested in isolation; never automatic request/startup production DDL |
| Test instruments | `tests/organization-workflow.test.ts`, `tests/e2e/organization-native.mjs`, `tests/e2e/audience-home.mjs`, `tests/release-gates.test.ts` | Actual SQL/RLS synthetic roles, browser consuming real components, identity denial, mobile checks | Extend existing instruments; results remain synthetic until live authorized observation |

The `collaboration-policy.ts` name refers to Council conversational behavior, not contribution approval. Do not mistake it for the needed governance engine.

## 5. Users, jobs and three realities

This table preserves the initial audit, before the connected-workstreams implementation. Current implemented mechanisms are described in section 15; the experienced-reality observations still require actual participants.

| User / context | Designed reality | Operational source reality | Experienced reality and open evidence |
| --- | --- | --- | --- |
| Contributor on phone or shared device | Understand what is welcome, submit a specific version, receive a decision and act on feedback | Private drafts, shared snapshots and history exist; contribution-specific intake/queue/release do not | Actual contributor participation has not been observed for this workflow; upload burden, language, confidence and follow-up expectations need testing |
| Research/tool/service reviewer | See sources, intended use, contradictions, rights, maintenance and exact version; recommend without falsely approving | Shared evidence and Council advice exist; no distinct lane review lifecycle | Need reviewer task timing, disagreement handling and accessibility observations |
| Terry / scoped delegate | See decisions that need judgment, approve bounded use, revoke delegation, suspend bad releases | Generic externally provisioned planning authority exists | Need concrete delegation management, conflict/revision behavior and comprehensible decision cards |
| Family member | Get useful orientation without account; compare relevant options and get real help without losing context | Public inquiry and illustrative Wraparound journey exist; no coverage-specific flow/provider | Need real teach-back, family preference handling, digital/language access and burden evaluation; fictional personas are design probes only |
| Navigator / community partner | Receive only consented information, accept or decline work, explain outcomes and barriers | Native task acceptance and federation contracts exist in source | Partner capacity, certifications and actual receiving arrangements are not established |
| Operator / successor | Configure keys, see honest connection state, recover, audit, maintain sources and retire stale releases | Existing bounded config, identity/storage gates, adapter patterns | Real production key setup, data restoration and recovery remain later acceptance observations |
| Excluded/nonuser | Accessible non-digital route, no penalty for refusing account or sharing | Official external links possible | Need telephone/assister support and feedback routes to avoid measuring only successful digital visitors |

## 6. MAP–GAP register

Each row is an implementation requirement or a measured-evidence gap, not a claim of completion. Engineering owner is the root integrator unless otherwise stated. Product/release authority remains Terry; delegation means an actual recorded scope, not an assumed named volunteer.

| ID | Gap and likely cause | Corrective action / reuse | Owner / resources | Test and closure evidence |
| --- | --- | --- | --- | --- |
| G01 | Homepage presents useful tools but new complete journeys are absent | Integrate need-led entry to coverage, contribution and existing research/coordination; shared navigation and return path | Product + UX implementer; existing style and components | Desktop/mobile first click reaches correct flow; keyboard/reflow; all links real; existing audience tasks still work |
| G02 | General planning intake forces research/tool/service submissions into report semantics | Typed lane-specific form with purpose, evidence, rights, limitations, intended use, maintainer and requested decision | Contribution engineer + domain review | Normal submissions from each lane; invalid/missing required fields; preserve drafts and field errors; no forced irrelevant questions |
| G03 | Drive exists only in registry, not actual app connection | Build a dedicated read-only service identity bound to one organization and intake folder, short-lived tokens per capture, and an honest not-configured state | Integration engineer; Terry supplies service-account credentials and explicitly grants the intake-folder access later | Provider contract tests plus key/access/size/change/redirect negatives; later real Drive read, provider permission removal and tenant denial |
| G04 | Drive URLs can change after review | Preserve imported exact bytes/export snapshot, digest, Drive ID/revision/modified time, fetch timestamp and source URL; identify re-import as new version | Contribution/integration engineer; original archive | Change source after submission; previous approved snapshot remains immutable, new version cannot inherit approval |
| G05 | Native memberships and planning authority do not express contribution scope | Add explicit owner/delegate grants for lane, intended use/audience, validity and revocation; owner provisioning separate from ordinary admin | Governance engineer; Terry chooses actual delegates later | Forged client role, admin self-grant, expired/revoked/out-of-scope/deactivated delegate denied; owner action audited |
| G06 | Review recommendations could be confused with approval | Separate review entries from binding decision; retain evidence, concerns and dissent | Governance engineer + reviewer | Reviewer cannot release; changed content invalidates decision; decline/changes requested includes reasons visible to contributor |
| G07 | A generic Approved badge could imply scientific validity or operational readiness | Named-use decision on exact digest, conditions, audience, approver and review trigger | Product/governance/domain reviewers | Educational/research/pilot/operational labels remain distinct; no approval promotes hypothesis to verified result |
| G08 | Release could be edited or disconnected from decision | Controlled release record/snapshot tied to approval; version history, replacement, suspension and correction route | Release custodian role after appointment | Release without current authority/decision denied; previous release history retained; new release supersedes without erasing |
| G09 | Broad organization-sharing could expose private household material | Distinct collaboration contribution boundary; minimum private family data; deliberate export/handoff consent | Security + product owner | Cross-member/tenant/admin access negatives; no household payload in public catalogue, analytics, AI prompt or logs |
| G10 | Contributor cannot reliably know what to do next | Receipt/status page with current version, next actor, reasons, correction/resubmit/withdraw routes | UX + governance engineer | Refresh/reopen retains status; no optimistic Submitted after failed transaction; retry does not duplicate |
| G11 | Source/reference maintenance lacks contribution-specific responsibility | Maintainer, last review, trigger, report-problem and suspension states; no invented SLA | Product + release maintainer | Stale/retracted/changed service information visibly needs review; maintainer departure handled |
| G12 | No coverage routing contract by state and year | Current source-backed state/year registry, official destination and assistance route; unknown year safely redirects to official state lookup | Coverage engineer + source steward | All jurisdictions resolved deliberately; TX/MS federal and CT state fixture; unsupported/future year not assumed |
| G13 | Missing CMS key could produce empty plan results falsely interpreted as none | Server-only API adapter with explicit unconfigured/unavailable/partial/empty distinctions; official next step always available | Coverage engineer; key later from Terry | No-key path does not call provider; denied/rate-limit/timeout/malformed/valid empty provider response separately displayed |
| G14 | Generic price-only comparisons ignore family priorities | Family-controlled priority checklist and side-by-side estimates for cost, network/drugs, therapies, practical access and household differences | UX + coverage engineer | Unknown retained; zero distinguished; null never sorts as free; no unexplained best-plan ranking; preferences editable |
| G15 | Public API estimate can be mistaken for eligibility or enrollment | Prominent scoped wording, official application handoff and verified-assister route; no silent EDE enrollment | Product/domain reviewer | No eligibility guarantee, plan purchase, selection-as-enrollment or API-key-as-license claim in UI/export |
| G16 | Provider directory match can imply appointments or coverage guarantee | Per-critical-provider/drug verification task with exact plan/year and date/status | Coverage engineer + family/navigator | Unverified match remains unverified; later manual report attributed; no fake insurer response |
| G17 | Plan selected may be reported as successful coverage | Separate user-reported/application/official-decision/selection/premium/effective-date/active-coverage/access states | Coverage engineer + navigator | Cannot skip required evidence while claiming official confirmation; date/receipt provenance preserved; corrections retained |
| G18 | A prepared referral or chosen helper could be mistaken for accepted responsibility | Extend the existing private checklist with explicit household choice, contact report, dated reply source, capacity, next actor and follow-up; retain separate existing team-task acceptance for an actual participating partner | Coordination engineer; actual recipient and accepted operator still required | Preparing/exporting does not dispatch; unanswered/waitlisted requests remain open; account-holder reply is labeled as reported; recipient-side acceptance needs actual attributed partner evidence |
| G19 | Sensitive estimates could persist on a shared browser | Memory-first exploration, explicit save/export consent, no hidden localStorage of household details, protected server continuation if supported | Security/UX engineer | Reload/clear behavior honest; browser storage/cache inspection; logout and other-user access denied |
| G20 | New features could create fragmented navigation and isolated dashboards | Shared shell, breadcrumbs, sources/decisions/tasks linkage, intentional return to question and next action | Root integrator | End-to-end traversal from homepage through preparation, save/reopen, review/handoff and feedback; no dead-end panels |
| G21 | Tests can validate a synthetic response absent from producer | Contract tests use official schema fixtures; UI consumes actual adapter projection; actual SQL and route fixture | Independent verifier | Producer→normalizer→route→UI exercised; malformed/stale/reordered responses; raw fixture not advertised as live |
| G22 | Concurrent edits/retries could duplicate or overwrite work | Existing org lock/version contract plus idempotency and append events for critical transitions | Engineering/data owner | Double-click, timeout retry, simultaneous decision/edit, revoked authority before commit, rollback/restart tests |
| G23 | Accessibility and first-time usability are aspirations | Semantic form/labels/error summaries, focus management, large controls, reduced motion, responsive display; consented user protocol | UX implementer; Terry coordinates actual testers | Automated/browser checks now; at least 3 actual unassisted first-time people per primary persona for later experience acceptance |
| G24 | Operational fit may fail despite usable screens | Named review/navigator workload, capacity, training, escalation, owner absence and successor plans | Terry + appointed operations owner | Rehearsal with unavailable reviewer, unavailable partner, funding interruption and support request; no unattended promise |
| G25 | New schema may diverge from actual deployed DB | Additive reviewed SQL and same explicit plan/apply/verify pattern; isolated migration/rollback proof | Data engineer; production operator later | Catalog/RLS/privilege tests, old-data preservation, restart; no production mutation before authorized cutover |
| G26 | Counterfactual slides could imply prevented disease or measured improvement | Compare competent existing practice with proposed integrated mechanisms; label expected, demonstrated and measured separately | Presentation author + independent evidence checker | Every claim maps to source/test or is hypothesis; no fabricated time/cost/health benefit; current deck counts preserved |
| G27 | Missing external evidence could be converted into blanket completion | Close source, test, review, merge, deployment, connected exchange, real users and outcomes separately | Root integrator + Terry | Final receipt lists exact SHA/artifacts, executed tests and specific open key/partner/user/deployment gates |

## 7. Interaction design and orchestration

### Contribution journey

Public orientation explains what can be contributed and how decisions work. The contributor chooses a lane and prepares a private draft. An authorized Drive file is captured as a complete supported representation. Supported complete documents use the existing private-original archive and a separate scan queue; only a current clean result bound to the exact author, original, size and hash permits shared submission or download. A queued, expired, unavailable or rejected scan stays blocked. A contributor can also supply a source link and clearly labeled review text. Existing upload controls are preserved. The contributor inspects the exact submission and intended audience before sharing. The system returns a durable receipt. Review findings and requested changes appear beside that version. Terry or a scoped delegate records the named-use decision. Release is a distinct controlled action linked to the same approved version. Later problems route to the maintainer and can suspend distribution without erasing history. The scanner worker is implemented in source; an installed and accepted scanner is a separate operating dependency.

The user should never have to understand database types, OAuth scopes or hashing to perform the task. They should understand “This is the copy being reviewed,” “Your draft is private,” “Changes need another review,” and “Approval is for this use.” Technical evidence remains accessible one level beneath.

### Family coverage journey

Start with what the family needs and where/when coverage is sought. Offer public official routing without forcing an account or household financial disclosure. Optional comparisons explain why each requested field matters. Keep family preferences and uncertain information visible. Provider results remain estimates with source and coverage year. The family can prepare questions, select which information to carry forward, choose qualified help and follow the next accepted action. Coverage confirmation and actual ability to obtain care remain separate. The interface supports other Wraparound needs alongside insurance; it must not imply insurance alone resolves transport, dental access, waiting times, housing or income.

### Homepage

One page should explain the common story: understand the situation, bring evidence/people together, make a human decision, carry out accepted actions, learn from what happens. Three practical doors may be “Find support,” “Contribute knowledge or a tool,” and “Work with your team,” with existing research/learning/tools available beneath. Those labels are design recommendations, not established user research. Preserve all existing audiences and routes. Avoid showing a giant set of internal governance states at first contact.

## 8. Counterfactual evaluation and presentation rules

The comparison is with competent current practice, not an artificially helpless baseline. Existing professionals, agencies and families already use Drive, phone, websites, clinics and community partners.

| Without the integrated capability | With the proposed/tested capability | What can honestly be claimed before field evaluation |
| --- | --- | --- |
| Contributions arrive in separate files/messages; reviewer must reconstruct version and intended use | Submission, evidence, specific version, review and decision travel together | Demonstrable traceability if source/browser tests pass; no measured productivity gain yet |
| Authority may be checked manually or assumed from folder access | Server checks owner/scoped delegation and exact-version authorization | Tested denied unauthorized transition; no claim of eliminating all misuse |
| Families navigate official sites and helpers separately | One preparation path retains priorities, official state route and next action | Demonstrable navigation/comparison preparation; no promise of eligibility or better plan |
| Referral completion may require separate calls and spreadsheets | The family checklist retains its choice, actual-contact report, dated reply source, capacity gap, next actor and follow-up; a minimized conversation brief stays on the family’s device | Tested manual preparation and reported follow-up mechanism; no automatic dispatch, authenticated recipient acceptance, appointment, completion or benefit is established |
| Later evidence/capacity change requires manual rediscovery | Maintainer/review triggers and correction history show what needs attention | Implemented change-management mechanism; long-term sustainment not yet measured |

For Marcus, Danielle and the Bennett family, preserve fictional status, original context and unresolved outcomes. Do not manufacture diagnoses, birth outcomes, job offers, coverage eligibility, care availability or money saved. Show choices, burdens, handoffs and uncertainties. A with-platform story may still end with a capacity gap; making that visible and owned is useful but not equivalent to solving it.

## 9. Measurements and closure criteria

Use fixed definitions, source/time and subgroup context; do not populate targets with invented observations.

| Construct | Proposed measure | Denominator / method | Owner and adaptation trigger |
| --- | --- | --- | --- |
| Findability | Correct first route without assistance | Consented first-time attempts by persona/device | UX owner; wrong route or abandoned start triggers wording/navigation review |
| Contribution completion | Submitted exact reviewed version and understood next action | Started attempts; preserve failure/dropout | Contribution owner; error/unclear outcome triggers field/state repair |
| Authorization | Unauthorized transition denial and legitimate transition success | Defined normal/negative cases; no blended rate hiding critical failures | Security owner; any privilege leak blocks promotion |
| Comprehension | Teach-back of estimate vs official eligibility, approval vs release | Actual participant task interviews | Product/domain owner; misunderstanding of consequential status triggers redesign |
| Family burden | Time, repeated information, assistance, perceived workload | Actual sessions, not browser timings alone | Navigation owner; burden shifted to families/partners triggers workflow revision |
| Service process | Accepted handoff, time to contact, unresolved/refused reasons | All requested handoffs including nonresponse | Partner coordinator; capacity/acceptance gap escalated, not marked complete |
| Outcome | Coverage confirmed and needed service accessed | Defined eligible cohort/window; evidence source and missingness | Evaluation lead; compare competent baseline, do not infer causality from raw pre/post |
| Equity | Reach/completion/burden by permitted relevant strata | Include nonusers and missing groups; privacy-preserving summaries | Research/product owner; subgroup loss triggers focused inquiry |
| Sustainment | Active maintainers, stale references, recurring workload/cost | Released items and operating periods | Operations owner; owner departure, source change, capacity loss triggers reassessment |

## 10. Verification commands and sequence

Run from `apps/dis-platform`, with repository-pinned dependencies installed. Relevant standard commands are `npx tsc --noEmit`, `npm test`, and `npm run build`. Existing tests use Node test runner through tsx. A prior local environment had tsx IPC limitations; the documented equivalent `node --import tsx --test --test-concurrency=1 tests/*.test.ts` ran the unchanged tests. Use that only if the same concrete environment failure occurs, and preserve the failed command.

Extend `tests/organization-workflow.test.ts` or a focused sibling using real `db/003` plus additive SQL, restricted `dis_app_safe` role and synthetic identities. Exercise persistence/restart, revocation, stale versions, source edit, idempotency and wrong tenant. Reuse `tests/e2e/organization-native.mjs` architecture for real components against loopback/PGlite; this proves native source behavior under synthetic identity, not Clerk or deployed DB.

Browser checks should cover a phone-sized viewport and desktop, keyboard sequence, loading/empty/error/blocked states, no overflow and stale request races. Production-identity-disabled build is a meaningful public-only boundary test. Do not weaken existing exact candidate assertions to accommodate legacy live versions.

Execute `node tools/iss-ebeas/mirror-integrity.mjs` and shared gate regressions for touched assurance boundaries. Do not update policy digests merely to make a stale receipt pass. Preserve source+validation digest, exact candidate, tool versions, output artifacts and declared limits.

## 11. Key-last operational acceptance packet

Prepare a named configuration checklist with variables, provider authorization mode, permission purpose, narrow access, required account role, configuration validation and redacted status. Terry enters secrets in the existing approved host secret manager; secrets do not travel through browser source, Git, exported documents or ordinary logs. Invalid key, revoked consent, missing scope, denied file, expired token, provider outage and state/year mismatch each get a useful safe state and recovery action.

After credentials are present, exercise actual selected-file import/custody/revocation and CMS returned plans against exact source contracts. Verify current identity and database continuity first. Record real provider identity, source year, permitted query, response status/shape and stored digest while minimizing household information. A successful API response is not eligibility, enrollment, clinical readiness or family benefit.

## 12. Material policy reconciliation and remaining gates

1. The December 4 owner amendment allows the owner to be the sole human reviewer and permits exact passing source merge under standing authority. It does not fabricate owner review or waive applicable verification.
2. The later December 4 ISS-EBEAS amendment requires HoundDog and Cursor Bugbot (or a concrete owner-approved reviewed equivalent), superseding earlier provider-independent wording to the extent stated. The December 7 build ledger explicitly treats missing Bugbot/equivalent as a source-merge gate. An internal agent review must not silently be relabeled as that equivalent. Source preparation and candidate push/checks can proceed.
3. The same policy defines three independently seeded batches of 100 trials for each applicable critical discipline suite in both live and simulated environments. Actual live trials await authorized setup and bounded test accounts. Synthetic executions cannot close that row. Do not run paid AI/provider workloads merely to populate counts.
4. Actual first-time user acceptance requires at least three unassisted people per primary persona; browser automation cannot substitute. Prepare the protocol now and leave observations empty until performed.
5. Current source prevents production identity use without live Clerk configuration and rejects retired Neon database hosts. Do not bypass these guards to make the new feature appear usable. Build useful public orientation and explicit unconfigured states.
6. Existing upload policy is allowlisted beta until malware/document lifecycle acceptance. A Drive import does not evade that data-custody boundary.
7. Local generic doctrine examples assume a different workspace stack. Apply their contract/reuse/safety intent using the actual Next app, not an unneeded new stack.
8. Doctrine OPEN-ITEMS lists constitutional label-count and BIA-name discrepancies. Neither changes the feature authority or acceptance contract; no need to block this build or invent a resolution.

## 13. Handoff

The audit supports implementation in the existing product. Root owns shared navigation, integration, tests/receipt reconciliation and the final user brief. The contribution lane owns contribution/Drive-specific code within agreed paths. The coverage lane owns CMS/state/comparison contracts within agreed paths. A verifier reviews exact final source and the actual failing/positive cases. Terry retains contribution policy, real delegation, infrastructure/secrets and consequential release authority. Actual partner responsibilities become assigned only when accepted.

Closure is an evidence ladder: implemented source → tested contract/native journey → reviewed candidate → authorized source merge → exact deployment → actual credentialed exchange → actual participant/partner acceptance → measured outcomes and sustainment. The key-last sequence is practical if each rung remains visible and the final presentation tells that complete, honest story.

## 14. Primary accessibility and user-involvement sources checked

The following official W3C pages were retrieved during the December 7, 2026 Central-time review (December 8 UTC). They guide implementation and evaluation; this audit makes no WCAG conformance claim. The W3C Understanding documents explain the normative criteria and are informative, not separate requirements.

| Primary source | Verified design implication | Appropriate verification and limit |
| --- | --- | --- |
| W3C. *Web Content Accessibility Guidelines (WCAG) 2.2*. Latest published Recommendation retrieved: 12 December 2024. https://www.w3.org/TR/WCAG22/ | Use WCAG 2.2 as the stated target. Criterion 2.4.11 (AA) requires focused controls not be entirely hidden by author-created content. | Exercise actual keyboard paths and inspect fixed headers/overlays. This does not establish full conformance or the stronger AAA requirement. |
| W3C WAI. *Understanding SC 2.5.8: Target Size (Minimum)*. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | AA target size is at least 24 by 24 CSS pixels, subject to defined exceptions including adequate spacing. The repository's 44-pixel preference is an internal usability target. | Check primary buttons and dense controls at phone width; document exceptions. Do not misstate 44 pixels as the AA minimum. |
| W3C WAI. *Understanding SC 4.1.3: Status Messages*. https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html | Save, loading, success, and error status should be exposed through appropriate roles/properties without requiring a focus jump. | Inspect live regions and use actual assistive technology in later human evaluation. A DOM assertion alone cannot prove screen-reader experience. |
| W3C WAI. *Understanding SC 3.3.1: Error Identification*. https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html | Automatically detected input errors identify the field and explain the error in text. | Submit invalid inputs, inspect text/association, and verify a recoverable form with retained valid values. |
| W3C WAI. *Involving Users in Evaluating Web Accessibility*. https://www.w3.org/WAI/test-evaluate/involving-users/ | Evaluation with actual disabled and older users reveals usability issues beyond standards checking; user involvement and conformance evaluation complement each other. | Record actual participants, methods, task observations, assistance, and limits. No generated personas or automation count as participants. |
| W3C WAI. *Involving Users in Web Projects for Better, Easier Accessibility*. https://www.w3.org/WAI/planning/involving-users/ | Involve people with disabilities early and throughout design and development, including a range of users. | Ask for feedback on priorities, language, task flow, and adaptations; retain contrary and excluded-user evidence. |

The minimum of three actual unassisted first-time testers per primary persona comes from the repository's UCD supplement, not these W3C sources. The sample is an internal acceptance floor, not proof that all user groups or rare barriers have been covered. Persona descriptions, route labels, family priorities, and assumed reviewer workloads remain design hypotheses until actual observations support or change them.

## Prior implementation-review checkpoint — December 8, 2026 UTC

These observations preserve the earlier December 8 UTC / December 7 America/Chicago implementation checkpoint. They describe that candidate working tree, not a deployed system. Later source additions in section 15 supersede the binary-document and helper limitations recorded here; the old findings and failed test observations are retained. Final source hashes and executed tests belong in the applicable acceptance receipt.

| Review finding | Corrective action observed or assigned | Verification status at this checkpoint |
| --- | --- | --- |
| First-time families originally encountered generic organization creation or joining | Root added an explicit private planning-space creation path using the existing organization service and requested coverage view | Real React/PGlite fixture reached successful creation with one account and no invite; broader browser run still pending |
| Technical administrators could otherwise be confused with contribution owners | New operator-provisioned contribution root is distinct from administrator membership; scope, use, expiry and revocation govern delegation | Desktop native journey denied administrator approval and root writes while allowing the separately seeded synthetic root's exact review/approval/distribution |
| Missing JSON scalar values could bypass SQL IF predicates through NULL semantics | Contribution guards changed to fail closed; coverage SQL rejects nested null values | Source inspected; full boundary regression owned by feature implementers |
| Captured binary Drive exports could evade the established file custody boundary | Binary captures remain private and unscanned; source/service/SQL prevent shared submission and distribution; UI removes binary download and offers link-plus-reviewed-text alternative | Source correction inspected; no real Drive/scanner acceptance claimed |
| Private coverage fields and milestones created a long phone form | Coverage owner changed household pathways and each progress step to native disclosures; primary save moved near the start | Source inspected; actual browser and first-time human observation still needed |
| Public priorities were lost when moving to the private checklist | Root requested explicit bounded, validated single-use handoff, with review/accept/discard and no CMS inputs or automatic save | Implementation and end-to-end verification pending at this checkpoint |
| Automatic review labels could imply independent confirmation | Checklist/export copy identifies account-holder reports and reviewed sources; planned helper role is not accepted responsibility | Source inspected; browser validation/recovery/export tests prepared |
| Source migration and production setup could drift | Root added connected table/column privilege checks and fingerprints for policies, functions, constraints, triggers and ACLs; historical migration prefixes retained | Combined 003+008+009+011+012 migration smoke succeeded in PGlite; root reports focused migration/gate tests, which are separate evidence |
| Concurrent acceptance runs caused ambiguous environmental failure | First desktop native run completed governance flow and fresh family creation, then Chromium renderer crashed while full regression/build used shared memory | No JavaScript/server exception recorded; failure preserved, no pass claimed; serialize further browser runs and reduce active pages |

The private coverage hash is generated by the trusted application service over normalized content. It is a content identifier, not a digital signature, official notice or proof against a privileged database operator. The candidate checks distinguish immutable application-role history from the stronger, unclaimed property of independently verified cryptographic provenance.


## 15. Implemented journeys and explicit design decisions

The public homepage now presents three coherent starting points: family coverage support, contribution/review, and illustrated whole-life journeys. Existing audience paths, research, record, planning, coordination and service links remain available. A shared public navigation and connection center help a person return to the same work without reconstructing the platform’s internal structure.

| Journey | Implemented mechanism | What it does not establish |
| --- | --- | --- |
| Family begins without an account | Public state/year route, personal priorities, household pathway preparation, official assistance and comparison questions | Eligibility, insurer acceptance, appointments or family benefit |
| Family requests live information | Bounded server-side CMS adapter; exact county; source year; explicit transfer choice; estimates with missing values retained | A key alone is not a verified connection; no automatic purchase or enrollment |
| Family continues privately | Explicit short-lived preparation handoff; review before use; private workspace creation; owner-only checklist, version history, export/import and conflict recovery | The platform does not store applicant identities, income, medications or CMS quotes in the checklist |
| Family follows up with a helper | Explicit contact choice, local conversation brief, actual-contact report, dated reply source, capacity and next step, overdue follow-up and stop state | The account holder’s record does not authenticate a helper, establish recipient acceptance, send a referral or reserve an appointment |
| Contributor prepares work | Evidence/tool/service lanes; private drafts; declared purpose, rights, limitations and intended use; optional Drive capture | A submission is not approval, a source hash is not a scientific quality judgment |
| Contributor shares a complete document | Existing private original archive, bounded complete bytes, privileged scan worker, immutable exact-file receipts and authorized attachment download | A synthetic protocol test is not a real scanner result; a clean malware result is not scientific, rights, accessibility or content approval |
| Reviewer examines an exact copy | Immutable submission snapshot; attributed recommendation, dissent, conflict disclosure and requested changes | Review advice does not grant release authority |
| Terry/delegate decides | Verified root identity; scoped, expiring grants; exact-use approval with conditions, maintainer and review date | Technical administration and editing access do not confer authority |
| Approved material is distributed internally | Separate release record; current authority/source checks; maintenance, problem report, appeal, withdrawal and suspension | No public publication, repository merge, executable installation or external message occurs |
| Operator connects providers | Safe readiness states, documented secret names, explicit database plan/apply/verify process and no automatic authority bootstrap | Configuration presence is separate from observed credentialed acceptance |

### Authority and evidence boundaries

The permission model has two distinct origins. Platform sign-in establishes who is acting. A separately verified, organization-specific owner record establishes who may authorize contribution decisions. A workspace administrator cannot manufacture that record. Terry can grant bounded approve, release or suspend permission for a contribution lane and named use. Expiry, revocation, inactive membership and current database time are checked at the consequential transition.

A contributor’s working draft is private. Submission preserves the exact payload and content identifier. Subsequent editing makes a new draft version; earlier review and approval do not silently attach to it. Review, approval and distribution have separate durable records. Later changes, lost Drive access, an overdue source check, withdrawn authority or a departed maintainer can make an earlier release unavailable while preserving its historical record.

The Drive implementation is a deliberate first connection design for Terry’s shared organization intake folder. Its material must be authorized for the organization’s contributing members: a contributor who knows a file ID can request its capture, and the adapter does not check that person’s own Google ACL. Personal or confidential per-user/file authorization is a separate unimplemented workflow, not a capability unlocked merely by adding a key. The read-only Google scope is broader than one folder at the provider level; a dedicated service account with access only to that folder, plus organization/direct-parent checks, narrows practical access. There is no domain-wide delegation, user impersonation, folder listing, sharing change or background synchronization. A Google Docs plain-text export is labeled as a representation that omits layout, figures, comments and revision history. Text representations are bounded at 256 KiB; complete supported binary representations are bounded at 20 MiB and the provider’s own export limit. Sheets export XLSX and Slides export PDF under the implemented representation contract.

Complete-document custody reuses the existing author-private archive, preserving its separate 100 MiB upload ceiling. The smaller 20 MiB shared-review path accepts ordinary PDF, DOCX, XLSX, PPTX, TXT, Markdown, CSV and JSON files. Drive provenance is retained with the original reservation, so changing a draft cannot erase a captured file’s origin. A nonlogin scanner role claims queued work, verifies every stored byte and appends an expiring receipt; the application cannot grant itself a clean result. Current clean status is checked for submission, approval, release and download. The download also rechecks current authorization and, for Drive originals, current intake-service permission/version/hash. A subsequent rejection, expiry or changed source withholds the shared document while preserving history. No real ClamAV daemon, accepted configuration, scanner credential, worker schedule or production archive was provisioned by this source work. The [complete-document operating guide](../operations/panorama-document-intake.md) defines the operator’s exact setup, adverse cases and maintenance obligations.

### Family decision support

The family chooses its priorities. Available plan previews present premiums, deductibles, out-of-pocket limits and official plan documents without treating missing data as zero or generating an unexplained best-plan ranking. Different family members can need different pathways. The 2027 state map is explicit; another year uses official lookup rather than assuming the same exchange arrangement.

Optional income-based estimates require a sufficiently described household and explicit permission for an ephemeral provider request. When the supported household description is incomplete, the platform keeps the official-assister route and does not invent a subsidy. Premium-plus-out-of-pocket-maximum arithmetic is not described as an expected annual cost. Exact provider/drug coverage, appointments, covered services and insurer activation require direct confirmation; the adapter does not pretend that a directory link or selected plan resolves them.

Only generic preparation choices and milestone metadata enter the private checklist. The helper extension adds fixed choices and dates, without names, contact details, application numbers, private notices or free-text notes. Existing v1 checklists and their saved hashes remain unchanged; an explicit helper edit creates the versioned v2 extension using the same private records and history.

The family first chooses whether to contact a helper and what to share. Its local conversation brief contains state/year, selected priorities and useful questions; it excludes saved progress, household pathways and reply details. Preparing, saving or exporting never sends it. An actual-contact date remains separate from a dated reply and the reply source the household reviewed. A waiting list leaves help unavailable and household follow-up active; no capacity or a declined request routes to another helper or the official service. A helper can be selected for the next step only after the family records that the helper said they could help. The screen still identifies this as the account holder’s report, with no authenticated recipient acceptance or verified capacity. An overdue follow-up calls for reconfirmation; stopping retains the earlier record and does not notify the helper or cancel an appointment. Choice dates and overdue display follow the browser’s calendar day. Existing organization task/federation facilities remain available for a separately agreed partner workflow; this build creates no partnership or automatic dispatch.

## 16. Resourcing, ownership and sustainment

| Responsibility | Accountable role | Required means | Closure or adaptation trigger |
| --- | --- | --- | --- |
| Product purpose and contribution policy | Terry or explicitly appointed owner | Named decision scope and maintained authority record | Scope change, owner absence or disputed decision |
| Review and release | Terry and actual scoped delegates | Review time, relevant expertise, conditions and maintained conflict disclosures | Overdue review, changed source, unresolved appeal or maintainer departure |
| Family navigation | Qualified participating assister/partner when appointed | Accepted workload, current program knowledge, language and access support | No accepted recipient, capacity shortage, inaccurate route or family misunderstanding |
| Platform operation | Appointed technical operator | Approved identity/database, protected secrets, tested backups, logs and recovery | Failed readback, isolation failure, stale schema or credential rotation |
| Evidence evaluation | Appointed evaluation lead | Baseline protocol, accessible recruitment, data definitions and consent | Unexplained inequity, missing comparison data or shifted burden |
| Presentation and public claims | Terry and evidence steward | Versioned deck, source register and current acceptance receipt | Source, code, operational state or audience understanding changes |

No salary, cloud spend, staffing commitment or service-level promise is invented. Before a pilot, record the real staff hours, host/storage costs, assister capacity and maintenance budget separately. A donated tool still requires review, training, support and succession. No paid model calls are necessary for the two new workflows.

### Across time

For the previous ten years, the audit question is what earlier programs, tools and relationships should be preserved: existing referrals, trusted helpers, community knowledge and working clinical systems. This build complements those assets. Today, the priority is truthful status, useful preparation and controlled decisions. The day after a successful pilot, responsibility shifts toward recurring reviews, family follow-through, source refresh, support and recovery. Over the next ten years, the platform must tolerate changed exchange rules, provider APIs, hosting, staff and user expectations. Exportable records, versioned contracts, explicit ownership and replaceable provider adapters preserve options; they do not make maintenance disappear.

Re-map when a state changes its exchange arrangement, CMS changes a schema, a new coverage year begins, an authority expires, an organization exits, a source changes, a serious usability barrier appears, or resources no longer match the promised service. Pause the affected capability, retain evidence, assign correction and verify the replacement before resuming it.

## 17. First-time participant protocol prepared for the pilot

This is a protocol, not a record of completed user research. Recruit at least three actual unassisted first-time participants for each primary persona under the repository’s acceptance rule: family/user, contributor, reviewer/decision owner and operator. Include people who use assistive technology or need a different access/language route, and do not infer representativeness from this minimum. Avoid using real sensitive household information during initial tasks.

The [participant and operating acceptance packet](../operations/panorama-participant-acceptance.md) extends this protocol with consent language, first-time task cards, teach-back, capacity and handover checks, a competent-existing-practice comparator, metric definitions and the corrective/retest loop. Its [session template](../operations/panorama-participant-session-template.json) and [observation sheet](../operations/panorama-participant-observations.csv) are blank. A real receiving helper must separately acknowledge or decline its proposed scope and capacity in the permitted operating record; the household’s checklist report cannot substitute for that evidence. No participant, operator or partner has been assigned, recruited or tested by preparing these materials.

1. Ask the family to begin from the homepage, identify the appropriate official route, retain its priorities, explain an estimate versus an official decision, and return to a saved next step. Observe where assistance is needed without coaching.
2. Ask a contributor to submit a sanitized item, identify the exact copy under review, recover from a requested change and explain who can approve it.
3. Ask a reviewer and decision owner to separate recommendation, approval and release; revoke a delegate; identify the current maintainer; and handle a challenged or stale item.
4. Ask the operator to identify an unconfigured provider, complete a controlled connection test, recover from denied access and demonstrate private-data isolation and restoration.
5. Record first route, completion, error recovery, assistance, teach-back, burden, accessibility barrier and the participant’s own account. Preserve abandonment and negative evidence. Do not present automation duration as family time saved.
6. Assign each consequential barrier an owner, corrective action and retest. Release only the bounded pathway supported by evidence; maintain telephone/in-person alternatives through actual partners.

For outcome evaluation, predefine the relevant cohort, baseline, comparison, service resources, follow-up window, missingness and subgroup analysis. Compare the platform increment under similar resources; separately evaluate added navigation or service capacity. Coverage activation, actual access to care, administrative burden and household experience are distinct outcomes. Causal health or cost claims require an appropriate design and adequate data.

## 18. Primary provider references

- Centers for Medicare & Medicaid Services. (n.d.). *Marketplace API*. https://developer.cms.gov/marketplace-api
- Centers for Medicare & Medicaid Services. (n.d.). *Marketplace API specification*. https://developer.cms.gov/marketplace-api/api-spec
- Centers for Medicare & Medicaid Services. (2026). *States by Marketplace Type for Plan Year 2027*. https://www.cms.gov/marketplace/in-person-assisters/training-webinars/training/marketplaces-map
- HealthCare.gov. (n.d.). *Marketplace in your state*. https://www.healthcare.gov/marketplace-in-your-state/
- HealthCare.gov. (n.d.). *Find local help*. https://www.healthcare.gov/find-assistance/
- HealthCare.gov. (n.d.). *Comparing plans’ total costs*. https://www.healthcare.gov/choose-a-plan/comparing-plans/
- Google. (n.d.). *Using OAuth 2.0 for Server to Server Applications*. https://developers.google.com/identity/protocols/oauth2/service-account
- Google. (n.d.). *Download and export files*. https://developers.google.com/workspace/drive/api/guides/manage-downloads

Provider documentation and source contracts were checked during this implementation. Web documentation may change; the connection acceptance packet requires a fresh check at activation. Technical documentation is primary evidence of the interface contract, not evidence of family benefit.
