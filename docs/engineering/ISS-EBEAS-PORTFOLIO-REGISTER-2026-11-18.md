# ISS-EBEAS v1.1 — ENTIRE GitHub portfolio coverage and implementation register

**Owner directive:** 2026-11-18. **Register type:** software repository coverage and evidence gap ledger (not an attestation or release certificate). **Applies to all existing and future owned software**, including PWAs, mobile, desktop, DDIL, API services, research engines, data pipelines, product backends, repositories holding preserved source, and any additional GitHub owner or organization installed later.

## Relationship to authority
This document expands the prior five-product *adoption baseline* to the entire accessible GitHub inventory. It **supplements** and **never replaces** DIS/MAP–GAP, IRON-ENG-001, ISS Experience, C1–C9, tenant/security/clinical/source/recovery contracts, or repository-specific stronger controls. Read:
- [Canonical ISS-EBEAS v1.1](ISS-EBEAS-1.1.md)
- [41-item acceptance and release evidence checklist](ISS-EBEAS-RELEASE-CHECKLIST.md)
- [IRON-ENG-001](IRON-ENG-001.md)
- [Existing adoption record](ISS-EBEAS-ADOPTION-2026-11-18.md)
- Google Drive enterprise reference: https://docs.google.com/document/d/1DRA_Up_PCOwkMY5rQpiD-AtbUna9_QOUzS0vL8q7RZY/edit
- Google Drive release checklist: https://docs.google.com/document/d/1_QaHKJ2-ofVP1q2g5PVFBf5dBzN2n7WR9rQmYoBNh8Y/edit

No outside agent automatically inherits repository policy. Each agent must read/acknowledge this reference and provide task-specific exact-revision evidence. Connecting a GitHub account, creating an instruction file, or posting an issue is not proof of the agent's compliance.

## Inventory method and boundaries
The owner-directed connected GitHub installation enumerated **57 repositories** on 2026-11-18. Root directory reads identified **4 empty repositories**, **10 explicit source-preservation repositories**, **1 documentation-only repository** and **1 research/data pipeline repository**; the remaining **41** contain application, service, library or governance source (including one expressly retired repository, Grants2). These are *repository-source categories*, not independent production systems, deployments, commercial products or claims that the entire source has been examined. Empty repositories have no build gate to execute. Preservation sources remain intact; when activated, adoption applies before release. Future repositories are automatically in scope but need inventory and actual configuration.

**Resolved by owner on November 18, 2026:** `mrterryflood-ui/GrantPath-Pro-PWA-Transfer` is the **sole authoritative GrantPath Pro/Funding Path Pro application repository**. `ISS-LLC22/Grants2` is **RETIRED — HISTORICAL SOURCE ONLY**. Its earlier conflicting October 25 repository claims are expressly superseded and must not be used for new product development, builds, CI promotion, hosting, data updates or customer-facing work. Preserve historical code/data and verify that any external auto-builds or hosting hooks have been disabled before marking operational retirement complete; this authority record does not claim those runtime steps have occurred.


## Retirement operational inventory — owner correction, November 18, 2026

**Ownership decision is resolved:** The PWA repository alone is authoritative, and Grants2 is retired. **Infrastructure retirement is a separate, not-yet-verified control task.** Connected-provider inspection found the following legacy Grants2-linked resources; none is an instruction to publish from the retired source:

