# Panorama v0.4 — Core-5 public discovery evidence

**Date:** December 8, 2026. **Work owner:** Core-5 discovery lane; integration and release remain with the coordinating engineer and Terry Flood. **Scope:** public discovery and source-backed local pathways only. No provider outreach, database mutation, referral dispatch, external paid service or production deployment was performed by this lane.

## Before → changed → why

The existing ecosystem has reviewed anonymous readers for ChildCORE and Mission Transition. Those readers were available through deeper ecosystem workflows. ChildCORE returned an empty public collection, and Mission Transition did not supply service-area or freshness metadata. An empty successful response could not establish local service availability.

The candidate adds a small public route that consumes those existing readers, plus twenty separately identified, source-backed discovery pathways. It does not replace the adapters, ingest a third-party directory, fabricate openings or introduce another referral protocol. Public discovery does not require a private account or a working private database. The existing protected federation remains unchanged.

### Existing-system reuse

- `lib/ecosystem/childcore-public-directory-adapter.ts` and `public-resource-adapters.ts` retain their exact reviewed source projections.
- `ECOSYSTEM_CAPABILITIES`, `NetworkBudget`, `CapabilityReceipt` and the bounded JSON/origin guards are reused.
- `POST /api/marketplace/discovery` accepts only `{category: "childcare" | "veteran", externalConsent: true}`. Unknown keys are rejected before egress, including free-text questions, roles, identities and geographic fields.
- ChildCORE receives only its existing fixed `public:browseProviders` query with `limit: 100`; Mission Transition receives its existing fixed anonymous resource GET. No browser cookie, account identity, private inquiry or provider credential is forwarded.
- Returned records remain public source reports. `EMPTY_SOURCE_RESULT`, `UPSTREAM_ERROR`, `INVALID_RESPONSE`, `AUTHENTICATION_REQUIRED` and `SCOPE_DENIED` remain distinguishable. The API does not claim eligibility, geographic matching, capacity or service delivery.
- Each call admits at most one upstream request, with a ten-second network budget and 256 KiB upstream body limit. Requests are limited to 512 actual bytes and a five-second body-read deadline. Process-local protection admits at most four concurrent reads and forty reads per minute. This is an overload guard, **not** a durable shared quota, a cross-instance guarantee or a reliability measurement.
- `readPublicDiscoveryResponse` applies a separate browser-safe admission boundary before rendering. It checks the complete receipt shape, reviewed source and capability identity, timestamps, bounded arrays/text/data, source-only claim flags and credential-free HTTPS links. Malformed, contradictory or oversized results are rejected as a whole. This validates the receipt contract; it does not independently verify the listed services.

## Observed public source evidence

These checks exercised the candidate controller in the local Node runtime against actual public upstream services. They do not establish that the new Next.js route is deployed.

| Check | UTC time | Observed result | Response SHA-256 |
|---|---|---|---|
| ChildCORE fixed anonymous browse | 2026-12-08 11:32:42 | HTTP 200; query success; zero records; `EMPTY_SOURCE_RESULT` | `3620af34c6e7adc06eaac7745e8ea5bf48ea3c9fa65922af0eaeadde1a6e06c8` |
| Mission Transition anonymous directory | 2026-12-08 11:32:45 | HTTP 200; 161 source-reported leads; `RETURNED` | `13f3d8c5a704469ac90a4fedce2f2e1865c71dab96f627dbd1b0cd6982287979` |

Separate read-only calls to ChildCORE's existing indexed `public:searchProvidersByZip` function for synthetic test locations `78653` and `78660` also returned HTTP 200, query success and zero records. The source function queries `communityProviders` through the `by_zip` index, takes up to 200 rows, then filters `isPublic`. This weakens the explanation that the unfiltered 500-row scan alone caused the observed two ZIP results. It does **not** resolve whether the source table is empty, matching rows are nonpublic, records are elsewhere, ZIP values differ, or the inspected revision is the actual serving revision. The audit did not inspect private rows or change publication flags.

**Remaining ChildCORE investigation:** the authoritative ChildCORE operator must reconcile the deployed Convex revision, table inventory, publication flags and source-use rights through authorized administration. Do not solve the gap by exposing nonpublic records or populating invented providers. A valid no-match and a verified service shortage are different results.

## Twenty source-backed pathways

`lib/ecosystem/core5-local-resources.ts` contains five child-care, five veteran, seven community and three benefits/funding/training pathways. They include Texas HHSC, Texas Child Care Connection, the two applicable Workforce Solutions regions, Child Inc, county veteran offices, Austin Vet Center, Goodwill Central Texas, Texas Veterans Commission, 2-1-1, county community centers, Central Texas Food Bank, CapMetro, Foundation Communities, TDHCA, Grants.gov, USA.gov and Texas DSHS.

