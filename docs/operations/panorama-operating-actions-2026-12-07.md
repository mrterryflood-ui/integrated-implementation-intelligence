# Panorama operating actions: steps 1–5 and 8

**Owner:** Dr. Terry Flood. **Scope:** authorized preparation, implementation, independent review and feasible rehearsals for steps 1–5 and 8. Terry retains credential entry and real CMS/Google testing (steps 6–7). Dates in this handoff use America/Chicago; machine receipts retain UTC.

This is the operating handoff for the governed contribution and family coverage workstreams in PR204. Implementation, synthetic verification, actual operation and human acceptance are separate states. Use the source-linked assurance receipt for final test counts and revision. Nothing in this handoff asserts a live provider test, production restoration, signed owner identity or actual participant acceptance.

## 1. Data, recovery and destination

The authoritative existing source remains the DIS database. The previously authorized recovery limits remain: the existing DIS main endpoint only, no more than 120 cumulative minutes, no more than $5 incremental one-time recovery expense, and no more than $35 incremental monthly expense. The proposed PostgreSQL18 destination is 1 CPU, decimal 1 GB memory, 5 GB volume, one replica, no high availability or plan upgrade. Other projects are outside this recovery scope.

The staged Railway database/volume changes are not an operating database. The application’s last observed pre-deploy failure was `RETIRED_DATABASE_PROVIDER`; its earlier original-storage canary passed, which does not establish database recovery or scanner acceptance. The Railway connector can inspect the project, while the retained local CLI currently reports an unauthenticated operator. No source endpoint was enabled and no staged environment changes were accepted during this work.

**Actual closure requires:** authenticated existing-account operator access; an approved encrypted archive location and independent durable key custody; exact 5 GB capacity readback; a supported restricted-role/extension restore path; a timed source stop mechanism and cost ledger; consistent export and source reconciliation; independent restore/readback; original-document references; identity and cross-tenant denials; final source shutdown receipt. A new empty destination cannot stand in for recovered data.

The current native rehearsal uses only a new ephemeral loopback PostgreSQL cluster and synthetic data. It exercises the actual migration/verification code, independent connections, dump/restore and restart. It cannot prove the production dataset, archive custody, remote authentication or recovered identities.

## 2. Reviewed additive schema and retained state

The current executable bundle comprises 006–016. Previously reviewed 006–007,006–008,006–010 and006–012 prefixes remain available for receipt-verified additive upgrades. No prior migration SQL was rewritten. Source verification independently reports contribution, family preparation, connection evidence, scan custody, helper-record and shared-capacity readiness.

From the exact reviewed source checkout, in `apps/dis-platform`:

```sh
node --import tsx scripts/execution-schema.ts plan
```

This default path does not connect or mutate. The authorized operator reviews the full source SHA and returned bundle digest, then supplies existing protected configuration: `DIS_MIGRATION_DATABASE_URL`, `DIS_EXECUTION_MIGRATION_SHA256`, `DIS_EXECUTION_SOURCE_SHA` and the approved database-host boundary. Only after restoration and its recovery checks:

```sh
node --import tsx scripts/execution-schema.ts apply
node --import tsx scripts/execution-schema.ts verify
```

Apply uses the operator connection; verify uses `DIS_DATABASE_URL` as `dis_app_safe`. Do not substitute an elevated runtime login. The container carries the bundled commands. Review the document scanner role grant **before** pinning the operating schema receipt; later role-graph changes are drift requiring reviewed treatment.

**Actual closure requires:** exact full-bundle readback on the intended recovered database, no changed historical receipt or control data, both real workstreams saved and reopened after an approved restart, and positive/negative organization and user isolation checks.

## 3. Terry’s authority and bounded delegates

`scripts/contribution-owner.ts` is a separate operator command. It has no web route and cannot bootstrap application administrators into owner authority. Independently match Terry’s actual authenticated subject to active membership in the exact organization and its authority evidence. Names or email guesses are insufficient.

Prepare a protected local JSON file (mode 0600; no more than 8192 bytes) with exactly these fields:

```json
{
  "schema": "dis-contribution-owner-request-v1",
  "sourceRevision": "<reviewed full 40-character SHA>",
  "organizationId": "<verified organization UUID>",
  "subjectId": "<verified authenticated subject>",
  "authorityReference": "<protected evidence reference; no token or query string>",
  "verifiedBy": "<actual verifier identity>",
  "verifiedAt": "<actual UTC ISO timestamp>",
  "expiresAt": null
}
```

Set `DIS_OWNER_AUTHORITY_REQUEST` to its protected path. Run plan and review the returned request digest. Set `DIS_OWNER_AUTHORITY_SHA256` to that exact digest and `DIS_EXECUTION_SOURCE_SHA` to the reviewed revision; then use the existing migration-operator connection for apply and read-only verify:

```sh
node --import tsx scripts/contribution-owner.ts plan
node --import tsx scripts/contribution-owner.ts apply
node --import tsx scripts/contribution-owner.ts verify
```

The receipt hashes the subject/evidence reference, confirms exact readback and states that the tool did **not** authenticate the external identity evidence. It is unsigned. The command checks its operator-supplied source assertion; it does not independently authenticate the running deployment. Conflicting roots require investigation; no automatic replacement or membership change occurs.

**Actual closure requires:** Terry’s true identity/authority match, exact root readback, a scoped expiring delegation, an authorized exact-version decision, expired/revoked/deactivated delegate denials, root revocation behavior, administrator self-grant denial and another organization’s isolation. Synthetic fixtures demonstrate enforcement, not Terry’s real account binding.

## 4. Connection evidence, documents and service capacity

### Connection evidence

