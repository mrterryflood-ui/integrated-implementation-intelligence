# Panorama: a connected inquiry-to-implementation architecture

**Decision record:** December 6, 2026. **Inspected runtime baseline:** `a70d5ce0aaacd04fc92a7d48b48acb99ced86799`. **Integrated source base:** `b8acd1597ef0093c701b405fd4cb210da2d5ec09` (PR 180 preserved). **Owner:** Terry Flood. **Scope:** the existing Panorama web application and its user-mediated scientific inquiry handoff. This document describes source behavior and acceptance requirements; it is not a production, scientific-effectiveness, privacy-compliance or consortium-adoption certificate.

## 1. The outcome being built

A person should be able to begin with a consequential question, assemble relevant evidence and perspectives, identify what different instruments can and cannot establish, challenge possible explanations, choose a defensible response, organize the work with other people, and learn from the effects. The question may concern health, education, community services, engineering or another field. The interface should preserve continuity without suggesting that all phenomena can be measured by the same instrument or that every promising combination will work.

Three distinctions govern the architecture:

- **Observation and inference:** an indirect measurement can reveal something invisible, but its construct, calibration, scope, uncertainty and alternative explanations remain necessary.
- **Components and combinations:** evidence that two activities work separately does not establish the benefit, compatibility, cost or timing of their combination.
- **Activity and benefit:** searches, papers, referrals, scheduled lessons, completed tasks and deployed software are activities or intermediate outputs. Their effects on people require separate measurements.

The user retains control over scope, chosen inputs, interpretations, outputs, sharing and consequential action. Exclusions and uncertainty remain visible. An optional analytical lens cannot waive a required privacy or authorization control.

## 2. Reuse decisions

The code already contains a general consultation studio, Rosetta inquiry instruments, scientific research workflows, an ecosystem orchestrator, private workspaces, organizational collaboration, implementation-science planning, Council review, source-linked decisions, tasks and exports. Creating another universal workspace or separate orchestration service would duplicate these responsibilities.

The selected extension closes two producer-to-consumer gaps:

1. BetterScience exports `panorama-inquiry-transfer/v1`, but the baseline Panorama source has no receiver. The new receiver validates a user-selected export and retains it once in an owner-private organizational draft.
2. A general Panorama consultation can be saved, but the baseline handoff to organizational planning exists only for the specialized research-case workflow. The new consultation handoff uses the same transaction, membership, private draft and collaboration path.

The existing case handoff and the new consultation handoff share one user interface. No new data service, database schema, authentication provider or production resource is introduced by these connections. The database transport is separately made ordinary PostgreSQL-compatible without changing existing SQL, RLS, subject identities or records. Changing the transport library is not migrating the live database.

## 3. How the parts work together

```mermaid
flowchart TD
    Q["Question and intended outcome"] --> C["Panorama consultation"]
    E["Published evidence examples"] --> C
    B["BetterScience investigation"] --> X["User-selected inquiry export"]
    X --> V["Local preview and server validation"]
    C --> S["Exact saved consultation version"]
    S --> D["Owner-private planning draft"]
    V --> D
    D --> H["Human choice to share this version"]
    H --> R["Shared perspectives and reconciliation"]
    R --> A["Scoped review and authorized decision"]
    A --> I["Implementation, owners and resources"]
    I --> M["Measures, effects and learning"]
    M --> Q
    R --> P["Source-preserving brief and presentation"]
```

The diagram describes a connected workflow. It does not assert that a particular institution has authorized a decision, that an AI provider has answered, or that an intervention has achieved an outcome.

### Responsibility and current boundary

