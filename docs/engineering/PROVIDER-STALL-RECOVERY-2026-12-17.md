# Provider stall recovery, December 17, 2026

## Before
Production evidence (`bfae47d8`, PR #282): the key was accepted, yet a public question took 53.8 s and returned "The complete provider response could not be validated". Four earlier requests that evening took 48 to 53 s.

- OpenRouter answered HTTP 200 and kept the connection open. Panorama cut it off at a fixed 45 s, whether or not the model was writing.
- That path never recorded a failure, so the slow model stayed first for the next visitor.
- OpenRouter's `models` fallback reacts to errors. Slowness behind HTTP 200 is not one.
- TinySearch and TinyFetch shared 8.5 s. TinyFetch returns a batch when its slowest page finishes, so one slow site discarded every page, and the result was reported as no results.
- No provider outcome was logged. The existing 1,829 tests passed because none simulated a slow provider.

## Changed
- Answers stream. A quiet model is released; a writing model may finish. Keepalives never count as progress.
- A consented public request tries up to three zero-price models in turn within 70 s. Each attempt names one model, is disclosed on the page and uses one visitor allowance in total. An answer that fails the source check also moves on.
- Stalls pause a model for 2, 4, 8, then 15 minutes. The model that last answered goes first. A daily limit pauses all free routes instead of trying each one.
- With the dedicated key, current free text models from listed US developers are admitted from the live catalog under the same zero-price, context and identity checks.
- Reasoning is requested at the lowest level the catalog lists, because it spends the answer limit.
- TinyFetch has its own 12 s with a 9 s limit per page. Unread pages are reported as unread. Daily reset and `Retry-After` are respected.
- `PanoramaProvider` logs one fixed-shape line per attempt. `PanoramaFreeModelAllowance` logs the account counter at startup.

## Why this replaces "no automatic retry"
The earlier rule prevented duplicate charges. The zero-price ceiling, single recipient, three-attempt cap and separate consent flag keep that protection. Private Council and organization Ask still send one pinned model once.

## Limits
Tests use synthetic providers. A live answer after deployment is still required. Free models have an account-wide daily ceiling that code cannot raise. Health memory is per process and resets on restart.

## Rollback
Revert the commit. There is no migration, variable or data change.
