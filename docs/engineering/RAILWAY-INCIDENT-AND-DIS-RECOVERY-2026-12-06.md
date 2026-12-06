# Railway deployment failures and DIS recovery requirements

## Decision

The December 6 DIS deployment failures are confirmed and explained. The prior application release remained online, but that host status does not establish working authenticated database features. Test-only rollout noise has been corrected and verified against two subsequent merges. **Live database activation remains blocked.** No retired provider was reactivated, no new database was provisioned, and no migration or restore was executed.

This record supplements the [Wraparound execution ledger](WRAPAROUND-EXECUTION-2026-12-06.md) and [national critical review](WRAPAROUND-NATIONAL-CRITICAL-REVIEW-2026-12-06.md). The older ledger's unresolved WebKit observation is superseded by the independently reviewed correction and exact-source receipts in [PR187](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/pull/187).

## Observed failure and service state

The inspected service is `dis-platform` (`faa9bde3-a21d-4a5f-a287-35c1782fcdf1`) in the existing DIS Railway project `292b7f20-2c4a-46f3-923c-40d23f7842cc`, production environment `1e06df28-8f40-42c8-a658-8fbf2c503324`.

| Candidate | Actual deployment | Terminal observation |
|---|---|---|
| PR183, source `60be4c815626cc135b056b846bf9616e464e7828` | `aaf65f30-e7df-48fc-9477-d284796121bf` | Failed before promotion at 22:38:26 UTC, December 6 (4:38:26 p.m. Central) |
| PR184, source `b32062486172a6f5e23c69066d74e19f8c57430e` | `729ca9ac-e4ed-4633-abca-be0d3043716e` | Failed before promotion at 23:00:06 UTC, December 6 (5:00:06 p.m. Central) |
| Previous PR182 release, source `271743e5ab9dfa50b7f7e25263654b056cb59e25` | `f0eec34d-7e07-4aa7-bdce-6ec04fd939d4` | Still the active successful deployment at incident readback; one running replica, zero crashed replicas |

Both failed candidates returned `APPROVED_EXISTING_POSTGRES_REQUIRED` from `execution-schema-read-only`. The configured URL did not satisfy the allowed PostgreSQL protocol/non-Neon hostname check. The connector did not return credential values or the actual configured hostname; the evidence does not distinguish which URL condition failed. The checker rejected the URL before making a database connection. These failures therefore did not execute schema changes or activate a database provider.

In PR184's actual attempt, the private storage canary passed all nine checks, verified anonymous access denial, and removed its synthetic object. Its run ID was `7dbc623c-3e5c-4a54-8f22-3f7811ec6c23`. Storage success does not satisfy the separate database prerequisite. The single `node scripts/pre-deploy.mjs` entry continues to require both receipts.

A bounded review of the default environments of 13 connected Railway projects found these two recent failed attempts within the eight-hour review window; the other inspected environments had no recent failures in that window. This is not an accountwide or perpetual availability claim.

## Completed corrective action

The service's existing deployment watch patterns were retained and two exclusions were added:

```text
!apps/dis-platform/e2e/**
!apps/dis-platform/tests/**
```

Readback confirmed the settings. No service restart, source disconnection, credential change or new resource was required. Runtime source changes still qualify for deployment; automatic deployment has not been globally disabled. The schema, storage, identity and release checks remain enforced.

The effect was observed in actual Railway receipts:

| Merged source | Railway receipt | Result |
|---|---|---|
| PR186, `2d0699bfab1559767a558ab0f105af39ed541b34` | `bd6812cd-4c10-4138-86eb-b80132121f73`, created 23:17:58 UTC | `SKIPPED` |
| PR187, `3dc3bdedf2ec78ed30b555009d8fd47c22b4b8aa` | `203c4a82-9074-4887-9f12-a9ea7a6b9695`, created 23:36:53 UTC | `SKIPPED` |

PR187 passed all five exact-head workflows before merge. Its merged tree, `c20ddec6019aa478607cc776c439277319c54329`, matched the independently reviewed and tested tree. The public Chromium and iPhone/WebKit journeys reported no fatal page errors or DOM faults, and did not use any diagnostic exclusion. Adversarial controls separately verified that genuine faults remain fatal, including errors during the final awaited page operation; failed context closure also remains fatal. These public checks do not establish a successful real private session or database acceptance.