| Layer | Existing component reused | Contract and responsibility | Evidence boundary |
| --- | --- | --- | --- |
| Human entry | ConsultationStudio; existing home and Wraparound navigation | Mission, audience, intended result, context, alternatives and resources | User statements remain user statements; public drafts are available without a research claim |
| Measurement and meaning | Rosetta; DIS Inquiry; decision-assurance and evidence-mesh modules | Instruments, designed/operational/experienced realities, scope, denominators, alternative explanations and audience comprehension | A worksheet or metadata check does not validate the underlying instrument or cause |
| Scientific work | BetterScience/RPLICE; existing research and Council interfaces | Sources, critique, review history, candidate connections, methods and implementation questions | Source selection, execution, source appraisal and scientific validation are distinct states |
| Capability coordination | Existing `lib/ecosystem/orchestrator.ts` | Relevant capability selection, scoped calls, time/budget boundaries, partial failures and receipts | A selected capability is not an executed call; a returned receipt is not a beneficial outcome |
| Continuity | Existing consultation sessions and organizational records | Frozen source version, full retained content, provenance, limits and explicit destination | An imported file is user-supplied; its hash does not authenticate the external producer |
| Collaboration | Existing organization membership, drafts, submissions, reconciliation and conversations | Private work, selected sharing, preserved dissent, exact-version consent and delegated authority | Technical administration does not confer scientific or organizational approval |
| Implementation | Existing implementation editor, decisions, tasks and measures | Approach, local determinants, delivery, resources, fidelity/adaptation, implementation and service outcomes, sustainment and review triggers | Suggested roles are not appointments; tasks marked complete are not measured benefit |
| Communication | Existing Markdown/Word/PowerPoint exports | Source identity, retained appendices, uncertainty and saved version travel with the brief | Exporting is preparation; publication, sending and adoption remain separate |

Rosetta's public Council link carries only the question and explanation depth. Its separate, user-chosen inquiry export now carries the complete entered worksheet through the existing `panorama-inquiry-transfer/v1` private-draft importer. The retained original preserves all observations, including excluded or incomplete readings, supplied source names, scope, raw numerators and denominators, comparison choices and limitations. Linked summaries expose selected readings and explicit unknowns for review; excluded readings remain in the original and are omitted from those external-review summaries. Export is local and grants no sharing or provider consent. Import requires inspection, public/aggregate confirmation and an authenticated private save. Actual producer/consumer and browser tests exercise this path with synthetic data; they do not establish authenticated source truth or observed human comprehension.

## 4. Data and authority travel together

### BetterScience to Panorama

The import accepts the existing versioned bundle: origin application/case/revision, question, purpose and complete selected records, including their dependency closure. Each record retains its identity, revision, time, reported author, kind, summary, limitations, source/input references, exact original JSON and content hash.

The receiver checks the schema, allowed fields, byte and record bounds, unique identities, reference closure, dependency cycles and payload hashes. A missing dependency, altered payload, unsupported shape or oversized record causes a visible rejection. It does not trim a scientific record to make the request fit.

The server repeats validation and checks the current authenticated contributor's destination membership. It retains one immutable source snapshot alongside an editable planning report. Retrying the same request returns the existing private draft, including later planning edits; conflicting reuse of an identity is rejected. The import does not execute a model call, send a message, share to the organization, grant permission or alter BetterScience.

The local custody record identifies the importing account, destination, time and source fingerprint. It is intentionally not labeled a BetterScience return receipt: the existing external receipt contract includes tenant and operating-unit identities that this boundary has not established. A round trip requires an agreed identity mapping and a separately tested receiver.

### Panorama consultation to planning

The browser submits only a saved consultation identifier and version plus the explicit complete-copy confirmation. The server reads the consultation under current source/workspace ownership and locks that committed version. A stale version, wrong owner or inaccessible destination is rejected.

The snapshot preserves the actual saved intake, evidence, documents, slides and author-declared review state. Stable sorted-key hashing survives normal PostgreSQL JSONB key ordering. The editable planning report is a starting projection; the full source remains attached. A locally unsaved consultation cannot be presented as the saved version being copied.

### Sharing and review

