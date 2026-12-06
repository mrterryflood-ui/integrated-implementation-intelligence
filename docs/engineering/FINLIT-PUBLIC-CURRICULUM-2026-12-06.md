# FinLitSpark public curriculum and knowledge metadata

## Scope and authority

Implementer: `/root/review_rplice_combined`; independent reviewer and integration owner: `/root`. Base DIS revision: `9e798d2ba6ab90271c03ba638d6644641cde3675`. The owner authorized the existing-source integration work; production release and actual user acceptance remain separately evidenced.

Applied IRON-ENG-001 version 1.0.0, including the controlling owner amendment. Loaded file SHA-256: `f4f6682764ddf7ef63494d72af732f83ce1fbdb32b358427a99760259fdf23e3`. The existing DIS source, consent, recipient, bounded-network, tenant, evidence and protected-release rules remain in force. This record is an unsigned engineering account, not an authenticity or human-acceptance attestation.

**Before:** DIS listed a broad, unbound education family. FinLitSpark had existing public curriculum and manifest interfaces on its canonical serving origin, with no DIS consumer.

**Changed:** Two bounded public reads now participate in the existing planner, adapter dispatcher, saved continuation, evidence package and export. The broad `learning-and-workforce-intelligence` family remains unresolved. No provider, persistence service, model call, learner integration, seeding operation or deployment was added.

**Why:** A planning user can discover actual first-party curriculum metadata and preserve source limits without importing learner information or treating curated content as independent scientific findings.

## Inspected producer contract