Each record retains its public source URL, source-review date, service-area explanation, eligibility boundary, hours/cost/accessibility statements or unknowns, update owner and explicit verification dimensions. Identity and described service are source-supported. Operating status is not independently confirmed; capacity is not confirmed; Panorama referral participation is not verified. The review date is not a current-capacity timestamp. These are pathways and selected provider descriptions, **not** twenty confirmed openings or twenty live matched providers.

### Material source findings carried into the experience

- [Workforce Solutions Capital Area's waitlist page](https://wfscapitalarea.com/childcare/for-parents/waitlist-status/) reports funding-dependent enrollment and waitlists. Its displayed update and outreach dates differ; no particular wait time or current opening is promoted as confirmed.
- [Travis County assistance notices](https://www.traviscountytx.gov/health-human-services/apply-for-assistance) report very limited utility funding and that social-work/supportive case-management referrals are not currently accepted, suggesting reapplication in January 2027. The registry retains that source-reported limitation.
- [Child Inc enrollment](https://childinc.org/enrollment/) requires Travis County residence; school collaborations additionally involve district enrollment. The [locations page](https://childinc.org/locations/) reports daytime center hours. These do not establish evening-care availability.
- [CapMetro Pickup](https://www.capmetro.org/pickup) serves defined zones. A service-zone boundary is not a city, county or postal ZIP boundary, and its published Manor hours do not establish overnight transport.
- [Grants.gov eligibility guidance](https://grants.gov/learn-grants/grant-eligibility) distinguishes organizational grants from personal financial assistance. The separate [USA.gov benefits finder](https://www.usa.gov/benefit-finder) serves individual/family exploration. [Texas DSHS training listings](https://www.dshs.texas.gov/community-health-worker/chw-and-instructor-training-programs/chw-and-chw-instructor-training) are training pathways, not scholarship awards or proof of an individual's current credential.

## Verification and remaining gates

Command executed from `apps/dis-platform`:

```sh
node --import tsx --test tests/core5-discovery-response.test.ts tests/core5-discovery-route.test.ts tests/core5-local-resources.test.ts
```

**Result:** 17 tests passed, zero failures, skips or cancellations. Tests cover public access without private identity configuration; fixed anonymous requests; source-link preservation; unknown coverage; missing/declined consent; forbidden personal/geographic fields; origin/Host spoof denial; actual-byte limits; invalid JSON; source failures and redaction; redirects; oversized upstream responses; process rate/concurrency limits; and directory claim boundaries. Browser-boundary tests additionally exercise both real adapter projection shapes, malformed envelopes and items, unsafe links, impossible timestamps, contradictory success states, credential keys and bounded or hostile object graphs. Fixture records are labeled synthetic. The two actual public reads above are separate evidence.

The combined `node node_modules/typescript/bin/tsc --noEmit --pretty false` passed after stream/test annotation and test-target compatibility corrections. This was a working-tree check while other integration work continued. The coordinating engineer must record the final combined typecheck, full build, browser exercise and exact reviewed revision after integration; this lane does not preattest them.

### Independent Next.js runtime checks

At **2026-12-08 11:48:34 UTC**, thirteen additional checks passed against the actual Next.js application running from an isolated temporary copy of the working tree. The application, listener and HTTP tests ran in one process tree because each execution call has a separate network namespace. No production credentials were supplied. The production origin/Host guard remained enabled with a reserved example origin; local HTTP requests simulated reverse-proxy Host/Origin headers. **This is application-routing and guard evidence, not a TLS, deployed-runtime or browser-accessibility claim.**

| Runtime case | Observed result |
|---|---|
| Consent declined or missing | HTTP 403, `CONSENT_REQUIRED` |
| Free-text question or geography supplied | HTTP 400, `UNKNOWN_FIELD`; private test marker not echoed |
| Unsupported funding discovery category | HTTP 400, `INVALID_CATEGORY` |
| Foreign Origin, spoofed raw Host or missing Origin | HTTP 403, `ORIGIN_DENIED` |
| Actual request body over 512 bytes | HTTP 413, `INVALID_REQUEST` |
| Non-JSON content type | HTTP 415, `JSON_REQUIRED` |
| Malformed JSON | HTTP 400, `INVALID_REQUEST` |
| Public individual/family funding page | HTTP 200, no authentication redirect; four assistance/training pathways; no organizational-application bridge |
| Public organization funding page | HTTP 200, no authentication redirect; one official funding search pathway plus a separately labeled external-application bridge |

All eleven API rejection cases retained `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. The temporary application and source copy were removed after the checks. Final release evidence must still be bound to the frozen candidate.

The same thirteen checks were then repeated against a newly hashed snapshot, with results saved in [`panorama-v04-discovery-runtime-20261208.json`](../assurance/panorama-v04-discovery-runtime-20261208.json). Its companion [`source manifest`](../assurance/panorama-v04-discovery-runtime-source-manifest-20261208.json) records SHA-256 values for all 622 copied files; the receipt identifies 24 critical source files and verifies that they remained unchanged throughout the run. This subsequent run also passed both **actual public upstream responses** through the complete browser admission validator: ChildCORE's empty receipt at 11:55:24 UTC and Mission Transition's complete 161-lead receipt at 11:55:29 UTC were admitted. The upstream response hashes matched the earlier observations above. The report retains counts, scope and hashes, not a duplicate copy of the public catalog.

### Independent carry-forward review

`ConsultationStudio` unconditionally requests `/api/workspaces` on mount, including when `privateReady` is false. The exact effect and public mounting were already present at baseline `b2b89998bb1f75234161482111aa516988839aad`. The request contains no inquiry body or geographic parameter, and the existing production identity proxy rejects private access before initializing Clerk when that gate is closed. This is unnecessary pre-existing private-API traffic and potential 503 noise; it is not a newly introduced question transfer or access-control bypass. No change to that component was made in this discovery lane.

The evidence-footer review found no asserted clinical validation, causal Panorama benefit, completed partner integration or signed participation. Clinical guidance is confined to first-contact rationale with explicit limits; marketplace citations preserve the difference between source descriptions, licensing, eligibility and actual openings. A wording refinement was referred to the UI owner: distinguish **provider identity and licensing where applicable**, rather than the bundled phrase “licensed identity,” because the marketplace includes resources that are not licensed childcare providers.

### Funding application boundary

The organizational funding track now links directly to [Funding Path Pro](https://fundingpathpro.net/) as an **external application**, separately from the reviewed pathway count. The link uses no inquiry, role, location or other query parameters and suppresses the referrer. It does not appear on the individual/family funding track. The interface asks users to verify applicant eligibility and deadlines in the original notice; it does not claim a matched opportunity, award or completed exchange.

The existing `funding-public-opportunities` adapter retains its dedicated integration identity, signing, explicit enable flag and version-specific public-projection approval gate. No credential was provisioned, gate weakened or protected exchange invoked. The active public host and differing serving revision remain described in the separate environment manifest; this external link does not resolve production source/host authority.

IRON-ENG-001 v1.0.0 governs the lane. Loaded file SHA-256: `f4f6682764ddf7ef63494d72af732f83ce1fbdb32b358427a99760259fdf23e3`. Baseline at inspection: `b2b89998bb1f75234161482111aa516988839aad`; the changes were still in the working tree during these checks. The coordinator must bind final evidence to the frozen candidate before release.

**Rollback:** revert the scoped route/controller, local-pathway module, consumers and tests together. No data migration or external provider state must be reversed. **Sustainment:** resource stewardship rechecks source notices before the pilot and whenever a provider changes its details; no particular freshness or review cadence is claimed as already operational. Source uptime, geographic capacity, human comprehension, E5-T federation and E5-H benefit remain separate gates.

### ChildCORE empty-directory investigation, 12:13 UTC

The coordinator independently inspected ChildCORE's canonical source at `ee3f5ad5676fa8769c120325a79f50dd367bc00a`, including `convex/public.ts`, `convex/providers/index.ts` and its enterprise instructions. The public browse selects at most 500 `communityProviders` rows **before** checking `isPublic`, then applies an optional provider-type filter and the requested result limit. It supplies no cursor or complete count. The separate combined ZIP query reads at most 200 community rows and 100 in-home rows before visibility/active-status filtering. Thus a successful empty response can be caused by empty tables, visibility/status conditions, absent ZIP coverage or bounded-query coverage. Source inspection alone does not identify which cause is present in production.

One additional fixed **public, read-only** query, `public:searchAllProvidersByZip` for the fictional acceptance ZIP `78653`, returned HTTP 200 with zero community providers, zero in-home providers and reported total zero. The [diagnostic receipt](../assurance/panorama-v04-childcore-coverage-diagnostic-20261208.json) retains timestamps, counts, exact query and the 92-byte response fingerprint. It retains no provider contact or recipient data. This rules out a populated result in that specific bounded combined query at that time; it does not establish that the underlying tables are empty or that Manor lacks childcare.

**Remaining diagnostic owner:** the authorized ChildCORE operator. Reconcile the serving function revision, table counts, public/active flags and query scan coverage using authorized administrative metadata; inspect whether public rows exist beyond the scan limits. If the query is at fault, correct it with reviewed indexed/paginated access and a compatible coverage contract. If the catalog lacks public records, establish source-use permission and stewardship before adding records. Do not manufacture listings, change private visibility or ingest another directory simply to make the result nonempty. The current Panorama fallback already preserves official Texas childcare pathways and accurately labels its coverage limits.