## Retained DIS data source identified

Two existing source records identify the historical dedicated DIS database project: [identity and data assurance](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/blob/3dc3bdedf2ec78ed30b555009d8fd47c22b4b8aa/apps/dis-platform/ASSURANCE-2026-10-29.md) and [live schema baseline](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/blob/3dc3bdedf2ec78ed30b555009d8fd47c22b4b8aa/apps/dis-platform/db/001_live_schema_baseline.sql). Provider control-plane metadata independently confirmed the following:

| Item | Observed identity/state |
|---|---|
| Historical project | `shy-term-41145132`, `dis-council-knowledge` |
| Retained main branch | `br-restless-fire-b8qxk6ah`, archived, reported logical size 34,275,328 bytes |
| Main compute | `ep-floral-cake-b86py2xn`, idle and disabled |
| Last reported compute activity | November 29 at 00:27 UTC; November 28 at 6:27 p.m. Central |
| Existing manual snapshot | `snap-wispy-pine-b82p4gsm`, `pre-dis-organization-activation-20261102` |
| Snapshot creation | November 3 at 01:23:07 UTC; November 2 at 7:23:07 p.m. Central |
| Snapshot source and size | Retained main branch; reported full size 32,481,280 bytes |
| Complete listed inventory | All seven branches archived; all seven computes disabled |

Only project, branch, snapshot and endpoint metadata were read. No connection string, password, private record, SQL query, export, restore, unarchive or compute activation was requested. The snapshot predates the main compute's later activity. **It is not a verified current or complete recovery point.** Metadata does not prove snapshot integrity, the contents of the later retained branch, or successful recoverability.

The existing DIS Railway project has no PostgreSQL service or database volume. The scoped operational records and provider inventory did not identify an approved non-Neon DIS destination or a separate exported database backup. This bounded finding does not assert that none exists elsewhere. Another project's database is not an approved substitute.

## Why an empty database is insufficient

The tracked migration sequence assumes a previously established application database. `001_live_schema_baseline.sql` creates seven base tables and defers some policies; later files depend on existing document/casework tables and the restricted application role `dis_app_safe`. The execution migration runner applies the fixed 006+007 bundle and records its receipt. It is not a full database bootstrap or a reconstruction of existing user records, authority, history and private-object references.

Consequently, pointing DIS at an empty service and running 006+007 would not constitute a completed repair. The authoritative schema, roles, policies and retained data need restoration or an independently reviewed complete bootstrap plus an explicit data-continuity decision.

The earlier keyless configuration in [PR172](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/pull/172) concerns opt-in Sigstore keyless verification of evidence provenance. It does not supply a PostgreSQL application credential, migration-owner authority, or an OpenRouter runtime credential.

## Remaining actions and closure evidence

| Action | Responsible role | Required evidence |
|---|---|---|
| Identify and approve the destination | DIS owner and release/database operator | Exact authorized non-Neon PostgreSQL target and resource/cost decision if new infrastructure is required |
| Establish the recovery method | DIS owner and database operator | An existing authoritative export, or explicit authorization for a recovery method consistent with the retired-Neon restriction; preserve later retained data before selecting an older snapshot |
| Rehearse restoration | Database operator with independent reviewer | Recoverable backup; schema, role, policy and record reconciliation; identity and private-object continuity; controlled single-writer cutover and rollback |
| Apply the execution migrations | Migration owner | Reviewed source SHA, bundle digest, atomic 006+007 receipt and verification through the actual restricted `dis_app_safe` principal |
| Validate the deployed application | Release operator and real account holder | Both actual predeploy receipts; real sign-in; existing-record read; private save and reopen after restart; cross-owner denial; attributed running revision |
| Activate separately approved inference/receivers | Respective credential and receiving-platform owners | Approved credentials and scope, positive and negative authenticated exchanges, durable quota and denial behavior, no unauthorized cost |

No step is marked complete solely because a service reports online, a source branch merges, a test fixture succeeds, or an old snapshot is listed. The remaining database and live-session evidence is the release boundary.
