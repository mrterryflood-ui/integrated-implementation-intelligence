# Panorama connected workstreams — implementation and verification record

**Recorded:** December 7, 2026, America/Chicago. Machine receipts use UTC and include December 8 timestamps.

**Decision:** the source implementation is ready for a concrete review and configuration rehearsal. Source merge, deployment, live integration, actual participant acceptance and measured benefit are separate, open decisions. This record is not an ISS-EBEAS release certificate or a claim of a live service.

## 1. Authority and exact scope

Terry requested thorough implementation of governed contributions and family coverage navigation, a shared homepage and coherent user experience, a full MAP–GAP, and then revised presentations showing the counterfactual. Terry will obtain and enter provider credentials at the end. The work extends the existing Panorama application rather than creating a parallel platform.

- Repository: `mrterryflood-ui/integrated-implementation-intelligence`.
- Base: `6437983595cbcd5ce6ed03877ffabeda0d8fb005`.
- Candidate branch: `feat/governed-collaboration-coverage-20261208`.
- Application: `apps/dis-platform`.
- Source identity: the committed file hashes in [verification-manifest.json](connected-workstreams-2026-12-07/verification-manifest.json) identify the inspected implementation independently of this record's own eventual commit hash. The published PR supplies the final commit identity.
- Full design and 27-item register: [architecture and MAP–GAP](../architecture/panorama-connected-workstreams.md).
- Configuration, authority provisioning and connected acceptance: [activation runbook](../operations/panorama-connections-activation.md).

No production database migration, provider activation, real enrollment, external correspondence, paid inference, repository-visibility change or deployment was performed. No actual family, contributor or partner supplied data for these checks. Synthetic identities do not establish production Clerk acceptance or human usability.

## 2. What is implemented

### Governed collaboration

The candidate provides contribution lanes for evidence, tools and services, author-private drafts, explicit sharing of an exact saved version, attributed reviewer recommendations and dissent, requested corrections, owner/scoped-delegate decisions, separate controlled internal release, maintenance review, feedback, suspension and immutable history. Technical administration alone confers no approval authority. Current scope, expiry, revocation, membership and content version are checked at protected transitions. A new version does not inherit approval of an earlier version.

Google Drive capture uses a dedicated read-only service account bound to one organization and direct children of one intake folder. It obtains a short-lived token per capture and retains the complete supported representation, source metadata and digest within the size bound. Source rechecks and stale-check handling are implemented; continuous background monitoring is not claimed. Unscanned binary captures cannot be shared, distributed or downloaded through the contribution UI. Link-plus-review-text remains an available route.

**Shared-intake boundary:** the adapter verifies organization contribution access and the service account's configured folder access. It does not verify the requesting person's individual Google ACL. Every contributing member must be authorized to use the material placed in that shared intake folder. Connecting personal or differently restricted files requires a separate per-user/per-file authorization feature, not merely credentials. The public orientation, connection center, implementation report and activation runbook state this boundary.

### Family coverage preparation and continuation

The public navigator has source-bound 2027 routing for all states and DC, priorities and household pathway preparation, official assistance routes, an optional server-side CMS plan-preview adapter and a private continuation. Other coverage years go to the official selector rather than inheriting an unsupported route. Connecticut goes to Access Health CT for 2027 and does not receive a federal Marketplace preview.

The adapter distinguishes unconfigured, unavailable, malformed, valid-empty and usable results. It preserves premium, deductible, out-of-pocket and credit dimensions without treating missing information as zero or inventing a best plan. The narrow optional financial scenario requires its stated assumptions, including represented tax-household members and a premium-tax-credit eligibility assumption. January 1 of the selected year is the effective-date and age basis. Mixed, uncertain and midyear situations are directed to official assistance. The adapter's contract is tested with synthetic provider responses; no live CMS response is claimed.

The owner-private checklist records route, assistance, application, decision, selection, activation and actual-access milestones. Progress distinguishes an account holder's report from a recorded confirmation. A planned helper role is not an assigned, contacted or consenting recipient. The platform does not submit an application, decide eligibility, enroll a person, verify an appointment or guarantee provider/drug coverage.

Public preparation moves only after an explicit action into a short-lived, same-tab handoff. Private entry offers review, acceptance or discard before saving. The handoff contains generic state/year/priorities/pathways, never preview income, age, tobacco, names, diagnoses, medications or quote/application payload. Expiry, blocked storage, import/export, unsaved edits, retry, conflicting versions and restart recovery are handled. A family can create its own private planning space without obtaining an institutional workspace first.

### Shared experience and presentation

The homepage now connects family coverage, contribution and story paths while retaining eight existing audience routes. Public navigation, private return paths, workspace identity, unsaved-work warnings and honest connection states join the workstreams. Technical references are secondary to person and task names. Four explicitly fictional scenarios compare competent existing coordination with the implemented mechanisms and the evidence still needed.

