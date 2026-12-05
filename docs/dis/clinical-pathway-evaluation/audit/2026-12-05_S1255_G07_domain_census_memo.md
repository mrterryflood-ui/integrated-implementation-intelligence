# G07 domain census: one gate per acceptance domain, CP02 split by instrument

**AI review. Unverified by human. Not scientific acceptance, not clinical acceptance, and no patient benefit is claimed, implied or measured.**
Sprint S1255, 2026-12-05. Ledger item G07 (DEN-08, clinical acceptance). Unit of work: the acceptance record, not a patient.

## The limb this sprint set out to close

S1233 added this limb: *the domain census closes when the record carries one dedicated gate per G07 acceptance domain (site, clinical, data, patient, capacity, authority, rehearsal, outcome), the CP02 evidence slot is split by instrument, and the domain-census gate passes in CI on the record file.*

## What was measured, from bytes

The record at main `fe44a394f499a14bb7bf3cbe560f85540149b9ff` is unchanged since the S1163/S1172/S1192/S1206/S1214/S1233 reads: `docs/dis/clinical-pathway-evaluation/clinical_pathway_acceptance.json`, git blob `d6de92df972c952262365e9480a86b63f52c4048`, 5,963 bytes. It carries eight gates CP01-CP08, all `NOT_ESTABLISHED`, and every gate carries one `evidence_reference`, one `accepted_by` and one `accepted_at`, all null. Eight roles, all null. Five record booleans, all false. Four clinical observations, all null.

New finding this sprint, material to how the earlier figure must be quoted: **the record declares no acceptance domain and no evidence slot at all.** Its gates have no `acceptance_domains` field and no `evidence_slots` array. The figure "5 of 8 domains carry a dedicated gate" that S1233 reported is therefore an *analyst mapping* of gate names onto domains, not a property readable from the record. The gate below now carries that mapping explicitly (`ANALYST_MAPPING`) and prints the two views separately, so the mapping can be checked instead of assumed.

Analyst view on the head record, reproduced by the gate: 5 dedicated (CP01 clinical, CP02 authority, CP03 capacity, CP05 rehearsal, CP07 outcome), 2 bundled inside CP02's single evidence string (site, data), 1 absent (patient). CP02's `required_evidence` string names five instrument families in one slot: site acceptance, research, privacy, consent, data-use. Declared view on the head record: 0 of 8 domains, 0 evidence slots.

## What this sprint authored

1. **A proposed record revision**, `2026-12-05_S1255_G07_domain_census_record_candidate_v2.json`, marked `PROPOSED_NOT_IN_FORCE`. Eleven gates, twenty-nine evidence slots. Each of the eight domains is carried by exactly one gate (CP01 clinical, CP02 authority, CP03 capacity, CP05 rehearsal, CP07 outcome, CP09 site, CP10 data, CP11 patient); CP04, CP06 and CP08 remain process gates with no domain and are declared as such. CP02 is split into five instrument slots. Every gate declares a four-value status vocabulary that includes `PARTIALLY_ESTABLISHED`, so a partially established gate can now be recorded. Every slot, signer and timestamp is null; every gate is `NOT_ESTABLISHED`; all five record booleans stay false and all eight roles stay null. **The candidate records no acceptance of any kind.**
2. **A domain-census gate**, `2026-12-05_S1255_G07_domain_census_gate_v3.cjs`, dependency-free, no network, no clock, no randomness.
3. **A mutant battery**, `2026-12-05_S1255_G07_domain_census_mutant_battery_v3.cjs`: nine record mutants and two gate mutants.

## Results, as executed

| Record under test | Exit | Verdict | Failing assertions |
|---|---|---|---|
| Head record `d6de92df` (5,963 B) | 1 | `LIMB_DOES_NOT_CLOSE` | A4, A5, A7, A8, A6, A10 |
| Candidate revision (19,084 B) | 0 | `LIMB_CLOSES_ON_THIS_RECORD` | none |

Three numbers printed together on the candidate: domains with exactly one dedicated gate **8 of 8**; gates able to represent a partial state **11 of 11**; gates carrying an evidence reference and a named signer **0 of 11**.

Controls: **17 of 17 passed before any result byte**, including five negative controls that each require a malformed record to be refused at a named assertion, and two that require the gate to refuse a second gate claiming the patient domain (A6) and an unevidenced establishment claim (A13). Mutants: **12 of 12 refused** - nine record mutants at their named assertions (A6, A13, A4, A2, A7, A8, A9, A5, A11) and two gate mutants at the control stage. Two runs of the gate on each record produced byte-identical output (md5 of the head result `75756615c775ad9d47f9df53ce57c963`, of the candidate result `00ac60f61f6a9cf280a492a6c993e9a7`).

