# Wraparound execution: implemented repairs, remaining gates and capacities

## Decision

This is the source implementation and verification record for the December 6 repair. **It is not a declaration that the complete national Wraparound system is operational.** Source merge, deployed schema, configured recipients, authenticated exchanges, actual service delivery and measured outcomes require different evidence.

GitHub remains authoritative. The earlier consultation/inquiry-to-planning change, PR181, passed its four hosted workflows and merged as `920484d7aa65dc932db74bf94de67fd1e09caab2`. This repair preserves that source, including the scientific correction and the generic PostgreSQL client. No new Vercel service, Neon activation, paid provider, patient-data exchange, referral or external submission is authorized or performed by this record.

## Implemented engineering repairs

| Gap | Implemented behavior | Evidence and practical boundary |
|---|---|---|
| Work stopped after the first capability batch | Owner-private PostgreSQL run records retain the original input, every batch, failures, retry history and current version. All selected/deferred capability IDs are visited in bounded batches. Users can reopen, advance, retry or recover an interrupted run and download all retained originals. | Registered route and PostgreSQL-compatible RLS tests cover another-owner denial, version conflicts, competing claims, atomic accounting, restart and expired-worker recovery. Desktop/mobile component execution visits 23 capabilities in three batches and resumes after refresh. Production schema application remains separate. |
| Interrupted work could look complete or be repeated invisibly | A 90-second lease guards a single in-flight worker. Recovery records unknown read/request counts, consumes an attempt and requires explicit retry. Late workers cannot commit after lease expiry or a version change. | The ledger explicitly distinguishes recorded requests from interrupted requests whose count is unknown. A failed network receipt is not a successful exchange. |
| Council reused only the first live batch | The Council route can load an exact owner-owned saved run and version, verify the current input scope and consent, reject an active lease or changed version, and use all retained batches. | Originals remain separate from the disclosed bounded model projection. Omitted evidence IDs are reported. A saved run does not confer source authenticity or independent claim verification. |
| Depth increased output without preserving longer work | Quick/Standard/Deep/Research question limits now apply consistently through the Council UI, API, consultation bridge and case save/edit/reopen path. Smaller depth retains the user's text and prevents execution until it fits. | A 9,931-character private question passed desktop/mobile component execution; an exact 10,000-character question passed registered create/edit/reopen handlers. Late responses after editing are discarded. |
| The source register silently kept only 16 records | Up to the full admitted Research register of 48 platform plus 24 scholarly sources survives the snapshot, methodological review, package and Word source register. Export preserves admitted excerpts through 16,000 characters instead of shortening them to 500. | A regression retains all 72 IDs and the final long-excerpt marker in actual Word XML. Oversized registers/excerpts are rejected explicitly. Full-text validity is not inferred from retention. |
| Retired inference routing and shared public allowance | Explicit OpenRouter configuration and live zero-price catalog verification replace retired transport activation. Durable caller/global reservations, idempotency, dispatch and settlement distinguish known unsent work from unknown executed work. | Missing/disabled configuration emits no inference request. Exact returned model, no paid fallback, no data collection, context bounds and provider-price hold are tested. A missing usage cost remains unknown. No live credential or inference was activated. |
| RPLICE methods existed without a DIS execution path | The private implementation-assessment route calls actual public fidelity and triage contracts with generic step IDs, typed values and separately approved consent. It validates returned arithmetic, checkpoints, provenance and source revision. | Actual registered route and adapter tests exercise positive and negative responses. No local step description, identity, tenant or private question is transferred. This stateless assessment does not persist a RPLICE checkpoint or grant human approval. |
| Business/Hazard binding paths did not match the reviewed receiving host | The Business reader supports its reviewed public MCP transport on Railway. HazardAware uses its existing `earthdetectionreporting.com` serving domain. | Receiver denials and empty evidence remain explicit; a reachable endpoint is not substantive source evidence. Alert/submission operations are excluded. |
| Civic and active Funding had no executable reviewed caller | Dedicated signed, public-only readers now bind the exact inspected Civic and active PWA contracts. Unknown fields, private extras, unsupported geography and invalid provenance are rejected. | See `REVIEWED-PARTNER-BINDINGS-2026-12-06.md` for exact receiver revisions, signature fixtures and dedicated enrollment requirements. The broader private funding qualification capability remains unbound. |
| Schema changes lacked a concrete operator path | `scripts/execution-schema.ts` plans, applies or verifies the fixed 006+007 migrations with explicit source/digest binding, an advisory lock, one atomic transaction, recorded migration receipts and RLS/role checks. | No request handler or application startup performs DDL. Existing target tables without a matching receipt are rejected. No database URL is invented or provider created. |
| Ordinary case edits lacked the origin check used by research edits | All case POST/PATCH mutations now require the canonical exact application origin before body processing and database writes. | Missing/foreign-origin tests prove no ordinary case is written. Clerk identity and database row ownership remain independently enforced. |