Creating a private draft does not share it. Submission of a draft carrying a new inquiry or consultation snapshot requires a separate confirmation bound to that snapshot's hash and the current draft version. Organizational provider review retains its existing exact-transfer preview, per-contributor consent and provider boundary. During the existing authorized-source traversal, it validates each retained inquiry's complete snapshot, content hashes and destination custody, then includes the record summaries, limitations and dependency references in that exact preview. Original payload JSON and reported-author fields are omitted. The projection identifies its source version, retained and projected counts, omitted originals and unverified origin; duplicate references do not establish independent corroboration. Malformed, altered or foreign-organization snapshots stop review, and the existing 36 KB transfer bound rejects oversized input without truncation. Current source permissions, contributor consent and provider configuration are rechecked before each external wave. The preview is the source of truth for what that review receives. Human decision and intervention authority remain separate from all of these steps.

All export formats preserve the source appendices or full record and the evidence limitations. PowerPoint is an extractive briefing with the complete source text in speaker notes; the JSON and Word records remain available for inspection. The presentation cannot silently promote a discovery lead, authored judgment or model interpretation into a verified finding.

## 5. Scientific and behavioral reasoning

An interdisciplinary investigation needs complementary questions, not a vote among personas:

| Lens | Question it contributes |
| --- | --- |
| Domain/basic science | What phenomenon and mechanism could explain the observation? |
| Measurement and statistics | Does the instrument measure that construct, for that population and time? What are the denominator, uncertainty and missing data? |
| Causal inference | What comparison would distinguish the proposed explanation from alternatives? What does the counterfactual require? |
| Translational science | Which findings and components are mature enough to test in another setting, and what changes during transfer? |
| Implementation science | Who must do what differently, under what conditions, with which supports? What must remain faithful and what may adapt? |
| Behavioral and organizational science | Are ability, opportunity, incentives, workload, trust and practical workflow compatible with the requested behavior? |
| Economics and operations | Who pays, who bears the work, which capacity is finite, and how does it continue after initial funding? |
| Engineering and human factors | Can the intended user complete and recover from the actual journey reliably, accessibly and with appropriate authority? |
| Affected people and independent challenge | Whose account is absent, what burden might be displaced, and what evidence would change or stop the plan? |

These are inquiry responsibilities, not guarantees that a model has executed the relevant scientific method. Centers of gravity and leverage points are competing, context-dependent hypotheses until suitable evidence supports them. The system should retain more than one candidate and show the observations that discriminate between them.

Implementation planning distinguishes the effect of the intervention from the effect of implementation support. It also distinguishes acceptability, adoption, feasibility, reach, fidelity, adaptation, burden and maintenance from patient, learner, community or operational benefit. The present implementation editor already provides a place for these distinctions; this build brings the investigation evidence into that plan.

## 6. The three connected examples

The examples are curated published-evidence briefs and proposed investigations, not Panorama-run studies. Selecting a brief creates a local general consultation with source IDs, linked findings, counterevidence, a complete readable appendix and explicit local-data gaps. It does not make a model call or invent a live retrieval timestamp.

1. **Gum health and glucose control:** compare a pooled average effect with an included large trial showing a different glycemic result. Retain the matched six-month result, population, endpoints and overlapping evidence; then ask whether a locally coordinated pathway improves delivery or outcomes.
2. **When referrals become useful help:** distinguish referral, contact, access, waitlisting, service receipt, need resolution and experienced benefit. Preserve denominators, comparator intensity and funding/capacity context before proposing an implementation response.
3. **School activity policy and experienced benefit:** distinguish planned or scheduled activity, actual delivery, learner participation and outcomes. Examine implementation costs, delivery supports, adaptation and whose workload or experience is missing.

The first useful demonstration is therefore: choose an example, inspect an uncomfortable qualification, adapt the question, save the evidence-bearing investigation, create a private planning draft, invite a different perspective through the existing authorized workflow, and name a measurable next action and its sustainment owner. The demonstration should show a refused or incomplete path too.

## 7. Hosting, sustainability and release

Railway readback on December 6 identified the existing `dis-platform` project and successful production deployment `d6830b86-0859-4c05-80af-9317c7ff2491`, bound to the baseline source above. It also showed the existing PrivateOriginals bucket and a main-branch deployment connection. These observations are historical runtime metadata, not acceptance of this new candidate.