Planning → Connections now retains append-only server observations, owner attestations and withdrawals. See [connection acceptance](panorama-connection-acceptance.md). A configured variable is not proof of a functioning connection. The positive exchange is server observed; the five adverse cases are separately recorded owner evidence with actual recent execution times and a protected evidence reference/hash. Full revision, deployment, environment, origin, organization, owner and configuration scope are pinned. Drift, expiry, failed later observation or withdrawal blocks current acceptance. Steps6–7 remain reserved; no live exchanges were performed here.

### Complete documents

See [document intake and scanner operation](panorama-document-intake.md). Supported complete documents use the existing private original archive; the contribution path is bounded to 20 MiB. Text Drive representations remain bounded to 256 KiB. Exact hash/bytes, source provenance, current permissions, current clean scan and current reviewer authority govern sharing and downloads. Missing, rejected, failed and expired scans remain quarantined. A scan is not scientific validity or owner approval.

The scanner is a separately operated local ClamAV daemon/worker, not a paid cloud service provisioned by this work. The operator must validate actual engine/signatures, its constrained configuration, memory/CPU, bounded positive/negative files, signature refresh, restart, failure handling and monitor ownership. Its distinct database role cannot escalate through another role. Worker role grants are part of the reviewed database authority.

### Shared preview capacity

Before optional CMS transport, a durable transaction reserves both global and signed-browser quotas plus a short concurrency lease. Defaults are 20 preview operations/minute, 200/day, 20/browser/day and 4 concurrent operations. Zero disables the selected allowance. A preview operation can involve multiple CMS HTTP requests. Bounds are adjustable within enforced maxima using `DIS_CMS_PREVIEW_MINUTE_LIMIT`, `DIS_CMS_PREVIEW_DAILY_LIMIT`, `DIS_CMS_PREVIEW_CALLER_DAILY_LIMIT` and `DIS_CMS_PREVIEW_CONCURRENT_LIMIT`.

Missing quota secret or unavailable ledger blocks provider transport while preserving official Marketplace routing and preparation. Counters contain a pseudonymous browser hash and counts, not family quote details. Old counters are removed when the next admission commits; this is not guaranteed deletion exactly 30 days later. Cookie clearing does not evade the durable global budget. Production capacity sizing and provider terms remain operator checks.

### Household helper continuity

The existing preparation checklist can retain a chosen contact, household-reported attempt, reported reply/capacity, next responsible party, next action/date, waiting-list/unavailable state and stop choice. Legacy v1 records remain exact until an explicit helper edit upgrades them. Fixed choices and dates avoid identifiers and free-text case narratives. A downloadable local brief does not send a message. A household report of help is not an authenticated recipient commitment or completed service.

**Actual closure requires:** scanner acceptance, actual controlled provider evidence in steps 6–7, an identified and willing receiving partner, demonstrated capacity/escalation handling, the actual record surviving restart and responsibility confirmed by the humans involved.

## 5. Independent review and release decision

The repository’s EBEAS operating requirement names HoundDog and Cursor Bugbot or an explicitly owner-approved concrete equivalent. Local scans, independent adversarial source review, meaningful negative tests and observed native/runtime behavior form an inspectable equivalence packet; they do not silently waive a named required gate. No paid scanner subscription or paid external reviewer is authorized by this implementation.

Retain raw results, source hashes, exact tool/rule identity, failed attempts, disposition, corrective change and verification. A clean scanner exit alone does not demonstrate absence of vulnerabilities. Final source merge/release also requires the intended source’s CI, real data/identity readiness, deployed scanner acceptance where document sharing is enabled, and the applicable field gates. Keep merge, deployment, connected acceptance and measured benefit distinct.

## 8. Actual participant acceptance

Use [the prepared participant protocol](panorama-participant-acceptance.md), [blank observations](panorama-participant-observations.csv) and [session template](panorama-participant-session-template.json). Recruit actual first-time participants only with an authorized invitation process. This work sent no invitations or external messages and recorded no synthetic person as an actual participant.

The protocol covers families, contributors, authorized reviewers/delegates and service partners; it includes assistive technology, language, digital access, emotional and practical burden, contrary observations and receiver capacity. The plan calls for at least three actual first-time participants in each primary persona group and a receiving-side helper demonstration. Record consent, attempted task, result, teach-back, errors, assistance, burden, privacy understanding and whether the responsible next human was actually available. A screening benefit or improved enrollment outcome requires later real evaluation.

Browser rehearsals inspect actual components with explicitly injected provider/storage/scanner fixtures. They test keyboard/navigation, mobile layout, saved state, role denials, quarantine and expiry; they are not participant evidence. Actual participant records remain `NOT_STARTED` until genuine sessions occur.

## Morning sequence and responsibility

1. **Terry plus authorized database operator:** resolve existing-account Railway access, archive/key custody and destination/role readback; complete the already bounded source recovery and stop receipt. No repeat authorization is needed for the same previously authorized recovery limits.
2. **Authorized operator, with Terry’s independently verified evidence:** apply/verify the reviewed schema, bind the real owner, exercise real identity/save/reopen and scoped delegate denials. Operate/accept the scanner before enabling shared documents.
3. **Terry:** perform the reserved credential entry and connected checks, recording their exact evidence in the prepared owner workspace. Keys belong in protected host configuration, not chat, documents, source or screenshots.
4. **Terry or authorized review delegate:** resolve the named independent-review gate against the concrete current-source packet. Do not infer approval from a draft PR or an automated comment.
5. **Acceptance facilitator and actual ecosystem participants:** conduct step 8 sessions, close material findings and verify the counterfactual claims against observed results before representing public benefit.

The source work can be complete while these real operational gates remain open. An honest release decision records each gate and its accountable person, evidence and closure criterion instead of collapsing them into a single “ready” label.