The existing 25-slide stakeholder and 45-slide master decks retain their roles and total of 70 slides. Twenty-six slides were revised to show the connected architecture, household counterfactuals, contribution authority, actual synthetic-rehearsal screenshots, measurement and activation steps. Research charts retain their existing source workbooks and clinical claim boundaries. The updated presenter guide and full MAP–GAP report are separate review artifacts; a slide is not acceptance evidence for a live service.

## 3. Executed verification

The following are separate evidence scopes. Focused tests and seeded trials are contained within or overlap the full suite; their counts must not be added to produce a larger application total.

| Instrument | Observed result | Scope and practical limit |
| --- | --- | --- |
| Full application test files | **1,451 passed; 0 failed, cancelled or skipped** | Actual current application test files, serial Node test runner with the same `tsx` import; synthetic/provider fixtures and local SQL, not live providers |
| Final production Next build | **Passed** | Compilation, TypeScript and page generation on the final application source, in public-only identity mode |
| Governed-contribution focused tests | **27 passed** | Service, SQL/RLS, current authority, Drive transport and negative paths; subset of broader application coverage |
| Coverage focused tests | **23 passed** | Official routing, provider normalization, privacy/persistence, handoff and error paths; subset of broader application coverage |
| Seeded synthetic authority campaign | **3 × 100 trials passed** | Defined unauthorized-transition cases against actual local SQL under restricted role; no live reliability claim |
| Seeded coverage contract campaign | **3 × 100 trials passed** | Defined routing, excluded-input and malformed-provider cases; no live reliability claim |
| Connected native browser rehearsal | **49 desktop + 49 phone checks passed** | Actual React terminal/components, real services and persistent PGlite SQL/RLS with synthetic identity and fixture transport; restart verified |
| Connected public candidate traversal | **10 desktop + 10 phone checks passed** | Actual built Next application; official routing, shared navigation, keyboard entry, stories and private identity boundary |
| Existing audience-home regression | **Passed on desktop and phone** | All eight prior audience routes retained |
| Existing public-site regression | **Passed on Chromium mobile and iPhone WebKit** | Each exercised all nine existing focus journeys, preview/export/tabs/reset and authentication denials; zero page, loader, DOM or fatal errors |
| Shared assurance regression | **378 passed; 1 explicitly skipped** | The skipped check requires an installed actual `cosign` binary and was not executed; not a signing or product-certification pass |
| Engineering receipt validator tests | **26 passed** | Validator consistency and negative controls; not an authenticity oracle or an independently signed release |
| Governing mirror integrity and whitespace | **Passed** | Recorded mirror bytes and source formatting; no global adoption claim |

The native and final public receipts recorded zero unexpected external requests, unexpected fixture endpoints or server errors. Neither contacted live Google, CMS, insurers or actual people. Browser checks cover selected interaction and keyboard behavior; they do not certify full accessibility conformance.

### Source binding and retained attempts

The final full-suite, build and connected browser run used local source commit `18de839aa727448e0bacb5f7550d811228bd4b6d`. The native and public receipts each fingerprint 27 consumed source inputs, all of which match the final implementation. No source changed during either accepted browser run. Native acceptance was recorded at `2026-12-08T02:41:14.328Z`; public acceptance at `2026-12-08T02:41:34.464Z`. Earlier receipts and attempts were archived before replacement. The evaluation entry hook correctly reported `DIS_EVAL_INACTIVE` because no provider-evaluation authorization was present; a successful build is not a completed provider evaluation. The eventual published commit also contains these later documentation/evidence updates; the manifest independently binds all 50 implementation files.

Earlier failures remain part of the record:

- The ordinary local `tsx` CLI wrapper could not create its Unix IPC listener (`EPERM`). The same evaluation entry and test files were executed through `node --import tsx`; the checks themselves were not removed.
- A concurrent full test/build attempt exhausted the shared local process environment. The unchanged full suite passed serially; the failed attempt is not relabeled as successful.
- Turbopack rejected a dependency symlink outside the candidate root. The identical locked dependencies were materialized inside the app without package or lock changes; the later production build passed.
- The first shared-assurance invocation lacked locked AJV dependencies. An offline lockfile install restored them, and the unchanged suite produced the result above.
- The initial iPhone WebKit launch lacked a WOFF runtime library. An already-local Debian package supplied the exact libraries to that process only; no host installation, network download, app-source change or assertion removal was used. Both failed launches and the successful final run are retained, with runtime provenance.
- Independent review identified and corrected first-time private-space entry, selected-view continuity, unsaved-work warnings, names-first governance controls, explicit public-to-private preparation review, the visible keyboard skip link and the shared Drive intake authorization explanation.

Durable evidence summaries, copied machine receipts and selected full logs are under [connected-workstreams-2026-12-07](connected-workstreams-2026-12-07/). The manifest records content hashes and the scope of each observation. Local screenshots contain synthetic identities and are used in the presentation with that label.