- Vercel `grantpathpro-canonical` project `prj_mWInTyREErH8bGcWqhkcToauwtsV` was returned for the `ISS-LLC22/Grants2` source filter. Project was reported not live; its latest production-target deployment `dpl_GWrezoBzrkXedFhi3w25aupC7pG8` was canceled. Git integration removal and permanent trigger disablement were not verified.
- Railway `grantpathpro` production environment `010aa34e-b6f0-47f4-984d-993cbbd7d7df` contains service `grantpathpro-canonical` (`14fe1b39-c42f-495b-8004-bbc638d40715`) still configured to source `ISS-LLC22/Grants2` / `main`; latest deployment `b5eb0cd6-7ed8-4542-8e0a-8b16c5530a7b` reported **FAILED**. This is a configured old service, not proof of a healthy active production app.
- Railway `grantpathpro-canonical-staging` environment `adfff327-6f2b-4cf4-a0ab-6f18fd77bcad` contains a `Grants2`-sourced `grantpathpro-api-staging` service (`8a0f473f-6e2d-447e-92ae-4ceee68f802f`) whose October 29 deployment succeeded, plus a distinct PostgreSQL service with mounted `postgres-volume` (`626c10f6-318b-4402-bedd-a507cd51bb3c`). Do not delete, empty, move or repurpose this volume without independently verifying records and retention/rollback needs.
- Grants2 has `iron-rules-ci.yml` (push/PR checks), `verify-production.yml` (automatic post-main workflow trigger), and a manually dispatched `audit-r3-live.yml`. GitHub workflow changes and external Git/Railway/Vercel providers must be independently checked before closing retirement or merging anything that could cause an unwanted old-source redeployment.
- Vercel `grantpathpro` project `prj_HOMKMEp9zBoDqvLlMcicFwBDF1MN` shows `fundingpathpro.net` among its configured domains. Do not confuse a project/domain association or latest READY deployment with full current application or tenant acceptance; verify separately against the PWA reviewed source and actual served revision.

**Closure gate:** (1) confirm old-service users/dependents and backups, (2) disable retired repository auto-production deploy and old-source triggers in Vercel/Railway/GitHub/Replit as applicable without deleting retained data, (3) independently verify no active app uses Grants2 as canonical source, (4) preserve technical evidence and rollback; only then label `RETIRED_OPERATIONALLY_VERIFIED`. Current state: `RETIRED_BY_OWNER; LEGACY_PUBLISHER_DISCONNECTION_NOT_VERIFIED`. Canonical PWA release remains separate.

## Readiness meanings
- **SOURCE_PRESENT:** Code/tree found. ISS-EBEAS adoption, signed provenance, branch protection, real E2E, store acceptance, and deployment NOT VERIFIED without receipts.
- **DATA_PIPELINE:** Apply Track B integrity/security/source policy to dataset and jobs, Track A to its actual consumers; no fictitious user interface required.
- **DOCUMENTATION_NO_RUNTIME_IN_ROOT:** No app at inspected root. Registration remains in scope for any source/reactivation; no imaginary CI result.
- **PRESERVED_SOURCE:** Preserve original verified source/manifests and digests; do not rewrite preserved files merely to declare compliance. Reactivation needs a separate implementation branch, checks, authorization and readback.
- **EMPTY_REPOSITORY:** No source or release target to evaluate. Not certified or compliant; keep in inventory.
- **Integration PR:** Candidate code and tests are on review branch; merge/deploy/store/human acceptance not established by the PR alone.

## Complete observed repository register

