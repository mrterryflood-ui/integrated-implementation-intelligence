# Panorama v0.4 — current environments and recovery evidence

**Recorded:** December 8, 2026, 5:27 a.m. Central / 11:27 UTC. **Owner:** Dr. Terry Flood. **Investigator:** infrastructure verification agent. **Scope:** read-only Core-5 environment, recovery-source and public-interface inspection. **Decision:** source development may continue; production data recovery and E5-T remain unverified.

This record separates current observations from historical instructions and planned actions. It is not a deployment receipt, an authenticated user-journey result, an endorsement of a provider, or evidence of a human benefit. No production configuration, database, endpoint, record or credential was changed by this investigation.

## Before → observed → implication

The earlier status said the December 7 DIS failure had not been localized. The actual deployment logs now identify the failing boundary: the read-only execution-schema pre-deploy check rejected a retired database provider. Compilation and an HTTP homepage response do not close that failure. A later candidate has not replaced the older serving version.

| Core service | Authoritative source / observed public interface | Current observation | Remaining acceptance boundary |
| --- | --- | --- | --- |
| Panorama / DIS | `mrterryflood-ui/integrated-implementation-intelligence`; `https://www.dynamicintel.io/` | Public homepage returned HTTP 200. Railway identifies serving source `271743e5ab9dfa50b7f7e25263654b056cb59e25`, deployment `f0eec34d-7e07-4aa7-bdce-6ec04fd939d4`. | This is older than current main and the v0.4 candidate. Restricted database continuity, real sign-in/save/reopen and current-source release have not been demonstrated. |
| ChildCORE | `mrterryflood-ui/childcorelearning`; fixed public query at `https://acoustic-gull-63.convex.cloud/api/query` | `public:browseProviders`, `{limit:100}`, returned HTTP 200, `status:success`, **0 records** on December 8. | Empty bounded public catalogue is a coverage/discovery gap. It is not proof that the corridor has no childcare. Receiver source identity, local relevance, individual listing provenance and available places are unverified. |
| Mission Transition | `mrterryflood-ui/Vetstransition`; `https://vetmissiontransition.com/api/resources` | Public GET returned HTTP 200 and **161 records** on December 8. | The interface supplies resource leads without service-area or verification-date fields. Local relevance, freshness, duplicate services and actual recipient eligibility require additional verification. |
| ThriveUp | `mrterryflood-ui/Thriveup`; `https://thrivingcommunitiesforall.com/api/ceds/framework` | Public GET returned HTTP 200 with framework metadata. | A regional framework response is not Census acceptance, a receiving partner's agreement, a signed referral exchange or service delivery. |
| GrantPath | `mrterryflood-ui/GrantPath-Pro-PWA-Transfer`; `https://fundingpathpro.net/` | Homepage and `/api/healthz` returned HTTP 200; health body reported `ok`. `/build-info.json` reports `11e47d6cf87fb66b9700cfd035a51eec8fd74c1d`. | Canonical main was `21709265174ca9c9f9b25c906ec5aac409f5e0d8` at inspection. The published revision differs. Current host authority and protected funding exchange remain unreconciled. Empty Railway projects do not establish that the public application is offline. |

These are bounded transport and response observations. No personal question, identity, household record, credential or referral was sent to these public discovery interfaces. No synthetic referral was delivered to a real provider.

## DIS production identity and failure

| Item | Observed value |
| --- | --- |
| Railway project | `292b7f20-2c4a-46f3-923c-40d23f7842cc` — `dis-platform` |
| Production environment | `1e06df28-8f40-42c8-a658-8fbf2c503324` |
| Application service | `faa9bde3-a21d-4a5f-a287-35c1782fcdf1` |
| Latest executed failed candidate | `cb97a49b-e292-4529-877c-55d041b26529` |
| Failed source | `c180674a1e1525451109388a67c636af364dce2e` |
| Failed candidate creation | December 7, 2026, `22:39:13.829Z` |
| Failure stage | `PRE_DEPLOY_COMMAND` |
| Actual pre-deploy receipt | `schema:dis-predeploy-v1`, `status:FAIL`, `check:execution-schema-read-only`, `code:PREDEPLOY_CHECK_FAILED`, `checkCode:RETIRED_DATABASE_PROVIDER` |
| Failure observation | December 7, 2026, `22:40:23.972395338Z` |
| Storage canary in the same deployment | `PASS`, run `4a46188f-2cae-4008-bb45-d50a3876f294`; synthetic object cleanup `REMOVED`; anonymous read denied |
| Settled serving deployment | `f0eec34d-7e07-4aa7-bdce-6ec04fd939d4`, source `271743e5ab9dfa50b7f7e25263654b056cb59e25` |
| Serving state | Initially `SLEEPING`; later provider readback `SUCCESS` after public access. This is a state observation, not an uptime measurement. |
| Recent failure window | Provider overview reported 10 failures in its requested 48-hour window. |