## 4. Gaps closed in source, and what remains open

The 27-row MAP–GAP is retained in the architecture document. A software mechanism and its real-world effectiveness are separate closure criteria.

| Work package | Source state | Remaining closure evidence and owner |
| --- | --- | --- |
| Discovery, intake, exact versions and accountable decisions (G01–G02, G04–G08, G10–G11, G20, G22) | Implemented and locally exercised | Terry appoints actual reviewers/delegates/maintainers; real contributors demonstrate comprehension and sustainable workload |
| Drive intake (G03) | Bounded adapter and failure handling implemented | Terry/operator configure a correctly authorized shared folder and service identity; observe actual capture, source changes, permission removal and denial paths |
| Privacy and persistence (G09, G19, G25) | Typed private data, restricted SQL, additive migrations, history and recovery tested | Operator verifies existing identity and approved database continuity, explicit migration plan/apply/verify and actual account isolation in the intended environment |
| Coverage routing, estimates and progress (G12–G17) | Public routes, adapter contract, minimum-data continuation and honest progress states implemented | Terry configures CMS access; verify actual supported-year/county/plan responses and official-provider assumptions; confirm actual coverage/access only through the appropriate real process |
| Receiving help (G18, G24) | Preparation, generic planned role and existing team accountability are available | Terry/appointed operations lead establish willing recipients, capacity, consent and actual acceptance; the current family checklist does not dispatch referrals |
| Producer/consumer and authority proof (G21) | Contract fixtures, actual source/SQL/browser checks passed | Required bounded live tests and exact-revision independent tool reviews remain separate |
| Accessibility and user experience (G23) | Semantic/responsive flows and selected browser checks implemented | Consent-based observation of at least three unassisted first-time people per primary persona, including access needs; repair and repeat affected tasks |
| Counterfactual and completeness (G26–G27) | Revised slides, report, reproducible candidate and explicit evidence boundaries prepared | Actual comparison with competent current practice, partner/resource assessment, measured outcomes and ongoing maintenance observation |

## 5. Remaining gates before promotion

1. **Required source review.** The controlling December 4 amendment in `docs/engineering/ISS-EBEAS-1.1.md` requires executed HoundDog privacy/dataflow scanning and Cursor Bugbot PR review, or a concrete reviewed equivalent approved by the owner. Neither named review was executed in this session, and no equivalent was approved. Independent implementation agents and green local tests do not silently substitute for this gate. Publication and CI can proceed; source merge remains on hold pending this evidence.
2. **Credentials and existing foundation.** Terry enters the CMS key and the dedicated Drive organization/folder/service-account settings through the deployment's protected configuration. Existing Clerk, approved PostgreSQL connectivity, application origin and verified owner identity also need acceptance; an API key cannot repair a missing database or confer approval authority.
3. **Explicit data/authority activation.** An authorized operator reviews and applies the additive schema through the existing plan/apply/verify process, establishes the owner root with verified identity evidence, and tests readback and denials. No such production mutation has occurred.
4. **Connected acceptance.** Run the runbook's bounded synthetic live checks for Google/CMS, retry/revocation/rate-limit/response-contract behavior, deployment identity and approved data continuity. The governing standard's applicable live and simulated campaigns remain an acceptance obligation; fixture counts do not satisfy missing live runs.
5. **Actual experience and operating capacity.** Observe actual first-time families, contributors, reviewers and delegates; verify teach-back, task completion, recovery and accessibility. Record consent and failures. Name the person who can accept each real service responsibility, and verify capacity/resources.
6. **Benefit and sustainment.** Measure coordination burden, unresolved needs, accepted/completed handoffs and actual access with defined denominators and comparable resources. No causal health, eligibility, savings or service-capacity benefit has been measured by this build.

## 6. Configuration handoff, rollback and stewardship

New provider setting names are `CMS_MARKETPLACE_API_KEY`, `DIS_GOOGLE_DRIVE_ORGANIZATION_ID`, `DIS_GOOGLE_DRIVE_FOLDER_ID`, `DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL` and `DIS_GOOGLE_DRIVE_PRIVATE_KEY`. Secret credential values are intentionally absent from source and user-facing exports. The runbook explains exact boundaries, setup order and acceptance receipts; do not place secrets in the deck or a contribution.

Before release, the rollback is a reviewed source revert; no live schema or data needs reversal because none was changed here. After a later authorized migration, use the operator's verified backup and forward-repair plan; do not drop new tables as an automatic rollback or erase audit history. Keep configuration rollback, authority revocation, release suspension and source rollback distinct.

Root integrator owns the candidate, evidence and CI reconciliation. Terry retains mission/release authority and names actual delegates, operational maintainers and participants. The future operator owns live identity/database/configuration acceptance. Domain reviewers own plan/source applicability and approved scientific uses. Renew the evidence when source, provider contracts, permissions, plan year, partner capacity or participant experience changes.
