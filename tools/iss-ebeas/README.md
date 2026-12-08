# ISS-EBEAS v1.1 enforcement package

## Local research loopback — additive evidence.5 candidate

The [December 8 local-research supplement](../../docs/engineering/ISS-EBEAS-LOCAL-RESEARCH-2026-12-08.md)
defines `LOCAL_RESEARCH_LOOPBACK` with interpretation
`1.1.0-evidence.5-local-research-loopback`. Use this profile only for an exclusive
public/synthetic-fixture CLI and browser laboratory listening on `127.0.0.1`, with
explicit plaintext HTTP, no application identity and operator-managed unencrypted
local files. It rejects mixed runtime targets, sensitive data, uploads, remote
service/publication and operational hardware or telemetry paths. Existing profiles
and G8/G9 remain unchanged.

`platform.localResearch` is a strict declaration; see the schema for its fixed
values. Every actual CLI/web/legacy launcher must be listed in `entrypoints`,
including root files such as `app.py`. They automatically enter the validation
inventory and must appear in both independent reviews. Declaration checks and
file hashes do not prove that the runtime obeys the boundary.

`traceability.reviewedEquivalent` requires:

```json
{
  "mode": "CANDIDATE_SPECIFIC_OWNER_AUTHORIZED",
  "ownerAuthorizationPath": "docs/reviews/local-research-owner-authorization.json",
  "reviewPath": "audit/local-research-reviewed-equivalent.json"
}
```

The retained owner record has `version: 1`, `kind: SESSION_OWNER_AUTHORIZATION`,
the manifest's `repository` and `owner`, an actual recording date (`recordedOn`,
not an invented approval timestamp), `recordedBy`, `basis: SESSION_MESSAGES`, and
the original `statements`. Its `scope` contains `runtimeTarget`,
`interpretationVersion`, `procedure: CANDIDATE_SPECIFIC_REVIEWED_EQUIVALENT` and
`namedInstruments: ["HoundDog", "Bugbot"]`. `approvedProposal` contains its original
`repository`, full `revision`, repository `path`, local `retainedPath`, raw-byte
`sha256` and exact GitHub `url` at that revision. The record explicitly has
`candidateReviewGranted: false`, `deploymentGranted: false` and
`signature: UNSIGNED_SESSION_RECORD`. These false values distinguish procedure
authorization from evidence the owner has not supplied. Neither source strings nor
this validator authenticate the owner; retain the actual session authority.

Configuration may state unfinished experience/audit controls honestly; G7 still
blocks them. The owner record and retained original proposal are mandatory byte
inputs, while the two candidate review outputs below must remain outside
`validationInputs` and source roots. A directory containing either output is also
rejected to prevent self-referential digests.

Evidence must include `REQ-EBEAS-LOCAL-RESEARCH-BOUNDARY` and
`REQ-EBEAS-REVIEWED-EQUIVALENT`, alongside every existing requirement. The strict
`audit/local-research-applicability.json` review binds the repository, candidate
revision, source/validation/boundary digests, independent reviewer and time,
reviewed source references, zero unresolved scope findings and all nine executed
cases exported as `LOCAL_CASES`. Local runtime execution uses the existing
`staging` mode; this does not claim an external deployment. The applicability
check and local-boundary check must hash-bind the review, and every case artifact
must be hash-bound by the local-boundary check.

The strict reviewed-equivalent record binds the same candidate identity and the
owner-authorization artifact. It keeps HoundDog and Bugbot execution `NOT_RUN`
and results `NOT_VERIFIED`. Each actual instrument has an ID, name, version,
kind, runner, method, mode, reviewed file references, original artifacts and
limitations. All six `COVERAGE_KINDS` areas require a substantive independent
coverage disposition; executable boundary/regression instruments cannot be
static-only. Privacy, language/dependency and independent candidate review must
cover every declared entrypoint. The exact-candidate review instrument's runner
must be the final independent reviewer, distinct from the builder. Its check
uses `manual` mode and hash-binds the review, authorization and instrument
artifacts. Any missing, duplicate, stale, unknown or unresolved record fails.
`meaning: REVIEW_RECORD_CONSISTENCY_ONLY` is mandatory. This process substitutes
specific reviewed coverage; it never asserts that the named vendors ran.

