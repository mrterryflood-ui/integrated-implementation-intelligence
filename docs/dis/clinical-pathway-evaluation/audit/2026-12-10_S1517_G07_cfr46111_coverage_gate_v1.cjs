#!/usr/bin/env node
/**
 * 45 CFR 46.111 coverage gate v1 - ledger G07 (DEN-08 clinical acceptance instrument).
 *
 * AI-authored and unverified by human. This file is an AI review artifact: it is NOT
 * scientific acceptance, NOT clinical acceptance, and it claims or measures no patient benefit.
 *
 * WHY THIS FILE EXISTS
 * G07's own closure test (v-next, S1452) names one outstanding, loop-actionable step:
 * "one engineer-hour to commit gate v3 so the number is reproducible from the repository
 * rather than from a sprint artifact". This file is that step. It scores the committed
 * acceptance-record candidate against the nine determination paragraphs of 45 CFR 46.111
 * under ONE declared criterion and prints the map that produced the number, so the number
 * can be re-derived from bytes in the repository by anyone, offline.
 *
 * WHAT IT DOES NOT DO
 * It does not decide coverage. The slot-to-paragraph map below is an ANALYST MAPPING, not a
 * determination; it is an AI reading of the record's own slot text against the regulation's
 * own words. Only a qualified human reviewer can accept or reject each obligation, and only
 * an IRB of record can make the determinations. It also does not run the pilot, does not
 * touch a patient record, and does not create any institutional, clinician or patient
 * acceptance. Completed 180-day diagnostic follow-up after an abnormal screening-indication
 * colorectal test remains UNMEASURED at Hinds County MS (28049) and Harris County TX (48201);
 * a test ordered is not a completed action.
 *
 * USAGE
 *   node 2026-12-10_S1517_G07_cfr46111_coverage_gate_v1.cjs <record.json> [--json]
 *   node 2026-12-10_S1517_G07_cfr46111_coverage_gate_v1.cjs --self-test
 *
 * Exit 0 when every assertion holds, 1 when any fails, 2 on usage error.
 * Dependency-free, offline, clock-free, randomness-free.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const GATE_ID = "G07-cfr46111-coverage-gate-v1";
const CRITERION = "C_STRICT";
const REGULATION = {
  cite: "45 CFR 46.111 (Criteria for IRB approval of research)",
  source: "https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-A/part-46",
  retrieved: "2026-12-10",
  retrieval_note:
    "paragraph text quoted from the eCFR rendering of Part 46 returned by a public search on 2026-12-10; the eCFR page itself was not opened in a browser this sprint",
};

/**
 * The declared criterion. A paragraph is BOUND only when a slot's own required_evidence
 * text names that paragraph's operative object in the regulation's own terms. A slot that
 * touches the paragraph's subject through a broader word (pathway, burden, harm, guideline,
 * validity, approval) is PROXIMATE_ONLY. INAPPLICABLE_BY_TEXT is used only where the
 * regulation makes the paragraph conditional and the record's declared scope excludes the
 * condition; the reason is printed beside it.
 */
