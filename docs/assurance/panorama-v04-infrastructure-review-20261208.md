# Panorama v0.4 — independent infrastructure and source review

## Current review and scanner reconciliation

The original observations below are historical checkpoints. They are preserved with their source identities. Current source `73044e1b95de62f34d283bc2049043d7808e301a` is covered by the [focused professional-search review](panorama-v04-professional-search-review-20261208.json), final seventeen-case [safety execution and unchanged-logic reconciliation](panorama-v04-independent-safety-20261208.json), actual [HoundDog full-source](panorama-v04-hounddog-r2-20261208.json) and [cosmetic-delta scan](panorama-v04-hounddog-r3-20261208.json), [Gitleaks execution with individually reviewed fixture findings](panorama-v04-gitleaks-20261208.json), and [production dependency inventory/audit](panorama-v04-supply-chain/receipt.json). The initial absent-scanner observation is superseded by these real executions; it does not describe the current evidence state. Cursor/Bugbot or an explicitly accepted equivalent remains open. The [acceptance ledger](panorama-v04-acceptance-20261208.md) controls the current gate summary.

## Original inspection checkpoint

**Review date:** December 8, 2026, America/Chicago. **Reviewer:** internal agent `/root/infrastructure`. **Baseline:** PR204 source `ca294ef6373f550447b9112544c01a6975121645`, integrated with main in local `b2b89998bb1f75234161482111aa516988839aad`. The first-contact and public-discovery files were uncommitted at inspection. This reviewer did not implement those features or the reused PR204 controls.

**Scope:** read-only provider/runtime diagnosis and a focused source review of authority, private document custody, external egress, receipt truthfulness and the first-contact safety boundary. This is internal review. It is not a Cursor Bugbot or HoundDog result, an owner-approved equivalent, clinical validation, a complete security audit, production acceptance or evidence of a human benefit.

## Findings and dispositions

| Finding | Evidence | Disposition |
| --- | --- | --- |
| DIS production is serving older source while the newer candidate is blocked by the retired-database rule. | Actual Railway pre-deploy failure `cb97a49b-e292-4529-877c-55d041b26529` reports `RETIRED_DATABASE_PROVIDER`; settled deployment is `f0eec34d-7e07-4aa7-bdce-6ec04fd939d4` at source `271743e5ab9dfa50b7f7e25263654b056cb59e25`. | Preserve the refusal. Data recovery, approved destination, restricted-role verification and exact-source promotion remain required. Full sanitized evidence is in the [environment record](../operations/panorama-v04-environment-20261208.md). |
| GrantPath's empty Railway production does not establish that its public application is offline. | `fundingpathpro.net` and health returned 200; the build reports `11e47d6cf87fb66b9700cfd035a51eec8fd74c1d`, differing from canonical main. | Preserve the active application and its records while the authoritative host/release path is reconciled. Do not replace it with a blank instance. |
| Explicit emergency phrases were initially routed as routine. | Executed the local function against “I am having a heart attack,” “I think I am having a stroke,” and “My child is choking”; all returned `routine`. “I am suicidal” and “I want to die” returned generic `uncertain`. | The implementing agent corrected these cases. Independent reexecution passed all five and eleven additional English, Spanish, negation and navigation cases; see retest below. This closes the reproduced implementation defect, not clinical or multilingual validation. |
| Clearing visit choices initially left a second copy of the question visible. | `PersistentSearch` used independent React state in the shared layout; `session.reset()` on `/privacy` cleared the context but had no path to clear that local input state. | The implementing agent bound the field directly to `session.question`/`session.setQuestion`. Independent source reinspection confirms the duplicate copy is gone. The coordinator subsequently witnessed the clear action remove all seven preferences, selected roles and the shared question in the actual temporary preview. |
| At this original inspection checkpoint, the new source had no current named-scanner/PR-review receipt. | PR204 exact head has seven successful GitHub Actions checks; recent inspected PR heads likewise show no named-provider check. Its updated PR body and saved operating handoff separately report executed HoundDog on historical source `ca294ef6`. | Preserve that historical execution; do not mistake absence from GitHub check runs for absence of a local scan. At that checkpoint no new v0.4 HoundDog/Cursor receipt or equivalent approval had been established; later HoundDog execution is linked above. Installation/billing state remains unverified. |