Run the existing test command; it imports `local-research.test.mjs` with synthetic
acceptance-shaped fixtures and adversarial mutations. They test tooling behavior,
not actual product, vendor, human, security or release acceptance. The supplement
records the historical Lunar Sentinel authorization; adoption elsewhere requires
its own owner authority and candidate evidence. Build still reports release
`NOT_EVALUATED`; actual human tests, implementation evidence, authority, IRON and
valid signed provenance retain their existing gates.

This portable Node package implements the versioned ISS requirements contract. It
uses locked AJV dependencies without changing an application's dependency graph.
`iron_gate.py` is a byte-for-byte copy of the canonical IRON-ENG-001 receipt validator;
its SHA-256 is retained in `origin.json`. The existing IRON checks are not replaced.

## Run

From the repository root:

```sh
npm ci --prefix tools/iss-ebeas --ignore-scripts
node --test tools/iss-ebeas/gate.test.mjs
node tools/iss-ebeas/gate.mjs --stage build
node tools/iss-ebeas/gate.mjs --stage evidence
node tools/iss-ebeas/gate.mjs --stage release
```

The TS entrypoint `scripts/iss-audit-gate.ts` delegates to the same implementation
for repositories that already have a locked `tsx` runner. Do not install an
unversioned runner through `npx` during a release. The default invocation is the
strict **release** stage; unknown options fail.

| Stage | What runs | Honest successful result |
| --- | --- | --- |
| `build` | Strict manifest/risk target validation, actual source-root enumeration, scoped heuristic findings, checklist/test-path configuration, active-runtime artifact configuration | Configuration checked; release `NOT_EVALUATED` |
| `evidence` | Build checks plus exact source revision, signed-manifest preparation inputs, executed-check metadata and artifact digests, actual-user attempt metadata, measured budgets, SBOM, security findings, applicability, authority, existing IRON receipt | Evidence consistency checked; `PROVENANCE_PENDING` |
| `release` | All above plus actual `gh attestation verify` over the evidence manifest with pinned repository, workflow, source revision and GitHub OIDC issuer | `EVIDENCE_CHECKS_PASSED`; deployment, store approval and user outcome remain separate |

Each invocation writes `audit/attestation.json` when that fixed output path is
safe and writable. The receipt's `sha256Attestation` is a canonical-JSON integrity
digest; `signature: UNSIGNED_LOCAL_RECEIPT` is explicit. Malformed/missing manifest
or schema inputs produce a failure receipt. Unsafe output links are never followed;
the process exits nonzero and reports the failure instead.

The source scan records only paths and finding codes, never matched secret values.
It scans the declared roots, not the entire dependency/history graph. A component
name cannot excuse an OS permission call. Heuristic findings require independent
disposition and executed test evidence before release; no pattern matches is not
proof of secret absence, motion quality, permission sequencing or accessibility.

## Evidence transport contract

Release evidence is generated by actual test/build/review owners, retained as a
CI artifact, and imported into the `audit/` directory by the repository's bounded
release-evidence importer. It is not committed to source to solve a self-referential
commit hash. Never place real patient/customer data, tokens, session state, private
keys or participant identities in these artifacts. Human testers use nonidentifying
pseudonymous participant IDs and consented, protected original evidence.

Required files:

- `audit/ebeas-evidence.json`: manifest binding the full source revision, repository,
  scanned raw-byte `sourceDigest`, builder, timestamps, requirement results and
  original artifact hashes.
- `audit/iron-receipt.json`: the canonical IRON candidate receipt. Its SHA-256 is
  included as `ironReceiptSha256` in the EBEAS evidence manifest.
- Original build/test/browser/DB/review/security/applicability artifacts, all at
  bounded relative paths and referenced with SHA-256 digests.
- `audit/ebeas-evidence.sigstore.jsonl`: the actual Sigstore bundle produced after
  the `evidence` stage passes. A boolean or locally constructed checksum cannot
  replace this signature.

The evidence manifest has `version: "1.1.0"`, `revision`, `repository`, `createdAt`,
`builder`, and `checks` keyed by the checklist's requirement IDs. Every applicable
pre-promotion row must have `status: "PASSED"`, the exact `revision`, `executedAt`,
`method`, `runner`, a truthful `mode` (`static`, `synthetic`, `staging`, `live`, or
`manual`) and a nonempty `artifacts` array of `{path, sha256}`. Executed journey,
identity, persistence, isolation and audit checks also require nonzero
`executedCases`, zero `failedCases` and zero `skippedCases`; static claims cannot
discharge them. Extra declared requirements are retained. IRON/provenance/release
are evaluated by their own gates; deployment/live observations remain explicitly
post-promotion obligations.