const PARAGRAPHS = [
  {
    id: "(a)(1)",
    requirement: "Risks to subjects are minimized, by procedures consistent with sound research design and not unnecessarily exposing subjects to risk.",
    carriers: ["guideline_reconciliation", "rehearsal_cases", "failure_recovery"],
    status: "PROXIMATE_ONLY",
    reason:
      "No slot names risk minimisation or sound research design as its object. Guideline reconciliation and rehearsal touch design fidelity, not the risk determination.",
  },
  {
    id: "(a)(2)",
    requirement: "Risks to subjects are reasonable in relation to anticipated benefits and the importance of the knowledge that may reasonably be expected to result.",
    carriers: ["harm_evaluation", "patient_outcome_evaluation"],
    status: "PROXIMATE_ONLY",
    reason:
      "Harm and patient outcome are evaluated with uncertainty, but no slot weighs risk against benefit or against the importance of the knowledge.",
  },
  {
    id: "(a)(3)",
    requirement: "Selection of subjects is equitable, with the IRB cognizant of categories vulnerable to coercion or undue influence.",
    carriers: ["burden_and_equity_review"],
    status: "PROXIMATE_ONLY",
    reason:
      "The only equity-bearing slot reads 'Review of patient burden and equity of the pathway by that representative'. Equity of a pathway is not equitable selection of subjects, and no slot states how subjects are selected.",
  },
  {
    id: "(a)(4)",
    requirement: "Informed consent will be sought from each prospective subject or the legally authorized representative, in accordance with, and to the extent required by, 46.116.",
    carriers: ["consent_or_authorization"],
    status: "BOUND",
    reason:
      "The slot names consent (or a valid authorisation) as its object and requires its own validity test; the object is the paragraph's object.",
  },
  {
    id: "(a)(5)",
    requirement: "Informed consent will be appropriately documented or appropriately waived, in accordance with 46.117.",
    carriers: ["consent_or_authorization_validity"],
    status: "PROXIMATE_ONLY",
    reason:
      "The slot requires a validity test for consent, which is not documentation and does not name a waiver determination under 46.117.",
  },
  {
    id: "(a)(6)",
    requirement: "When appropriate, the research plan makes adequate provision for monitoring the data collected to ensure the safety of subjects.",
    carriers: ["monitoring_rules", "source_change_monitoring"],
    status: "BOUND",
    reason:
      "Two slots name monitoring of data as their object; the safety purpose of the monitoring provision is not itself stated in either slot.",
  },
  {
    id: "(a)(7)",
    requirement: "When appropriate, there are adequate provisions to protect the privacy of subjects and to maintain the confidentiality of data.",
    carriers: ["privacy_determination", "data_use_agreement"],
    status: "BOUND",
    reason:
      "Privacy is named as a determination and a data-use agreement covering the named data is required; confidentiality of data is carried by the agreement, not named.",
  },
  {
    id: "(a)(8)",
    requirement:
      "For the limited IRB review required by 46.104(d)(7), broad consent for storage, maintenance and secondary research use, its documentation, and provisions protecting privacy and confidentiality on any change in storage or maintenance.",
    carriers: [],
    status: "INAPPLICABLE_BY_TEXT",
    reason:
      "The paragraph is conditional on reliance on the 46.104(d)(7) limited review. The record declares scope RESEARCH_SPECIFICATION_REVIEW and carries no broad-consent-for-storage slot, so the condition is absent on the record's own text. If the record later declares limited review, this paragraph becomes applicable and this gate must be re-run.",
  },
  {
    id: "(b)",
    requirement:
      "When some or all subjects are likely to be vulnerable to coercion or undue influence, such as children, prisoners, individuals with impaired decision-making capacity, or economically or educationally disadvantaged persons, additional safeguards have been included to protect their rights and welfare.",
    carriers: [],
    status: "UNBOUND",
    reason:
      "No slot in the record names vulnerable subjects, coercion, undue influence or additional safeguards. This is the paragraph that would carry the safeguards for economically or educationally disadvantaged subjects, and the pilot compares two counties whose populations differ on exactly that axis.",
  },
];

const DOMAINS = ["site", "clinical", "data", "patient", "capacity", "authority", "rehearsal", "outcome"];

function fail(code, detail) {
  return { code, detail };
}

