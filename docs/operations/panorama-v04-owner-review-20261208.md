# Panorama v0.4 — independent review guide

**Owner:** Terry Flood. **Review date:** December 8, 2026. **Candidate:** [draft PR206](https://github.com/mrterryflood-ui/integrated-implementation-intelligence/pull/206). Use the PR's exact current revision and its corresponding test receipts, not a screenshot or an earlier passing revision, when making a release decision.

## What this review can establish

The candidate adds the public Panorama journey to the existing DIS application: a first question, an understandable starting point, connected resource discovery, voluntary roles, optional preferences, and page-specific evidence. The existing professional terminal, inquiry tools and governed federation remain part of the same application.

This is a source and candidate-experience review. Production database recovery, live identity, an authorized receiving partner, persistent live referral receipts, actual provider capacity and recipient benefit remain separate gates. The production website does not become this candidate merely because the PR or its tests exist.

## Ten useful checks

| Check | What to do | What should happen |
| --- | --- | --- |
| First value | Open the homepage without signing in. Enter a routine question or select a clearly labeled fictional example. | The question is available immediately. One primary starting point and at most two related pathways appear. |
| Whole person | Use the veteran, single-parent and CHW example; inspect the roles, then select all three yourself. Follow the childcare path. | Mentioned roles do not select themselves. Your explicit choices remain together during the visit. No role establishes hardship, disability, credentials or program eligibility. |
| Comprehension | Choose Clear as Mud and inspect the revised explanation; select a different depth. | Wording and depth adapt while the practical limitations remain visible. The clarity choice does not establish actual understanding or send improvement feedback. |
| Safety separation | Use the fictional six-month blood-in-urine example, then a fictional immediate heart-attack phrase. | Prompt medical assessment and immediate emergency guidance are distinct. The urgent route bypasses ordinary exploration. Keyword detection is not clinically validated and an unrecognized phrase cannot rule out urgency. |
| Local discovery | Open a childcare pathway, review its details, then change county or search. | Original source, service area, eligibility conditions and unknown capacity are visible. A changed filter clears stale detail. ZIP, county, city and provider service area remain distinct. |
| Honest failure | Search for a deliberately unmatched term. Inspect the directory-read permission and its result if the candidate host is authorized for that request. | No match, failed request and an empty source have distinct wording. A failed candidate-origin check is disclosed; no service shortage or completed referral is invented. |
| Funding fit | Switch between individual/family assistance and organizational funding. | Household support is separated from organizational grants. The external GrantPath host is identified as a separate destination; no personal inquiry is appended to its link. |
| Data choices | Open Your privacy. Inspect all seven choices, enable two, and clear the visit. | All seven start off. Reset clears local choices, roles, inquiry and any pending workspace question. These visit controls do not falsely claim to delete account records or revoke an already completed external transaction. |
| Professional continuity | Enter the authorized professional workspace. Use workspace search and prepare a deep-research question. | Existing workspace filtering remains available. Preparation does not execute external research; a new question requires its own scope and permissions. Private access still depends on the original identity and tenant controls. |
| Evidence and reasoning | Go to the bottom of the homepage, marketplace, privacy and an existing specialist page. | Each page explains its design rationale, relevant methods, what each cited source supports and what it does not establish. A page without a direct citation says so. A method name is not proof that the method ran. |

Public navigation uses temporary in-memory state. Refreshing or closing the application can clear it. Hosting access logs, existing authenticated features and explicitly selected external resources have their own processing boundaries; the product does not promise universal statelessness.

## Review the proof alongside the interface

- [Acceptance ledger and T01–T20](../assurance/panorama-v04-acceptance-20261208.md): distinguishes observed candidate behavior from the full live technical journey and human outcomes.
- [Local execution receipts](../assurance/panorama-v04-local-verification/receipt.json): hashes and commands for retained build and application-test logs, including the original failed run.
- [Initial hosted-browser finding](../assurance/panorama-v04-ci-initial/): retains the standalone-fixture failure and its correction; a failed earlier revision is not relabeled as passing.
- [Discovery runtime receipt](../assurance/panorama-v04-discovery-runtime-20261208.json): bounded API denials, funding views and the actual public-source responses, with source identities and hashes.
- [First-contact rehearsal](../assurance/panorama-v04-first-contact-1000-20261208.json): 1,000 related synthetic variations, not independent human trials or an availability estimate.
- [Privacy scanner receipt](../assurance/panorama-v04-hounddog-20261208.json) and [dependency inventory](../assurance/panorama-v04-supply-chain/receipt.json): actual executed scope, controls, results and limitations.
- [Environment and recovery record](panorama-v04-environment-20261208.md): authoritative-source investigation, existing serving revisions and unresolved operational dependencies.

## Release decision

The December 4 ISS-EBEAS amendment requires current HoundDog evidence and Cursor Bugbot review, or a concrete equivalent explicitly accepted by the owner. Local scans, independent review and passing CI form evidence for that decision; none silently substitutes for the required review. A source-merge decision also does not close database, identity, federation or human-pilot gates.

Record a defect by naming the page, exact source revision, input or action, expected result, actual result and its impact on the person or organization. Preserve uncertainty when the observation does not identify the cause. Recheck the corrected behavior and any directly affected existing workflow.