Gate file md5 `ab35ddc01915e2ccc270a01dfee741cb`; battery md5 `55a31083b3168bd9df263140bac49028`; candidate md5 `fa8984ed88598661a15a0e4077f657f1`.

**UNRUN, and not to be described as passing:** node as a process (the gate was executed as a function body in the run JavaScript engine; no node binary was invoked and no exit code from node is claimed), any repository test suite, lint, typecheck, build, any CI leg beyond the check-run read on the pull request, any deployment. Nothing was cloned. No county record, cohort, IRB file or data-use agreement was read.

## Three separate statements

- **Engineering reproducibility:** yes for this sprint's three files only - deterministic, byte-identical on repeat, 17 of 17 controls, 12 of 12 mutants refused, one pinned record read at a named commit.
- **Scientific acceptance:** none. One AI reviewer. No independent analyst, no qualified clinical reader, no IRB determination, no data-use agreement, no cohort, no pre-registration.
- **Clinical benefit:** none claimed, implied or measured. The pilot primary outcome - completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test - remains **UNMEASURED** at Hinds County (28049) and Harris County (48201), as do the late-stage share and the late-stage rate per 100,000 person-years. A test ordered is not a completed action.

## Mechanism

The difference this sprint addresses is a **measurement artefact**: a census instrument reporting determinations in gate-census vocabulary. No subgroup difference is at issue. Inherited biology, structural exposure, and access and care delivery are not implicated. Race is not a variable, a denominator or a contrast anywhere in this artifact.

## Defects in this sprint's own work, found and corrected before any result was recorded

- **D-S1255-1.** The first gate version checked that a gate's status sat inside its own declared vocabulary, which allowed a gate to be marked `ESTABLISHED` while every slot stayed `NOT_ESTABLISHED` and null. Mutant M02 survived. Corrected by adding assertion A13 (no establishment claim without a slot carrying evidence, a signer and a timestamp) and control C17.
- **D-S1255-2.** No control asserted that a *second* gate claiming an already-covered domain must be refused, so a gate whose A6 predicate was weakened from "exactly one" to "at least one" survived. Corrected by adding control C16; gate mutant GM01 is now refused at the control stage.
- **D-S1255-3.** An earlier draft's negative controls passed the mutant description string to the JSON parser instead of the mutated record, so five controls threw instead of measuring. Caught by the stack trace and corrected before any result was recorded.

## Carried forward, not fixed here

- **C-S1214-3 stands.** CP06 still places monitoring and stop/restart approval behind all prior gates, while 45 CFR 46.111(a) requires the monitoring provision inside the approval determination. The candidate does not fix that sequencing.
- The reviewed-snapshot digest `b031c35e` in `review_metadata_update` still binds a 5,411-byte snapshot rather than the 5,963-byte record; stale, not broken, and not repaired here.
- CP02 (authority) and CP10 (data use, privacy and consent) overlap by design. An owner must decide whether CP02 keeps the privacy and consent instrument slots or delegates them wholly to CP10; this sprint did not decide it.

## Dissent preserved

The standing objection that gate-census work is clerical while the primary outcome is unmeasured at both pilot counties, after more than 1,250 sprints, stands unanswered. This sprint does not weaken it: it adds structure to an acceptance instrument that still records zero acceptance and no patient outcome.

## What would accept it

**Population:** none - the unit is the acceptance record. **Comparator:** the head record at `d6de92df` against the candidate. **Primary outcome of this limb:** the three numbers printed together above. **Resources and authority:** one owner edit to the record, one reviewer-hour, no IRB, no data-use agreement, no patient contact, no deployment; merge authority is the owner's. **Harms:** a longer gate list could delay a feasibility release the evidence would otherwise support. **Equity:** the equitable-selection determination is one of the five 46.111 determinations with no gate, and the patient/community representative role now binds to CP11 rather than to nothing; this is structural representation, not measured equity. **Sustainment:** version the gate set with the record and re-audit on any regulation or protocol change. **Falsification:** refuted if any file in either repository already defines a machine-readable gate set covering 46.111(a)(1)-(7) and (b), if any gate carries more than one evidence slot, if the monitoring provision is evidenced anywhere before CP06, or if any of the twelve mutants survives. **Smallest test that closes it:** apply the candidate as the record, then run `node 2026-12-05_S1255_G07_domain_census_gate_v3.cjs <record> <head-record> <candidate-record>` and require domains uncovered empty, `maxBundled` 1 and exit 0 in CI.
