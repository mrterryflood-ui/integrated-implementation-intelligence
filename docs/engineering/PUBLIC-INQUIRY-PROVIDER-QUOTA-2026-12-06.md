# Public inquiry provider and capacity repair

Owner: ISS / Terry Flood. Implementer: `/root/panorama_caps_gaps`; integration, independent review and deployment owner: `/root`. Base: `585f9cb30ccd2dd1978e3e55bc40e58b777aed9d` (PR181's PostgreSQL and inquiry continuity work). This source change does not activate a provider, apply a production migration, spend provider credits or establish live identity/tenant acceptance.

Applied engineering contract: IRON-ENG-001 v1.0.0, SHA-256 `f4f6682764ddf7ef63494d72af732f83ce1fbdb32b358427a99760259fdf23e3`, the current owner review amendment, DIS stakeholder assurance and the UCD/implementation supplement. Source engineering, synthetic verification, source merge, runtime configuration and measured outcomes remain separate.

## Before, changed and why

The public route reserved one model request per day for the entire site and depended on Neon. It accepted 500 question characters, six abstracts and a 650-token answer. Reservations were neither caller-specific nor recoverable after a verified rejection. Council inference could fall through to Vercel, while organization preview receipts described those retired destinations.

The existing public inquiry, Council and organization Ask paths now share an explicitly configured OpenRouter transport. There is no Neon/Vercel fallback, no model roulette, no SDK addition, and no model call during public configuration discovery. Each default model must match its current catalog entry with zero values for all published price components. The inference request also sets a provider-side zero price ceiling, disables fallback and the web plugin, and verifies the returned model. Routing aliases and dynamic routers are rejected. An absent usage cost remains unknown; only an observed zero is labeled provider-reported zero. Public inquiry, private Council and OpenRouter organization Ask explicitly deny data-collection routing. This is a requested provider policy, not a zero-retention guarantee. Existing explicitly enabled direct OpenAI/Gemini Ask routes remain available under their existing authority; retired global transports cannot silently activate them.

Organization Council previews now bind the exact OpenRouter endpoint, model selections, single/multiple-strand mode, zero-price policy and data-collection setting. A provider, model or policy change invalidates prior transfer consent. Existing source-version, contributor-consent, tenant, membership, single-use job, withheld-return and exact-quote controls remain. Public discovery skips optional Clerk authentication when the existing production identity gate is closed; saved investigations remain protected.

The new public quota ledger uses atomic transactions, restricted-role RLS and a server-only actor. It stores pseudonymous keyed digests, accounting state and reported cost, never question text, source excerpts, answers, raw Clerk subjects, IP addresses or credentials. A signed HttpOnly/SameSite cookie identifies anonymous browser allowances; it is not authentication. Verified account subjects receive a separate allowance. Cookie deletion or signing-key rotation can create a new anonymous allowance, so the durable global ceiling remains authoritative. The in-process scholarly-read throttle is not presented as durable cost enforcement.

A client request ID, caller digest and request digest prevent duplicate dispatch. The server marks a reservation dispatched before provider egress. Known unsent or explicitly rejected work releases its counters once. Timeouts, disconnects, malformed responses and other unknown post-dispatch outcomes remain counted; automatic retries are forbidden. Successfully executed but incomplete or citation-invalid answers also remain counted. A nonzero provider-reported cost against the zero-price policy holds subsequent public inference pending operator review. Ledger failure prevents dispatch; settlement uncertainty retains the earlier reservation and is disclosed.

## Deliberate capacity controls

| Public depth | Question characters | Retrieved abstracts | Characters per abstract excerpt | Maximum output tokens |
| --- | ---: | ---: | ---: | ---: |
| Simple / Quick | 1,000 | 6 | 1,400 | 1,000 |
| Moderate / Standard | 3,000 | 6 | 1,800 | 2,000 |
| Deep | 6,000 | 12 | 2,200 | 4,000 |
| Research | 10,000 | 12 | 2,800 | 6,000 |

Deep/Research performs up to two focused scholarly term searches, deduplicates actual returned URLs and assigns unique source IDs. Excerpt omissions remain marked. A longer question is rejected when a smaller depth is selected; it is never silently shortened. These are abstract-based inquiries, not full-text systematic reviews. Model context overflow fails before egress with no truncation. All requests retain a 64 KiB input-body ceiling and a 128 KiB complete model-input ceiling. A single inference response is bounded to 512 KiB with a 45-second deadline. Catalog reads use seven seconds and 2 MiB. The actual model may be unavailable, rate-limited or unable to complete within these bounds.

Defaults are five requests per anonymous browser per UTC day, twenty per verified account, two hundred across the public service, and 256,000 reserved output tokens per day. The public peer route retains its prior one-call/day service ceiling; there is no new paid peer expansion or invented monetary receipt. Its current receiver contract remains 500 question characters, six abstracts and 1,400 characters per excerpt. Unsupported peer transfers fail explicitly instead of discarding content. Anonymous source discovery does not create a private saved investigation.

`research(query, fetcher, {limit})` now accepts 1–24 scholarly records (default six). `infer(system, prompt, modelOverride, fetcher, maxOutputTokens)` accepts an explicit bounded output reserve. The integrating Council engine owns its depth and saved-run continuation policy. The integrated candidate applies the same depth question bounds to the authenticated Council route and textarea. Its private case/save/edit path preserves the complete question through 10,000 characters. Private Council scholarly selection is separately bounded at six, six, twelve and twenty-four records; full saved platform originals remain outside the bounded model projection.

## Configuration and migration dependencies

No configuration below was applied to a live service by this change.

| Setting / dependency | Required behavior |
| --- | --- |
| `DIS_AI_TRANSPORT=openrouter` | Explicit selection; absent, disabled, Neon or Vercel does not activate the replacement. |
| `OPENROUTER_API_KEY` | Existing approved server credential; never returned in metadata. Source cannot invent or provision it. |
| `AI_GATEWAY_MODEL` | Exact approved catalog model; all price components must be verified zero before each dispatch. Role-specific `AI_GATEWAY_*_MODEL` selections must also be explicitly configured and independently eligible. |
| `DIS_PUBLIC_QUOTA_SECRET` | 43–128 base64url characters, provisioned by the release owner. Stable across instances; rotation changes anonymous caller digests but does not reset global accounting. |
| `DIS_DATABASE_URL` | Existing restricted application role with schema parity. PR181's generic PostgreSQL transport is reused. |
| `DIS_PUBLIC_ANONYMOUS_DAILY_LIMIT` | Default 5; accepted range 0–100. |
| `DIS_PUBLIC_AUTHENTICATED_DAILY_LIMIT` | Default 20; accepted range 0–1,000. |
| `DIS_PUBLIC_GLOBAL_DAILY_LIMIT` | Default 200; accepted range 0–10,000. |
| `DIS_PUBLIC_GLOBAL_OUTPUT_TOKEN_LIMIT` | Default 256,000; accepted range 0–10,000,000. This is reserved output capacity, not a verified dollar ledger. |
| `DIS_PUBLIC_PEER_DAILY_LIMIT` | Default 1; accepted values 0 or 1. Larger values fail closed until a separately reviewed cost contract exists. |
| Existing peer token + provider allowlist | Explicit server enablement and user transfer consent remain necessary. No token or provider binding is invented. |
| Organization Ask | Existing `DIS_ORG_ASK_ENABLED`, selected-model configuration and credential gates remain. Optional explicit `DIS_ORG_ASK_TRANSPORT=direct` can preserve an already authorized direct path; it is not selected automatically when OpenRouter fails. |

Apply `apps/dis-platform/db/007_public_inquiry_quota.sql` with the authorized schema owner, through the root-owned explicit migration runner. Do not run DDL at application startup. It creates three RLS-protected tables and grants only required read/insert/update privileges to `dis_app_safe`; no delete grant is added. It conservatively carries the legacy canary reservation into the new global and peer counters so deployment cannot grant a second peer allowance that day.

Migration SHA-256: `5decb25975e92836312cc421f32611d067527b4e8b157a82a8c907ddebf56b47`.

A readiness probe must verify all three tables, `relrowsecurity` and `relforcerowsecurity`, the expected policies, the application's non-superuser/non-bypass role, and required privileges. In a restricted-role transaction with `dis.subject_id=dis:public:quota:v1`, the control table must expose exactly one row. Foreign/private subjects must see no public accounting rows. Do not consume a model allowance or make inference just to probe readiness. A missing table/row, invalid policy configuration, unavailable database or invalid quota configuration must keep public inference closed while references remain available.

## Verification and limits

Final local focused run: 179 tests passed, zero failed/skipped; TypeScript `tsc --noEmit` exited zero and `git diff --check` passed. Node 24.22.3 / Next 16.4.6. The focused command used `node --import tsx --test --test-concurrency=2` for the changed public/provider/quota, organization and affected Council/handoff suites. Test concurrency is bounded to avoid resource exhaustion across simultaneous PGlite instances; a prior unbounded run exposed two obsolete source/cap expectations, which were updated to the new contract without removing negative boundaries. Exact integrated-candidate validation remains the parent's responsibility.

Executed local evidence includes the registered public POST route against real PGlite SQL/RLS; independent callers, parallel duplicate claims, concurrent quota exhaustion, idempotent refunds, unknown dispatch, global call/token caps, retained peer ceiling, rollback, database restart, foreign-subject denial, price-violation hold and migration carryover. Provider fixtures cover disabled/retired selection with zero egress, paid/dynamic/unknown pricing, exact returned model, oversized/partial/malformed output, unknown cost and private data-collection denial. Actual organization Ask and Council SQL/route tests retain version-specific consent, revocation, withheld advice, exact quotes and replay denials. Tests use synthetic provider/identity responses, not live provider credentials or a production TCP database.

The actual Next component/browser journey passed on desktop Chromium and 390-pixel mobile Chromium with mocked model boundaries. It covers the long Research question, reduced-depth rejection without truncation, request IDs, provider configuration/consent transitions, Rosetta depth continuity, citations and private-save denial. This is not WebKit, a physical device trial or human stakeholder acceptance. WebKit remains an available harness target; `DIS_E2E_MOBILE_ENGINE=chromium` explicitly labels the locally witnessed alternative.

The parent owns exact integrated-source review, all required hosted checks, merge, migration/configuration, deployment receipt and live acceptance. Until an approved credential/model, signing secret and migration are bound and witnessed, the correct operational result is `NOT_CONFIGURED` or the specific unavailable state. No national readiness, scientific validity, patient/community benefit, independent human review, production user acceptance or blanket platform completion is claimed.

## Maintenance and rollback

The release owner monitors ledger failures, caller/global exhaustion, repeated unknown dispatch and any price hold. Do not clear a hold or refund unknown executed work on assumption; reconcile actual provider state first. Reviewed quota configuration can adapt capacity within hard bounds. New paid capacity or a new recipient contract needs separate cost/consent evidence. Retain the additive tables during rollback; do not restore retired Neon/Vercel activation as an incidental rollback side effect. A source revert can return to source-only discovery with providers disabled while preserving accounting and identity continuity.

Primary provider contracts used for implementation: [Models API](https://openrouter.ai/docs/api_reference/models), [Chat completion](https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion), and [provider routing / price ceilings](https://openrouter.ai/docs/guides/routing/provider-selection). These document interface behavior; they do not establish this application's live configuration or executed cost.