Additional required evidence sections are documented by `validateEvidence()`:

- `measurements`: named device/network/workload, percentile 75, nonzero sample and
  INP sample counts, positive measured `fcpMs`, `inpMs`, `firstValueSeconds`, and
  `sustainedFps` meeting the declared targets.
- `userAcceptance`: actual human status; declared primary persona represented;
  bounded per-persona `attempts` with unique pseudonymous IDs, first-time status,
  completion, assistance count, first-value/full-outcome seconds, and a path to a
  hash-bound attempt artifact. At least three completed unassisted first-time
  attempts per persona must meet the declared clocks. Preserve unsuccessful
  attempts; a missing observed value is null for a failed attempt. The reported
  first-value p75 must match the retained attempts.
- `security`: zero open critical/high findings, an actual successful secret scan,
  and the parsed, hash-bound SBOM path. SBOM configuration is not a vulnerability
  scan and neither is this package's limited source heuristic.
- `cryptography`: actual trust boundary, key custody, recovery/revocation and,
  where required, independently reviewed CMVP certificate/module/version/
  operating-environment/approved-mode evidence. TLS is not payload E2EE.
- `approval`: distinct authorized approver, exact revision, authority reference
  and environment. This metadata does not authenticate a human; preserve original
  authority evidence and protected promotion controls.
- Empty `unresolvedFindings`, and independent `staticFindingDispositions` for
  every scoped heuristic finding with substantive rationale and test evidence.

The fixture helper creates deliberately synthetic and fabricated claims to test
rejection boundaries. **It must never produce product acceptance evidence.**

## Signing and remaining trust boundaries

The release workflow validates the original successful same-repository,
same-revision run and bounded artifact archive before checking its contents.
After evidence validation, the pinned GitHub attestation action signs the evidence
manifest; the verifier checks the resulting bundle. The manifest binds original
artifact hashes, including the built artifact retained in the IRON build receipt.
The hosting step must promote that verified artifact or provide an equivalent
exact-build binding; rebuilding arbitrary source afterward is not that proof.

`gh attestation verify` must be available in a trusted toolchain. The development
container's old CLI cannot execute it; negative tests demonstrate fail-closed
behavior, not successful cryptographic verification. GitHub's private-repository
attestation entitlement and protected environment configuration must be checked
in each repository. No upgrade, secret, signer entitlement or environment approval
is fabricated by this source package.

### Keyless alternative for G9 (owner-approved, opt-in)

Where GitHub artifact attestations are not available to a repository, set
`traceability.provenanceVerifier` to `SIGSTORE_KEYLESS_COSIGN`. The default,
`GITHUB_ARTIFACT_ATTESTATION`, is unchanged for every repository that does not
opt in. The protected release workflow then signs the evidence manifest with
`cosign sign-blob --yes --bundle audit/ebeas-evidence.sigstore.jsonl
audit/ebeas-evidence.json` using the runner's GitHub OIDC identity. G9 runs
`cosign verify-blob` with the same pins as before: GitHub OIDC issuer, the
manifest's repository, its signer workflow on `main` or `master`, and the exact
source revision. It also requires a transparency-log entry and the certificate's
`github-hosted` runner claim. `cosign` must be present in the trusted toolchain;
its absence fails closed. The public Sigstore transparency log records the
repository and workflow names. Unit tests use a stand-in to observe the pinned
arguments and the real `cosign` to reject a fabricated bundle; acceptance of a
real signature is established only by an actual protected workflow run.

G9 verifies private, read-only temporary snapshots of the bundle and the exact
evidence bytes parsed by G7. Original files changing during verification cannot
substitute a different certificate or evidence package. The snapshots are removed
on success or failure. Runner policy reads the actual X.509 extension
`1.3.6.1.4.1.57264.1.11`, not matching bytes elsewhere in a certificate; missing,
ambiguous or malformed certificates fail closed. Certificate parsing is not
signature verification: the trusted `cosign` binary and Sigstore trust roots
still establish signature, issuer, identity, source and log authenticity.

Signing authenticates origin and integrity; it does not prove that test reports,
participant records or legal claims are true. Independent reviewers inspect the
original producer receipts and instrument fit. Source-controlled workflow files
alone do not configure GitHub required checks, protected environment reviewers,
Railway automatic promotion, Replit publishing or App Store/Play Console authority.
Those integration gaps remain visible in the repository adoption record.

