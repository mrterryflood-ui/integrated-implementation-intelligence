# DIS current-data recovery — review candidate, December 8, 2026

## Decision

**HOLD for a specific scope amendment; no temporary worker, branch or endpoint has been created.** The replacement PostgreSQL destination is deployed and healthy, but its original records have not been restored. This package provides a client-only preflight/export worker and a concrete controlled recovery sequence. It does not yet implement or claim a completed production restore, restricted-role validation, operating migration receipt or application cutover.

The earlier recovery authorization names the **existing DIS main endpoint only**. The recommended procedure instead makes one temporary, exact-current child branch and a read-only endpoint, so the original application cannot resume writes when recovery begins. That is a material scope change and needs Terry's specific amendment. The proposed temporary resources remain within the existing one-time $5 ceiling; the permanent destination stays at the previously approved 1 CPU, decimal 1 GB memory, 5 GB storage and one replica, without HA or a plan upgrade.

## Canonical review artifact

This preparation-only candidate starts from canonical `main` at `7aabfac59fb43de2f97096ddd87466b16c64b87f` in `mrterryflood-ui/integrated-implementation-intelligence`. Its scope is this directory alone: the reviewed preflight/export source, synthetic tests, plan, sanitized observation receipt and content manifest. It does not change the application branch or PR 206. Publishing this draft does not authorize merge, deployment or execution. The reviewed `worker.py` and `test_crypto.py` are unchanged from the earlier package.

