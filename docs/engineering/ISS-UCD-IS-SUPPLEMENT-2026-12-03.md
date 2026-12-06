# Integrated user-centered design and implementation science

Owner directive: December 3, 2026. This supplements DIS/MAP–GAP, IRON-ENG-001,
ISS-EBEAS 1.1 and stronger local security, scientific and operating requirements.
It does not certify any application, prescribe an unvalidated universal success
percentage, authorize outbound communications or change an existing release hold.

## Required work in each existing product

1. Establish users, their actual tasks and operating conditions together with
   organizational, social, resource and policy barriers. Include implementation
   owners and people affected or excluded. Distinguish observed research from an
   assumption or an untested persona. Inspect the existing service before changes.
2. Identify the mechanisms and boundaries that must remain effective, and the
   elements that can adapt. Protect clinical ingredients where relevant, and
   authority, consent, privacy, tenant isolation, scientific meaning and truthful
   delivery states everywhere. Record evidence for the preservation decision.
3. Co-design and rehearse the tool and the surrounding onboarding, training,
   workflow, support and recovery process. Assign resourcing, ownership, feedback
   and maintenance. A usable screen does not establish organizational readiness.
4. Define and collect proximal usability measures alongside implementation
   outcomes: task success, cognitive load, acceptability, appropriateness,
   feasibility, adoption, fidelity, reach, equity, cost and sustainment. Specify
   each measure's denominator, decision threshold, owner, interval and adaptation
   trigger. Preserve subgroup limitations and missing data. Future outcomes remain
   measurement plans until observed; release cannot establish multi-year benefit.

Scale the research and rollout to the actual application and consequences. An
operator-facing library and a patient service have different users and workflows.
Reuse existing implementation assessments, evidence instruments and release gates.
Do not add a new service, control panel or duplicate governance pipeline merely
to claim adoption. Reversible pending feedback must never claim a failed save was
successful. Offline convenience must preserve the product's privacy boundaries.

## Existing evidence-gate integration

`tools/iss-ebeas/gate.mjs` continues to distinguish `build`, `evidence` and
`release`. Build validates configuration only. The executed-evidence stage now
also calls `validateImplementationEvidence` from `ucd-implementation.mjs`.
Existing human-participation, security, IRON and signature requirements continue.

The evidence JSON contains `implementationScience` with these fields:

| Field | Required contents |
| --- | --- |
| Identity | `version: "2026-12-03"`, repository, exact revision, timestamp with timezone, independent reviewer, hash-bound review artifact |
| `context` | Exact primary persona, environment, tasks, constraints, stakeholders with primary-user/implementer roles and participation evidence, determinant assessment |
| `fidelity` | Protected core components, adaptable elements, protected mechanisms, change rationale and verification evidence; the same component cannot be both core and adaptable |
| `rollout` | Owner, onboarding, training, support, resources, workflow fit, feedback and rollback; executed rehearsal with no failed or skipped required cases |
| `measurement` | Definitions for both usability and implementation outcomes; unique metric IDs, declared numeric/proportion kinds, denominators, decision thresholds, owners, cadence, adaptation triggers, equity stratification and protocol evidence |
| `measurement.observations` | Only actually observed results; an empty array means no outcome observations are claimed. Numeric observations require sample size, timestamp and bound artifact; observations must match the declared metric kind; proportions require numerator/denominator consistency and number metrics cannot carry ratio fields |
| `limitations` | Explicit limits of evidence, representation, applicability and follow-up |

All referenced artifacts must belong to `REQ-EBEAS-REVIEW`, whose mode is manual
or live. The parent gate verifies artifact bytes and then the signed receipt.
The supplement checks consistency only: plausible strings, hashes, Boolean
assertions or two agreeing agents do not prove research actually occurred.
Reviewers must examine the underlying records and measurement validity. Keep
participant identities, health data and private records out of public evidence;
use approved pseudonymized summaries and restricted evidence custody.

Three actual unassisted first-time testers per primary persona remain the minimum
existing experience-acceptance requirement. Automated browser scripts, synthetic
fixtures and agent personas cannot substitute for these people. Published
scientific/framework attribution requires primary-source verification; this
operational directive adds no literature statistics or formal certification.

## Adoption and completion evidence

Record the product's authoritative repository and exact candidate, changes,
tests, independent review and source merge separately from deployment and human
acceptance. A copied instruction is policy adoption only. A tested local gate is
control implementation only. Verify protection at the actual promotion boundary
and the deployed user journey before claiming release acceptance.

For incomplete evidence name the missing observation, responsible product or
research owner, how it will be collected, and closure criterion. Never weaken a
test or existing requirement to turn unknown into passing. Preserve current
source snapshots and canonical identities; preservation copies are not active
deployments merely because code is available.

## Verification of this supplement

The existing gate regression entrypoint includes `ucd-implementation.test.mjs`.
It challenges absent research, wrong revision/repository, self-review, unbound
evidence, missing implementers, core/adaptable conflicts, unrehearsed rollout,
missing equity/sustainment measures, inconsistent denominators and future
outcome claims. Fixtures are explicitly fabricated negative-test inputs and
must never be used as product acceptance. Source-mirror inventory includes the
new validator and tests; original cryptography and release checks remain intact.

## December 4 owner review amendment (controlling)

For internal ISS work, the owner may be the sole human reviewer and release approver. Do not require a separate human reviewer when owner review applies. The owner's standing direction authorizes push and merge of completed, exact-revision, passing source changes, followed by an evidence-based owner brief. Preserve actual owner-review records separately from standing authorization; never invent review or independent certification. All executable acceptance, adverse testing, evidence provenance, security, privacy, domain qualifications, mandatory external reviews, action-specific authority and production-release controls remain. See [the governing operating contract](../dis/GPT-SESSION-AND-AGENT-OPERATING-CONTRACT.md) (2026-12-04.3). Where older language requires an extra independent human reviewer for internal approval, this amendment controls; it does not waive independent evidence or test execution.
