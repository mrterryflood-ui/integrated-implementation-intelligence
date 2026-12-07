# S1363 — G07 (DEN-08 clinical acceptance): the acceptance instrument cannot record an established gate

**AI review — unverified by human. Not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.**
Authored 2026-12-07 by the Twin DIS-RPLICE loop, sprint S1363. Ledger item G07, priority 50, last worked S1287.

## Why this item

All six pilot rows Q01–Q06 are terminal (Q01, Q02, Q04, Q05, Q06 closed; Q03 not_testable), so the pilot rule released the claim and gate rows. H01 (priority 0) and IR01 (priority 2) are owner-blocked by their own closure texts — each needs one accountable owner sentence that no loop action can supply. G07 was the least recently worked eligible row outside the eight-sprint rotation window (last S1287, 2026-12-05T23:05Z).

## What was executed

Two repository files were read at `main` and re-verified against their pins by byte length:

| file | blob | bytes | pin match |
|---|---|---|---|
| `docs/dis/clinical-pathway-evaluation/audit/2026-12-05_S1255_G07_domain_census_record_candidate_v2.json` | 778da9f6 | 19,084 | yes |
| `docs/dis/clinical-pathway-evaluation/audit/2026-12-05_S1255_G07_domain_census_gate_v3.cjs` | 4d4ec2c7 | 18,487 | yes |

A code search over the default branch for the gate's filename token returned exactly two files, both audit artifacts (the gate and the S1255 memo); no workflow file matched. The census gate is therefore not wired into CI as far as that search can see. This is a search result, not an exhaustive tree scan.

Authored and run in the sandbox with node v22.23.2:

- `2026-12-07_S1363_G07_acceptance_record_v4.json` (36,528 B, sha256 deb479c5…cfb9d)
- `2026-12-07_S1363_G07_state_gate_v1.cjs` (19,650 B, sha256 c0203ead…d5e0b), dependency-free, deterministic

Two runs, byte-identical output at md5 8b23781d, exit 0, 0 bytes stderr, 12 of 12 controls before any result byte, 15 of 15 assertions.

## Finding 1 (MATERIAL, EXECUTED) — gate v3 admits no record in which any gate is established

Gate v3 line 117 (A4) refuses **any** slot carrying a non-null `evidence_reference`, `accepted_by` or `accepted_at`. Gate v3 line 167 (A13) refuses any gate marked ESTABLISHED or PARTIALLY_ESTABLISHED with **no** slot carrying all three. The two are mutually unsatisfiable, and this was executed on both arms:

- one gate established **with** evidence → gate v3 fails at **A4** only;
- one gate established **without** evidence → gate v3 fails at **A13** only;
- the unevidenced v2 record itself → gate v3 passes.

Consequence: the acceptance instrument as merged can certify only an empty record. It cannot record any acceptance, because the act of recording one trips A4. This is a defect in the research instrument, not in either county and not in any patient.

## Finding 2 (CORRECTION OF OWN FINDING) — the "25 distinct obligations" figure needs a map the record never declared

C-S1287-2 recorded 29 slots carrying 25 distinct obligations, with four obligations each carried twice. Measured from the bytes this sprint:

