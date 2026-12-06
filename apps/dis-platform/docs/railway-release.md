# DIS Railway release and pilot operation

## Scope

The native application serves individuals, businesses, researchers, teams and implementation practitioners. The meetings workspace supports working sessions and collaborative decisions; it does not require a board structure or a Decisions subscription. Existing organization authority, quorum and source-consent rules still control shared decisions.

Production preserves the existing Clerk production instance and restricted PostgreSQL application role `dis_app_safe`. Do not replace identities, broaden RLS or use the database owner's connection string in the application. The historical November 27 record named a Neon database; this document does not establish a later database move or the current database hostname. Verify the actual existing database against the owner's current off-Neon requirement before migration or activation. The new execution migration runner rejects Neon hostnames. The existing DNS provider may remain unchanged while Railway serves the application.

## Build and deployment

Use the monorepo root, `apps/dis-platform/Dockerfile`, and the committed npm lockfile. Only `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is a build argument. Secret keys, database and object-store credentials are runtime variables. The Docker image runs as the non-root Node user.

The pre-deployment command is exactly `node scripts/pre-deploy.mjs`, with the existing 270-second host deadline. This single executable invokes `node build/storage-canary.mjs` and then `node build/execution-schema.mjs verify` with explicit argument arrays, validates both actual receipts and the release identity, and has a 265-second total deadline. Do not use a shell-operator string as a substitute: the December 6 deployment produced its storage receipt but no schema receipt under that configuration. A successful host deployment alone therefore did not establish schema readiness. Both checks must exit zero and return their required receipts before the candidate receives traffic. The schema check is read-only: it checks the exact migration receipt, forced RLS, restricted role, policies and quota control row. A missing or incompatible schema fails the candidate; it does not apply DDL or replace a database. Both bundles are built before development dependencies are pruned. Require a valid `RAILWAY_GIT_COMMIT_SHA`; if `DIS_RELEASE_SHA` is also set, both must match. Deploy the independently reviewed exact commit, not an unreviewed moving branch.

The canary creates one random synthetic key, verifies conditional PUT, HEAD metadata, exact GET bytes, refusal to overwrite, continued original content, denial of anonymous access and confirmed cleanup. A missing cleanup receipt or uncertain write is a failure. It is pinned to the dedicated DIS Railway bucket. It does not inspect or delete customer files.

## Runtime configuration

Preserve production Clerk keys, redirect variables, `DIS_DATABASE_URL` and approved bootstrap settings. Set `DIS_HOST_PRODUCTION=1`, `DIS_PUBLIC_ORIGIN=https://www.dynamicintel.io`, and `PORT=3000`.

The public origin must remain explicit behind Railway's reverse proxy. Next's Node server can construct `Request.url` from the internal listening address even when the incoming `Host` is the public domain. Public-origin and same-origin guards therefore validate the configured HTTPS origin against the exact incoming `Host`, then validate the browser's `Origin` for protected writes. Forwarded host headers do not grant authority. Keep production fail-closed when configuration or host validation fails. Local tests must cover the installed Next request adapter with an internal URL and the actual public Host, as well as hostile Origin/Host and spoofed forwarding headers. A rendered sign-in form or unauthenticated 401 alone cannot establish that an authenticated save works.

Storage uses `DIS_OBJECT_STORAGE_PROVIDER=railway`, plus `DIS_S3_ENDPOINT`, `DIS_S3_BUCKET`, `DIS_S3_REGION`, `DIS_S3_ACCESS_KEY_ID`, `DIS_S3_SECRET_ACCESS_KEY` and `DIS_S3_URL_STYLE=virtual`. Prefer Railway references to the `PrivateOriginals` bucket variables rather than copied credentials. A successful upload requires an exact metadata/hash receipt; uncertain transfers remain recoverable reservations rather than completed uploads. Uploads remain limited to explicitly reviewed subjects in `DIS_TRUSTED_UPLOAD_SUBJECTS`. An empty allowlist permits no production originals. Original files are owner-private and are not malware-scanned; do not imply general public upload acceptance.