Owner: Terry Flood, portfolio authority; repository maintainers implement and
independent reviewers verify. Re-run affected requirements after source, runtime,
SDK, policy, threat-model or data-flow changes. Maintain rollback, original evidence,
current primary-source standards and a named operational successor.
# Additive anonymous-static interpretation

`WEB_STATIC` uses `1.1.0-evidence.2-static` and a strict `platform.staticDelivery` declaration. It is only available for anonymous, read-only commercial/civic web delivery. Existing application manifests keep `1.1.0-evidence.1` and all of their existing authentication, encryption, framework, runtime and risk requirements.

This corrects scope representation, not release authority. Every original evidence requirement remains required. Static release additionally requires a hash-bound `STATIC_DELIVERY_APPLICABILITY_REVIEW` for the exact revision, source digest, entrypoints and declared boundary, with an independent reviewer and executed absence checks. Missing or unreviewed scope, failed tests, high vulnerabilities, absent real-user evidence, invalid IRON acceptance or unsigned provenance still fail. `node --test tools/iss-ebeas/gate.test.mjs` includes both ordinary-profile and static-profile regressions.


## evidence.3-validation: stack-neutral input coverage

The [validation/mirror contract](../../docs/engineering/ISS-EBEAS-VALIDATION-MIRROR.md) adds `traceability.validationInputs`, a raw-byte inventory independent of programming language. Mandatory anchors include the manifest, schema, gate tooling, source roots, configured suite/checklist and signer workflow. Explicit inputs cover repository-specific tests, dependency locks, workflows and build configuration. `G4-VALIDATION-INPUTS` inventories these bytes; it does not execute them. Evidence/release requires a matching `validationDigest`, in addition to existing source, artifact, IRON and signature checks. Legacy interpretation receipts retain their earlier scope.

Run `node tools/iss-ebeas/mirror-integrity.mjs` to compare files with the recorded canonical inventory, then `node --test tools/iss-ebeas/gate.test.mjs` to execute shared regressions (including validation and mirror negatives). Independently compare `origin.json` to the reviewed canonical candidate; the hash list is not signed and does not establish provenance on its own. Preserve runtime-specific tests and the existing separate build, evidence and release boundaries.

For v3, `scanRoots(root, roots, {requireRecognizedSource: false})` may return zero heuristic matches and `unrecognizedSourceRoots`; this is not a clean security/UX scan. `inventoryValidationInputs` independently requires meaningful nonempty scope and binds unfamiliar formats. Use the appropriate language tools for semantic checks.


## Authenticated browser SPA — proposed additive interpretation 1.1.0-evidence.4-authenticated-spa

This profile applies only to a commercial/civic online-only browser application with protected PUBLIC/PII records, an authorized server-readable payload boundary, email-code authentication and server-side HttpOnly cookie sessions. It does not describe anonymous static delivery, a PWA, native/edge runtime, PHI, CUI or ITAR processing. The runtime must be declared exclusively as `WEB_AUTHENTICATED_SPA`; `platform.authenticatedSpa` declares the online-only boundary and actual browser/server entrypoints. This interpretation retains the v3 validation inventory.

Configuration may record false values for unresolved empty-state, spring-motion, reversible optimistic UI, light/dark and immutable audit controls. These are explicit open requirements, not waivers: G7 refuses evidence/release until all are closed and the applicable framework target is established. The profile does not falsely claim offline private application functionality or client-to-client E2EE where the authorized server must read and process data. No private offline cache, fail-closed disconnection/recovery, TLS 1.3, protected server storage, key custody and account deletion remain required. The independent scope review must justify the boundary and determine its suitability for the actual data, legal obligations and threat model. All existing release, identity, isolation, performance, human, security, IRON, protected-source and signed-provenance controls remain in force.

The new `REQ-EBEAS-AUTHENTICATED-SPA` check requires executed staging/live scope evidence. The independently reviewed applicability record binds the exact revision, repository, sourceDigest, validationDigest, boundaryDigest, reviewed entrypoint hashes, reviewer, time and zero unresolved findings. It must include passed, non-skipped, artifact-bound cases for authentication denial; email-code expiry, replay and rate limiting; session cookie/CSRF; cross-member denial; logout/revocation; honest offline/recovery; no private client cache; server storage cryptography; deletion and retention. The verifier and builder remain distinct. Scope metadata consistency does not establish the truth of observations. A build PASS is NOT_EVALUATED, not acceptance. This candidate requires independent standards review before adoption; it neither approves TradeSpark nor changes existing product release authority.



