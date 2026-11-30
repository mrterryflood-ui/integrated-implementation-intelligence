#!/usr/bin/env node
// cof_measure_gate.cjs
// Dependency-free conformance gate for the v0.5 COF clause (ledger item M02, sprint S1048).
// AI review, authored by the DIS-RPLICE campaign loop. Not scientific acceptance, not clinical
// acceptance, no patient benefit claimed or measured. No network, no clock, no randomness,
// no environment read, no filesystem write.

const fs = require("fs");

const INDEX_TESTS = ["fit", "mt_sdna", "colonoscopy_referral", "ct_colonography", "flexible_sigmoidoscopy"];
const ANCHORS = ["order_date", "result_date", "specimen_collection_date"];
const STATES = ["VALUED", "PARTIAL", "UNKNOWN", "ABSENT"];
const AXES = ["eligible_denominator", "index_test_definition", "clock_anchor", "completion_definition", "censoring_attrition", "ascertainment_source"];
const WINDOW_DAYS = 180;
const FIPS = ["28049", "48201"];

class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const refuse = (code, message) => { throw new Refusal(code, message); };
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isInt = (v) => typeof v === "number" && Number.isInteger(v);

function checkAxisResolution(res) {
  if (!Array.isArray(res)) refuse("R20", "axis_resolution is absent");
  if (res.length !== AXES.length) refuse("R20", "axis_resolution binds " + res.length + " axes, not " + AXES.length);
  const seen = [];
  for (const e of res) {
    if (!e || !isText(e.axis_id)) refuse("R20", "an axis entry carries no axis_id");
    if (!AXES.includes(e.axis_id)) refuse("R20", "undeclared axis " + e.axis_id);
    if (seen.includes(e.axis_id)) refuse("R20", "axis " + e.axis_id + " bound twice");
    seen.push(e.axis_id);
  }
  const missing = AXES.filter((a) => !seen.includes(a));
  if (missing.length) refuse("R20", "axes left unbound: " + missing.join(", "));
  let nonValued = 0;
  for (const e of res) {
    if (!STATES.includes(e.state)) refuse("R20", "axis " + e.axis_id + " carries state " + JSON.stringify(e.state));
    if (!isText(e.reason) || e.reason.trim().length < 12) refuse("R20", "axis " + e.axis_id + " carries a reason too thin to review");
    if (e.state === "VALUED" && !isText(e.evidence_locator)) refuse("R20", "axis " + e.axis_id + " is VALUED with no evidence locator");
    if (e.state !== "VALUED") nonValued += 1;
  }
  return nonValued;
}

function checkMeasure(m) {
  if (!m || typeof m !== "object" || Array.isArray(m)) refuse("R16", "the pilot primary outcome is not a measure object");
  if (m.measure_id !== "cof_180d_after_abnormal_crc_test") refuse("R16", "measure_id is not cof_180d_after_abnormal_crc_test");
  if (!FIPS.includes(m.county_fips)) refuse("R16", "county_fips is not a pilot county");
  if (!m.period || !isText(m.period.start) || !isText(m.period.end)) refuse("R16", "period.start and period.end are required");
  if (!isText(m.age_band)) refuse("R16", "age_band is required");
  if (!INDEX_TESTS.includes(m.index_test)) refuse("R19", "index_test " + JSON.stringify(m.index_test) + " is not in the declared vocabulary");
  if (!ANCHORS.includes(m.index_event_anchor)) refuse("R19", "index_event_anchor " + JSON.stringify(m.index_event_anchor) + " is not in the declared vocabulary");
  if (m.follow_up_window_days !== WINDOW_DAYS) refuse("R18", "follow_up_window_days is " + JSON.stringify(m.follow_up_window_days) + ", not 180");
  if (!isInt(m.numerator_completed) || m.numerator_completed < 0) refuse("R17", "numerator_completed must be an integer of 0 or more");
  if (!isInt(m.denominator_eligible) || m.denominator_eligible <= 0) refuse("R17", "denominator_eligible must be an integer greater than zero");
  if (m.numerator_completed > m.denominator_eligible) refuse("R17", "numerator_completed exceeds denominator_eligible");
  if (!isText(m.completion_definition)) refuse("R20", "completion_definition is required");
  if (!isText(m.instrument) || !isText(m.instrument_locator)) refuse("R22", "instrument and instrument_locator are both required");
  if (!isText(m.ordered_not_completed_clause) || !m.ordered_not_completed_clause.includes("not a completed action")) {
    refuse("R21", "the ordered-not-completed clause is absent");
  }
  const nonValued = checkAxisResolution(m.axis_resolution);
  if (m.non_valued_axis_count !== nonValued) {
    refuse("R20", "non_valued_axis_count is " + JSON.stringify(m.non_valued_axis_count) + " but " + nonValued + " axes are not VALUED");
  }
  if (nonValued > 0 && m.print_mode !== "RESOLUTION_LIMITED") refuse("R20", "a measure with " + nonValued + " unresolved axes must print RESOLUTION_LIMITED");
  return { nonValued, rate: m.numerator_completed / m.denominator_eligible, printMode: m.print_mode || "RESOLVED" };
}

// ---------- fixtures ----------

function axis(overrides) {
  const base = AXES.map((id) => ({ axis_id: id, state: "VALUED", reason: "declared and evidenced for this fixture", evidence_locator: "fixture:" + id }));
  if (!overrides) return base;
  for (const k of Object.keys(overrides)) {
    const e = base.find((x) => x.axis_id === k);
    Object.assign(e, overrides[k]);
  }
  return base;
}

