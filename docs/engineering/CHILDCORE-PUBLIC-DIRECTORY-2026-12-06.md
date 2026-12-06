# ChildCORE public directory consumer — December 6, 2026

## Delivered contract

DIS now has a narrow `childcore-public-provider-directory` capability. It invokes only ChildCORE's existing anonymous `public:browseProviders` query. It does not invoke child/family records, public outcome aggregates, partner enrollment, private member APIs, mutations, actions or publication operations. The wider `learning-and-workforce-intelligence` capability remains explicitly unbound.

The exact fixed request is:

```http
POST https://acoustic-gull-63.convex.cloud/api/query
Accept: application/json
Content-Type: application/json

{"path":"public:browseProviders","args":{"limit":100},"format":"json"}
```

The [official Convex HTTP API](https://docs.convex.dev/http-api/) documents this query transport. POST here selects a read-only query, not a mutation or action. The adapter requires the exact source-controlled capability/platform/endpoint/transport and renewed external consent, omits credentials, denies redirects, and uses the existing shared request/time/256 KiB response budget. It never sends the question, audience, user identity, tenant, geographic input or service credential. All geographic input kinds use the same unfiltered request; no postal ZIP, Census ZCTA or county FIPS substitution occurs.

## Source and runtime evidence

Reviewed canonical ChildCORE revision: `c4c4c59fa6deb628a5e26f36ad490fd152266052`.

- [Public query and provider mapper](https://github.com/mrterryflood-ui/childcorelearning/blob/c4c4c59fa6deb628a5e26f36ad490fd152266052/convex/public.ts): `browseProviders` scans at most 500 rows, filters `isPublic`, then returns the requested maximum. Its projection contains public provider fields, with no child/family rows.
- [Frontend hosting](https://github.com/mrterryflood-ui/childcorelearning/blob/c4c4c59fa6deb628a5e26f36ad490fd152266052/vercel.json) defines `childcorelearning.com`; its SPA rewrite is not a partner API proxy. A diagnostic source reference also names the existing Convex origin; that diagnostic was not run.
- At **22:30:41 UTC on December 6**, the public frontend served `/assets/index-rdbn54ze.js`, whose configuration points to `https://acoustic-gull-63.convex.cloud`. Bundle SHA-256: `d6467dbca4cb2f021b7852ea5722e16e890e5d6d8f16ba5d1806e135e9ed9e9e`.
- At **22:37:05 UTC**, the exact anonymous request above returned **HTTP 200, application/json, 31 bytes**, with `{"status":"success","value":[]}`. Request-body SHA-256: `ff6b636b999dcf84192598a88a784df91f7a31d322ad4f2514cfcf1570c5a21b`. Response SHA-256: `3620af34c6e7adc06eaac7745e8ea5bf48ea3c9fa65922af0eaeadde1a6e06c8`.
- The actual adapter projector accepted that retained public response as an empty directory result. This verifies the deployed function's response for this request and its empty envelope. There was no positive live listing to verify, and neither the source revision nor full application deployment is attested by this observation.

No credentials, provider calls, diagnostic action, child/family records or private aggregates were used for these observations.

## Admitted evidence and limits

The strict projection retains the resource ID, name, provider type, source-reported city/state/postal label, ages served, funding labels, languages, subsidy flag, quality label and source label. Source text is retained in full within explicit field bounds; oversized fields and records are rejected rather than shortened. Duplicate IDs, unknown fields, malformed envelopes, unexpected execution logs, private identifiers and credential-bearing text or source URLs are withheld. Source errors are not echoed.

Street address, phone, precise coordinates, enrollment, capacity and schedules are excluded from retained evidence. Subsidy acceptance and quality labels remain source reports, not individual eligibility, licensing, quality validation or current availability. The source supplies no verification/update dates or record-specific public URLs; these remain null. The source link points to the actual public ChildCORE frontend.

Coverage is **bounded and unfiltered**: request limit 100, source scan limit 500 before filtering, unknown total, unknown additional records, no continuation cursor, no stable sort or snapshot contract. All admitted returned rows remain in the original evidence package. Many listings still constitute one directory source. An empty response leaves local service availability and overall directory coverage unknown. Provider location labels do not establish a match to the user's requested boundary. The separately disclosed Council excerpt limits remain unchanged.

Existing contribution receipts, saved continuation, original evidence downloads and Word export consume this capability. No separate screen or private-data workflow was added.

## TradeSpark inventory correction

The education-family label now explicitly names **FinLitSpark / ChildCORE / TradeSpark Pro**. It distinguishes financial literacy and childcare from TradeSpark Pro's adult self-directed financial software. All three repositories remain in the owned inventory. Workforce-trade training and shared account authority are not asserted.

Evidence: TradeSpark Pro revision `12a08939b13fbfdd1fb12b7431a4203690c993e4`, [account firewall](https://github.com/mrterryflood-ui/tradespark-pro/blob/12a08939b13fbfdd1fb12b7431a4203690c993e4/docs/firewall.md), [eligible-member boundary](https://github.com/mrterryflood-ui/tradespark-pro/blob/12a08939b13fbfdd1fb12b7431a4203690c993e4/api/_lib/core.ts). This catalog correction does not access, connect or modify Pro accounts.

## Verification and integration

- Twelve focused adapter/integration tests passed: exact binding/consent, fixed anonymous transport, every geographic input remaining unfiltered, privacy projection, all 100 records/full-source retention, empty-versus-unknown semantics, malformed/duplicate/oversized output, private identifiers and URL credentials, transport limits, actual dispatcher/orchestrator/MCP planner, and actual continuation/package/Word export.
- Full application TypeScript check passed: `./node_modules/.bin/tsc --noEmit --pretty false`.
- Existing Census and public resource readers remain registered; **86 combined tests passed, zero failed or skipped**, including actual PGlite continuation persistence and registered HTTP boundary tests.
- Independent review found no blocking issue in the scoped adapter/registration/test/browser-fixture changes; the reviewer independently reran all twelve focused tests successfully.
- The actual continuation browser harness now includes the ChildCORE fixed query, visible contribution receipt and retained source marker on desktop and mobile. Browser execution is a separate recorded gate; the source change alone does not count as a browser pass.
- Root owns combined integration, hosted gates, merge and deployment. This lane does not merge or deploy.

From `apps/dis-platform`, run `node --import tsx --test tests/ecosystem-childcore-directory.test.ts`. Root will run the combined browser rehearsal with the existing working command below; no isolated browser pass is asserted by this lane and no dependency or browser installation is added.

```sh
DIS_E2E_CHROMIUM_PATH=/home/agent/.cache/ms-playwright/chromium_headless_shell-1194/chrome-linux/headless_shell node --import tsx tests/e2e/ecosystem-continuation.mjs
```