## UCD/implementation-science evidence supplement (2026-12-03)

The executed-evidence gate also checks `implementationScience` against the [supplement contract](../../docs/engineering/ISS-UCD-IS-SUPPLEMENT-2026-12-03.md). Missing context, fidelity, rollout, measurement or independent evidence blocks acceptance. All synthetic fixtures remain unit-test data. Run the existing `npm test`; the supplement is included, not a separate release pipeline.


## Portable private-repository release — candidate protocol (2026-12-02, reconciled 2026-12-06)

The native GitHub protected-main, environment-approval and artifact-attestation path remains unchanged. Private repository plan limits and unavailable Replit API credentials do not waive source integrity, actual approval or signed provenance. This additive candidate is restricted to FinLitSpark and TradeSpark Pro and requires standards and operational acceptance before live adoption. Source merge is not deployment or evidence that GitHub main is protected.

The alternative protected boundary is controlled by the release owner outside the source repository: a pinned Ed25519 public-key policy for the builder, reviewer and owner roles, bound to the existing Replit project; an owner-pinned exact source revision and signed envelope digest; and a trusted verifier copy whose digest and launch command are pinned independently of the mutable synchronized checkout. The builder's identity and signing key must differ from the reviewer and owner. Under the controlling December 4 owner amendment, the owner may also be the human reviewer, using the same pinned identity and key for both roles. Different claimed principals cannot share a signing key. All three role signature files remain mandatory, including when the same owner fulfills review and approval; standing source-merge authority is not an actual review record or a signed artifact authorization.

No signing private key, production credential, raw evidence or approved envelope is committed to GitHub or placed in an untrusted build environment. No automatic fallback from failed native verification is permitted. An unprotected branch may store candidate source but cannot authorize a portable promotion. If the host cannot prevent a synchronized checkout from changing the trusted launch command or reading production secrets before verification, this transport is not accepted.

Use the existing locked application build, full dependency audit, privacy-redacted evidence importer, G1–G8 evidence checks (including the UCD implementation supplement), and IRON validator. The portable builder produces an unsigned packet only after actual evidence checks pass, with exact source, source/validation digests, original evidence digest, executed gate receipt, compiled artifact, activation helpers and target identity bound together. Each role's authorized signer checks the exact manifest and corresponding source or observations within that role before signing its raw bytes with the policy-pinned key. The reviewer, including an owner acting in that role, must verify the actual evidence; synthetic tests and a PASS string are insufficient. G7 records the SHA-256 of the exact evidence bytes it parsed. Both the portable builder and host verifier require that receipt digest to match the signed manifest's original-evidence digest; a post-G7 reread cannot silently substitute different evidence. Raw evidence remains outside the packet. The trusted host verifier checks all three signatures, pins, actual calendar validity, required gate receipt, file sizes and SHA-256 of every payload before materializing verified byte snapshots in a private temporary directory. It executes only the signed helper. Successful packet verification is not deployment, user acceptance or independent certification.

The owner retains the trust policy and envelope/revision pins outside Git, revokes a release by removing or changing its pin and stopping affected serving instances, and separately authorizes rollback to a still-valid signed packet. Expiration is enforced on each new prepare/start; static publication and already-running servers require separately controlled expiry/revocation monitoring. Existing database/identity, authenticated application, licensed-data, recovery, backend compatibility, cost and live acceptance checks remain required. The native release workflows remain fail-closed; this protocol does not manufacture environment approvals, run IDs, attestations, licenses, human tests or signed receipts.

### Portable packet operator contract

Use the product runbook `docs/portable-release.md` from the exact reviewed application revision. The portable verifier supports `build`, `verify`, `prepare` and `start`; its build command runs only on a clean disposable checkout on a trusted workstation with no production credentials. The exact package-manager install and full dependency audit remain mandatory. The packet is unsigned until the actual authorized role signers review and sign it. Never use fixture keys or receipts outside tests. The source tests exercise both product packet contracts with real ephemeral Ed25519 signatures over explicitly synthetic payloads; they neither run the product build recipes nor authorize a host activation.