Authoritative source reviewed at [`mrterryflood-ui/finlitspark@825addee7f68af5b9f50dc52f7abc2d93ee806f7`](https://github.com/mrterryflood-ui/finlitspark/tree/825addee7f68af5b9f50dc52f7abc2d93ee806f7):

- `server/index.mjs`: fixed public HTTP route and query envelope; internal functions are refused and function kind must be query.
- `server/runtime.mjs` and `scripts/replit/build.mjs`: actual `module:export` registry naming.
- `convex/curriculum.ts` and `convex/schema.ts`: `curriculum:listModules` returns module metadata in declared order; quiz count is assigned quiz-set presence (zero or one). Progress and mutation functions are separate and are not called.
- `convex/aiHttp.ts`, `convex/knowledge.ts` and `convex/lib/knowledgeManifest.ts`: public `iss-knowledge-manifest/1` metadata; at most 2,000 knowledge nodes and 3,000 lesson chunks, with explicit source truncation. Private notes and past answers are not part of this corpus projection.

| DIS capability | Exact public operation | Maximum admitted records |
| --- | --- | --- |
| `finlit-public-curriculum` | `POST https://finlitspark.com/api/fn/query`, exactly `{"name":"curriculum:listModules","args":{}}` | 250 modules |
| `finlit-public-knowledge-manifest` | `GET https://finlitspark.com/api/knowledge/manifest` | 5,000 document metadata records, further bounded by response bytes |

Each invocation uses one existing shared-budget request. Requests omit credentials and deny redirects. No raw question, geographic label, caller identity, tenant, learner, progress, answer, private note or credential is sent. The query's POST transport does not invoke a mutation. No AI endpoint is called.

## Data meaning and rejection behavior

Every admitted record preserves complete approved text, source identity, retrieval time and first-party lineage. Module estimates and counts remain catalog properties; they are not measured learner time, completion, assessment scores, population coverage or intervention effects. Video IDs, key concepts and seed flags are excluded from the narrow module projection. Source creation time is distinct from unknown content update time.

Manifest entries must be internal nodes or lesson chunks from the inspected publisher. An external URL, external tier, changed publisher, private entry type, duplicate identity, unknown field or contradictory corpus digest fails the whole response. The corpus digest is recomputed from the supplied IDs and document hashes. Original document content is not retrieved, so its digest and scientific quality are not independently verified. A matching hash is not a signature.

Both projections reject malformed, missing, future, oversized, reordered where required, private-looking or credential-bearing input. Sensitive-text checks normalize NFKC and reject learner/private identifiers, credential assignments and embedded URL userinfo, query or fragment credentials, including encoded keys. They do not silently shorten or filter a partially admitted catalog. Text remains unchanged when valid.

The source's `truncated` flag survives into each manifest item, the receipt reason and limitations; omitted document counts remain unknown. An empty successful catalog is `EMPTY_SOURCE_RESULT`. No absence of learning, services or learner activity is inferred. Two endpoints and multiple hashes from the same first-party publisher are not independent confirmations.

## Observed serving behavior

The canonical origin was observed directly without credentials on December 6, 2026. The reviewed GitHub source is not thereby proven to be the deployed source.

| Actual adapter observation | Time (UTC) | Result | Exact response SHA-256 |
| --- | --- | --- | --- |
| Fixed curriculum query | 22:44:59.808 | HTTP 200; `status:success`, `value:[]`; `EMPTY_SOURCE_RESULT` | `3620af34c6e7adc06eaac7745e8ea5bf48ea3c9fa65922af0eaeadde1a6e06c8` |
| Knowledge manifest | 22:45:03.261 | HTTP 200; zero documents; `truncated:false`; `EMPTY_SOURCE_RESULT` | `eef32f0546c2f838ee72f24744d3729fbaf93aebfd2aa5cc7a53605e7d8feb37` |

These reads preceded the subsequent expansion of sensitive-text rejection described above; the responses were empty and contain no affected text fields. The original full receipts are retained in `evidence/finlit-public-read-2026-12-06.json`. Both interfaces were also observed with bounded direct reads at 22:39 UTC, returning the same empty contracts. The manifest response hash changes with its generation timestamp.

Current observed public content coverage is empty. Do not seed records to make an integration appear useful, infer private learner activity from this emptiness, or claim populated curriculum access from synthetic tests. The source/content owner must diagnose intended public content and actual publication state separately.

## Executed validation and review

Final focused command (13 tests passed, zero skips):

```sh
node --import tsx --test tests/ecosystem-finlit-public-curriculum.test.ts
```

The suite exercises actual adapter dispatch, exact request bytes, consent, scope, no credential transfer, empty/error/oversize/redirect/JSON rejection, duplicate and malformed records, credential/confusable-text negatives, source lineage, source versus retrieval clocks, digest/truncation semantics, the actual orchestrator and public MCP planner, full retained descriptions, and the real Word-export path.

Affected suites passed 51 tests with zero skips before the final sensitive-text hardening. This includes existing real SQL continuation/RLS, interruption/restart and actual HTTP ownership boundaries:

```sh
node --import tsx --test tests/ecosystem-public-resource-receivers.test.ts tests/ecosystem-orchestration.test.ts tests/ecosystem-continuation.test.ts tests/ecosystem-council-handoff.test.ts tests/ecosystem-purpose-boundary.test.ts
```

Full application typecheck:

```sh
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

Actual existing React continuation components ran in Chromium at widths 1280 and 390. The pre-hardening browser candidate completed all 29 relevant contributions over four batches, retained full synthetic curriculum text, displayed a separately empty manifest, required renewed consent on reopen, preserved the complete download, and had zero page errors, unexpected requests or horizontal overflow. Its long-question and stale-answer regressions also passed. Synthetic browser runs made zero real partner/model calls and do not establish human or live-identity acceptance. Final combined-source browser validation is assigned to the integration owner because ChildCORE adds disjoint fixtures to the same harness.

```sh
DIS_E2E_CHROMIUM_PATH=/home/agent/.cache/ms-playwright/chromium_headless_shell-1194/chrome-linux/headless_shell node --import tsx tests/e2e/ecosystem-continuation.mjs
```

The default Playwright browser revision was not installed, and `/usr/bin/chromium` was a wrapper without its binary. The verified existing headless-shell executable above was used; no dependency or source gate was relaxed. A mobile screenshot and machine-readable browser receipt were retained under the existing test-results directory.

Independent review found one concrete blocker: embedded and normalized credential-bearing text could survive the original projection. The final text boundary and its regression were added before commit. The review owner verifies the exact final candidate; no self-approval or host attestation is implied.

## Integration, rollback and remaining owners

- **Integration owner:** combine the tiny catalog/dispatcher/browser additions with ChildCORE; preserve both adapters, run combined checks, and record the final reviewed commit and actual release state in the existing build ledger.
- **FinLit source/content owner:** investigate the empty public module/corpus results against intended publication. Closure requires actual appropriate content and publication evidence, not fabricated seeds or learner data access.
- **FinLit release owner:** provide legitimate source-to-deployment attribution if required for a deployed-revision claim. A published origin and valid response contract do not prove the serving SHA.
- **Education/domain and affected-user reviewers:** evaluate educational quality, accessibility, local fit and actual learning outcomes through their own qualified evidence. This metadata reader closes none of those gates.
- **Operations owner:** monitor schema drift, sensitive-response rejection, source truncation and empty/error behavior. Re-review before accepting producer schema changes or widening scope. Rollback is an ordinary source revert of the two capability bindings and adapter; no schema migration or learner data correction is involved.

Limits: no new deployment was performed by this implementation lane; production promotion, protected source evidence, actual users, paid services, accounts, learning progress and scientific claims remain separately governed. Existing EC2 and other explicit live holds remain intact.
