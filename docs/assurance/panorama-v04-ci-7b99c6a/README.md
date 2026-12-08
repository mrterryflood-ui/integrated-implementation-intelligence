# Panorama v0.4 — fourth candidate browser run

Observed 2026-12-08. This run remains failed. Original logs and all 68 artifact files are retained unchanged.

## Exact-source binding

- Product head: `7b99c6ae32936f4358ed0dddd7a5ea923ecdcfdc`.
- GitHub PR merge checkout: `b40da9734a9ed97534534a32cb6f1598607aeb2c`.
- Workflow [48062959723](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062959723).
- Browser job [147465493235](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062959723/job/147465493235).
- Artifact [16169490322](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/48062959723/artifacts/16169490322): 8,224,427 ZIP bytes; SHA-256 `70d5cf87c93b3090c391fcbce67e93aff9cd2ab09781e47748aff405385e7cc1` verified before extraction.

## Results

- Production build: passed.
- Typecheck/full-unit job: passed.
- Native decision cycle: passed, 26 assertions each on desktop and mobile.
- New Panorama v0.4: passed all 24 scenario groups across desktop Chromium, mobile Chromium and iPhone WebKit.
- Connected native workflows: passed, 69 checks each on desktop and mobile.
- Connected public journey: passed, 10 checks each on desktop and mobile. Restored homepage and shared-navigation routes are now exercised successfully.
- Existing public-site journey: failed on both mobile Chromium and iPhone WebKit at the public-only availability-control assertion.
- Remaining later public-browser commands: not reached after that failure.

## Concrete cause and required correction

`panorama.css` contained `@media(max-width:1100px){... .panorama-account{display:none} ...}`. This hides the entire account/status region, including the public-only `Explore what’s available` link. On a live-identity page, it also hides sign-in or the signed-in account controls.

The test's accessible-role lookup correctly found no available link. Browser fault observers reported zero page errors, DOM faults and fatal errors on both affected profiles. This is a responsive-layout preservation defect rather than a browser loader failure.

The required correction is to wrap and retain the existing account/status controls at narrow widths. The existing assertion remains unchanged. A later run must independently verify the corrected layout and continue through all remaining acceptance paths.

## Limits

New directory receipt scenarios use synthetic interception; native organization tests use isolated synthetic identities and persistent PGlite/RLS. These are not production identity/database acceptance, live referrals, provider capacity, clinically validated triage, screen-reader conformance, measured reliability, E5-T closure or E5-H human benefit.


## Lossless log storage

The original job log is stored as `.log.gz` so its exact whitespace and bytes remain intact without creating source-formatting warnings. Decompression reproduces the original log. Hashes are recorded in `../panorama-v04-post-ci-log-storage-20261208.json`; artifact files remain unchanged.