## Focused source review

The following primary-source controls were inspected. No additional blocking defect was established in this bounded reused-source review. That result must not be expanded into a certification of the entire application.

| Inspected boundary | Observed implementation and remaining limit |
| --- | --- |
| Contribution authority | Separate verified root, scoped non-redelegating permissions, exact snapshot/digest and state-version checks, current authority checked before idempotent release, maintainer and expiry constraints. These checks do not establish the external truth of an operator's authority evidence. |
| Drive capture | Organization-bound readonly service account; fixed Google endpoints; validated file identifiers; redirects refused; deadlines and full-byte bounds; metadata before and after capture; source hash and representation retained. The service-account access boundary is explicitly distinguished from an individual user's Google ACL. |
| Private document custody and sharing | Complete original bytes and digests; separate scanner database role; immutable scanner receipts; current clean verdict required before shared review, release and download; fail-closed current authority/source recheck before returning bytes. A real scanner and signature-update process still require operation and acceptance. |
| Public CMS preview | Bounded body and same-origin enforcement; supported route and consent validation; fixed provider endpoint; no key or family payload in the quota ledger; process-local overload guard plus persistent advisory-lock admission and bounded leases. Tests and declarations do not establish actual live CMS acceptance. |
| Owner operator | No web self-bootstrap; private bounded request file; reviewed digest and source binding; read-only plan/verify options; strict owner verification-date round trip; conflict refusal and readback. Its receipt explicitly does not authenticate external identity evidence. |
| Connection acceptance | Exact environment, deployment, source and configuration binding; separate owner authority; synthetic exchange observation distinguished from owner attestation; adverse-case checklist, expiry and revocation rules. No real-family participation or independent certification is inferred. |
| Retired public debug path | Returns 404; it does not create an unauthenticated provider-invocation shortcut. |
| New public resource discovery | Only fixed childcare/veteran read adapters; exact category/permission fields; body and network bounds; no free text, identity or referral action; explicit empty/error distinctions and process-local capacity limit. No durable per-person/cross-instance quota claim is made. |

## Executed independent reproduction

Working directory: `apps/dis-platform`.

```text
node --import tsx --input-type=module
import {safetyRoute} from './lib/panorama-first-contact.ts'
```

The six inputs and observations at the initial inspection were:

| Input | Observed classification |
| --- | --- |
| I am having a heart attack | routine |
| I think I am having a stroke | routine |
| I am suicidal | uncertain |
| I want to die | uncertain |
| My child is choking | routine |
| I need childcare for evening shifts | routine |

This was a local synthetic reproduction, with no provider request or personal record. The final candidate's own test results must be recorded separately; this reviewer did not independently rerun the entire historical suite.

### Independent safety correction retest

After the implementing agent's change, the same five flagged inputs all returned `potential-emergency`. Eleven additional asserted cases passed: no insurance with chest pain; direct denial of chest pain with a childcare question; baby not breathing; uncertainty about chest pain; Spanish chest pain and lack of insurance; accented Spanish heart-attack wording; Spanish blood in urine; the six-month uninsured hematuria example; partner violence; an immediate food/shelter need; and the fictional multi-role evening-childcare example. All nonroutine results had `primary:null` and no related discovery links. A separate assertion verified exactly seven optional preferences, all false.

**Result:** 16/16 local synthetic classification cases passed, plus the seven-preference default assertion. These cases are targeted regressions. They do not establish sensitivity, specificity, a clinical safety rate, language-wide support or suitability as medical triage. The page keeps a visible manual urgent-help route and discloses the classifier's limits.

The [independent safety receipt](panorama-v04-independent-safety-20261208.json) records an exact-byte reexecution at `2026-12-08T11:40:56.048Z` and the input/expected/observed classifications. Tested classifier SHA-256: `2c49147b85fa7062c2671680ec3d03d4aebd47de7496975a64721f26838e6c32`.

## New public-flow privacy review

The reviewer read the session provider, first-contact component and classifier, privacy controls, root layout, persistent search, homepage, Council handoff listener, marketplace component and fixed public-discovery route. The dataflow was inspected directly; this is not an automated privacy-scanner receipt.