function fullMeasure() {
  return {
    measure_id: "cof_180d_after_abnormal_crc_test",
    county_fips: "28049",
    period: { start: "2019-01-01", end: "2023-12-31" },
    age_band: "50-75",
    index_test: "fit",
    index_event_anchor: "result_date",
    follow_up_window_days: 180,
    numerator_completed: 1489,
    denominator_eligible: 2613,
    completion_definition: "colonoscopy completed within 180 days of the abnormal FIT result",
    instrument: "county health system EHR plus state registry linkage",
    instrument_locator: "dua-ref:example-0001",
    ordered_not_completed_clause: "A test ordered is not a completed action; only a completed examination or a recorded diagnosis counts.",
    axis_resolution: axis(null),
    non_valued_axis_count: 0,
    print_mode: "RESOLVED"
  };
}

// The exact object v0.4 rule R13 accepts: status, definition, counties, instrument, value, note.
function v04AcceptedBareOutcome() {
  return {
    status: "MEASURED_BY_NAMED_INSTRUMENT",
    definition: "completed diagnostic follow-up at 180 days after an abnormal screening-indication colorectal test",
    counties: ["28049 Hinds County MS", "48201 Harris County TX"],
    instrument: "administrative claims linkage",
    value: 0.42,
    note: "A test ordered is not a completed action."
  };
}

const controls = [
  { id: "C01", expect: "ACCEPT", make: () => fullMeasure() },
  { id: "C02", expect: "ACCEPT", make: () => { const m = fullMeasure(); m.county_fips = "48201"; m.index_test = "mt_sdna"; m.index_event_anchor = "order_date"; m.numerator_completed = 0; return m; } },
  { id: "C03", expect: "ACCEPT", make: () => { const m = fullMeasure(); m.axis_resolution = axis({ censoring_attrition: { state: "PARTIAL", reason: "deaths identified but disenrollment not yet resolved", evidence_locator: null } }); m.non_valued_axis_count = 1; m.print_mode = "RESOLUTION_LIMITED"; return m; } },
  { id: "C04", expect: "ACCEPT", make: () => { const m = fullMeasure(); m.numerator_completed = m.denominator_eligible; return m; } },
  { id: "C05", expect: "REFUSE", code: "R16", make: () => v04AcceptedBareOutcome() },
  { id: "C06", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(); m.denominator_eligible = 0; return m; } },
  { id: "C07", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(); m.numerator_completed = m.denominator_eligible + 1; return m; } },
  { id: "C08", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(); m.numerator_completed = 1489.5; return m; } },
  { id: "C09", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(); m.numerator_completed = -1; return m; } },
  { id: "C10", expect: "REFUSE", code: "R18", make: () => { const m = fullMeasure(); m.follow_up_window_days = 90; return m; } },
  { id: "C11", expect: "REFUSE", code: "R19", make: () => { const m = fullMeasure(); m.index_test = "abnormal colorectal test"; return m; } },
  { id: "C12", expect: "REFUSE", code: "R19", make: () => { const m = fullMeasure(); m.index_event_anchor = "unspecified"; return m; } },
  { id: "C13", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(); m.axis_resolution = axis(null).slice(0, 5); return m; } },
  { id: "C14", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(); m.axis_resolution = axis({ clock_anchor: { state: "VALUED", reason: "clock anchor is declared", evidence_locator: null } }); return m; } },
  { id: "C15", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(); m.axis_resolution = axis({ completion_definition: { state: "UNKNOWN", reason: "not published at county level", evidence_locator: null } }); return m; } },
  { id: "C16", expect: "REFUSE", code: "R21", make: () => { const m = fullMeasure(); m.ordered_not_completed_clause = "reported elsewhere"; return m; } },
  { id: "C17", expect: "REFUSE", code: "R22", make: () => { const m = fullMeasure(); m.instrument_locator = ""; return m; } },
  { id: "C18", expect: "REFUSE", code: "R16", make: () => { const m = fullMeasure(); m.county_fips = "00000"; return m; } },
  { id: "C19", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(); m.axis_resolution = axis({ eligible_denominator: { state: "PARTIAL", reason: "denominator assembled from two sources", evidence_locator: null } }); return m; } },
  { id: "C20", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(); m.axis_resolution = axis({ eligible_denominator: { state: "VALUED", reason: "short", evidence_locator: "x" } }); return m; } }
];

function run() {
  const lines = [];
  lines.push("COF measure gate, v0.5 clause (AI review, not scientific or clinical acceptance)");
  lines.push("axes: " + AXES.length + "; window: " + WINDOW_DAYS + " days; counties: " + FIPS.join(", "));
  let passed = 0;
  for (const c of controls) {
    let outcome;
    try {
      checkMeasure(c.make());
      outcome = { ok: true };
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      outcome = { ok: false, code: e.code, message: e.message };
    }
    let good;
    if (c.expect === "ACCEPT") good = outcome.ok === true;
    else good = outcome.ok === false && outcome.code === c.code;
    if (good) passed += 1;
    lines.push(c.id + " " + c.expect + " " + (c.code || "-") + " " + (good ? "ok" : "FAIL " + JSON.stringify(outcome)));
  }
  lines.push("controls: " + passed + " of " + controls.length + " passed");

  // cross-check: the object v0.4 R13 accepts must be refused here
  let crossCode = null;
  try {
    checkMeasure(v04AcceptedBareOutcome());
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    crossCode = e.code;
  }
  lines.push("cross-check: the v0.4 R13 bare outcome object is " + (crossCode ? "REFUSED at " + crossCode : "ACCEPTED, which means this clause does not bite"));

  const ok = passed === controls.length && crossCode !== null;
  lines.push("RESULT: " + (ok ? "PASS" : "FAIL"));
  process.stdout.write(lines.join("\n") + "\n");
  process.exitCode = ok ? 0 : 5;
}

run();
