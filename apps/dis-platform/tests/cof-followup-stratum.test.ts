import test from "node:test";
import assert from "node:assert/strict";
import {COF_FOLLOWUP_ELEMENTS, COF_FOLLOWUP_WINDOW_DAYS, cofFollowupLine, cofFollowupRefusal, cofFollowupStratum, type CofFollowupRecord} from "../lib/cof-followup-stratum";
import {auditInquiry, createBrief, rateText, type Inquiry} from "../lib/rosetta-public-inquiry";

const record = (patch: Partial<CofFollowupRecord>): CofFollowupRecord => ({
  measure_identity: "Follow-up after an abnormal colorectal screening test",
  population: "Adults 45-75 with an index abnormal screening-indication colorectal test",
  geography: "Hinds County, Mississippi (28049)",
  numerator_completed: "1489",
  denominator_eligible: "2613",
  exclusions: "none",
  period: "2019-2023",
  anchor: "abnormal screening-indication colorectal test",
  window_days: COF_FOLLOWUP_WINDOW_DAYS,
  completion_definition: "a diagnostic colonoscopy completed and recorded",
  evidence_source: "SYNTHETIC FIXTURE - not a pilot estimate",
  ...patch,
});

test("eleven required elements are declared once each", () => {
  assert.equal(COF_FOLLOWUP_ELEMENTS.length, 11);
  assert.equal(new Set(COF_FOLLOWUP_ELEMENTS).size, 11);
});

test("a record with no counts prints no proportion and names the cause", () => {
  const blank = record({numerator_completed: "", denominator_eligible: "", exclusions: "", period: "", evidence_source: ""});
  const refusal = cofFollowupRefusal(blank);
  assert.notEqual(refusal, null);
  assert.equal(refusal && refusal.element, "numerator_completed");
  const line = cofFollowupLine(blank);
  assert.ok(line.startsWith("Not measured - "));
  assert.equal(line.includes("%"), false);
  const built = cofFollowupStratum(blank);
  assert.equal(built.stratum.observed, "");
  assert.equal(built.stratum.eligible, "");
  assert.equal(rateText(built.stratum), "No valid comparable rate");
});

test("a complete record prints counts before percent", () => {
  const line = cofFollowupLine(record({}));
  assert.equal(line, "1489 of 2613 (57%)");
  assert.ok(line.indexOf("1489 of 2613") < line.indexOf("%"));
});

test("the composed finding carries population, period, anchor, window, definition and exclusions", () => {
  const built = cofFollowupStratum(record({}));
  const finding = built.stratum.finding;
  assert.ok(finding.includes("Adults 45-75"));
  assert.ok(finding.includes("2019-2023"));
  assert.ok(finding.includes("abnormal screening-indication colorectal test"));
  assert.ok(finding.includes("180 days"));
  assert.ok(finding.includes("diagnostic colonoscopy completed and recorded"));
  assert.ok(finding.includes("exclusions none"));
});

test("a completion window other than 180 days is refused and named", () => {
  const refusal = cofFollowupRefusal(record({window_days: "365"}));
  assert.equal(refusal && refusal.element, "window_days");
  assert.equal(cofFollowupLine(record({window_days: "365"})).includes("%"), false);
});

test("a decimal entry is refused as not a count", () => {
  const refusal = cofFollowupRefusal(record({numerator_completed: "1489.0"}));
  assert.equal(refusal && refusal.element, "numerator_completed");
});

test("a numerator above its denominator is refused", () => {
  const refusal = cofFollowupRefusal(record({numerator_completed: "2700"}));
  assert.equal(refusal && refusal.element, "numerator_completed");
});

test("a zero denominator is refused", () => {
  const refusal = cofFollowupRefusal(record({denominator_eligible: "0"}));
  assert.equal(refusal && refusal.element, "denominator_eligible");
});

test("an unstated exclusion count is refused rather than read as zero", () => {
  const refusal = cofFollowupRefusal(record({exclusions: ""}));
  assert.equal(refusal && refusal.element, "exclusions");
});

test("the shipped audit calls a record inquiry-ready while every stratum prints no proportion", () => {
  const blank = record({numerator_completed: "", denominator_eligible: "", exclusions: "", period: "", evidence_source: ""});
  const inquiry: Inquiry = {
    speaker: "AI review fixture",
    audience: "Reviewer",
    discipline: "Measurement",
    question: "What share of abnormal colorectal tests reached completed follow-up?",
    purpose: "Show what the view prints when the record denies observation",
    depth: "Simple",
    terrain: "",
    atmosphere: "",
    activeIngredient: "",
    withoutIngredient: "",
    route: "",
    detour: "",
    recipientWords: "",
    delivererWords: "",
    mechanism: "",
    transferReason: "",
    transferLimit: "",
    observations: [
      {id: "o1", name: "County registry extract", reading: "not supplied", source: "", detects: "recorded completion", misses: "unrecorded care", scope: "", kind: "Operational", enabled: true},
      {id: "o2", name: "Clinic scheduling log", reading: "not supplied", source: "", detects: "scheduled tests", misses: "completed tests", scope: "", kind: "Operational", enabled: true},
    ],
    strata: [cofFollowupStratum(blank).stratum, cofFollowupStratum(record({geography: "Harris County, Texas (48201)", numerator_completed: "", denominator_eligible: "", exclusions: "", period: "", evidence_source: ""})).stratum],
    gates: {Feasible: "unassessed", Reasonable: "unassessed", Acceptable: "unassessed", Sustainable: "unassessed", Implementable: "unassessed"},
  };
  const audit = auditInquiry(inquiry);
  assert.equal(audit.status, "inquiry-ready");
  assert.equal(audit.invalidCounts.length, 0);
  assert.equal(audit.missingDenominators.length, 2);
  const brief = createBrief(inquiry);
  assert.equal(brief.includes("% of the user-entered eligible denominator"), false);
  assert.ok(brief.includes("No valid comparable rate"));
});