The current database policy rejects retired Neon hostnames before connecting and also requires a matching `DIS_DATABASE_APPROVED_HOST` in production. The application defines `DIS_DATABASE_URL` but did not define `DIS_DATABASE_APPROVED_HOST` at inspection. The connector withheld all variable values. The log establishes retired-provider rejection; this report does not expose or infer a complete connection string.

The existing pre-deploy check must be preserved. Removing it, pointing the application at a blank database or granting the runtime migration-owner privileges would not recover the service. The deployed failure pertains to its then-current migration bundle. The integrated candidate now carries the previously prepared additive 006–016 bundle; apply and verify must use the exact final reviewed candidate and its digest.

Public domains configured on the existing service are `dynamicintel.io`, `www.dynamicintel.io` and `dis-platform-production.up.railway.app`, all on port 3000. The configured health check is `/`, one application replica is configured and application sleeping is enabled. GitHub `checkSuites` is false in the provider's source configuration. These settings were inspected, not altered; homepage health cannot substitute for private persistence acceptance.

## Staged destination is not recovered data

The pending patch `d05c2bf4-77ae-431d-88a5-48b5c6c0bbce` contains 41 field changes. Its scope is creation of PostgreSQL and its volume; there are no staged application changes. The provider reports no destructive operation in this patch.

| Resource | Observed staged configuration |
| --- | --- |
| PostgreSQL service | `9082e8c0-6d3c-454e-b346-401cc7f804dc`, `Postgres`, `staged-create` |
| Image | `ghcr.io/railwayapp-templates/postgres-ssl:18` |
| Region and instances | `us-west2`, one replica |
| Limits | 1 CPU, decimal 1 GB memory |
| Volume | `6bcd5b8e-d1bf-47ea-bb0b-8f14d8842dbf`, mount `/var/lib/postgresql/data`, `staged-create` |
| Volume capacity | Not returned as a provisioned size; the authorized exact 5 GB limit has not been independently read back. |
| Database operation | Never deployed; no data or runtime metrics. |
| PITR / PgBouncer | Not enabled. |

The template contains metadata describing optional HA conversion. That metadata does not mean this staged standalone service is an HA cluster. No conversion, extra replicas or plan upgrade was requested or performed.

## Retained authoritative source: independently refreshed metadata

The [December 6 recovery record](../engineering/RAILWAY-INCIDENT-AND-DIS-RECOVERY-2026-12-06.md) identifies the dedicated historical DIS source. Control-plane metadata was read again on December 8. No compute was activated and no connection string, password, SQL data or export was requested.

| Item | December 8 observation |
| --- | --- |
| Historical project | `shy-term-41145132` — dedicated DIS source identified in existing records |
| Retained main branch | `br-restless-fire-b8qxk6ah`, `main`, PostgreSQL 18, `archived` |
| Reported logical size | 34,275,328 bytes |
| Existing main endpoint | `ep-floral-cake-b86py2xn`, `idle`, `disabled:true` |
| Last reported endpoint activity | November 29, 2026, `00:27:00Z` |
| Existing snapshot | `snap-wispy-pine-b82p4gsm`, `pre-dis-organization-activation-20261102` |
| Snapshot creation and reported size | November 3, 2026, `01:23:07Z`; 32,481,280 bytes |
| All listed endpoint states | Seven endpoints returned, all disabled and idle. |

The only listed snapshot predates later main-branch activity. It is not an established complete recovery point. Branch/snapshot sizes are provider metadata, not independently verified export digests or record counts. Recover the current authoritative records with an approved consistent export; do not silently substitute this older snapshot.

## Recovery execution boundary and ownership

The existing [operating authorization](panorama-operating-actions-2026-12-07.md) remains applicable: existing DIS main endpoint only; at most 120 cumulative minutes; at most $5 incremental one-time expense and $35 incremental monthly expense; PostgreSQL 18, one CPU, decimal 1 GB memory, 5 GB volume, one replica, no HA or plan upgrade. Repeating that same permission is unnecessary. Missing operational means are separate from permission.