| Repository | Category | Observed integration state |
| --- | --- | --- |
| `mrterryflood-ui/Marketinsight` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Doctrine-Enforcer` | SOURCE_PRESENT | [Integration PR #8](https://github.com/mrterryflood-ui/Doctrine-Enforcer/pull/8) — review state |
| `mrterryflood-ui/hazardaware` | SOURCE_PRESENT | [Integration PR #84](https://github.com/mrterryflood-ui/hazardaware/pull/84) — review state |
| `mrterryflood-ui/childcorelearning` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Thriveup` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/lineready` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/integrated-implementation-intelligence` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/GrantPath-Pro-PWA-Transfer` | SOURCE_PRESENT | [Integration PR #103](https://github.com/mrterryflood-ui/GrantPath-Pro-PWA-Transfer/pull/103) — review state |
| `mrterryflood-ui/finlitspark` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/GV` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Incident-Response` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/YourRecords` | SOURCE_PRESENT | [Integration PR #6](https://github.com/mrterryflood-ui/YourRecords/pull/6) — review state |
| `mrterryflood-ui/tradespark-pro` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Civic` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Herhealthcare` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Mentalhealthplatform` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Vetstransition` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Menheathplatforms` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/reploop` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Businessorchestr` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Tattltetale` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/BPA` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/StaffSustain` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/StaffSustain-setup` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/VAtool` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/-lunar-sentinel` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Glp1-` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/lifeready` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Benefits-intelligence` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Bsb` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/NAACPPCR` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Technologytransfer` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Herhealth` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/ISS-website-` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Lifetransitions` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/iss-aviation-continuity-` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/offlinefirst` | SOURCE_PRESENT | [Integration PR #4](https://github.com/mrterryflood-ui/offlinefirst/pull/4) — review state |
| `ISS-LLC22/shield-atlas` | SOURCE_PRESENT | [Integration PR #359](https://github.com/ISS-LLC22/shield-atlas/pull/359) — review state |
| `ISS-LLC22/Envis` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `ISS-LLC22/bettersciencelab` | SOURCE_PRESENT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `ISS-LLC22/Grants2` | RETIRED_HISTORICAL_SOURCE | Owner-retired 2026-11-18; not a release target; legacy automations and hosting shutdown **NOT_VERIFIED** |
| `mrterryflood-ui/community-violence-register-data` | DATA_PIPELINE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/iss-evaluation-engine` | DOCUMENTATION_NO_RUNTIME_IN_ROOT | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/align-platform-starter-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/come-on-jesus-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/youth-empowerment-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/health-coach-hub-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/neurodivergent-support-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/speech-bridge-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/black-business-hub-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/birthright-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/intelligent-triage-system-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/cognicare-source-preservation` | PRESERVED_SOURCE | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Grants` | EMPTY_REPOSITORY | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `mrterryflood-ui/Menheathplatform` | EMPTY_REPOSITORY | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `ISS-LLC22/Grants-` | EMPTY_REPOSITORY | Per-repo adoption and implementation evidence **NOT_VERIFIED** |
| `ISS-LLC22/Proposal-Engine` | EMPTY_REPOSITORY | Per-repo adoption and implementation evidence **NOT_VERIFIED** |

## Mandatory implementation contract for every source-bearing repository
1. Identify canonical source, current branch and signed-off owner, current AGENTS/skill/doctrine, existing CI/build/deploy paths, data and software boundaries, actual runtime (PWA/native/API/desktop/DDIL), source roots, concurrent writers and open PRs. Do not begin a second overlapping writer or alter protected production/tenant state.
2. Define Track A's person, core job, first value, full useful outcome, empty/partial/error/offline states, accessibility WCAG 2.2 AA, performance measurements, reduced motion, HIL and at least three actual unassisted first-time testers per primary persona before claiming human experience acceptance. For headless engines, apply usability to real operator/consumer interfaces; do not bolt on unnecessary React.
3. Define Track B's actual classification/legal applicability, identity/session continuity, authenticated user and tenant boundaries, persistence and recovery, encryption boundaries, SBOM/CVE coverage, tamper-evident auditability, secrets, platform-specific native/PWA obligations, and protected deployment. No self-certified HIPAA/CMMC/SOC2 or app-store status.
4. Use the canonical hardened `schemas/iss-manifest.schema.json`, evidence-separated `tools/iss-ebeas/gate.mjs`, real release checklist and local pinned/verifiable dependencies **after adapting them to the actual repository**. `build` is not `release`; `evidence` is not a verified signature; a signed provenance package is not human/production acceptance. Never introduce an unreviewed remote-execution dependency.
5. Wire `build` to every active build path and `release` to every active protected deployment/promote path. Inventory bypasses (Vercel/Replit/Railway/GitHub/manual/store/third-party). Enforce branch protection/required checks and approval in the actual provider; if connector lacks administrative access, status is **BLOCKED** not **ENFORCED**.
6. Record current manifest, source roots, implemented source slices, exact-head test and negative-test results, independent reviewer, provenance verifier, known issues, PR/merge receipt, deployed runtime identity + source SHA, actual first-time participants, native submission/approval (if applicable) and sustainment/rollback owners. No unchecked evidence defaults to PASS.
7. Each future new/changed app must execute the same adoption before publishing. Re-test after significant changes, platform/store rule changes, new data categories, dependencies, deployment pathways or incidents.

## Current disposition and corrective-action ownership
**Enterprise scope discovery:** 57/57 accessible repositories enumerated at the root; repository categorization is provisional and will be revised if deeper evidence contradicts it. **Six existing engineering PRs:** linked above. **Remaining 51 repository records:** no CI or release attestation claimed by this inventory. **Protected enforcement across entire portfolio:** NOT VERIFIED. **Store/native approval across entire portfolio:** NOT VERIFIED. **Human UX acceptance across entire portfolio:** NOT VERIFIED.

**Execution owner:** the authorized repository integrator for each actual source. **Independent reviewer:** separately identified at exact final revision. **Release owner:** existing branch/release authority. **Sustainment owner:** repository/product operator. These are role requirements, not assertions of named individuals' consent. Record the before/after, failure, remediation, reproducibility, closure criteria, sign-off and rollback. No hidden cost or automatic paid agent is authorized.

This register is coverage, diagnosis and work ownership. It must not be relabeled “all 57 live/fully compliant” until product-specific, provider-verified proofs exist.
## Actual integration receipts — November 18 follow-on

The initial root-source inventory is preserved above. Subsequent exact-GitHub readbacks and write/merge receipts are maintained in [ISS-EBEAS portfolio integration receipts, November 18](ISS-EBEAS-PORTFOLIO-INTEGRATION-RECEIPTS-2026-11-18.md). That register identifies **8 merged source/agent-governance PRs**, **36 still-open application/engine/agent adoption PRs**, and **43 distinct nonempty, non-preservation repositories** with relevant PR work; the ten preserved snapshots and four empty repositories were deliberately not rewritten. The initial table's "NOT_VERIFIED" status referred to its original observation, not to the subsequent separate PR changes. Unmerged source branches and ordinary AGENTS text are not protected release enforcement, store acceptance or verified user outcomes.

## December 4 universal adoption requirement — additive to the complete engineering standard

Every active repository, shared library, governance service and delegated agent must load the canonical master `platform-doctrine/SKILL.md` and applicable current domain profiles, GPT operating contract and IRON/ISS-EBEAS. Reconcile the actual source and runtime inventory across all installed GitHub owners. Reuse this existing register: record exact approved doctrine version/digest, local enforcement paths, domain applicability, owner, independent evidence and unresolved gaps. Require executed normal/negative tests for scope, permissions and adopted behavior, and actual product/recipient acceptance before marking VERIFIED. For each repository keep policy declared, loaded, locally enforced, independently verified, released and operationally accepted distinct. Retired/preservation/non-runtime repositories retain appropriate category and activation gates. The new requirement does not change the historical baseline counts or prove any new adoption.

External customer work is independently scoped and tenant-isolated. Website security testing and code remediation require verified asset-owner permission and separate scoped write authority as applicable; preserve original evidence, private remediation logs and customer-facing risk/validation findings. No general URL-to-scanner or URL-to-write privilege, no shared master credentials, no waiver of stronger controls, and no automatic publication or external action.


## 2026-11-29 installation and provider evidence checkpoint

The two connected GitHub installations returned 54 personal-owner and 6 ISS-LLC22 repositories (60 total, no removals from the 57-name baseline). The three additions below extend, rather than replace, the historical table. Repository owner is the GitHub namespace; individual engineering/release/sustainment ownership remains to be confirmed where not documented.

| Added repository | Application/source entry | Category / runtime |
| --- | --- | --- |
| mrterryflood-ui/LearnMore | Learning PWA; server/index.ts → dist/index.cjs | SOURCE_PRESENT; production and provider evidence not inspected |
| mrterryflood-ui/Wholemind | WholeMind; server/index.ts → dist/index.cjs; Node 24 | SOURCE_PRESENT; existing release/privacy holds preserved; SDK dependencies do not prove provider operation |
| mrterryflood-ui/Lifepals | Expo client/index.js; server/index.ts → server_dist/index.js | SOURCE_PRESENT; live entry and provider evidence not inspected |

### Public-benefit provider evidence ledger

States: **S** source-level selector/route observed; **F** fixture passed; **C** configuration observed without a live answer; **U** not verified; **A** actual live answer with model receipt; **E** answer independently checked against relevant source passage. S/F/C do not imply A/E. A previous reported attempt or answer without a retained receipt remains historical, not A/E. Separate native and inter-platform journeys; no private tenant data used.

| Application / route | Claude | OpenAI | Gemini | OpenRouter | LINER | Release / owner action |
| --- | --- | --- | --- | --- | --- | --- |
| DIS/Panorama native Council, dynamicintel.io | U | U | U | U | U | Neon gateway configuration names observed, actual provider/model and source validation unverified. Release operator: witness native selected-model route and authenticated saved work. |
| DIS → RPLICE public literature v2 | S/F | S/F | S/F | S/F | S/F | PR #152 candidate receipt correction; independent review pending. Railway service readback did not show DIS_PUBLIC_RESEARCH_TOKEN or DIS_PUBLIC_RESEARCH_PROVIDERS. Enrolled caller and permitted provider choices must be verified through existing authority before live use. |
| RPLICE native research, www.bettersciencelab.com | U | U | U | U | U | Historical user-controlled OpenAI-to-Claude recovery is not automatic failover or independently verified scientific acceptance. EC2 release operator: prove exact current live revision and native cited answers. |
| RPLICE public literature receiver | S/F | S/F | S/F | S/F | S/F | #254 and later main changes; EC2 issuer-matched configuration/enrollment and live receipt unverified. OpenRouter downstream and LINER search versus authored answer unverified. |
| ATLAS civilian guest/authorized research | U | U | U | U | U | #445 merged; Railway main revision 98843d795fd5d1c43a744a0c61153f054b351839 was observed in successful deployment c86595b8-2db7-439c-b51b-476449235ddc at the November 29 checkpoint; no civilian model or live authorization receipt inspected. Security holds remain. |
| Each other source-bearing repository in the baseline table and three additions | U | U | U | U | U | Individual repository integrator identifies normal entry point and existing permissioned sources, then verifies provider availability and return; U is not unsupported. |
| Preserved, retired, empty, data-only and documentation-only repositories | U | U | U | U | U | Preserve baseline category and owner. No independent inference runtime assumed; trace supporting consumers or reactivation before testing. |

DIS Railway deployment 2478d48f-6f2f-4673-abda-10b94f5d5f91 reports SLEEPING at ba03ecb162faba8c8f77ea9bdaf9dcc406f7d79e; main 27f64b8a7c753a2e740829bdcbf95c76706da59d at the November 29 checkpoint differed only in research files/workflows. PR #152 head e78c773e082a5a0c53f5d36cbccdb3a2880fb132, CI merge-tree d9f341d8f052f0e8e0a78175cf834d386b10dec9, four workflows green, 977 main tests passed; no actual model in browser fixtures. [PR](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/pull/152) / [CI](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/46277906974).

RPLICE main observed 3409b7d6674ff58db3e5ed3855cd6a66595f8ec5 at the November 29 checkpoint; #254 prior head artifact was not that main revision. Original EC2 promotion remains blocked by isolated promotion adapter requirement. Railway review revision d88872e09d4237feba2c4150eb5e7c436f4a169c is not production substitution. Preserve 62 staged changes untouched.

Scientific acceptance remains open for PMID 40163863 / DOI 10.7326/ANNALS-24-01885: actual matching abstract, 12-month 55.1% vs 42.1%, 13.0 percentage-point difference, end source identifiers, requesting app trace, explicit provider/model, appropriate uncertainty. Static notes and fixtures are not that receipt. Independently verify a permitted alternate with primary unavailable, including shared dependencies, only when cost/authorization allows. No vendor calls, credential changes, production mutations or wider sharing were made for this checkpoint.

### November 30 readback (historical observation, not a release attestation)

DIS main and Railway successful deployment f7ecbc5c-d8a3-4ea7-90ca-6329391250c4 were observed at 7cdfa2af63008de8e3b2d414df62adbbcc2f3f18; RPLICE main observed at 4b32fa93dd48c3018bd1055afa7d706a854609cd. ATLAS civilian service Railway deployment 6cc09791-b974-42d1-a46c-80a99446b6c2 reported SUCCESS at 289ace2ed20541872c441bb5ebf6aae1ced62452. These host and source readbacks do not advance any provider to A or E. DIS PR #152 candidate 83c2dfccd735dd3f79111b276eb859a8f1fd8dc3 addresses the independent AI review's explicit HTTP success-status finding; The four revised PR workflows for this head subsequently completed successfully on November 30 (46455477873, 46455477831, 46455477594, 46455477997); independent approval remained pending. This is historical candidate evidence, not main or production acceptance.

The November 30 installation re-enumeration returned 55 personal and 6 organization repositories (61 total; one addition since the November 29 readback). `mrterryflood-ui/Prevention` (Kinetic Shield) is source-bearing: README and package scripts identify the `@workspace/api-server` and `@workspace/kinetic-shield` public/private web journey, Node 24 and pnpm; forecasting and evidence review are distinct from clinical judgment. Owner: personal namespace; release operator not yet confirmed. Claude/OpenAI/Gemini/OpenRouter/LINER all U (unverified); no live deployment, inference or clinical validation inferred from source. Keep existing tenant scope and scientific integrity constraints; do not transfer private injury records to models without applicable authorization.

BSL #259 merged the CI runtime package, including source, generated knowledge and installed dependency material, and the bounded host inspector; #260 corrected route discovery. This supersedes the earlier dist-only packaging gap at source level. The remaining existing EC2 operator prerequisite is authenticated instance identity and trusted SSH host fingerprint (`EC2_SSH_FINGERPRINT` missing/invalid in run 46310696944), exact artifact extraction/host compatibility, single-primary reversible cutover and protected release evidence. No new host or change to the 62 staged Railway changes is justified. See `docs/engineering/RPLICE-ISOLATED-PROMOTION-2026-11-29.md` in the BSL canonical repository.

### December 1 readback — source, release and provider evidence remain distinct

The November 30 observations above are historical: DIS Railway deployment f7ecbc5c was created November 30 at 05:37:32 UTC, with source 7cdfa2af; RPLICE main 4b32fa93 was the #260 merge revision. At the December 1 checkpoint (historical observation, not a live pointer), DIS main was read as aa855edcb7ca472a18f548744807715d4f927cad (#159), matching Railway deployment f167c9bf-bdc9-447b-afa8-ffaabbcf5fdb (created 01:04:38 UTC; SLEEPING at readback). RPLICE main was read as 0b924e7231870a04a8cdb2634813e77c94fa8f72, following #262 and #263. ATLAS's civilian service deployment ac46a2c8-feed-4486-bcc5-045630adcbe3 (created 02:59:24 UTC) reports SUCCESS at 4001c4edf9a240f2559e2123eaccf083fee95ac8; this is host metadata, not model, user or authorization acceptance. No provider is advanced to A or E by these observations.

RPLICE #263 explicitly retains the reviewed dependency lock and reports a high-severity cross-spawn advisory; [security workflow 46667872730](https://github.com/ISS-LLC22/bettersciencelab/actions/runs/46667872730) independently returned failed dependency-security and oss-security jobs. The latter has 11 unreviewed secret-scan findings per #262/#263. Human security disposition, safe dependency remediation under the existing lock/provenance contract, and protected EC2 promotion remain open; neither check may be bypassed. No secret contents were collected. The 62 staged Railway changes still exist (patch 54fcb40f-1303-4ceb-aed0-e0e69d68ab32). The Railway review deployment remains at d88872e and the full web service has no deployment; preserve original EC2. Do not infer actual hosted EC2 revision from GitHub main.

DIS #152 revised source candidate fec4effa74bfcef8c3a1e44d996fb49060078e0e rejects a contradictory not_configured attempt carrying HTTP status, consistent with the current RPLICE producer (which emits no status for unconfigured routes). Its added positive and negative fixtures are pending exact-head CI and independent approval at this readback. No new model calls or credential changes. The installation inventory was rechecked: 55 personal and 6 organization repositories, unchanged at 61. The public trial automatic grounded-answer and genuine independent failover acceptance remain open.


### December 2, 2026 checkpoint (09:16 CT run; historical readbacks, not continuously updated head pointers)

GitHub main observed during this checkpoint: DIS `af3a81372185e266bf97158ab00890496d8d0408` (#158); RPLICE `0ef2e8517c72a0605a411d0bad607b7417c7e9a9` (#264). DIS Railway latest running revision remains `aa855edcb7ca472a18f548744807715d4f927cad` (deployment `f167c9bf-bdc9-447b-afa8-ffaabbcf5fdb`, list SUCCESS / service readback SLEEPING); `af3a8137` deployment was SKIPPED. Dedicated public peer token and provider allowlist variable names remain absent in DIS service readback. BSL review deployment `67825971-ec66-44c0-858b-925039e1bc98` reports SLEEPING at `d88872e`; full web service `6562ecab-bf32-48f2-87e0-3672e08d9501` has no deployment and its project still has 62 staged changes. Preserve the original EC2 service and patch untouched. Public BSL title was retrieved without readable page content; DIS domain could not be retrieved by the public reader. These observations are not browser, authenticated user, model or data acceptance.

DIS #152 prior head `fec4effa74bfcef8c3a1e44d996fb49060078e0e`: all four PR workflows completed successfully (46684232374, 46684232425, 46684231499, 46684232682), no recorded independent approval. It was 23 commits behind main; exact source and test blobs matched the merge base on main. Merged main into the **candidate branch only**, preserving those two files and all other main paths at `a8ab1c51bbb3418ce81ef8639fb4e31f3735ab54`. Compare confirms zero commits behind and only the original two modified files. Fresh CI: 46913170289 success; 46913170444, 46913171275 and 46913169957 in progress at readback. Exact-head independent approval and deployment remain required.

BSL #265 original head `9cc9fe77dd93ee1a791e7cb609a2cdc610e29eae` restored page assets but also added two unrelated potentially credential-bearing text documents against main. Removed those two additions in forward-only candidate commit `21b8e01276cfcec89989283cd81c5c413e6e27f7`; comparison to main now shows 14 added images and two pre-existing package-runtime pin/test edits only. No history rewrite, secret access, production edit or data change. Prior security workflow 46766757932 had failed both dependency audit steps and OSS exact-source scan. Root package lock blob `1157a0868fe1c02e0bf43856ca1795b998f0fe8c` is identical on main and corrected candidate; do not attribute npm audit failure to the text documents or infer security clearance from removing them. The reviewed optional-residue lock re-pin still requires exact graph review; secret disposition and trusted EC2 host identity/promotion still required. Fresh security 46913014404 and candidate assurance 46913014444 in progress at readback; homepage contract 46913014556 succeeded. #264 concerns Replit-local proxy configuration, not evidence of live EC2 inference.

Inventory re-enumerated 55 personal + 6 organization repositories = 61, unchanged. No provider advances to A/E; no new provider calls, expenditure, credential changes, ATLAS operational integration, deployment, or wider sharing. Existing public trial, independent alternate, live private persistence, and full product acceptance remain open. Historical source and host observations must not be mistaken for current release authorization.

### December 3, 2026 checkpoint — historical readbacks, not release acceptance

Installation re-enumeration returned 57 personal and 6 organization repositories (63 total; two additions since December 2). `mrterryflood-ui/Dads` and `mrterryflood-ui/eric-mentor-support-hub-source-preservation` are source-bearing; both package manifests declare development entry `server/index.ts` and production entry `dist/index.cjs`. The latter is designated preservation by repository name; no active runtime presumed. Dads' normal public entry URL and active release status are unverified; preservation activation/consumer is unverified. Both owner namespaces are personal; product/release operator identities not confirmed. All five provider evidence states remain U (unverified). No private-source transfer, provider call or deployment was attempted for either.

DIS main observed at `f0212fea1f5e602d43fc7e5e5449d3bec0cf3785`; Railway latest SUCCESS deployment `2ef5615e-7e48-48c9-97bd-17f25bfb1e35` at `5bf2a797ee33c3ce3a28a75429b8fbc771e62eab` (updated 2026-12-03T15:03:28.115Z); later main revisions SKIPPED. The public reader could not retrieve dynamicintel.io; that does not establish outage or browser acceptance. DIS #152 prior candidate `a8ab1c51bbb3418ce81ef8639fb4e31f3735ab54` completed all four workflows successfully (46913170289, 46913170444, 46913169957, 46913171275); no submitted independent review approval, 16 commits behind main. Both candidate-modified paths on main matched their merge-base blobs. Reconciled main into the existing candidate with a non-force branch update, `1e986d1355ef1d72a8db95b9f67272810f69269a`, preserving both corrected blobs; compare to exact main reports zero behind and only those two modified files. Fresh CI and independent exact-revision approval required before merge.

BSL main observed at `0ef2e8517c72a0605a411d0bad607b7417c7e9a9`; #265 candidate `61a7e76900071bd2a66aa22009eab43c6b4e01c4`: six workflows successful, [security workflow 46913587290](https://github.com/ISS-LLC22/bettersciencelab/actions/runs/46913587290) failed both oss-security and dependency-security. Exact tracked-source scan failed after successful scanner negative controls; both root and tracked-lock audit steps failed after successful install and SBOM. These results do not establish a specific new advisory or secret finding count. Human disposition of security findings and reviewed dependency-graph change, trusted EC2 host identity, exact isolated artifact promotion and independent protected-release evidence remain open. Railway review remains SLEEPING at d88872e; staged patch 54fcb40f remains STAGED with 62 changes, untouched. Original BSL public title was retrievable but not readable page content. ATLAS #445 remains closed; no new civilian live authorization/model receipt observed. No operational or scientific acceptance, no new spend or credential changes, no provider advancement to A/E.


### December 4, 2026 checkpoint — main security correction confirmed; release not accepted

Installation inventory re-enumerated: 57 personal and 6 organization repositories (63 total), unchanged from December 3. No provider advances to A/E.

DIS main observed at `56622e691dabf89c0ad20c81369b9a7cbe29c228`. Railway latest SUCCESS deployment `2ef5615e-7e48-48c9-97bd-17f25bfb1e35` remains `5bf2a797ee33c3ce3a28a75429b8fbc771e62eab`, updated December 4 at 15:31:48 UTC; latest main deployment 70828380 was SKIPPED. Public retrieval of both configured public domain and Railway domain was unavailable; no browser acceptance or outage inference. DIS #152 previous head `1e986d1355ef1d72a8db95b9f67272810f69269a` passed all four hosted workflows (47136050031, 47136050160, 47136050083, 47136050186); no submitted independent approval. Eight commits behind main; both modified paths on main matched merge-base blobs. Non-force candidate update `0770436ef79d26bf9e135d6366efee8c76588e39` preserves exactly the two modified paths and is zero behind observed main. Fresh CI 47367294332 succeeded, remaining 47367294362/47367294387/47367294382 in progress at readback. Independent review still required.

**Material change:** BSL current main `e7ee39690da9ce3daa5db146bc57764c8583ebdb` has 16 successful push workflows, including [security run 47268644045](https://github.com/ISS-LLC22/bettersciencelab/actions/runs/47268644045). Both jobs independently read back SUCCESS: exact tracked-source Semgrep/Gitleaks and negative controls, root and tracked-lock audits, reviewed dependency graph install and browser caller compatibility. This supersedes earlier red-main observations for this specific main revision; it does not certify historical credential disposition or host safety. #265 remains stale (10 behind observed main) and its own security jobs red. Main has added all 14 named image paths since their common base and newer package/security changes; do not overwrite main with older lock pin or archived-file guard. Full equivalence of image bytes/intent not established and PR is not closed here. Original EC2 isolated promotion, trusted host identity, exact artifact, human release evidence, session continuity and rollback remain open. Railway review deployment d88872e remains SLEEPING; full web service deployment count 0. Do not activate staged patch. ATLAS #445 closed at source; no new civilian runtime receipt verified. No production changes, model calls, cost or credential changes. Automatic grounded trial answer, independent alternate, and live persistence remain open.