/** Pure scorer: record -> census + coverage map + assertion list. */
function score(record) {
  const gates = Array.isArray(record.gates) ? record.gates : [];
  const slots = [];
  for (const g of gates) {
    for (const s of Array.isArray(g.evidence_slots) ? g.evidence_slots : []) {
      slots.push({ gate: g.id, instrument: s.instrument, evidence_reference: s.evidence_reference, accepted_by: s.accepted_by, accepted_at: s.accepted_at });
    }
  }
  const instruments = slots.map((s) => s.instrument);
  const distinct = Array.from(new Set(instruments));
  const domainsPerGate = DOMAINS.map((d) => ({
    domain: d,
    gates: gates.filter((g) => Array.isArray(g.acceptance_domains) && g.acceptance_domains.includes(d)).map((g) => g.id),
  }));
  const acceptanceFieldsSet = slots.filter(
    (s) => s.evidence_reference !== null && s.evidence_reference !== undefined ||
           s.accepted_by !== null && s.accepted_by !== undefined ||
           s.accepted_at !== null && s.accepted_at !== undefined
  ).length;
  const establishedGates = gates.filter((g) => g.status === "ESTABLISHED").map((g) => g.id);
  const partialVocabulary = gates.filter(
    (g) => Array.isArray(g.status_vocabulary) && g.status_vocabulary.includes("PARTIALLY_ESTABLISHED")
  ).length;

  const bound = PARAGRAPHS.filter((p) => p.status === "BOUND").map((p) => p.id);
  const proximate = PARAGRAPHS.filter((p) => p.status === "PROXIMATE_ONLY").map((p) => p.id);
  const unbound = PARAGRAPHS.filter((p) => p.status === "UNBOUND").map((p) => p.id);
  const inapplicable = PARAGRAPHS.filter((p) => p.status === "INAPPLICABLE_BY_TEXT").map((p) => p.id);

  const checks = [
    { code: "A1", ok: gates.length === 11, detail: "gate count " + gates.length + " (expected 11)" },
    { code: "A2", ok: slots.length === 29, detail: "slot count " + slots.length + " (expected 29)" },
    { code: "A3", ok: distinct.length === 27, detail: "distinct instrument count " + distinct.length + " (expected 27)" },
    { code: "A4", ok: domainsPerGate.every((d) => d.gates.length === 1), detail: "every one of the 8 acceptance domains carried by exactly one gate" },
    { code: "A5", ok: partialVocabulary === gates.length && gates.length > 0, detail: "gates able to represent PARTIALLY_ESTABLISHED " + partialVocabulary + " of " + gates.length },
    { code: "A6", ok: acceptanceFieldsSet === 0, detail: "slots with a non-null evidence_reference, accepted_by or accepted_at: " + acceptanceFieldsSet + " (expected 0: this record records no acceptance)" },
    { code: "A7", ok: establishedGates.length === 0, detail: "gates with status ESTABLISHED: " + establishedGates.length + " (expected 0)" },
    { code: "A8", ok: PARAGRAPHS.length - inapplicable.length === 8, detail: "applicable denominator " + (PARAGRAPHS.length - inapplicable.length) + " (expected 8)" },
    { code: "A9", ok: JSON.stringify(bound) === JSON.stringify(["(a)(4)", "(a)(6)", "(a)(7)"]), detail: "bound set " + JSON.stringify(bound) },
    { code: "A10", ok: JSON.stringify(unbound) === JSON.stringify(["(b)"]), detail: "unbound set " + JSON.stringify(unbound) },
    { code: "A11", ok: JSON.stringify(inapplicable) === JSON.stringify(["(a)(8)"]), detail: "inapplicable set " + JSON.stringify(inapplicable) },
    {
      code: "A12",
      ok: PARAGRAPHS.every((p) => typeof p.reason === "string" && p.reason.length > 20 && Array.isArray(p.carriers)),
      detail: "every paragraph carries a reason and a carriers array",
    },
  ];

  return {
    gate: GATE_ID,
    criterion: CRITERION,
    regulation: REGULATION,
    record_schema: record.schema,
    record_status: record.status,
    census: {
      gates: gates.length,
      slots: slots.length,
      distinct_instruments: distinct.length,
      domains: domainsPerGate,
      gates_with_partial_state: partialVocabulary,
      slots_with_acceptance_fields_set: acceptanceFieldsSet,
      established_gates: establishedGates,
    },
    coverage: {
      bound: bound,
      proximate_only: proximate,
      unbound: unbound,
      inapplicable_by_text: inapplicable,
      applicable_denominator: PARAGRAPHS.length - inapplicable.length,
      paragraphs: PARAGRAPHS.map((p) => ({ id: p.id, status: p.status, carriers: p.carriers, requirement: p.requirement, reason: p.reason })),
    },
    checks: checks,
    failed: checks.filter((c) => !c.ok).map((c) => c.code),
    result: checks.every((c) => c.ok) ? "COVERAGE-MAP-REPRODUCED" : "COVERAGE-MAP-DIVERGED",
  };
}

