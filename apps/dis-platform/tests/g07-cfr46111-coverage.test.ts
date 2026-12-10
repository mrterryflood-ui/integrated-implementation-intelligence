import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * G07 / DEN-08 closure limb (e): the 45 CFR 46.111 coverage number for the clinical
 * acceptance instrument must be reproducible from the repository rather than from a sprint
 * artifact. This test runs the committed gate against the committed record and pins the
 * census and the declared coverage map, so a silent drift in either file fails here.
 *
 * AI-authored, unverified by human - not scientific acceptance, not clinical acceptance,
 * no patient benefit claimed or measured. The gate's slot-to-paragraph map is an analyst
 * mapping, not an IRB determination.
 */

const GATE_REL =
  "docs/dis/clinical-pathway-evaluation/audit/2026-12-10_S1517_G07_cfr46111_coverage_gate_v1.cjs";
const RECORD_REL =
  "docs/dis/clinical-pathway-evaluation/audit/2026-12-05_S1255_G07_domain_census_record_candidate_v2.json";

function resolveRepoPath(relative: string): string {
  const roots = [
    path.resolve(process.cwd(), "..", ".."),
    process.cwd(),
    path.resolve(process.cwd(), ".."),
  ];
  for (const root of roots) {
    const candidate = path.join(root, relative);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("repository file not found from cwd " + process.cwd() + ": " + relative);
}

function runGate(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [resolveRepoPath(GATE_REL), ...args], {
    encoding: "utf8",
  });
  return {
    status: result.status,
    stdout: String(result.stdout ?? ""),
    stderr: String(result.stderr ?? ""),
  };
}

test("G07 coverage gate reproduces the pinned census and the declared 46.111 map", () => {
  const run = runGate([resolveRepoPath(RECORD_REL), "--json"]);
  assert.equal(run.status, 0, "gate exited non-zero: " + run.stderr);
  const out = JSON.parse(run.stdout) as {
    criterion: string;
    result: string;
    failed: string[];
    census: {
      gates: number;
      slots: number;
      distinct_instruments: number;
      slots_with_acceptance_fields_set: number;
      established_gates: string[];
      gates_with_partial_state: number;
    };
    coverage: {
      bound: string[];
      proximate_only: string[];
      unbound: string[];
      inapplicable_by_text: string[];
      applicable_denominator: number;
    };
  };

  assert.equal(out.result, "COVERAGE-MAP-REPRODUCED");
  assert.deepEqual(out.failed, []);
  assert.equal(out.criterion, "C_STRICT");

  assert.equal(out.census.gates, 11);
  assert.equal(out.census.slots, 29);
  assert.equal(out.census.distinct_instruments, 27);
  assert.equal(out.census.gates_with_partial_state, 11);
  assert.equal(
    out.census.slots_with_acceptance_fields_set,
    0,
    "the record must record no acceptance: every evidence_reference, accepted_by and accepted_at stays null",
  );
  assert.deepEqual(out.census.established_gates, []);

  assert.deepEqual(out.coverage.bound, ["(a)(4)", "(a)(6)", "(a)(7)"]);
  assert.deepEqual(out.coverage.proximate_only, ["(a)(1)", "(a)(2)", "(a)(3)", "(a)(5)"]);
  assert.deepEqual(out.coverage.unbound, ["(b)"]);
  assert.deepEqual(out.coverage.inapplicable_by_text, ["(a)(8)"]);
  assert.equal(out.coverage.applicable_denominator, 8);
});

test("G07 coverage gate is deterministic on the pinned bytes", () => {
  const first = runGate([resolveRepoPath(RECORD_REL), "--json"]);
  const second = runGate([resolveRepoPath(RECORD_REL), "--json"]);
  assert.equal(first.status, 0);
  assert.equal(second.status, 0);
  assert.equal(first.stdout, second.stdout, "two runs on identical bytes must be byte-identical");
});

test("G07 coverage gate refuses every mutant in its own battery", () => {
  const run = runGate(["--self-test", resolveRepoPath(RECORD_REL)]);
  assert.equal(run.status, 0, "self-test exited non-zero: " + run.stderr);
  const out = JSON.parse(run.stdout) as {
    result: string;
    mutants_total: number;
    mutants_refused: number;
    mutants: Array<{ mutant: string; expected_catcher: string; caught: boolean; changed: boolean }>;
  };
  assert.equal(out.result, "SELF-TEST-PASS");
  assert.equal(out.mutants_refused, out.mutants_total);
  assert.ok(out.mutants_total >= 12);
  for (const mutant of out.mutants) {
    assert.equal(mutant.caught, true, "mutant not caught by its named assertion: " + mutant.mutant);
    assert.equal(mutant.changed, true, "mutant did not change the scored output: " + mutant.mutant);
  }
});