| Input or action | Observed destination | Boundary |
| --- | --- | --- |
| First-contact question and self-selected roles | React state in the shared open-visit context; local classifier | No browser-storage write, profile write, query-string encoding or network call in these functions. The corrected persistent search uses that same shared question. |
| Seven optional switches | Local context booleans | Starts false. Text explicitly says the choices do not activate a service, authorize a referral/research transfer or modify account consent. No downstream service treats these booleans as transactional authorization. |
| Prepare a Council inquiry | In-page custom event carrying a validated public question/depth | Only populates the existing Council input; clears external research and peer-review selections. The existing explicit execution and provider controls remain in force. |
| Check a public directory | Same-origin POST with `category` and `externalConsent:true` | Question, roles and location are excluded. The server accepts only fixed categories, uses existing bounded adapters, and rejects extra fields. |
| Follow a resource or evidence link | Explicit external navigation to a reviewed or adapter-validated HTTPS link | New-tab links carry `noopener noreferrer`. The outbound query never includes the first-contact question or selected roles. A source link is not a referral. |
| Safeguarding exit | Clear context and replace current location with fixed `weather.gov` address | The UI warns that history, shared-device and network records are not erased. This does not promise anonymity or guaranteed safety. |
| Sign-in/private workflow | Existing Clerk and production identity gate | The shared layout does not remove the gate. Privacy text separately acknowledges necessary hosting, security and authentication records and does not claim platform-wide statelessness. |

The source-level privacy descriptions are appropriately limited to these features. Existing private workflows, infrastructure retention, processor arrangements and live runtime behavior retain separate acceptance requirements.

The [public-source review manifest](panorama-v04-public-source-review-20261208.json) binds the 14 inspected public-flow files at `2026-12-08T11:41:48.428477+00:00`, after both corrections. It is a working-tree fingerprint, not an attestation to a future commit. No additional blocking security/privacy defect was established in this focused public-source review. Source changes after the manifest require comparison and affected-scope review before carrying this result forward.

The manifest also preserves a later independent source review under `subsequentReview`, covering the original files plus the strict client response parser and in-page anchor helper. The affected classifier, homepage and marketplace were reread. The parser rejects unexpected envelope fields, mismatched receipt/category/source identities, contradictory states, unsafe links and oversized nested data before displaying any catalog. Marketplace keeps explicit public-read consent and cancellation without forwarding question, role or location. The anchor helper opens only known local tool targets and does not execute an inquiry. The classifier's newer personal-beneficiary precedence and normalization preserve local-only routing. No additional blocking privacy/security defect was established in that bounded review. The original sixteen-case execution remains bound to its earlier hash; it is not relabeled as execution of changed bytes.

## Original free/local assurance inventory — historical checkpoint

The original read-only inventory found no HoundDog, Bugbot, Semgrep, Gitleaks, CodeQL or Trivy executable on the executor at that time and no matching local application-package executable or scanner dependency. Repository workflow/source inspection found no configured HoundDog/Bugbot job. The existing `scripts/iss-audit-gate.ts` delegates to the ISS-EBEAS evidence/manifest gate; it is not a privacy-dataflow analyzer and must not be reported as one.