The read interface returns environment variable names but withholds their values. It shows `DIS_DATABASE_URL` and Neon AI gateway variable names. Therefore the actual database host and chosen active inference transport remain unverified through that interface. The source migration to `pg` does not prove that a database moved or that every Neon/Vercel service was retired. A live cutover requires the actual permitted endpoint, restricted application role, preserved schema/data/identities, backup, rollback and witnessed account/tenant behavior. Existing BetterScience EC2 production is a separate protected system.

Keep the cost model attached to each proposed deployment: research retrieval and inference, hosting/storage/egress, integration and maintenance, security and support, investigator time, user training, funded navigators/community capacity when relevant, independent evaluation and governance. Separate research-development funding from recurring service operations. Specific reimbursements, grant eligibility, dates, partners and commitments require current authoritative verification before appearing in a funding or stakeholder claim.

## 8. Acceptance and ownership

| Requirement | Closure observation | Accountable role |
| --- | --- | --- |
| Full inquiry continuity | Actual producer fixture reaches the receiver; originals, dependencies, omissions and limits survive save, sharing and export | Implementer and independent verifier |
| Source and destination permission | Wrong owner, revoked member, viewer and cross-organization requests fail under actual SQL/RLS | Data/security operator |
| Version and retry behavior | Stale version conflicts; repeated request does not overwrite the edited draft; altered content fails integrity checks | Implementer and independent verifier |
| Human control | No import before confirmation; no shared submission before exact-version confirmation; provider review remains separate | Product owner and verifier |
| User journey | Desktop/mobile and keyboard checks on the actual candidate; subsequent consented first-time stakeholder observation | Technical verifier; Terry coordinates actual users |
| Science and implementation | Sources/counterevidence remain inspectable; proposed studies, roles and outcomes stay labeled; measures distinguish use from benefit | Scientific and implementation reviewers |
| Release | Exact-source checks, required review, protected promotion and actual hosting receipt; existing release controls remain in force | Authorized release owner |
| After success | Named maintenance, support, funding and evaluation responsibilities; drift, burden, stop and adaptation triggers | Terry and subsequently appointed institutional owners |

Current code/test results and unresolved gates belong in the build ledger and candidate PR. A source document, test count or local demonstration cannot close live integration, real stakeholder acceptance or scientific effectiveness.

## 9. Backward plan to the stakeholder discussion

Use the owner-confirmed stakeholder discussion date as D. Keep its private calendar and recipient details in the approved preparation package. The windows below are proposed milestones, not commitments from invitees.

| Window | Intended result | Decision or evidence needed |
| --- | --- | --- |
| Build day | Connected source build, example investigations, candidate tests and architecture | Exact candidate and clearly stated runtime/release gaps |
| D minus 5–6 weeks | Witness the permitted saved-work and collaboration journey; resolve hosting/data dependencies | Real identity, persistence, permissions, recovery and reviewer receipts |
| D minus 4 weeks | Prepare the selected stakeholder read-ahead and feedback questions | Terry approves the exact package and recipients before any send; availability is unconfirmed |
| D minus 2–3 weeks | Incorporate feedback; choose one primary demonstration and a fallback; refine participation and sustainment offers | Actual comments, resolved disagreements, credible responsibilities and financing assumptions |
| D minus 7 days | Confirm attendance and freeze the proposed demonstration scope | Owner-confirmed attendance checkpoint; no unsupported capabilities or partnerships in slides |
| D minus 2–3 days | Rehearse the narrative, demo, adverse case, timing and questions | Observed rehearsal, accessible materials, offline evidence-preserving fallback |
| D minus 1 day | Recheck sources, runtime identity and exact presentation package | Final owner review and versioned source manifest |
| D | Demonstrate, invite challenge and agree bounded next steps | Record actual interests, conditions, responsibilities and next review; interest is not a partnership |

The stakeholder request is specific: help identify an important question, contribute relevant science or practical expertise, challenge the proposed connection, co-design one feasible investigation, and identify the people and recurring resources required to use it. Adoption and sustainable public benefit are the success criteria; platform breadth is supporting infrastructure.
