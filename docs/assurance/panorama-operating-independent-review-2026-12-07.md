# Panorama operating work — internal source review

**Review date:** December 7, 2026, America/Chicago; execution observations extend into December 8 UTC.  
**Reviewer:** internal agent `/root/connection_acceptance`. **Base:** `079b6fe5b2a001b593f7465ffa5ce66f46e42c1a`; the examined changes were uncommitted at review time. The final candidate manifest and CI must bind these file identities to the published revision.  
**Authority and limits:** this is concrete internal review and executed test evidence. It is **not Cursor Bugbot, a named external-provider review, owner review, or an owner-approved equivalent**. It does not satisfy those separate requirements by assertion. The reviewer built the connection-acceptance feature and the scanner-verifier correction; those portions remain builder evidence, not independent review of the reviewer's own work.

## Scope and observed disposition

| Area inspected | Finding, action and verification |
| --- | --- |
| Owner operator command, request validation and tests | Independently reproduced acceptance of impossible `2026-02-30T00:00:00Z`, normalized by JavaScript to March 2. Root added strict ISO calendar round-trip validation and negative cases. The later owner/schema/predeploy run passed. The command remains separate from web routes, rejects application-role self-grant, matches the exact request digest and existing root, and preserves conflicts. Its unsigned receipt explicitly does not authenticate external identity evidence or the running source/deployment assertion. |
| Shared CMS admission, migration 016 and registered public route | Independently executed normal, denial, rollback, quota and route tests. No family body or key enters the ledger. Cookie deletion does not bypass the global limit. Reproduced a 40-day-old row surviving a denied admission because cleanup rolls back with that transaction. Operating instructions now say cleanup occurs on the next successful admission; no exact 30-day deletion guarantee is claimed. Limits count preview operations, each potentially containing multiple CMS HTTP calls. |
| Migration 014 and operating-schema scanner privileges | Independently reproduced a real escalation gap: granting a `NOINHERIT CREATEROLE` role to the scanner left schema verification passing while `pg_has_role(scanner, role, 'SET')` was true. With root authorization, this reviewer added a verifier denial for all upward memberships and a fingerprint of the full incoming membership graph, including indirect worker-group members, role attributes, grantor and grant options. The document agent added the migration preflight. New regressions passed. These corrections require a separate final candidate review; this reviewer does not self-certify them. |
| Historical migration compatibility and family independence | Reviewed the scoped catalog checks and executed upgrades from reviewed 006–007, 006–008, 006–010 and 006–012 prefixes. Existing receipts/control data were retained, repeated application was idempotent, unrecorded/conflicting states failed, and family/contribution readiness remained independently reported. The operating fingerprint is added only for the new operating scope; historical snapshot serialization is preserved. |
| Native PostgreSQL catalog arrays | Root's native rehearsal exposed `name[]` arriving from the `pg` driver as a string. Reviewed the correction to three validation queries using `roles::text[] AS roles`. Fingerprint snapshot queries were unchanged. This corrects driver interpretation without rewriting historical receipt semantics. |
| Predeploy entry | Reviewed and exercised the actual child-process entry. It requires all 11 migrations and new readiness flags, rejects silent plans/malformed receipts, checks storage source identity and cleanup, and fails on child errors/deadline. It does not apply migrations or activate providers. |
| Helper-contact contract, v2 SQL and UI | Read-only independent review found no blocking privacy or evidence-state defect. Fixed choices exclude names, free text and reply contents; v1 shape is preserved until explicit helper interaction creates v2. Replies remain household reports, with no dispatched referral, authenticated partner acceptance, reservation or verified capacity claim. Positive-offset browser calendar dates can disagree with strict server UTC dates; that context is explicitly unaccepted in the participant protocol. U.S. Central boundary browser evidence is separate from worldwide support. |
| Native rehearsal harness | Reviewed loopback-only setup, independent connections, actual restart, dump/restore, restricted-role verification and safe shutdown. The inspected root-produced PostgreSQL 18.7 receipt reports 20 connections, four admissions, 16 denials and preserved counters/receipts after restart and restore. Restore is to a second database **in the same cluster with preexisting global roles**. It does not establish independent-cluster role recovery, production recovery or remote TLS/identity. Root added that limit and changed shutdown failure to a failing receipt status. A final rerun is required for the final runner hash. |

The scanner-grant preparation procedure now requires reviewed worker grants before the catalog receipt is pinned; a later grant requires reviewed migration/receipt renewal. `NOINHERIT` is not treated as a substitute for controlling `SET ROLE`.

## Commands this reviewer actually executed

Working directory: `apps/dis-platform`. Counts below overlap and must not be added into one independent-test total.