## Capacities that deliberately remain

These are explicit execution or retention boundaries, not proof of completeness. Larger limits do not make weak evidence stronger. Oversized content is rejected or its bounded projection is disclosed; original saved execution batches are retained separately.

| Boundary | Current implemented limit | What happens at the boundary |
|---|---|---|
| Ecosystem run | 64 selected capabilities; at most three attempts per capability | Invalid/oversized requests fail. Retry exhaustion remains visible. |
| One continuation batch | Eight capabilities, 12 shared network requests, 30 seconds, 262,144 bytes per response | Remaining capabilities continue in later batches. Interrupted/unknown dispatch is recorded rather than treated as zero. |
| Retained run | 8,000,000 encoded JSON bytes; list of 20 recent runs | Oversized state is rejected without truncation. Complete retained records can be reopened/downloaded. |
| Private ecosystem/assessment daily allowance | Existing 20-per-day accounting | Claim and quota changes are atomic; idempotent requests do not receive a second dispatch. |
| Question length | Quick 1,000; Standard 3,000; Deep 6,000; Research 10,000 characters | Smaller-depth selection retains the original text and disables an oversized submission. |
| Private Council evidence | Quick/Standard 12 platform + 6 scholarly; Deep 24 + 12; Research 48 + 24 | Model context selects a disclosed projection, with omitted IDs. |
| Evidence text sent to private Council | 24,000 / 24,000 / 48,000 / 96,000 characters by depth; per-record 6,000 / 6,000 / 8,000 / 12,000 | Source excerpts and full retained originals are distinct. |
| Output reserve | 1,000 / 2,000 / 4,000 / 6,000 tokens by depth | A provider may still be unavailable or fail to complete. Exact model context is checked before egress. |
| Public scholarly inquiry | 6 / 6 / 12 / 12 abstract leads; Research uses focused searches and deduplication | This is abstract discovery, not a systematic full-text review. |
| Public quotas | Default 5 anonymous or 20 authenticated requests per caller/day; global 200 calls and 256,000 reserved output tokens/day | Global accounting remains authoritative even if a browser discards its anonymous cookie. Unknown dispatch remains counted. These defaults are not unlimited capacity or a dollar-spend receipt. |
| Existing peer review | Existing one-request daily ceiling; receiver's 500-character question and bounded abstract contract | Oversized transfer is rejected; it is not silently shortened or rerouted to paid inference. |
| Approved inference transport | 128 KiB complete input; 512 KiB response; 45-second response deadline | No implicit retry/model substitution. Missing reported usage cost is unknown; nonzero public cost holds subsequent dispatch. |
| Case saving | 128,000 compact JSON characters per complete report; 1 MiB request transport | A sufficiently large report can exceed this bound and be rejected with 413. The report is not silently shortened. Saved ecosystem originals remain in their separate durable run. |
| Office export | 72 source records; 16,000 characters per source excerpt; existing 240,000-byte request and 160,000 combined draft-document bytes | Oversized exports fail explicitly. Source-registry capacity does not remove the complete document/request limits. |
| Civic read | One signed request; receiver envelope up to 50 facts | City/ZCTA request substitution is forbidden. Receiver enrollment remains required. |
| Funding public read | One signed request for 20 notices | More-available status explicitly reports incomplete pagination. Public candidates do not qualify an organization. |

## Schema and configuration handoff

Run from `apps/dis-platform`:

```sh
node --import tsx scripts/execution-schema.ts plan
```

The plan performs no database action. Its bundle SHA-256 is:

```text
d6a5cbc73707dde55f587f5dfed185aae44900a3d33102adcef01bb5b3a52765
```

| Migration | Exact SHA-256 |
|---|---|
| `006_ecosystem_runs.sql` | `bf1365675ea03c6b21648a539b893257d648008e19f849dacb23851eb92bcb0f` |
| `007_public_inquiry_quota.sql` | `5decb25975e92836312cc421f32611d067527b4e8b157a82a8c907ddebf56b47` |

