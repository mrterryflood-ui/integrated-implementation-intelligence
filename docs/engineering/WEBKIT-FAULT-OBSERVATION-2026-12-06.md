# WebKit browser-fault observation correction — December 6, 2026

## The failed live result remains failed

The [public mobile run 47713352951](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/actions/runs/47713352951), job 146283947851, failed after the real UI and anonymous-denial checks. Four recorded messages named Clerk Protect `/probe` requests on ports 8443, 18443, 2082 and 992 and ended in “due to access control checks.” The old test retained only `Error.message`; that evidence cannot retrospectively distinguish an uncaught exception from a native browser-loader diagnostic. This change does not waive, relabel or replace that failed result.

The task's canonical source baseline is `5038792df1820f7ca4ed08804e23a8ff81fe8b5f`. Scope is the existing public browser acceptance test and its observation controls. Application code, headers/CSP, identity configuration, authentication/tenant authorization, provider configuration and deployment are untouched. IRON-ENG-001 v1.0.0 and ISS-EBEAS 1.1 continue to govern the exact-revision review and live acceptance.

## Diagnosis and primary evidence

[Playwright's maintainer explanation in issue 43120](https://github.com/microsoft/playwright/issues/43120) describes a WebKit document-replacement path: a departing loader can refuse a new request, report that cancellation with an access-control classification, and emit a JavaScript-source console error that Playwright surfaces as `pageerror`. The tracked upstream reference is [WebKit 329152](https://bugs.webkit.org/show_bug.cgi?id=329152). No released engine fix is claimed here. [Clerk documents](https://clerk.com/docs/guides/secure/best-practices/csp-headers) its Protect hosts' alternate ports; its [Device Intelligence documentation](https://clerk.com/docs/guides/protect/protections/require-device-intelligence) describes background browser checks. Those references establish mechanisms, not this application's authenticated-user acceptance.

The live public homepage returned HTTP 200 with no CSP header or CSP meta element during this investigation. The pinned `@clerk/nextjs` 7.9.22 is above Clerk's documented alternate-port CSP correction. Changing or weakening CSP is therefore unsupported by the observed failure.

An isolated, loopback-only experiment on the same Playwright 1.56.1 / WebKit 26.0 revision 2215 reproduced the mechanism: a control XHR returned 200; an XHR started while a replacement document response was held returned 0 to its installed network-error handler and never reached the server. Playwright emitted the native access-control diagnostic, while `window.error` and `unhandledrejection` remained empty. Deliberately thrown exceptions and rejected promises were independently detected by both observer layers.

A separate instrumented live run completed all nine public examples and observed two Clerk `/v1/client` diagnostics strictly between the departing document's `beforeunload` and `pagehide`, with zero DOM faults. Its later anonymous HTTP checks failed because this execution environment could not resolve the public host (`EAI_AGAIN`). That run is an incomplete live observation, not a passing release or identity test. It did not reproduce the earlier run's four exact Protect probe messages, and no broader attribution is inferred.

## The corrected acceptance contract

The test now records every `pageerror`'s full name, message and stack, main-document identity, document lifecycle, navigation outcome, and actual DOM exception/rejection events. It never cancels an error event, changes fetch behavior, suppresses a provider request, or disables protection in the real public journey.

A diagnostic receives the distinct `WEBKIT_NAVIGATION_LOADER_DIAGNOSTIC` label only when all observed conditions hold: WebKit; exact native loader name/message/stack agreement; the observed public Clerk instance's `/probe` destination on one of the four observed ports, or the observed exact `/v1/client` endpoint with bounded version/retry metadata; successful replacement between two observed documents at the canonical public origin; and the same departing main document's strict `beforeunload → diagnostic → pagehide` ordering inside the recorded navigation. These messages remain in the complete evidence artifact and in the summary count. The label describes observed loader behavior, not a claim that every identity feature works.

Every DOM exception or unhandled rejection is fatal, including one accompanying an otherwise recognized native diagnostic. Every other pageerror, engine, URL, port, path, credential-bearing/unknown query, missing stack, mismatched name/message, unobserved lifecycle, failed navigation or instrumentation failure remains fatal. The existing nine UI journeys, exports, consent denials, anonymous HTTP boundaries, identity mode and mobile overflow assertions are retained.

The final verdict occurs after the last awaited page operation, including the mobile width evaluation or any failure screenshot/context read. Context closure is awaited to end page activity before taking one final report. That same report is written and checked, and the overall PASS is printed only afterward. Failed context closure is fatal. This closes the independently identified gap in which an earlier clean report could be checked before a late page error appeared in the retained artifact.

Before each actual public journey, the same browser engine executes intercepted-only positive controls proving that deliberately uncaught exceptions and rejected promises fail the observer. Both engines also raise a real uncaught exception during their last awaited page operation, starting from a clean report, and require the final retained report to include both native and DOM fatal observations. WebKit additionally executes the controlled replacement fixture through the actual observer: the initial request succeeds, the replacement-phase request is handled and never reaches the fixture receiver, the native diagnostic is retained, and DOM faults remain absent. No request in those synthetic controls reaches DIS or Clerk. A failed observation control prevents the live journey from being accepted. The workflow retains both complete observer-control receipts and actual-journey fault receipts beside screenshots.

## Executed verification and remaining gate

Nine focused tests passed with zero failures/skips, covering ten valid diagnostic variants and adverse engine, destination, URL, lifecycle, instrumentation, exception, rejection, late-fault and failed-closure cases. Actual Chromium and WebKit positive and final-operation controls passed; the actual WebKit replacement fixture classified exactly one diagnostic and zero DOM faults. Full application TypeScript checking and source whitespace validation passed. Local runtime: Node 24.22.3, Playwright 1.56.1, WebKit 26.0/r2215. The WebKit package used its official Debian 13 binary with the missing Debian `libwoff1` extracted into a test-only directory; no application host or browser security setting changed.

The accompanying `apps/dis-platform/tests/e2e/evidence/webkit-fault-observation-2026-12-06.json` binds the executable source hashes and retained control receipts. It is unsigned local execution evidence, not a hosting receipt or independent approval. The reviewer must independently inspect this exact correction, and the updated hosted Chromium/WebKit test must rerun against the actual serving site. Successful rerun is a new observation; it cannot turn the earlier failed run into a pass. Authenticated existing-user continuity and production rollout retain their separate acceptance requirements.

The test owner maintains the narrowly observed classification and its positive/negative controls. A changed native error shape, new destination, different timing or accompanying DOM fault fails closed and reopens diagnosis. When a verified upstream engine fix reaches the pinned browser, rerun the controls and remove the classification if the native diagnostic no longer occurs. Rollback changes only test observation files and never alters application security.

## Separate Railway release incident

The release coordinator inspected the Railway provider records during this work. These are coordinator-observed receipts, separate from this lane's local browser experiments:

| Attempt or observation | Provider result |
| --- | --- |
| PR 183 deployment `aaf65f30-e7df-48fc-9477-d284796121bf` | Failed December 6 at 22:38:26 UTC in the read-only execution-schema predeploy check: `APPROVED_EXISTING_POSTGRES_REQUIRED` |
| PR 184 deployment `729ca9ac-e4ed-4633-abca-be0d3043716e` | Failed December 6 at 23:00:06 UTC at the same database configuration gate |
| Latest storage check `7dbc623c-3e5c-4a54-8f22-3f7811ec6c23` | Nine of nine passed; test-object cleanup reported `REMOVED` |
| Previously serving PR 182 deployment | Remained successful with one of one instances running and zero crashed; these failed candidates did not establish a replacement release |
| Bounded portfolio inspection | Thirteen default environments over the prior eight hours; the two observed failures were both DIS attempts. This is a bounded observation, not a claim about all services or time periods. |
| PR 186 source `2d0699bfab1559767a558ab0f105af39ed541b34`, attempt `bd6812cd-4c10-4138-86eb-b80132121f73` | Terminal `SKIPPED` at 23:17:58 UTC after the test-path watch exclusions; no new failed or running replacement release was observed |

The coordinator added and read back `!apps/dis-platform/e2e/**` and `!apps/dis-platform/tests/**` while preserving the four existing Railway watch patterns and both storage/database predeploy gates. Test-only changes should not trigger production publication; runtime changes remain eligible under the existing patterns. This is not a global disablement of automatic deployments. No restart, credential update or new resource was performed in that action. This correction's executable fixtures and retained local evidence live under the excluded test tree; its engineering note is outside the application runtime tree.

If that watch-pattern change needs rollback, remove those two added exclusions to restore the recorded four original patterns, keeping the existing predeploy checks. The missing approved database configuration remains a separate release blocker owned by the release coordinator; a browser-test correction or a successful storage check does not resolve it.