| Executed command | Observed result |
| --- | --- |
| `node --import tsx --test --test-concurrency=1 tests/contribution-owner-operator.test.ts tests/coverage-preview-capacity.test.ts tests/coverage-public-route.test.ts` | 10 passed; zero failed/skipped. Synthetic PGlite and provider transport. |
| `node --import tsx --test --test-concurrency=1 tests/execution-schema.test.ts tests/pre-deploy.test.ts tests/contribution-owner-operator.test.ts` | 16 passed; zero failed/skipped. Includes corrected owner-date validation. |
| `node --import tsx --test --test-concurrency=1 tests/operating-schema.test.ts tests/execution-schema.test.ts` | 15 passed; zero failed/skipped. Includes corrected role graph and historical upgrades. |
| `node node_modules/typescript/bin/tsc --noEmit --pretty false --incremental false` | Exit 0, no diagnostics after the new test result types were corrected. |

Additional isolated reproductions used `node --import tsx --input-type=module` with PGlite. Observed outputs included the impossible calendar date normalization, one retained 40-day-old usage row after a denied admission, and `verification: PASSED` with `member: true, can_set: true` before the scanner fix. No remote database, real provider, credential or production operation was performed by this reviewer.

The PGlite concurrency test uses one engine with serialized transactions; it alone does not demonstrate independent PostgreSQL connections. The separately executed native harness provides that additional synthetic observation. At inspection, its earlier receipt identified runner `8a25a1e8169baf16f10c3ed2cbcc1dbe0c58c1afded794d19cc6d5765531ea09`; the subsequently reviewed runner below adds limit/shutdown reporting. Do not relabel the earlier receipt as execution of the later bytes.

## Exact examined file identities

Paths are relative to `apps/dis-platform`. Hashes identify the reviewed working-tree bytes, not a signature, deployment or independent certification. Later changes require renewed review of the affected scope.

| File | SHA-256 |
| --- | --- |
| `scripts/contribution-owner.ts` | `bbfc173bc4f95606be2673be3ddb8d2caf40de78645ebc456f22e9de93d93bad` |
| `tests/contribution-owner-operator.test.ts` | `ee6602b1e95b7ec294e22e8be4b789596620a0226e85c861a02251299924db44` |
| `lib/coverage/preview-capacity.ts` | `32cef024a04b719c008cff4da01013a99d4cf7ca5483500d25869d5acaa0a729` |
| `db/016_marketplace_capacity.sql` | `7f5800cab622a0b461cda7260feb013eca5f6e92f021dddaa6fd64b6bdc306d6` |
| `app/api/coverage/marketplace/route.ts` | `0624050d150db64e63ca506a567496990f052a58629531cd7e1b70d21d1b1a18` |
| `tests/coverage-preview-capacity.test.ts` | `f60b475bd916e4c1860e7c4bcf6e833df92a3305a8358bc1e8e366677835b665` |
| `tests/coverage-public-route.test.ts` | `6b0d3f29d40bf6c4711d73ee2ec77bd8454407d0837d3bab259f4caac3e832b6` |
| `scripts/operating-schema.ts` | `7bc90a769f26649a2215564a058e707212666c80f33d100481ed8a972dfe914e` |
| `tests/operating-schema.test.ts` | `0bf92abcdbb7384face1facad988af9b4ef64f869b608353f430ddee035e26d6` |
| `scripts/execution-schema.ts` | `0c1518fbaca51618ac23512de31035aef22f6b810f329664a3bf06fc5dabb309` |
| `scripts/connected-schema.ts` | `ff571edd3ca7e601e5527d2553ac6eb20f9270a1d37d3f72f9e1d4d38f063ca5` |
| `scripts/pre-deploy.mjs` | `b99773321727e3098e97a4142c171893e046e0c043a48bd29030bfc5e79a517f` |
| `tests/execution-schema.test.ts` | `95e50bfa82f892a2a22159aaadf5229f6f554707ac947ee5ffd0ef70d605a93c` |
| `tests/pre-deploy.test.ts` | `dae8e03e856e654bde50c7a64416c155dbeba763cd9515565bdf080188a1ef2d` |
| `db/014_contribution_documents.sql` | `ca2cb213fbff020639a3625f08e11cedc5d7a72ff616183c41978cd9ccbeac7e` |
| `lib/coverage/helper-contact.ts` | `447a1e47b00d9fd7e968c72170a339dd7b0497514ece78b3be633b951eec3b3a` |
| `lib/coverage/contracts.ts` | `cbf026149fa16ca3690a6aaba5629d4c9cc750a2e3dead6f768301be8b69d8f7` |
| `app/coverage/helper-contact-fields.tsx` | `6c75de63bc2fc8762ffd4ba1a42e6bbd85145061426fe0586b7af186ef5ca457` |
| `db/015_coverage_helper_contact.sql` | `442d0ad858c3cff8c1b24b01cec9dddf5ec38554563c5bdaa3f2eb8241c769c9` |
| `tests/e2e/operating-postgres.ts` | `18cc6f145e41fb4265f3a84dc6b315a76303b568c8a7dd4359f37c1675c2bcaf` |

## Remaining acceptance boundary

The findings above have concrete dispositions; no broader certification follows. Final exact-candidate regression/build/security results, the applicable named-review or expressly approved equivalent route, authorized source promotion, production data/recovery/identity, separately operated real scanner, Terry's credentialed steps 6–7 and actual first-time participant/partner observations retain their own evidence requirements. A green internal review cannot manufacture any of those observations.