- 29 slots, **29 distinct instrument strings**;
- exactly **two** exact-name duplicates: `privacy_determination` (CP02#2, CP10#1) and `data_use_agreement` (CP02#4, CP10#0) — so 27 on the record's own vocabulary;
- the other two duplicated families carry **different** instrument names: `site_acceptance` / `site_acceptance_instrument` and `consent_or_authorization` / `consent_or_authorization_validity`.

25 is reproducible only under a synonym map that the v2 record does not declare and cannot enforce. Both numbers are now printed together in the v4 record so neither is read as the other. The substance of C-S1287-2 stands; its arithmetic depends on an undeclared normalisation.

## Finding 3 (MATERIAL) — the S1287 closure conjuncts (ii) and (iv) are in tension, and (ii) is unsatisfiable as worded

Conjunct (ii) asks for 29 slots carrying 29 distinct obligations. Conjunct (iv) asks for a record-level state_rule forbidding one obligation from holding two states. (iv) presupposes multi-carrier obligations; under (ii) there are none, so (iv) is vacuous and can never fire. And (ii) cannot be reached honestly here: the four duplicated pairs are the same act described twice (a signed site acceptance; a privacy determination; consent; a data-use agreement), so 29 distinct obligations would require inventing distinctions the regulation does not make.

The conjunct was therefore restated as a cardinality-and-binding rule and executed:

- every slot names exactly one registered obligation;
- every registered obligation has at least one carrier;
- no obligation has more than two carriers;
- every multi-carrier obligation declares its binding;
- the state_rule refuses a record in which two carriers of one obligation disagree (control K6 fires on exactly that fixture).

## Finding 4 — the four record-level conjuncts now hold on a candidate

On `acceptance_record_v4.json`: 29 carriers, 25 obligations, maximum 2 carriers per obligation, 4 declared bindings, 11 of 11 gates carrying a complete status_rule, record-level state_rule present, 8 of 8 acceptance domains with exactly one dedicated gate. Every gate, slot, status, evidence field, signer and timestamp is unchanged from v2: nothing was accepted, nothing was evidenced.

## Three separate statements

- **Engineering reproducibility:** yes for this sprint's artifacts only — two pinned repository files re-verified by byte length, one authored record, one dependency-free gate, two byte-identical runs at md5 8b23781d, exit 0, empty stderr, 12 of 12 controls, 15 of 15 assertions. **UNRUN:** both repository suites, lint, typecheck, build, every CI leg, any deployment, nothing cloned, and the census gate's own CLI path (the gate was executed in-process from its own bytes through a loader, not through its `process.argv` entry point).
- **Scientific acceptance:** none — one AI reviewer, no qualified human reader, no independent analyst, no IRB determination, no data-use agreement, no cohort, zero external source checks this sprint.
- **Clinical benefit:** none claimed, implied or measured. Completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test remains **UNMEASURED** at Hinds County MS (28049) and Harris County TX (48201); the late-stage share and the late-stage rate per 100,000 person-years remain unmeasured beside it; a test ordered is not a completed action.

## Mechanism

Measurement artefact, assigned before any conclusion: the defect is in the instrument that would report an acceptance, not in any population. No subgroup difference is at issue. Inherited biology, structural exposure, and access and care delivery are not implicated. Race is not a variable, denominator, coefficient or contrast, and proxies nothing here.

## Dissent preserved

The standing objection that instrument and gate arithmetic on an unmeasured primary outcome is the wrong use of the loop stands unanswered, and this sprint is a further instance: it moved no patient-facing number. The opposing reading also stands — a record that cannot hold a state cannot bound any stratified comparison downstream, so the defect had to be named before any county comparison is read through it.

## What would close G07

1. **Owner decision (cannot be supplied by this loop):** adopt or reject the v4 record as the record in force, and decide whether the state_rule binds. One accountable sentence.
2. **Owner decision:** the return-type question for a gate that must certify a non-empty record — replace gate v3's A4 with the slot-evidence rule in v4's status_rule, or keep v3 and accept that no gate can ever be established.
3. **Engineering (one engineer-hour):** wire the corrected gate into CI. A gate that is not run cannot refuse anything, and the S1360 finding on M02 showed a gate that exits 0 unconditionally produces a green check that cannot fail.
4. **Independent reader:** one qualified human reviewer to read the v4 record against 45 CFR 46.111(a)(1)–(8) and (b) and say whether 25 obligations cover the determinations.

**Falsification condition.** Refuted if any merged file in either repository defines a gate set that can certify a record in which one gate is established (which would mean v3 is not the instrument in force), or if a record with two carriers of one obligation holding different states passes the state_rule.

**Smallest test that closes it.** `node 2026-12-07_S1363_G07_state_gate_v1.cjs <v2-record> <v4-record> <gate-v3.cjs>` exits 0, plus one owner sentence adopting v4. All three inputs travel with the S1363 campaign handoff packet, not in this commit: the record v4 (sha256 `deb479c510535dede548511de8c6bb86da25dc7da8173982a60e900254bcfb9d`), the state gate (sha256 `c0203ead607039f0eff78efbb9e437f1e7219b28597a8d05c7969c6128ad5e0b`) and the v2 record as read at `main` (blob `778da9f6`). Only this memo is committed to the repository in this change, because a 36 KB proposed record and a 19 KB gate belong in the record-adoption decision, not in an audit commit made before that decision.

## Population, comparator, outcome, resources, harms, equity, sustainment

- **Population:** none. The unit is the acceptance record, not a patient. The pilot population — adults with a first positive screening-indication colorectal stool test in Hinds 28049 and Harris 48201 — is named only so that the gap is not mistaken for coverage.
- **Comparator:** record v2 (19,084 B, blob 778da9f6) against record v4 (36,528 B, sha256 deb479c5), both hashed from their bytes.
- **Primary outcome of this limb:** five conjuncts printed together — 8 of 8 dedicated domain gates; obligation cardinality and binding; 11 of 11 gates with a status_rule; a record-level state_rule that fires; and a gate satisfiable by a one-established record, which gate v3 is not.
- **Resources and authority:** one analyst-hour to land the record and gate; owner authority for adoption and for the A4 replacement; no IRB, no data-use agreement, no patient contact, no deployment.
- **Harms:** a stricter record lengthens the gate list before any feasibility release the evidence would otherwise support; the harm avoided is a green check asserting a conformance the instrument cannot represent.
- **Equity:** the patient and community representative binds to CP11 — structural representation, not measured equity. The equitable-selection determination 46.111(a)(3) still has no dedicated gate, and under the analyst mapping four of eight determinations lack a named slot; the v4 record does not fix that and says so.
- **Sustainment:** version the gate set with the record and re-audit on any change to 45 CFR 46.111 or to the protocol.


## Note on what this commit contains

This commit adds this memo only. The candidate record v4 and the state gate are named above by filename and sha256 and are carried in the S1363 handoff packet. Committing a proposed acceptance record into the audit directory before the owner adopts it is the pattern C-S1287-1 recorded as a defect — a gate closing on a candidate rather than on the record in force — and this loop does not repeat it.
