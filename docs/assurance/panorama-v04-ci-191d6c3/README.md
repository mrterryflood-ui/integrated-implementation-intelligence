# Panorama v0.4 — third candidate browser run

Observed 2026-12-08. This failed run is retained in full; its successful portions remain separate from the failed overall acceptance job.

## Binding and receipts

- Product head: `191d6c36b3794b928fbe2b95f8205508ed572bf8`.
- GitHub PR merge checkout: `886b57143c76ff4e5d553b8015ac4b0709ffbc5f`.
- Workflow [48062056789](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062056789), browser job [147462391159](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062056789/job/147462391159).
- Artifact [16166394513](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062056789/artifacts/16166394513): 6,640,548 ZIP bytes, SHA-256 `12a6e3c8966fcdca1ac61061b758a2947cf1828e0778477393985481044149e3`, verified before safe extraction.
- Original full job log and all 57 artifact files are retained unchanged. Source digests are included in native and Panorama receipts.

## Actual execution

| Path | Result |
| --- | --- |
| Production build | Passed |
| Typecheck and unit job | Passed |
| Native organization desktop | Passed: 26 journey assertions, including professional quick search and deep preparation with renewed permissions |
| Native organization mobile | Passed: same 26 journey assertions |
| New Panorama desktop Chromium | Passed: 8 scenario groups |
| New Panorama mobile Chromium | Passed: 8 scenario groups |
| New Panorama iPhone WebKit | Passed: 8 scenario groups |
| Connected native desktop/mobile | Passed: 69 checks each |
| Connected public desktop | Failed after 5 completed checks: shared navigation no longer exposes the existing contribution label |
| Later public browser commands | Not reached because connected public failed |

The previous exact-text textarea lookup and missing homepage three-link block are resolved in this run. Both corresponding paths advanced successfully.

## New concrete failure

The coverage journey loaded and exercised state routing, future-year fallback and the keyboard skip link. At `connected-workstreams.mjs:142`, the test waited for the shared-navigation link `Contribute to the work`. In the candidate, that action had been renamed `Co-build`. Source review also found the next required shared-navigation destination, `See the whole journey` at `/showcase/connected-wraparound`, was absent.

The correction is to restore the established contribution wording and the connected-story link while preserving the new resource and tour destinations. The existing browser assertions are retained. This is a concrete user-navigation preservation correction, not a relaxed acceptance gate.

## Scope

The Panorama UI uses synthetic intercepted directory responses. Native organization tests use isolated synthetic identities and persistent PGlite/RLS, not production Clerk, the production database or live community partners. These results establish no clinical validation, service capacity, live federation, E5-T closure, E5-H benefit, screen-reader conformance or statistical reliability. A later corrected run needs its own exact-source receipt.


## Lossless log storage

The original job log is stored as `.log.gz` so its exact whitespace and bytes remain intact without creating source-formatting warnings. Decompression reproduces the original log. Hashes are recorded in `../panorama-v04-post-ci-log-storage-20261208.json`; artifact files remain unchanged.