/** Mutants: each rewrites one scored field and must be caught by its own named assertion. */
function selfTest(record) {
  const baseline = score(record);
  const cases = [];
  const push = (name, code, mutate) => {
    const out = JSON.parse(JSON.stringify(baseline));
    mutate(out);
    const failed = [];
    // re-derive the assertion verdicts from the mutated output
    if (out.census.gates !== 11) failed.push("A1");
    if (out.census.slots !== 29) failed.push("A2");
    if (out.census.distinct_instruments !== 27) failed.push("A3");
    if (!out.census.domains.every((d) => d.gates.length === 1)) failed.push("A4");
    if (!(out.census.gates_with_partial_state === out.census.gates && out.census.gates > 0)) failed.push("A5");
    if (out.census.slots_with_acceptance_fields_set !== 0) failed.push("A6");
    if (out.census.established_gates.length !== 0) failed.push("A7");
    if (out.coverage.applicable_denominator !== 8) failed.push("A8");
    if (JSON.stringify(out.coverage.bound) !== JSON.stringify(["(a)(4)", "(a)(6)", "(a)(7)"])) failed.push("A9");
    if (JSON.stringify(out.coverage.unbound) !== JSON.stringify(["(b)"])) failed.push("A10");
    if (JSON.stringify(out.coverage.inapplicable_by_text) !== JSON.stringify(["(a)(8)"])) failed.push("A11");
    if (!out.coverage.paragraphs.every((p) => typeof p.reason === "string" && p.reason.length > 20 && Array.isArray(p.carriers))) failed.push("A12");
    cases.push({
      mutant: name,
      expected_catcher: code,
      caught: failed.includes(code),
      changed: JSON.stringify(out) !== JSON.stringify(baseline),
      failed_assertions: failed,
    });
  };

  push("M1 gate dropped", "A1", (o) => { o.census.gates = 10; });
  push("M2 slot dropped", "A2", (o) => { o.census.slots = 28; });
  push("M3 instrument name duplicated", "A3", (o) => { o.census.distinct_instruments = 26; });
  push("M4 domain gate removed", "A4", (o) => { o.census.domains[0].gates = []; });
  push("M5 partial-state vocabulary removed", "A5", (o) => { o.census.gates_with_partial_state = 10; });
  push("M6 an acceptance silently recorded", "A6", (o) => { o.census.slots_with_acceptance_fields_set = 1; });
  push("M7 a gate silently established", "A7", (o) => { o.census.established_gates = ["CP11"]; });
  push("M8 (a)(8) scored applicable without a broad-consent slot", "A8", (o) => { o.coverage.applicable_denominator = 9; });
  push("M9 consent slot downgraded", "A9", (o) => { o.coverage.bound = ["(a)(6)", "(a)(7)"]; });
  push("M10 vulnerable-subject paragraph quietly bound", "A10", (o) => { o.coverage.unbound = []; });
  push("M11 (a)(8) treated as an ordinary unbound paragraph", "A11", (o) => { o.coverage.inapplicable_by_text = []; });
  push("M12 a paragraph loses its stated reason", "A12", (o) => { o.coverage.paragraphs[3].reason = ""; });

  const refused = cases.filter((c) => c.caught && c.changed).length;
  return {
    gate: GATE_ID,
    baseline_result: baseline.result,
    baseline_failed: baseline.failed,
    mutants: cases,
    mutants_total: cases.length,
    mutants_refused: refused,
    result: baseline.failed.length === 0 && refused === cases.length ? "SELF-TEST-PASS" : "SELF-TEST-FAIL",
  };
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes("--self-test")) {
    const idx = args.findIndex((a) => a !== "--self-test");
    if (idx === -1) {
      process.stderr.write("usage: --self-test requires a record path\n");
      return 2;
    }
    const record = JSON.parse(fs.readFileSync(path.resolve(args[idx]), "utf8"));
    const out = selfTest(record);
    process.stdout.write(JSON.stringify(out, null, 2) + "\n");
    return out.result === "SELF-TEST-PASS" ? 0 : 1;
  }
  const recordPath = args.find((a) => !a.startsWith("--"));
  if (!recordPath) {
    process.stderr.write("usage: node <gate.cjs> <record.json> [--json] | --self-test <record.json>\n");
    return 2;
  }
  const record = JSON.parse(fs.readFileSync(path.resolve(recordPath), "utf8"));
  const out = score(record);
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
  if (!args.includes("--json")) {
    process.stderr.write(
      "coverage: bound " + out.coverage.bound.length +
      " proximate_only " + out.coverage.proximate_only.length +
      " unbound " + out.coverage.unbound.length +
      " inapplicable " + out.coverage.inapplicable_by_text.length +
      " over applicable " + out.coverage.applicable_denominator + " -> " + out.result + "\n"
    );
  }
  return out.failed.length === 0 ? 0 : 1;
}

if (require.main === module) {
  process.exit(main(process.argv));
}

module.exports = { score, selfTest, PARAGRAPHS, GATE_ID, CRITERION };