At inspection this executor had no Railway or Neon CLI, no `psql` or `pg_dump`, and no configured environment-variable names beginning `RAILWAY`, `NEON`, `DIS_` or `PG`. The connected Railway account successfully supplied state and redacted variable inventories; its explicit `valuesRedacted:true` does not provide an operator database credential. No credential value was printed or written to this report. Installing a CLI alone would not supply the missing authenticated operator session.

Before starting the bounded recovery clock, the authorized operator must have:

1. An approved encrypted export location and independently retained durable decryption-key custody.
2. Existing-account operator authentication, the restricted destination and migration roles, and exact destination capacity readback.
3. A timed source shutdown mechanism, cumulative recovery-time/cost ledger and final stop receipt.
4. A consistent export, independent restore, original schema/role/policy and data reconciliation, identity continuity and private-object-reference verification.
5. Exact candidate schema verification through `dis_app_safe`, cross-tenant denials, actual save/reopen/restart evidence and rollback.

**Accountable roles:** Terry owns the data/cost and custody decisions already bounded in the operating record. The authorized database operator executes and retains recovery evidence. The release operator verifies the exact reviewed source and live serving identity. These are required responsibilities, not claims that another human has accepted a new assignment. Do not begin source activation merely to discover later that export custody or destination access is unavailable.

## GrantPath authority conflict and next check

Railway project `93ae4a34-75e0-4337-ad6e-d8ea4aade0af` (`grantpathpro`) has no services, volumes or buckets in production environment `010aa34e-b6f0-47f4-984d-993cbbd7d7df`. Project `584b5f13-bcad-435c-8859-4ec574b3b76e` (`grantpathpro-canonical-staging`) contains only a PostgreSQL service in staging `adfff327-6f2b-4cf4-a0ab-6f18fd77bcad`; no application service was returned. Its unrelated 50,000 MB database is not the DIS recovery destination.

The canonical GrantPath repository's older November 3 runbook names `fundingpathpro.net`, Vercel and the preserved production Convex deployment `calm-opossum-727`. The later owner provider-exit direction controls future deployment. The observed public build shows an operating application at an older source revision, but does not authenticate the present hosting provider or authorize a new Vercel release. Preserve the active source, identities and records while the source-owning operator reconciles the currently serving host and allowed release path. Never route the work through retired `Grants2` or replace existing data with an empty Railway instance.

## Public response receipts

The following fixed, bounded probes ran at `2026-12-08T11:27:35Z`; all excluded personal information and credentials. Hashes identify observed response bytes; they are not signatures or proof of source truth.

| Probe | Response bytes | SHA-256 |
| --- | ---: | --- |
| ChildCORE fixed public query | 31 | `3620af34c6e7adc06eaac7745e8ea5bf48ea3c9fa65922af0eaeadde1a6e06c8` |
| Veteran public directory | 38,395 | `13f3d8c5a704469ac90a4fedce2f2e1865c71dab96f627dbd1b0cd6982287979` |
| ThriveUp public framework | 4,424 | `2ddfebe0646b4bf0dfb933cffdfbdf0d548bedd7378c5fbbb072b1a7d500d2b0` |

## Agent contract and limits

The inspection used source-first diagnosis, explicit environment identity, current provider metadata, public transport probes and contradictory evidence. It made no production changes and did not request a paid agent, subscription, invitation or sensitive record. Main reviewed for infrastructure was `83ee339433180d4220854da5cbbdaadcaa620472`; the local integration baseline was `b2b89998bb1f75234161482111aa516988839aad` when this record was created. This document does not attest the final candidate's later edits.

| Contract | SHA-256 read from local source |
| --- | --- |
| IRON-ENG-001 v1.0.0 | `f4f6682764ddf7ef63494d72af732f83ce1fbdb32b358427a99760259fdf23e3` |
| ISS-EBEAS v1.1 | `7119522c4db4b7e388fb52fe47e55c8267c8fabd59adcb855767cb9d8ede4c7a` |
| GPT operating contract | `c7cb1302ec1a9efb3662177666ef91a77a699a2fb83160bd88f25c9f4859cfca` |

The December 4 EBEAS assurance-instrument amendment expressly supersedes the older prohibition on requiring Bugbot. Existing installed/free checks may be inspected and used; required unavailable tools remain visible until an owner-approved, concrete equivalent is accepted. No older instruction was used to waive the named-provider/equivalent boundary. Source development, independent local review and evidence preparation continue while that release question is resolved.

**Next reassessment:** after authenticated recovery access and archive custody are established, after any deployment/configuration change, and at the owner's two-hour checkpoint. **Rollback:** no infrastructure mutation was made by this investigation; retain the active existing deployments and source records. E5-T and E5-H are both unproven by these observations.
