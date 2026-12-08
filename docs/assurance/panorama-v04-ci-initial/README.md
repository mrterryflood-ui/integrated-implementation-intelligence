# Panorama v0.4 — first candidate browser failure

Observed December 8, 2026. Retain this failure even when a later revision passes.

| Binding | Value |
| --- | --- |
| Pull request | `mrterryflood-ui/integrated-implementation-intelligence#206` |
| PR head | `ff1bb1ea9c71a1e5a8e10439c9b4b5e4c8443aec` |
| Actions checkout | `eebb8b5511944289fa25f66aada6d31e4a9102e4` — GitHub PR merge revision |
| Workflow run | `48055191059`, attempt 1 |
| Candidate job | `147438793204` |
| Artifact | `16165192281`, `dis-candidate-browser-48055191059-1` |
| Original artifact ZIP SHA-256 | `d571a00b944869d73e84291948d8108481165473b3baeadb674e02ded32cadb8` |

The candidate production build passed. The existing `organization-native.mjs` fixture failed before its first meeting heading appeared. Its original receipt records `clientErrors: ["process is not defined"]`, zero organization requests and no completed service checks. The later candidate browser step was skipped. **None of the new 24 Panorama browser scenario groups ran in this attempt.**

The standalone native fixture bundles React components directly with esbuild. `PersistentSearch` now requires Next navigation/link adapters and the Panorama session provider normally supplied by the application layout. The fixture had neither. It consequently attempted to bundle the Next runtime into a standalone page. This is a fixture/runtime integration failure; it is not evidence that the native organization or row-isolation behaviors passed or failed.

The corrective test change supplies explicit `next/link` and `next/navigation` fixture adapters and wraps the existing components in the real `PanoramaSession`. The provider and its source are added to the native receipt's source bindings. No organization, authorization, consent, persistence, isolation or outcome assertion is removed. Full Next behavior remains the responsibility of the separate candidate browser journeys.

The professional-search restoration adds explicit native checks for permitted-record search, preparation of a deep-research question, renewal of both research/platform permissions and absence of execution. The test first waits for the actual selected workspace snapshot and an enabled terminal control. It does not bypass the source's confirmation for an unbound question. The other direct Terminal fixtures, `connected-workstreams.mjs` and `inquiry-continuity.mjs`, also mount the real session provider and include its source fingerprints. All three fixture bundles compile with that provider; no local browser success is inferred from compilation.

Static verification after the correction: fixture JavaScript syntax passed; esbuild included the real session provider and the two declared adapters with zero bundled Next runtime modules. This is **not** a browser pass. The corrected candidate must execute in the browser job and retain its own receipts.

The next workflow also collects independent public-browser evidence whenever the candidate build succeeds, even if the preceding native fixture fails. The native failure still fails the job. The Panorama suite runs first in that public-browser step, with all prior browser commands retained. This changes observation ordering, not acceptance criteria. YAML and structural checks confirmed the build-success condition, one Panorama invocation and the absence of `continue-on-error` on the native fixture.

Original evidence is preserved in `candidate-browser-48055191059-147438793204.log.gz` and `artifacts/organization-native/`. The downloaded ZIP's digest was checked against GitHub before extraction. The extracted receipt and failure screenshot were retained unchanged.

Separate observation: deployed public-mobile job `147438793342` in run `48055191316` completed successfully. That job exercises the already deployed website and does not establish deployment of this PR or execution of the new Panorama scenarios.

The job log is losslessly compressed. Raw and compressed digests are retained in `../panorama-v04-log-compression-20261208.json`; decompression reproduces the original bytes, including whitespace.
