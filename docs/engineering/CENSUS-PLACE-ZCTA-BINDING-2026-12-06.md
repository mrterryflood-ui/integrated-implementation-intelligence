# Exact place and Census ZCTA baseline — source closure and activation boundary

## Implemented

The existing Census-owning ThriveUp service now has merged source for a bounded public ACS baseline receiver. DIS has a narrow consumer of that receiver. This closes the missing source implementation for city/place and Census ZCTA retrieval; production publication and configuration still require separate evidence.

Receiver: [ThriveUp PR 76](https://github.com/mrterryflood-ui/Thriveup/pull/76), source `812813a7c787ef9e6a7433032c3322aa2c5f0f38`, based on `900d5de5f9f9bcf1267af33f4710242928e6a5d5`. Fixed endpoint: `https://thrivingcommunitiesforall.com/api/community/acs-baseline`. The consumer records the reviewed source revision separately from `servedRevisionVerified: false`; a returned HTTP payload is not deployment-identity proof.

PR76 merged as `c4ad30db15f82c311aaa7b09052ab3d7b42c3ec1` after both hosted workflows passed. CI recorded 648 passing tests, zero failures and seven visible existing environment/identity-dependent skips, eight passing browser journeys, production build and the route-access authority gate. No changed-guard review finding or paid provider request occurred. Post-merge public exact-place and ZCTA requests still returned 404. The existing build receipt reported Replit source `331fb18f5c4a49df7006feb09052a3c452baaa7b`, built November 30. The existing app's verified publish URL is the canonical domain; its checkout must be synchronized to the reviewed merge before republishing. A GitHub merge did not automatically publish this receiver.

The existing Replit checkout was subsequently synchronized through its ordinary Git session. Its clean HEAD was independently observed at exact merge `c4ad30db15f82c311aaa7b09052ab3d7b42c3ec1`, tree `272c6b3c220098b51d0a62f74319e579a3c93b3b`. The prior empty publication commit and local main were preserved. Direct publication reused the existing app and deployment settings; no Replit Agent was invoked. The build completed, but publication attempt `75bee7b7` was blocked by the existing security scan, which identified `cross-spawn` 7.0.6 as critical. The scan also displayed other findings; they were not dismissed or bypassed. The prior site remained live. Dependency remediation, renewed hosted checks, a successful publication receipt and actual Census route acceptance remain required; the source synchronization itself is complete.

No new hosting, provider, service credential or database is introduced. Only ThriveUp reads its existing `CENSUS_API_KEY`; DIS does not read or receive that key. Existing county-history and protected community endpoints remain separate. The public request contains only approved geography fields and vintage, with explicit external consent. It does not contain the private question, audience, account, tenant, address or coordinates.

## Geographic and statistical contract

| Boundary | Accepted public context | Required source identity |
|---|---|---|
| Census place | State FIPS plus exact place FIPS, or unique official place name within that state | Summary level 160, returned state/place FIPS, exact `GEO_ID` and official name |
| Census ZCTA | Explicit five-digit Census ZCTA | Summary level 860, exact ZCTA and `GEO_ID`; no assumed state containment |
| Postal ZIP, county or point | Not accepted by this capability | Explicit `NEEDS_CONTEXT`; no boundary substitution |

The receiver supports only the reviewed 2024 ACS five-year dataset, representing the pooled **2020–2024** period. Place-name lookup requires exactly one official match. Unmatched or ambiguous names never resolve to a nearby city or county. Census ZCTA is not treated as a postal delivery ZIP code.

| Measure | Estimate / published MOE variables | Unit and interpretation |
|---|---|---|
| Population | `B01003_001E`, `B01003_001M` | People in the exact Census boundary |
| Median household income | `B19013_001E`, `B19013_001M` | 2024 inflation-adjusted dollars; household universe |
| Poverty-status table universe | `B17001_001E`, `B17001_001M` | People in this table's universe, not automatically total population |
| Below-poverty count | `B17001_002E`, `B17001_002M` | People in the poverty-status universe; no derived percentage |

All four measures retain their estimate/MOE annotation variables (`EA`, `MA`), raw source strings, published 90% margin, unit, universe, exact geography, acquisition time and source-response hash. DIS independently checks schema and numerical consistency against those raw fields. It does not independently verify the underlying Census response hash or declare source claims proven.

Real zero remains zero. Suppression, open-ended median annotations, missing observations and controlled-estimate margins remain null with their explicit status and original annotation. Unavailable estimates are omitted from numerical evidence, listed as omissions, and retained with raw values/annotations in admitted records' `unavailableMetrics`. If all four estimates are unavailable, the receipt is `EMPTY_SOURCE_RESULT` with explicit omissions. There is no invented poverty-rate MOE, causal effect, statistical significance or annually independent time series.

## Failure and capacity behavior

Missing or rejected owner-service Census configuration produces `NOT_CONNECTED` without direct Census egress from DIS. Absent or ambiguous exact geography produces `NEEDS_CONTEXT`. Receiver rate exhaustion produces `BUDGET_EXHAUSTED`; service failures remain `UPSTREAM_ERROR`. An undeployed/missing receiver returns `NOT_CONNECTED`, not a successful empty dataset. Unexpected fields, private fields, wrong geographic codes, variables or vintage, secret-bearing source URLs, contradictions and malformed responses fail closed.

The receiver bounds official requests to eight concurrent and 60 per minute per process, total lookup/retrieval time to eight seconds, one baseline response to 64 KiB, and a state place list to 512 KiB/5,000 rows. The public route permits 30 calls per minute per network caller. Six-hour aggregate caching is bounded to 256 baseline queries and 60 state indexes; original acquisition time survives cache hits. These are local capacity controls, not claims about fleet-wide throughput or service availability. DIS also retains its shared engagement network, response-size and time budgets. No automatic retry or provider expansion occurs.

## Executed verification

- Receiver: 16 focused tests passed, including real Express HTTP, exact official request syntax, named-place ambiguity, geography mismatch, sentinels/MOE, cache/coalescing, request limits, failure/timeout, and protected-prefix preservation. Targeted strict TypeScript checking passed. Local receiver source was materialized from canonical GitHub files; a complete local ThriveUp build is not claimed.
- Consumer and adjacent orchestration: 24 tests passed with zero failures or skips; full DIS TypeScript checking and diff checks passed. These cover exact request projection, zero-egress consent/invalid-context gates, geographic/vintage/variable/provenance validation, numerical consistency, null/zero separation, every explicit error state and transport bounds.
- Actual cross-repository HTTP rehearsal: the real Express receiver, real receiver service, real DIS consumer and real DIS `NetworkBudget` were connected in one local process. Exact-place, unique-name and Census-ZCTA requests each returned four validated records. Removing the synthetic owner credential after caching returned `NOT_CONNECTED` without further official calls, and the protected community prefix remained 401. Four public HTTP reads and four synthetic official source requests occurred; zero live Census/provider requests occurred. This is a contract rehearsal using synthetic data, not production evidence.

The cross-repository rehearsal uses sibling checkouts and is not installed as a repository test with nonexistent CI paths. Each repository's independent test suite includes the executable contract and negative cases it owns.

## Remaining activation gate and owner

The existing ThriveUp operator owns the following closure sequence:

1. Source review, hosted CI and PR76 merge are complete as recorded above. The existing route inventory and authenticated exact-head review gate remain unchanged. A local audit or author comment is not an authenticated provider review receipt.
2. Verify the existing deployment serves the merged receiver revision. No alternate host or deployment was created during this work.
3. Verify the existing owner-service Census configuration without disclosing or copying its value. Missing configuration remains a valid explicit failure state until the operator supplies the existing authorized credential through its normal control path.
4. Witness exact-place, unique-name and ZCTA reads against the official source, including returned geographic IDs, variable identities, acquisition time and annotations. Verify wrong-boundary and configuration failure behavior.
5. Integrate the passing DIS consumer and verify the same public records through the actual ecosystem-to-Council journey, retaining uncertainty, omissions and source labels.

No production success, paid inference, key access, account-wide configuration status or deployment acceptance is claimed by this source change. Rollback is a source revert in the affected repository; there is no migration or data mutation. The owning operator retains future ACS vintage review, geographic changes, credential lifecycle and rate/error monitoring.

## Authoritative source documentation

The official Census contract was checked December 6, 2026: [ACS five-year API and key requirement](https://www.census.gov/data/developers/data-sets/acs-5year.html), [2024 place/ZCTA examples](https://api.census.gov/data/2024/acs/acs5/examples.html), [supported geographies](https://api.census.gov/data/2024/acs/acs5/geography.html), [B01003](https://api.census.gov/data/2024/acs/acs5/groups/B01003.html), [B19013](https://api.census.gov/data/2024/acs/acs5/groups/B19013.html), [B17001](https://api.census.gov/data/2024/acs/acs5/groups/B17001.html), [annotation values](https://www.census.gov/data/developers/data-sets/acs-1year/notes-on-acs-estimate-and-annotation-values.html), and [2020–2024 accuracy documentation](https://www2.census.gov/programs-surveys/acs/tech_docs/accuracy/MultiyearACSAccuracyofData2024.pdf).

Governance: existing repository AGENTS, IRON-ENG-001 and ISS-EBEAS remain in force. The receiver PR preserves all existing CI and review controls. No paid Copilot or external review request was made.