AI now requires explicit `DIS_AI_TRANSPORT=openrouter`, an approved `OPENROUTER_API_KEY`, an exact configured model and a freshly verified all-zero-price catalog entry. Retired Neon/Vercel credentials cannot activate a fallback. `DIS_ORG_ASK_ENABLED=true` enables the workflow, not a claim that a model is available. Ask selection never silently changes vendors. Preview and consent bind the recipient, endpoint, models and selected source versions; requests deny provider data collection and enforce a zero-price ceiling.

Inference has a 45-second response deadline, a 128 KiB complete input limit and 512 KiB response limit; provider catalog reads use seven seconds and 2 MiB. Model context must also fit before egress. Slow or unavailable models remain visibly failed/unavailable. Unknown post-dispatch outcomes are not retried or refunded on assumption. Council and Ask recheck source permissions and contributor consent at finalization and withhold generated content if authorization changed during execution.

The November 27 provider selections were historical, disabled configuration, not proof of current inference. No credit purchase is authorized by this repair. Actual approved zero-price configuration and a witnessed successful response are required before advertising live AI answers. The application maintainer owns credential rotation, current availability and durable quota holds. See `docs/engineering/PUBLIC-INQUIRY-PROVIDER-QUOTA-2026-12-06.md` from the repository root for exact configuration and accounting boundaries.

Optional Decisions connection requires `DIS_CONNECTOR_ENCRYPTION_KEY`, the exact public origin and migration 005. Discovery is not permission to invoke arbitrary tools. `DIS_DECISIONS_READ_TOOL_ALLOWLIST` remains empty until actual authenticated schemas are reviewed. No automatic meeting/task/vote write-back is enabled. Native DIS does not depend on this connector.

## Database migration

`db/005_decisions_connections.sql` SHA-256 `62c53149e8166d2724b46ac9dd31ddb9205e91edab8c1085a7af5d0a55a22b98` was applied once on November 27, 2026, in one transaction. Do not run it at every application start. Both new tables force RLS. The runtime grants are SELECT/INSERT/UPDATE on connections and SELECT/INSERT on events. Existing aggregate counts were checked separately after migration; no historical records are rewritten.

The new 006+007 execution bundle is a separate explicit operation. `node build/execution-schema.mjs plan` performs no database action. `apply` requires the existing database owner's migration connection, exact source SHA and reviewed bundle digest; `verify` uses the restricted existing application connection in a read-only transaction. Command-line and environment modes cannot conflict. Never persist migration-owner authority in the normal application connection. See `docs/engineering/WRAPAROUND-EXECUTION-2026-12-06.md` for exact digests and closure evidence.

## Cutover and rollback

Verify the Railway candidate health response, source SHA, build, canary and runtime before changing traffic. Change only the `www` CNAME and apex routing record. Preserve Clerk verification/mail CNAMEs, CAA, ownership TXT and unrelated DNS. Verify both hostnames' DNS, TLS and the rendered home/sign-in flow after cutover.

Retain the previous approved Railway deployment during acceptance and use that existing deployment for rollback. Historical Vercel DNS targets are not a current rollback authorization. Keep additive database tables, accounting holds and private files intact; a frontend rollback is not permission to erase them or reactivate a retired provider. The maintainer owns recovery and retained receipts.

## Pilot acceptance

Caleb can use the published meetings URL for agenda items, discussion, predecision questions, implementation planning and learning once production sign-in is confirmed. A real verified account and organization membership must precede shared work. Terry sends any invitation himself; this release sends no email or invitation.

The organization knowledge feature searches a selected shared proposal or baseline and its authorized source ancestry. It is not a whole-drive connector or a complete organizational corpus. Private originals and private drafts are not silently disclosed. Passage hashes and exact-quote citations establish source presence; they do not independently prove truth or causation.

Capture a genuine pilot baseline and follow-up: time from question to decision, decisions deferred with a reason/owner, completion of readiness conditions, adoption/delivery fit, implementation outcomes, beneficiary outcomes and sustainment review. Synthetic browser tests and task counts do not establish these field effects. Record actual member/device acceptance separately from automated checks.
