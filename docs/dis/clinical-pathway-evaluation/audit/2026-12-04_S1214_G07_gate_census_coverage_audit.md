# G07 — Clinical acceptance gate census: coverage, granularity and sequencing audit

**AI review, unverified by human — not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.**

- Sprint: S1214 (2026-12-04)
- Ledger item: G07, *DEN-08 / clinical acceptance: site, clinical, data, patient, capacity, authority, rehearsal and outcome gates are unestablished*
- Repository: `mrterryflood-ui/integrated-implementation-intelligence`, main at `56622e691dabf89c0ad20c81369b9a7cbe29c228` (2026-12-04T08:42:35Z, merge #168)
- Record audited: `docs/dis/clinical-pathway-evaluation/clinical_pathway_acceptance.json`, git blob `d6de92df972c952262365e9480a86b63f52c4048`, 5,963 bytes, sha256 `6e9ffc9156b6c56798ce746c69e295213d5d161e490f0c83c96c7467b5b0707b` (unchanged since the S1163, S1172, S1192 and S1206 reads)
- Instrument: `2026-12-04_S1214_G07_gate_coverage_gate_v3.cjs` — 10 controls before any result byte, 12 assertions, 9 mutants, two byte-identical runs at md5 `d754e5b42b215612526630b6cc0ac4ff`, usage control exit 7, mutant run exit 0 with 9 of 9 refused

## One line

G07's census is not merely unestablished: measured against the determinations 45 CFR 46.111 requires at approval, **three of eight are named anywhere in the eight-gate set and five have no gate at all**, the one gate that carries the approval itself has a **single evidence slot for five distinct instruments**, and the **monitoring provision is placed behind every prior gate** although the regulation requires it inside the approval determination — so the instrument understates the gate count, cannot record a partially established gate, and orders its own evidence against the regulation it is meant to satisfy.

## What was executed

Inputs are byte-pinned: the record above and `docs/dis/clinical-pathway-evaluation/review/REVIEW_INPUT_MANIFEST.json` (git blob `84bec7b6329808a68ec070720c3817ef2df0b2a2`, 2,234 bytes). Ten controls (parse, schema id, gate array, manifest array, digest shape, null-not-zero observation) are evaluated before any result byte; any control failure prints nothing to stdout and exits 63. Twelve assertions then run. Mutants are applied to copies of the inputs under a declared-mutation mode in which byte-identity controls are relaxed and every structural control still binds.

Result at head: 10 of 10 controls pass, 12 of 12 assertions pass, 9 of 9 mutants refused at their named assertion. Recomputed census: 8 gates CP01–CP08, 0 established, 24 of 24 gate acceptance fields null, 8 roles with 24 of 24 role fields null.

## Finding 1 (MATERIAL, new) — the census covers three of the eight approval determinations

External check E1, 45 CFR 46.111, eCFR content version 2026-12-02, retrieved 2026-12-04T10:38Z, quoted exactly:

> "In order to approve research covered by this policy the IRB shall determine that all of the following requirements are satisfied:"

and, at (a)(3), "Selection of subjects is equitable."; at (a)(6), "When appropriate, the research plan makes adequate provision for monitoring the data collected to ensure the safety of subjects."; at (a)(7), "When appropriate, there are adequate provisions to protect the privacy of subjects and to maintain the confidentiality of data."

Mapped against the record's gate names and `required_evidence` strings:

| Determination | Named by a gate |
|---|---|
| 46.111(a)(1) risks to subjects are minimized | none |
| 46.111(a)(2) risks reasonable in relation to benefits | none |
| 46.111(a)(3) selection of subjects is equitable | none |
| 46.111(a)(4) informed consent will be sought | CP02 |
| 46.111(a)(5) informed consent documented or waived | none |
| 46.111(a)(6) provision for monitoring data for subject safety | CP06 |
| 46.111(a)(7) privacy and confidentiality provisions | CP02 |
| 46.111(b) additional safeguards for vulnerable subjects | none |

So "0 of 8 established" is true and incomplete. The correct statement is: **0 of 8 established, and 5 of the 8 determinations the regulation requires at approval have no gate in the census at all** — risk minimization, risk/benefit proportionality, equitable selection, consent documentation or waiver, and additional safeguards for vulnerable subjects. Two of the three covered determinations sit inside one gate.

Conditional scope, stated plainly: 46.111 binds when the pilot conducts human-subjects research or uses identifiable private information under an IRB approval. The record's own scope is `RESEARCH_SPECIFICATION_REVIEW` with `patient_enrollment_authorized: false`, so nothing here alleges non-compliance today. It alleges that the acceptance instrument, if it is the instrument used to decide readiness, cannot evidence the approval it claims to gate.

## Finding 2 (MATERIAL, new) — one evidence slot cannot record a partially established gate

Every gate carries exactly one `evidence_reference`, one `accepted_by` and one `accepted_at`; no gate carries an array-valued slot (assertion A05, mutant M08). CP02, "Local authority and privacy", names five distinct instrument families in its single `required_evidence` line — research approval, site acceptance, privacy, consent and data-use determinations (assertion A06). The normal intermediate state — IRB approved, data-use agreement pending — therefore has no representation: the gate can only be not-established or established. External check E2, 45 CFR 164.508(a)(1), retrieved 2026-12-04T10:38Z:

> "Except as otherwise permitted or required by this subchapter, a covered entity may not use or disclose protected health information without an authorization that is valid under this section."

A valid authorization is a distinct instrument with its own validity test, not a clause inside a combined determinations line. The comparison is not commensurable: the record does not contradict the regulation, it under-specifies it.

## Finding 3 (MATERIAL, new) — the monitoring provision is sequenced outside the approval it accompanies

CP06 "Feasibility release" requires "All prior gates accepted, monitoring and stop/restart rules approved". CP02 records the research approval. 46.111(a) requires all criteria, including the monitoring provision at (a)(6), to be satisfied as one approval determination. In the record there is no field in which the monitoring provision can be evidenced at CP02: it appears only inside a gate conditioned on every prior gate. Assertion A07 holds the condition live and mutant M04 (removing the prior-gate dependency) is refused.

## Finding 4 (CORRECTION of this loop's own S1206 finding) — the bound digest is not dangling, it is stale

S1206 recorded C-S1206-3: the record's bound digest `b031c35e…` "does not reproduce from head across six serialisations, so it is a dangling reference until one of the frozen 5,411-byte copies is hashed". This sprint read the review input manifest and resolves it. The manifest lists, for the record path, `"sha256": "b031c35ec11178b0a7dbeb8b3244d9d28f78f72a459b4e1be2dbb1f6b5df0b44"`, `"bytes": 5411`, and `"reviewed_snapshot": "reviewed_sources/docs/dis/clinical-pathway-evaluation/clinical_pathway_acceptance.json"`, recorded at 2026-11-09T00:08:06Z.

- The digest is traceable to a declared target. The word "dangling" is withdrawn.
- The target is a 5,411-byte snapshot; the head record is 5,963 bytes. The binding does not reach the head record, so any reader treating the AI review as binding the current record is wrong.
- This sprint re-hashed 12 serialisations of the head record (S1206 tried 6); none equals `b031c35e…`; nearest is the record minus `review_metadata_update` without a trailing newline, 5,596 bytes at `a54001a3…`.
- The snapshot bytes themselves were **not read** — the three-read budget was spent on the record, a code search and the manifest — so whether the snapshot hashes to `b031c35e…` remains **unverified, not refuted**.

## Finding 5 (CONFIRMED, new detail) — the bound review is an AI document walkthrough

The manifest declares `"review_class": "INDEPENDENT_AI_DOCUMENT_WALKTHROUGH"`, `"clinical_review_qualified": false`, `"live_workflow_test": false`, `"clinical_patient_data": false`, and `"repository_head_at_review": "1969e2e7af73f8ba65ab48fe1e761a1a9f4222b0"`. The record agrees on its own face: `qualified_clinical_review_status: NOT_EXECUTED`, `patient_review_status: NOT_EXECUTED`. The review binding is therefore self-consistent and is an AI review, not a qualified human clinical review, and it does not bind the head record.

## What did not move

- 0 of 8 gates established, 0 of 8 attested, 0 of 8 carrying a named signer. No gate state changed; the record was not edited.
- The qualified clinical review and the patient review remain NOT_EXECUTED.
- The pilot primary outcome — completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test — remains **UNMEASURED** at Hinds County MS (28049) and Harris County TX (48201), as do the late-stage share and the late-stage rate per 100,000 person-years. A test ordered is not a completed action.
- No pull request was merged and no branch of this loop exists in the repository before this sprint's single documentation pull request.

## Mechanism

Measurement artefact throughout: every finding is a property of a schema, a field count or a string, not of a population. Access and care delivery carries what the endpoint would measure and is not measured here. Inherited biology is inoperative — no ancestry-linked or biomarker variable enters any quantity. Structural exposure is untouched. Race is not a variable, denominator, coefficient or contrast anywhere in this audit; where the future pilot stratifies it, it proxies system of care, plan type and place, never biology.

## Three separate statements

- **Engineering reproducibility:** yes for this sprint's artefacts only — inputs hashed before use, 10 controls before any result byte, 9 of 9 mutants refused, two byte-identical runs at md5 `d754e5b42b215612526630b6cc0ac4ff`, exit codes 0, 7 and 63 observed. **UNRUN:** every repository test, lint, typecheck, build, CI leg and deployment; nothing was cloned; the gate was not executed by any repository pipeline.
- **Scientific acceptance:** none. One AI reviewer, three repository reads, two documentary checks of four permitted, no second implementation, no qualified human reader, no signature, no pre-registration.
- **Clinical benefit:** none claimed, implied or measured.

## Recommendation

- **Population:** the pilot's two county populations, Hinds 28049 and Harris 48201; the unit of this recommendation is the acceptance record, not a patient.
- **Comparator:** the current eight-gate census against a nine-or-more-gate census that adds the five uncovered determinations and splits CP02 into its constituent instruments.
- **Primary outcome of this limb:** number of 45 CFR 46.111 determinations at approval that have a gate, a single evidence slot each, and a live refusal when established without evidence — currently 3 of 8, target 8 of 8.
- **Resources and authority:** one owner edit to the record, one reviewer-hour, no IRB, no data-use agreement, no patient contact, no deployment. Merge authority is the owner's and is not exercised by this loop.
- **Harms:** a longer gate list could delay a feasibility release that the evidence would otherwise support; the mitigation is that no gate becomes a precondition of another except where the regulation itself makes it one.
- **Equity:** the equitable-selection determination is one of the five with no gate, and the patient/community representative role binds to no gate in the record — the equity element is currently unrepresented in the acceptance instrument.
- **Sustainment:** the gate set should be versioned with the record and re-audited whenever the regulation or the protocol version changes; the audit script is re-runnable and its mutants fail closed.
- **Falsification condition:** this finding is refuted if any file in the repository defines a machine-readable gate set that covers 46.111(a)(1)–(7) and (b), or if any gate carries more than one evidence slot, or if the monitoring provision is evidenced anywhere before CP06.
- **Smallest test that would close it:** add the five uncovered determinations as gates and replace CP02's single `evidence_reference` with one slot per instrument, then re-run `2026-12-04_S1214_G07_gate_coverage_gate_v3.cjs`; the audit passes only when `determinations_uncovered` is empty and `maxBundled` is 1.

## Dissent preserved

The standing objection that gate-census work is clerical while the pilot primary outcome is unmeasured after 1,200 sprints **remains unanswered**, and this sprint does not answer it: no patient-facing number moved. The counter, recorded rather than resolved: a program that intends to claim independent comparative acceptance must be able to show what its own acceptance instrument covers, and until this sprint it could not say that five of the eight regulatory determinations had no gate.

## Own defects, recorded rather than hidden

- **D-S1214-1:** the first instrument pinned byte identity in controls, so all record mutants were refused at control stage and the battery measured nothing (1 of 9 refused). Corrected by adding a declared-mutation mode in which structural controls still bind.
- **D-S1214-2:** the first bundling mutant left two families in CP02 (site acceptance plus research approval) and therefore did not test unbundling; the mutant was wrong, not the assertion. Corrected to a single-instrument CP02.
- **D-S1214-3:** manifest mutation was not covered by the declared-mutation relaxation, so M07 was refused at a control rather than at its named assertion. Corrected by relaxing manifest byte controls in mutation mode only.

## Sources

- 45 CFR 46.111, eCFR, content version 2026-12-02, retrieved 2026-12-04T10:38Z — https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-A/part-46/subpart-A/section-46.111
- 45 CFR 164.508, eCFR, retrieved 2026-12-04T10:38Z — https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C/part-164/subpart-E/section-164.508
- Repository files read: `docs/dis/clinical-pathway-evaluation/clinical_pathway_acceptance.json` (blob d6de92df), `docs/dis/clinical-pathway-evaluation/review/REVIEW_INPUT_MANIFEST.json` (blob 84bec7b6), and one code search for the literal string `reviewed_sources` (4 hits, incomplete_results false).