The existing database owner supplies `DIS_MIGRATION_DATABASE_URL`; the release owner binds `DIS_EXECUTION_SOURCE_SHA` to the exact reviewed 40-character source commit and `DIS_EXECUTION_MIGRATION_SHA256` to the plan digest before `node build/execution-schema.mjs apply`. The operator then runs `node build/execution-schema.mjs verify` through the application's restricted existing `DIS_DATABASE_URL`. The verifier requires the actual connected principal to be `dis_app_safe`. A Neon hostname is rejected; the current database host must be verified because the historical release record named Neon and the connector currently redacts values. Apply is an explicit owner operation. Read-only verification joins the existing storage canary as a pre-deployment gate; neither check applies DDL. Command-line and environment modes cannot conflict or silently turn verification into planning.

Provider activation additionally needs an approved exact zero-price OpenRouter model and its credential, the durable quota signing secret, and successful schema verification. RPLICE assessment needs its dedicated methods-read credential. Civic and Funding need their independently enrolled dedicated credentials and the receiver's approved public-sharing/origin rules. Configuration names and closure tests are in the two companion engineering documents; no secret values belong in source or test receipts.

## Remaining work and closure evidence

| Work | Responsible role | Closure criterion |
|---|---|---|
| Exact combined source integration | DIS release engineer | Reviewed immutable source, every required hosted workflow green, expected-head merge receipt. |
| Existing-database migration | Database owner and DIS release engineer | Matching source/digest migration receipts; application role/RLS verification; restart and owner-isolated live read/write acceptance. |
| Approved inference and method configuration | Provider/credential owner and DIS release engineer | Actual approved configuration; witnessed authenticated request, revocation/denial, quota and failure behavior without unauthorized cost. |
| Civic/Funding enrollment | Each receiving platform's operator and DIS release engineer | Approved exact scope/origin/workspace, dedicated credentials, matching deployed revision and positive/negative signed exchanges. |
| City/place and ZCTA observations | Census-owning platform engineer | Exact geographic identifiers, official dataset/vintage, estimates and MOE, missing/suppression handling, no county substitution; reviewed receiver and consumer tests. A separate implementation lane is addressing this gap. |
| LifeBridge/referrals and other unbound families | Named receiving platform owners | Targeted receiver discovery, actual authority and an executable reviewed contract. Personal referral delivery additionally requires real recipient enrollment, consent, delivery/status and outcome evidence. A directory does not satisfy these conditions. |
| RPLICE state and release | RPLICE database/release owner | PR272 persistence and approval-boundary source plus PR273 isolated-runtime promotion source must pass combined checks. Production promotion requires real signed exact-source build evidence and an approved unexpired canary session; no test substitutes for that canary. |
| National operational readiness | Implementation lead and participating institutions/communities | Actual partner adoption, staffing and escalation, service acceptance and closure, validated measures, accessible lived experience, sustained outcomes and adaptation. Code tests cannot establish these outcomes. |

## Verification record

The final combined suite passed **1,167 tests with no failures or skips**, after the partner bindings, review corrections and actual migration-command regressions were integrated. Explicit TypeScript checking passed. The unchanged Next production build entry completed successfully and generated all 47 route pages. Independent source review found and closed the old 16-source projection and ordinary-case origin gaps. The integrated continuation/partner/Council suites also passed 47 affected tests. Actual component browser receipts passed 14 inquiry-to-planning journeys plus desktop/mobile continuation and long-question/stale-response cases. The built Next candidate additionally passed its public inquiry, provider/backup consent, long-question, citation and Rosetta journeys in desktop and 390-pixel mobile Chromium. Provider and identity boundaries in those fixtures are synthetic; they do not establish live credentials, WebKit/physical-device acceptance or national outcomes.

The ordinary local `npm run build` encountered a sandbox `tsx` IPC `EPERM`. The same evaluation entry passed with `node --import tsx`; the unchanged Next build entry then passed when executed directly. Hosted CI retains the ordinary build command. No repository release gate or authorization was relaxed. Exact-source hosted results and merge/deployment receipts remain separate from these local results.

Rollback preserves the additive run/quota tables and existing user records. Disable unavailable recipients/providers or revert reviewed source; do not refund unknown executed calls, remove an accounting hold, delete retained work, rotate another service's authority, or revive a retired provider as an incidental rollback. The release owner tracks migration mismatch, expired leases, unresolved source gaps, repeated unknown dispatch, quota holds and receiver revocation after deployment.
