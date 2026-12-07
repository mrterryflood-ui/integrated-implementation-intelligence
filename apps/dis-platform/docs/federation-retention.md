# Bounded federation body retention

The source implements an explicit maintenance invocation for transfer bodies belonging to accounts that never return to the application. Interactive cleanup remains in the existing organization workflow. Neither source path proves that a scheduled production sweep has run.

## What is removed and what remains

One invocation selects at most 500 unlocked eligible transfer rows. It removes only the redundant transfer `payload` after its recorded retention deadline, withdrawal/rejection, or successful inbound application. The recorded deadline is the earlier consent expiry, verified-link expiry or 30 days after admission. The sweep does not change a transfer's historical state, envelope, signature, receipt chain, subject mapping or consent. Already applied private evidence remains under its existing custody and review rules.

The database retains an append-only run record with the database session principal, exact declared source revision, run identifier, timestamp, requested batch and counts by reason. The command returns that run identifier and counts; it returns no person, tenant, record body, credential or database host. Repeating the same run identifier, source and batch under the same login returns the retained result without another purge. A conflicting reuse fails.

`globalBacklogVerified:false` is deliberate. A bounded batch, including a zero-row batch, does not establish that every expired physical copy has been removed. Locked rows are skipped, backups have their own policy, and the operation does not inspect independent downstream custodians.

## Authority and execution

Migration `009_federation_retention.sql` adds two roles without login or inherited authority. `dis_federation_retention_owner` owns the fixed security-definer function and has only the transfer-column privileges necessary for this purge, plus append-only maintenance audit access. It cannot change envelopes, receipts or clinical evidence. It has no members. `dis_federation_maintenance` may execute the fixed function and has no direct private-table or column access. The application role cannot execute the global sweep. The existing transfer-owner RLS policy is narrowed to the application role; maintenance uses its own policy rather than acquiring organization lookup privileges.

The existing explicit migration runner includes 009 in the reviewed bundle. It accepts exact recorded 006+007 and 006+007+008 prefixes, verifies them before upgrading, preserves their receipts and data, and records the new function definitions, ownership, ACLs, role attributes, policies, column grants and audit triggers in the verification fingerprint. No request or startup path applies DDL. The pre-deployment verifier now requires the complete four-migration bundle.

The deployment image packages the command before development dependencies are pruned:

```sh
node build/purge-federation-payloads.mjs plan
node build/purge-federation-payloads.mjs execute 100
```

`plan` is the default and makes no database connection. `execute` requires the existing approved destination policy plus `DIS_FEDERATION_MAINTENANCE_DATABASE_URL` and `DIS_FEDERATION_MAINTENANCE_SOURCE_SHA`. Before connecting, the expected maintenance SHA must equal the running release identity in `RAILWAY_GIT_COMMIT_SHA` or `DIS_RELEASE_SHA`; missing, invalid or conflicting identities fail closed. The receipt records the selected `commitSource` and explicitly labels this as declared runtime environment provenance. Operator environment declarations are not independent host or artifact attestation. The database URL must belong to a separately provisioned restricted maintenance login with membership in the execution role, no superuser/BYPASSRLS/role-administration powers, and no direct transfer-table access. There is no fallback to the application or migration-owner connection. Optional `DIS_FEDERATION_MAINTENANCE_RUN_ID` allows an interrupted invocation to be reconciled by the same retained identifier.

The command validates the exact installed function body against its packaged migration, checks its security boundaries, sets an eight-second statement timeout and one-second lock timeout, and runs one batch in one transaction. Connection setup is limited to five seconds and the client query deadline to ten seconds. A failed check or interrupted transaction reports failure, rolls back and releases the connection. A completed run is an operational retention receipt, not independent security certification or a clinical outcome.

## Accountable final activation

The platform release operator owns review and application of the additive migration, the restricted maintenance login and execution-role grant, protected credential custody, configuration of an existing approved scheduler, and alerting on failures or a sustained backlog. This patch creates none of those live resources and schedules nothing. After activation, the operator must retain an exact-source invocation receipt, verify counts and the audit principal, and demonstrate that the chosen cadence meets the applicable retention obligation, including locked records and backup policy. These operational proofs remain open until they actually occur.

Rollback stops the scheduled command or withdraws its execution-role membership while preserving the existing ledger, immutable run records and applied evidence. It must not restore a retired provider or claim that already purged copies still exist. The ordinary interactive application continues to enforce its own scope and expiry checks.

## Executed verification and limits

The focused tests execute the actual SQL/RLS migration and sweep across two synthetic organizations in PGlite. They verify batch bounds, actor attribution, conflicting/idempotent run identifiers, denied application and maintenance table access, denied function-owner role assumption, immutable run records, and preservation of signed history and applied private evidence. Schema tests verify both additive upgrade paths and catalog-drift detection. Command tests prove default planning does not connect and missing execution authority fails closed.

PGlite tests exercise PostgreSQL semantics inside the local engine. They do not establish production TCP/TLS, concurrent hosted workers, real scheduler execution, host termination timing, backup erasure, human or clinical acceptance. Those are separate operational receipts, not deductions from a successful build.