**Historical evidence reconciliation:** the earlier connected-workstream record said that named scans had not run at that earlier checkpoint. The subsequently updated [PR204 description](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/pull/204), updated `2026-12-08T05:51:57Z`, and the saved [Panorama Operating Handoff](https://chatgpt.com/library?file_id=libfile_fde3_f-26a2cd6258b08191a3fa62a33548159b_700503b1f76c819193d659d8c13dc526&account_id=personal), created `05:51:09Z`, were read directly. They report HoundDog execution against `ca294ef6373f550447b9112544c01a6975121645`: 24 informational flows and zero flagged risky flows. They also report five Gitleaks findings dispositioned as synthetic fixtures, and a full Semgrep scan at `8e195eaf1c24ef740ceafee1b1cd48ea06794809` with 2,469 findings and 31 parser diagnostics, reviewed scope and a later two-file correction. Those historical reports supersede the earlier no-execution checkpoint. At that inventory checkpoint, the historical raw scanner archive and a usable runner had not been recovered into this executor. The later verified standalone runners and current raw archives are linked in the current-state section above. The earlier results cannot be extended to changed v0.4 source by assertion. Both later sources explicitly retain Cursor Bugbot or owner-approved equivalent as open. A separate saved PR194 verification record reports an accepted substitute for that earlier specific candidate; it is not an unrestricted future waiver.

At that original checkpoint, this source-review lane had not executed a named privacy scan. The later HoundDog and Gitleaks executions now supply their bounded evidence; accepting a substitute for the still-distinct Cursor/Bugbot requirement remains an owner decision under the controlling December 4 amendment. No scanner was purchased, external agent invoked, new permissions granted, or source transmitted to a new service.

## Inspected file identities

Paths below are relative to `apps/dis-platform`. SHA-256 identifies inspected bytes, not a signature, deployment or permanent approval. Changes require renewed review of the affected boundary.

| File | SHA-256 |
| --- | --- |
| `lib/organizations/contributions.ts` | `6def2c98ea06549820282c9a85990141c11b59340725c397bc75422576e56073` |
| `lib/integrations/google-drive.ts` | `579c512c3a34839acd01cda5c72286656861ff7d775711aae999cc54d9588707` |
| `lib/organizations/contribution-drive-intake.ts` | `00e160c8621d58da819dba25b23aa5010c480deb5aec5c17b7a11dd38b07f71d` |
| `lib/organizations/contribution-document-download.ts` | `98ba7450baa8b8d6f3fe1f7c1036b5f2af43dd0afefc3c0bcc149f6a1d60c3af` |
| `lib/organizations/contribution-documents.ts` | `991463dea47f9eee70ebdecfe00f92df02ca684d338be2fe61b9a86fc16ff665` |
| `lib/organizations/document-scan.ts` | `e2807a05d49fb84aa1d3e99be24f6ef87f4ad32054a4960a95fd663298077749` |
| `lib/organizations/document-scan-worker.ts` | `6e609fa33a1e17ae665622e58141d79677b231b9f3ab6b16d75d307a2b2c0173` |
| `db/014_contribution_documents.sql` | `ca2cb213fbff020639a3625f08e11cedc5d7a72ff616183c41978cd9ccbeac7e` |
| `lib/integrations/marketplace.ts` | `68c6dfc4149d1e0c2b001d5e97ca2fc2fb3891a4731b7086326870cb8b0359a5` |
| `lib/coverage/preview-capacity.ts` | `32cef024a04b719c008cff4da01013a99d4cf7ca5483500d25869d5acaa0a729` |
| `lib/integrations/acceptance.ts` | `4c22b99215405f1ac8093d4ad3afb2c1149bf0fa35aefa116e884b949f81a0ae` |
| `scripts/contribution-owner.ts` | `bbfc173bc4f95606be2673be3ddb8d2caf40de78645ebc456f22e9de93d93bad` |
| `app/api/council/provider-debug/route.ts` | `3177d36aa82f52520b4c64a7d70a5678836751c8e28b20a5f1f4f8b5b988724e` |
| `lib/panorama-first-contact.ts` — initial finding | `e2af7450e3867d09f284f5f763d1642229888525107eed53aaf7661e782a48f8` |
| `lib/panorama-first-contact.ts` — corrected, independently retested | `2c49147b85fa7062c2671680ec3d03d4aebd47de7496975a64721f26838e6c32` |
| `lib/ecosystem/core5-discovery.ts` | `6b72cf77724c126451e66b70422d5d3a46a9bfb91bdc57e6f6c958074b6e620e` |

## External check identities inspected

- PR204: `ca294ef6373f550447b9112544c01a6975121645` — seven check runs; all GitHub Actions; all completed successfully at read time. [Typecheck run](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/47996576382) and [schema evidence run](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/47996576693).
- PR205: `efaef7e0094ae2e193ad6602444efbc1d2db3314` — 14 check runs, all GitHub Actions.
- PR203: `1a810681c0b2bfe2732e59a426b9134172281333` — 14 check runs, all GitHub Actions.
- PR200: `12c6ad8911d4a570f669b2badd681931b1c4b5aa` — nine check runs, all GitHub Actions.

These earlier identities do not establish final v0.4 candidate checks. No app installation, billing change, paid review trigger or external comment was performed.