The Dockerfile now pins the official `ghcr.io/railwayapp-templates/postgres-ssl:18` image to `sha256:58db2cf85929b832458a19d6b6f2cde349726cc4bcddc04fcef529cca9de5d63`. The [official GitHub Packages version page](https://github.com/railwayapp-templates/postgres-ssl/pkgs/container/postgres-ssl/1713517076?tag=18), observed December 8, binds that digest to tags `18` and `18.7`, published December 7. It separately lists Linux amd64 digest `sha256:136fd99a16ad05e149c451c13411f2198ad590bea63989144fe870c285823ede`. This is publisher metadata provenance; no registry pull, container build or execution was performed to establish compatibility.

Engineering owner: the infrastructure recovery lane, coordinated by the root repair agent; source-copy and worker scope authority: Terry. The existing `IRON-ENG-001` acceptance rule applies. Reuse is limited to the already reviewed candidate, existing DIS project, deployed destination and private storage; no new governance runtime or application feature is introduced. Rollback of this preparation artifact is closing the draft or reverting its commit; live infrastructure is unchanged by that action. The next review is required before any temporary resource creation, and remains blocked by the specific amendment below, image rehearsal, remote preflight and the eventual real-source restore review.

## Verified work already completed

- Railway project `292b7f20-2c4a-46f3-923c-40d23f7842cc`, production environment `1e06df28-8f40-42c8-a658-8fbf2c503324`.
- PostgreSQL service `9082e8c0-6d3c-454e-b346-401cc7f804dc` deployed successfully as `ff8c0fe9-de9e-4674-97ab-5dfd359fe4f5`, created December 8 at 14:33:45.412 UTC.
- Live volume `49e14757-6fb8-462b-8fb1-1302381b8a17`, instance `70a6ccdd-9a64-4f38-b703-403fc04aad53`, reads back **5,000 MB**, mounted at `/var/lib/postgresql/data` in `us-west2`.
- Live server reports PostgreSQL 18.7 (`180007`), CPU limit 1, memory limit approximately decimal 1 GB, one replica and no public TCP proxy. It has no application tables. The empty destination has not been substituted for recovered data.
- The applied patch contained only the new database, its exact-capacity volume and sealing of an isolated recovery key. No application or existing bucket configuration changed. No staged changes remain.
- Independent key readback matched fingerprint `3dbb6e4ba9f1aee59dbdbee45f4020210aafc7f3013dc090a8d925b8f2d80e06` before sealing. The sealed shared variable `DIS_RECOVERY_ARCHIVE_KEY_V1_20261208` has no application reference. Ciphertext is proposed only under the existing PrivateOriginals `recovery/20261208/` prefix.
- An earlier newly generated, unused recovery key was unexpectedly visible in a dashboard change-detail observation. It was rotated before encryption or use. The replacement value was verified without being emitted. No pre-existing application credential or recovery dataset was involved. This is a containment record, not a claim that the earlier observation was secret-free.
- Original Neon endpoint `ep-floral-cake-b86py2xn` remains disabled/idle. No SQL, export, restore or activation of the source was performed by this work.

## Current execution-channel limitation

The existing signed-in Railway dashboard is accessible. The new PostgreSQL Console nevertheless reports `Disconnected`, `Connection failed` and `Connection lost`; one supported Reconnect attempt did not establish a shell. The Database UI remained at `Attempting to connect to the database`. Railway MCP can read database health but exposes no general SQL/import/shell operation.

A new CLI sign-in attempt was initially rejected by automatic approval review because the separate authentication route lacked explicit approval. A later continuation obtained the user's device authorization; the local Railway user session is now present. A fresh, bounded read-only `railway whoami --json` attempt still timed out after 15 seconds, exit 124, with no output. An earlier continuation recorded executor network-policy denial. This package does not bypass that network policy or expose a public database proxy.

## Exact amendment requested

Approve **one temporary current-data recovery copy** of Neon branch `br-restless-fire-b8qxk6ah` in project `shy-term-41145132`, named `dis-recovery-current-20261208`, with a single read-only endpoint capped at 1 CU; approve its automatic expiration no later than 110 minutes after creation and deletion of only this temporary copy after recovery. Keep every original endpoint disabled. Approve one temporary client-only Railway worker in the existing DIS production private network, capped at 0.5 CPU, decimal 0.5 GB memory, one replica, no volume, no public address, no cron, no automatic restart and at most 90 minutes per reviewed execution. Keep the cumulative recovery spend within the already approved $5 one-time cap and the permanent replacement within the existing $35/month cap. Preserve all original branches, records, identities, permissions and bucket objects.

This amendment does not authorize an application cutover with missing data or elevated runtime credentials. Each role/extension mapping and the final restored evidence still requires the already mandated independent review.

## Supported execution sequence

1. Obtain the specific scope amendment before creating any temporary resource. Verify the recorded official image pin, then build and rehearse the candidate. The supplied Dockerfile derives from the same official PostgreSQL 18 image but explicitly declares a client-only entry point. The original `postgres-ssl` database wrapper requires an attached PGDATA volume and runs database lifecycle operations; it must not be repurposed by falsifying its Railway environment or mount variables. No existing database image, entry point or volume is changed.
2. Create the worker as a staged service, set only its reviewed limits, `restartPolicyType: NEVER`, secret references from `recovery-plan.json` and phase `preflight`. Review the complete staged diff, then deploy only that service. Source credentials and source activation are absent from this phase.
3. Preflight verifies native PostgreSQL 18 tools, TLS over the private destination connection, no pre-existing user tables, the independently retained key fingerprint, authenticated encryption, private bucket PUT/GET, ciphertext hash, authenticated decrypt and plaintext hash. It emits only aggregate receipts. The encrypted synthetic canary remains until explicitly reviewed cleanup. A preflight pass is not a data restore.
4. Only after preflight and the scope amendment, capture all original endpoint states and original branch metadata. Call `create_branch(parent_id=br-restless-fire-b8qxk6ah, no_compute=true)` in the named project. Persist returned `parent_id`, `parent_lsn`, `parent_timestamp`, branch ID and creation time as provenance. Do not use the older November 3 snapshot.
5. Before any compute can run, set the temporary branch's `expires_at` to creation plus at most 110 minutes using the supported `update_branch` tool. Read it back. Set a project consumption backstop no greater than 6,300 additional active seconds, preserving unrelated settings. The December 8 observed project baseline is 0 active and 0 compute seconds; it must be refreshed immediately before this setting. Account for quota enforcement latency and do not claim this quota alone is an exact endpoint-disabled receipt.
6. Create the new branch endpoint with `type: read_only`, `disabled: true`, min/max 1 CU and the shortest supported idle timeout. Re-read its state, branch expiration, original endpoint states and project quota. If a read-only endpoint requires a writable primary or the provider cannot honor these bounds, stop and revise the plan. Do not silently enable the original source or add an unreviewed writable endpoint.
7. Bind the newly approved source connection string directly from the Neon connector to the worker's scoped secret variable. Never print it or place it in source, a command argument, the archive header or chat. The archive key and destination operator URL are references only on this temporary worker. The application receives none of them.
8. Switch the reviewed worker phase to `export`, with source provenance from the actual provider receipts. Enable only the temporary read-only endpoint and deploy the one-shot worker. It refuses the original production host, requires TLS `verify-full`, verifies `pg_is_in_recovery()` and a read-only transaction, then keeps an exported repeatable-read snapshot open while native `pg_dump` and independent catalog/table hashing run.
9. The archive includes custom-format database contents, schema, global role/ACL definitions without role passwords, role membership, policies, forced-RLS flags, table owners/ACLs, row counts, content hashes, sequence state, source provenance and a digest manifest. Sensitive records and raw database errors remain inside the encrypted archive; provider logs receive only bounded status/aggregate receipts. The worker uploads to an unpredictable unique recovery object key with overwrite refusal, downloads the ciphertext again, authenticates/decrypts it and compares hashes.
10. The coordinator executes `update_postgres_endpoint(disabled=true)` in a `finally` path after the export pass or any failure, and re-reads the state. The provider-side branch expiration is the independent backstop if the coordinator session disappears. Do not report shutdown complete without the endpoint-disabled or branch-expired readback and cumulative time/cost ledger.
11. Review the **actual** exported role graph, extensions, ownership, ACLs, forced-RLS policies, identity references and original-document references. Produce a digest-pinned, least-privilege destination role mapping. Do not replay provider administration grants indiscriminately; do not hide missing-role/ACL failures with `--no-acl`. The current package deliberately stops before this data-dependent decision.
12. A separately reviewed restore job reads the already verified encrypted archive, restores into the existing isolated destination with `pg_restore --exit-on-error --single-transaction`, preserves approved owners/ACLs and then verifies through an independent connection. Required evidence: exact physical-table counts and content hashes, sequences, objects/constraints, roles/memberships, RLS and forced-RLS flags, real restricted-role cross-tenant denials, identity continuity and original-document references. Run the canonical operating migration bundle and receipt checks with the migration owner; validate with `dis_app_safe`. Only then bind the application to the approved destination and verify the serving deployment.
13. Retain the verified archive and sealed independent key. Remove the temporary worker's source/elevated destination references, stop/delete only the specifically approved temporary worker/copy, verify all original endpoints remain disabled, and retain final receipts. No original data or bucket object is deleted.

## Cost and limits

The permanent destination's full allocated CPU, RAM and 5 GB storage correspond to approximately $30.75/month at Railway's published $20/vCPU-month, $10/GB RAM-month and $0.15/GB storage-month usage rates, before network usage. Actual observed database CPU and memory usage are much lower. No plan change was made.

At those same published minute rates, the proposed 0.5 CPU/0.5 GB worker running at both limits for 90 minutes costs approximately $0.03123 in compute. At Neon's published Scale rate of $0.222/CU-hour, a 1 CU source for 110 minutes is approximately $0.407. Temporary branch, storage and bounded egress charges must be included in the live ledger. These are planning calculations, not billing receipts or proof of the user's exact plan. The existing $5 ceiling remains a hard authorization limit; stop before any configuration or measured use could exceed it.

The local worker alarm is 90 minutes; the proposed source-copy expiration is at most 110 minutes; the recovery authorization remains at most 120 cumulative source minutes. Provider quota and expiration readback are required before enabling the copy. Source export is limited to a 512 MB archive, safely above the observed approximately 34 MB logical database but intentionally finite.

## Verification performed on this candidate

`python -m py_compile worker.py` passed. Four local synthetic cryptographic tests passed: multi-chunk round trip with independent nonces, tamper rejection with removal of partial plaintext, preservation of a pre-existing destination file, and wrong-key rejection without output. No real credentials or records were used by these tests.

The Docker image has **not** been built or run, remote storage has **not** been tested by this candidate, and no current-source dataset has been exported. The final restore script is deliberately **not implemented** until the real source catalog has been safely exported and reviewed; this package must not be presented as ready for unsupervised end-to-end recovery.

The official base-image digest is now pinned. The manifest binds all six payload files; its hash is recorded in the draft PR description. A hash records content identity, not a signature or evidence that a live recovery succeeded. The sanitized infrastructure observation remains dated December 8 at 16:12:29 UTC and must not be presented as a newer live probe. The candidate's local Python checks are rerun after copying into this dedicated review path. Application/UI and production tests are not claimed by this preparation-only change.

## Primary references inspected

- Railway volume sizing and billing: https://docs.railway.com/volumes/reference
- Railway resource prices: https://docs.railway.com/pricing/plans
- Railway secret variables and sealed values: https://docs.railway.com/variables
- Official PostgreSQL 18 template Dockerfile and wrapper: https://github.com/railwayapp-templates/postgres-ssl/blob/main/Dockerfile.18 and https://github.com/railwayapp-templates/postgres-ssl/blob/main/wrapper.sh
- Official image tag/digest binding: https://github.com/railwayapp-templates/postgres-ssl/pkgs/container/postgres-ssl/1713517076?tag=18
- Neon branch/copy behavior: https://neon.com/branching and https://neon.com/storage
- Neon consumption caps: https://neon.com/platforms
- Neon updated compute prices: https://neon.com/blog/major-compute-price-reduction-on-neon

The exact connector schemas for `create_branch`, `create_postgres_endpoint`, `update_branch`, `update_project`, `create_service`, `update_service` and `create_volume` were inspected during this work. The proposed calls are supported API operations, not simulated UI success.
