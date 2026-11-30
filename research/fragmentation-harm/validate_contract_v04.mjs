#!/usr/bin/env node
// validate_contract_v04.mjs
// Dependency-free conformance gate for research/fragmentation-harm/comparability-contract.v0.4.json
// AI review, authored by the DIS-RPLICE campaign loop (sprint S1009, ledger item M02).
// Not qualified human scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.
// No network, no clock, no randomness, no environment read, no filesystem write.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTRACT = path.join(HERE, "comparability-contract.v0.4.json");
const PREDECESSOR = path.join(HERE, "comparability-contract.v0.3.json");

const FAMILIES = ["inherited_biology", "structural_exposure", "access_and_care_delivery", "measurement_artefact"];
const STATES = ["VALUED", "PARTIAL", "UNKNOWN", "ABSENT"];
const AXIS_COUNT = 8;
const RACE_TERMS = ["race", "races", "racial", "ethnic", "ethnicity", "ancestry", "ancestral", "african", "black", "white", "hispanic", "latino", "latina", "asian"];

class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const refuse = (code, message) => { throw new Refusal(code, message); };
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const words = (s) => String(s).toLowerCase().split(/[^a-z]+/).filter(Boolean);
const roundTo = (x, d) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);

function checkAxesTable(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) refuse("R01", "document is not a JSON object");
  if (doc.schema_version !== "0.4") refuse("R01", 'schema_version must be "0.4", found ' + JSON.stringify(doc.schema_version));

  if (!Array.isArray(doc.mechanism_families) || doc.mechanism_families.length !== FAMILIES.length || FAMILIES.some((f) => !doc.mechanism_families.includes(f))) {
    refuse("R02", "mechanism_families must be exactly the four named families");
  }
  if (!Array.isArray(doc.axis_state_enum) || doc.axis_state_enum.length !== STATES.length || STATES.some((s) => !doc.axis_state_enum.includes(s))) {
    refuse("R02", "axis_state_enum must be exactly VALUED, PARTIAL, UNKNOWN, ABSENT");
  }

  const axes = doc.decides_pilot_axes;
  if (!Array.isArray(axes) || axes.length !== AXIS_COUNT) refuse("R03", "decides_pilot_axes must hold exactly " + AXIS_COUNT + " axes");
  const ids = [];
  for (const a of axes) {
    if (!a || !isText(a.id)) refuse("R03", "an axis carries no id");
    if (ids.includes(a.id)) refuse("R03", "duplicate axis id " + a.id);
    ids.push(a.id);
    if (!isText(a.label)) refuse("R03", "axis " + a.id + " carries no label");
    if (!FAMILIES.includes(a.mechanism_family)) refuse("R03", "axis " + a.id + " carries mechanism_family " + JSON.stringify(a.mechanism_family));
    if (!isText(a.why_it_decides)) refuse("R03", "axis " + a.id + " does not say why it decides");
    if (!isText(a.required_evidence)) refuse("R03", "axis " + a.id + " does not name the evidence it requires");
  }

  for (const a of axes) {
    const hay = words(a.id + " " + a.label);
    for (const t of RACE_TERMS) {
      if (hay.includes(t)) refuse("R04", "axis " + a.id + " names " + t + "; race is not an axis in its own right, declare it in subgroup_coding with the construct it proxies");
    }
  }

  for (const a of axes) {
    if (a.mechanism_family === "inherited_biology" && !isText(a.evidence_biomarker)) {
      refuse("R05", "axis " + a.id + " is assigned to inherited_biology without a named biomarker variable");
    }
  }
  return ids;
}

function checkRecord(r, ids) {
  if (!r || typeof r !== "object") refuse("R06", "record is not an object");
  const label = isText(r.comparison_id) ? r.comparison_id : "(no comparison_id)";
  const res = r.axis_resolution;
  if (!Array.isArray(res)) refuse("R06", "record " + label + " carries no axis_resolution block");
  if (res.length !== AXIS_COUNT) refuse("R06", "record " + label + " resolves " + res.length + " axes, not " + AXIS_COUNT);
  const seen = [];
  for (const e of res) {
    if (!e || !isText(e.axis_id)) refuse("R06", "record " + label + " carries a resolution entry with no axis_id");
    if (!ids.includes(e.axis_id)) refuse("R06", "record " + label + " resolves an undeclared axis " + e.axis_id);
    if (seen.includes(e.axis_id)) refuse("R06", "record " + label + " resolves axis " + e.axis_id + " twice");
    seen.push(e.axis_id);
  }
  const missing = ids.filter((id) => !seen.includes(id));
  if (missing.length > 0) refuse("R06", "record " + label + " leaves " + missing.length + " axes unbound: " + missing.join(", "));

  for (const e of res) {
    if (!STATES.includes(e.state)) refuse("R07", "axis " + e.axis_id + " carries state " + JSON.stringify(e.state));
    if (!isText(e.reason) || e.reason.trim().length < 12) refuse("R07", "axis " + e.axis_id + " carries a reason too thin to review");
    if (e.state === "VALUED" && !isText(e.evidence_locator)) refuse("R07", "axis " + e.axis_id + " is VALUED with no evidence locator");
  }

  const nonValued = res.filter((e) => e.state !== "VALUED").length;
  if (r.non_valued_axis_count !== nonValued) refuse("R08", "record " + label + " prints non_valued_axis_count " + JSON.stringify(r.non_valued_axis_count) + " but " + nonValued + " axes are not VALUED");

  if (nonValued > 0) {
    if (r.comparison_status !== "RESOLUTION_LIMITED") refuse("R09", "record " + label + " has " + nonValued + " unresolved axes and status " + JSON.stringify(r.comparison_status));
    if (!Number.isInteger(r.contrast_display_decimals) || r.contrast_display_decimals > 2) refuse("R09", "record " + label + " prints " + JSON.stringify(r.contrast_display_decimals) + " contrast decimals under a resolution limit");
  }

  if (r.comparison_status === "RESOLUTION_LIMITED") {
    if (typeof r.tolerance_over_contrast !== "number" || !Number.isFinite(r.tolerance_over_contrast) || r.tolerance_over_contrast < 0) {
      refuse("R10", "record " + label + " is RESOLUTION_LIMITED without a non-negative tolerance_over_contrast");
    }
  }

  const sc = r.subgroup_coding;
  if (!sc || typeof sc !== "object" || !isText(sc.value)) refuse("R11", "record " + label + " carries no subgroup_coding");
  const scv = String(sc.value).toLowerCase();
  const isAllRaces = scv === "all_races";
  const namesRace = RACE_TERMS.some((t) => words(scv).includes(t));
  if (isAllRaces && sc.proxy_of !== null) refuse("R11", "record " + label + " declares an all-races cell and still names a proxy");
  if (!isAllRaces && namesRace && !isText(sc.proxy_of)) refuse("R11", "record " + label + " names a race or ethnicity subgroup without saying what it proxies");

  if (r.causal_harm_established === true && nonValued > 0) refuse("R12", "record " + label + " asserts causal harm while " + nonValued + " axes are unresolved");

  if (typeof r.contrast_pp === "number" && Number.isInteger(r.contrast_display_decimals)) {
    const expected = roundTo(r.contrast_pp, r.contrast_display_decimals);
    if (typeof r.contrast_pp_printed !== "number" || Math.abs(r.contrast_pp_printed - expected) > 1e-9) {
      refuse("R14", "record " + label + " prints contrast " + JSON.stringify(r.contrast_pp_printed) + " where its own decimals give " + expected);
    }
  }

  if (Array.isArray(r.identified_interval_pp)) {
    const lo = r.identified_interval_pp[0];
    const hi = r.identified_interval_pp[1];
    if (typeof lo !== "number" || typeof hi !== "number" || !(lo <= hi)) refuse("R15", "record " + label + " carries a malformed identified interval");
    if (typeof r.contrast_pp === "number" && (r.contrast_pp < lo || r.contrast_pp > hi)) {
      refuse("R15", "record " + label + " prints a point outside its own identified interval");
    }
  }

  return { comparison_id: label, non_valued: nonValued, status: r.comparison_status, decimals: r.contrast_display_decimals, printed: r.contrast_pp_printed, tolerance_over_contrast: r.tolerance_over_contrast };
}

function checkPilotOutcome(doc) {
  const p = doc.pilot_primary_outcome;
  if (!p || typeof p !== "object") refuse("R13", "pilot_primary_outcome is a required field");
  if (p.status !== "UNMEASURED" && p.status !== "MEASURED_BY_NAMED_INSTRUMENT") refuse("R13", "pilot_primary_outcome status " + JSON.stringify(p.status) + " is not an admissible state");
  if (p.status === "UNMEASURED" && p.value !== null && typeof p.value !== "undefined") refuse("R13", "an unmeasured pilot primary outcome may not carry a value");
  if (p.status === "MEASURED_BY_NAMED_INSTRUMENT" && (!isText(p.instrument) || typeof p.value !== "number")) refuse("R13", "a measured pilot primary outcome must name its instrument and carry a number");
  if (!isText(p.note) || !p.note.includes("not a completed action")) refuse("R13", "pilot_primary_outcome must state that a test ordered is not a completed action");
}

function check(doc) {
  const ids = checkAxesTable(doc);
  if (!Array.isArray(doc.records) || doc.records.length === 0) refuse("R06", "the contract carries no records");
  const records = doc.records.map((r) => checkRecord(r, ids));
  checkPilotOutcome(doc);
  return { axes_declared: ids.length, records };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// ---------- self-test controls: every rule has at least one refusal control ----------

const controls = [];
const control = (id, expect, code, mutate) => controls.push({ id, expect, code, mutate });

control("C01", "ACCEPT", null, (d) => d);
control("C02", "REFUSE", "R01", (d) => { d.schema_version = "0.3"; return d; });
control("C03", "REFUSE", "R01", () => []);
control("C04", "REFUSE", "R02", (d) => { d.mechanism_families = d.mechanism_families.filter((f) => f !== "inherited_biology"); return d; });
control("C05", "REFUSE", "R02", (d) => { d.axis_state_enum = d.axis_state_enum.concat(["PROBABLY"]); return d; });
control("C06", "REFUSE", "R03", (d) => { d.decides_pilot_axes.pop(); return d; });
control("C07", "REFUSE", "R03", (d) => { d.decides_pilot_axes[1].id = d.decides_pilot_axes[0].id; return d; });
control("C08", "REFUSE", "R03", (d) => { delete d.decides_pilot_axes[2].why_it_decides; return d; });
control("C09", "REFUSE", "R03", (d) => { d.decides_pilot_axes[3].mechanism_family = "geography"; return d; });
control("C10", "REFUSE", "R04", (d) => { d.decides_pilot_axes[0].id = "race_share"; return d; });
control("C11", "REFUSE", "R04", (d) => { d.decides_pilot_axes[1].label = "Black versus White share"; return d; });
control("C12", "REFUSE", "R05", (d) => { d.decides_pilot_axes[2].mechanism_family = "inherited_biology"; return d; });
control("C13", "ACCEPT", null, (d) => { d.decides_pilot_axes[2].mechanism_family = "inherited_biology"; d.decides_pilot_axes[2].evidence_biomarker = "MSI status"; return d; });
control("C14", "REFUSE", "R06", (d) => { d.records[0].axis_resolution.pop(); return d; });
control("C15", "REFUSE", "R06", (d) => { d.records[0].axis_resolution[0].axis_id = "undeclared_axis"; return d; });
control("C16", "REFUSE", "R06", (d) => { d.records[0].axis_resolution[1].axis_id = d.records[0].axis_resolution[0].axis_id; return d; });
control("C17", "REFUSE", "R06", (d) => { delete d.records[0].axis_resolution; return d; });
control("C18", "REFUSE", "R07", (d) => { d.records[0].axis_resolution[0].state = "PROBABLY"; return d; });
control("C19", "REFUSE", "R07", (d) => { d.records[0].axis_resolution[0].reason = "unknown"; return d; });
control("C20", "REFUSE", "R07", (d) => { d.records[0].axis_resolution[0].state = "VALUED"; d.records[0].axis_resolution[0].evidence_locator = null; return d; });
control("C21", "REFUSE", "R08", (d) => { d.records[0].non_valued_axis_count = d.records[0].non_valued_axis_count - 1; return d; });
control("C22", "REFUSE", "R09", (d) => { d.records[0].comparison_status = "IDENTIFIED"; return d; });
control("C23", "REFUSE", "R09", (d) => { d.records[0].contrast_display_decimals = 12; return d; });
control("C24", "REFUSE", "R10", (d) => { d.records[0].tolerance_over_contrast = null; return d; });
control("C25", "REFUSE", "R11", (d) => { d.records[0].subgroup_coding = { value: "all_races", proxy_of: "measured ancestry" }; return d; });
control("C26", "REFUSE", "R11", (d) => { d.records[0].subgroup_coding = { value: "Black adults" }; return d; });
control("C27", "ACCEPT", null, (d) => { d.records[0].subgroup_coding = { value: "Black adults", proxy_of: "structural exposure and access to diagnostic follow-up" }; return d; });
control("C28", "REFUSE", "R12", (d) => { d.records[0].causal_harm_established = true; return d; });
control("C29", "REFUSE", "R13", (d) => { d.pilot_primary_outcome.value = 0.27; return d; });
control("C30", "REFUSE", "R13", (d) => { d.pilot_primary_outcome.status = "MEASURED"; return d; });
control("C31", "REFUSE", "R13", (d) => { d.pilot_primary_outcome.note = "reported elsewhere"; return d; });
control("C32", "REFUSE", "R14", (d) => { d.records[0].contrast_pp_printed = 0.2723; return d; });
control("C33", "REFUSE", "R15", (d) => { d.records[0].identified_interval_pp = [0.3, 0.4]; return d; });
control("C34", "REFUSE", "R15", (d) => { d.records[0].identified_interval_pp = [0.4, 0.3]; return d; });

function runControl(c, base) {
  let doc;
  try {
    doc = JSON.parse(JSON.stringify(base));
    doc = c.mutate(doc);
  } catch (e) {
    return { ok: false, detail: "mutation threw " + e.message };
  }
  try {
    check(doc);
    return c.expect === "ACCEPT" ? { ok: true } : { ok: false, detail: "gate accepted a document it should refuse at " + c.code };
  } catch (e) {
    if (!(e instanceof Refusal)) return { ok: false, detail: "unexpected error " + e.message };
    if (c.expect === "ACCEPT") return { ok: false, detail: "gate refused a valid document at " + e.code + ": " + e.message };
    return e.code === c.code ? { ok: true } : { ok: false, detail: "expected " + c.code + ", gate refused at " + e.code + ": " + e.message };
  }
}

const mutants = [
  ["M01", "R01", (d) => { d.schema_version = "0.5"; return d; }],
  ["M02", "R02", (d) => { d.mechanism_families = ["inherited_biology", "structural_exposure", "access_and_care_delivery"]; return d; }],
  ["M03", "R03", (d) => { d.decides_pilot_axes = d.decides_pilot_axes.slice(0, 7); return d; }],
  ["M04", "R04", (d) => { d.decides_pilot_axes[0].label = "Ancestry-linked share"; return d; }],
  ["M05", "R05", (d) => { d.decides_pilot_axes[4].mechanism_family = "inherited_biology"; return d; }],
  ["M06", "R06", (d) => { d.records[0].axis_resolution = d.records[0].axis_resolution.slice(0, 7); return d; }],
  ["M07", "R06", (d) => { d.records[0].axis_resolution[0].axis_id = "stage_variable_executed"; return d; }],
  ["M08", "R07", (d) => { d.records[0].axis_resolution[2].state = "LIKELY"; return d; }],
  ["M09", "R07", (d) => { d.records[0].axis_resolution[1].state = "VALUED"; return d; }],
  ["M10", "R08", (d) => { d.records[0].non_valued_axis_count = 7; return d; }],
  ["M11", "R09", (d) => { d.records[0].comparison_status = "IDENTIFIED"; return d; }],
  ["M12", "R09", (d) => { d.records[0].contrast_display_decimals = 12; return d; }],
  ["M13", "R10", (d) => { delete d.records[0].tolerance_over_contrast; return d; }],
  ["M14", "R11", (d) => { d.records[0].subgroup_coding = { value: "African American", proxy_of: null }; return d; }],
  ["M15", "R12", (d) => { d.records[0].causal_harm_established = true; return d; }],
  ["M16", "R13", (d) => { d.pilot_primary_outcome.value = 0.27; return d; }],
  ["M17", "R14", (d) => { d.records[0].contrast_pp_printed = 0.272313429032; return d; }],
  ["M18", "R15", (d) => { d.records[0].identified_interval_pp = [0.4, 0.5]; return d; }]
];

function runMutants(base) {
  const out = [];
  for (const [id, code, mutate] of mutants) {
    let doc;
    try {
      doc = JSON.parse(JSON.stringify(base));
      doc = mutate(doc);
    } catch (e) {
      out.push({ id, ok: false, detail: "mutation threw " + e.message });
      continue;
    }
    try {
      check(doc);
      out.push({ id, ok: false, detail: "mutant " + id + " was accepted" });
    } catch (e) {
      if (!(e instanceof Refusal)) { out.push({ id, ok: false, detail: "unexpected error " + e.message }); continue; }
      out.push({ id, ok: e.code === code, detail: e.code === code ? "refused at " + e.code : "refused at " + e.code + ", expected " + code });
    }
  }
  return out;
}

function main() {
  const mode = process.argv.includes("--self-test") ? "self-test" : "validate";
  let base;
  try {
    base = readJson(CONTRACT);
  } catch (e) {
    process.stderr.write("cannot read contract: " + e.message + "\n");
    process.exitCode = 3;
    return;
  }

  const lines = [];
  lines.push("comparability-contract.v0.4 conformance gate (AI review, not scientific or clinical acceptance)");
  lines.push("mode: " + mode);

  if (mode === "self-test") {
    let passed = 0;
    for (const c of controls) {
      const r = runControl(c, base);
      lines.push(c.id + " " + c.expect + " " + (c.code || "-") + " " + (r.ok ? "ok" : "FAIL " + r.detail));
      if (r.ok) passed += 1;
    }
    const m = runMutants(base);
    let mpassed = 0;
    for (const r of m) {
      lines.push(r.id + " " + (r.ok ? "ok " + r.detail : "FAIL " + r.detail));
      if (r.ok) mpassed += 1;
    }
    lines.push("controls: " + passed + " of " + controls.length + " passed");
    lines.push("mutants: " + mpassed + " of " + m.length + " refused");
    process.stdout.write(lines.join("\n") + "\n");
    process.exitCode = passed === controls.length && mpassed === m.length ? 0 : 4;
    return;
  }

  try {
    const report = check(base);
    lines.push("axes declared: " + report.axes_declared);
    for (const r of report.records) {
      lines.push("record " + r.comparison_id + ": non_valued=" + r.non_valued + " status=" + r.status + " decimals=" + r.decimals + " printed=" + r.printed + " tolerance_over_contrast=" + r.tolerance_over_contrast);
    }
    lines.push("RESULT: ACCEPT");
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    process.stderr.write("REFUSED at " + e.code + ": " + e.message + "\n");
    process.exitCode = 3;
    return;
  }

  const m = runMutants(base);
  const mpassed = m.filter((r) => r.ok).length;
  lines.push("mutants refused: " + mpassed + " of " + m.length);
  if (mpassed !== m.length) {
    for (const r of m) if (!r.ok) lines.push("  " + r.id + " " + r.detail);
    process.stdout.write(lines.join("\n") + "\n");
    process.exitCode = 4;
    return;
  }

  try {
    const pred = readJson(PREDECESSOR);
    const probe = JSON.parse(JSON.stringify(base));
    probe.records = pred.records.map((r) => {
      const copy = JSON.parse(JSON.stringify(r));
      delete copy.axis_resolution;
      copy.non_valued_axis_count = 0;
      return copy;
    });
    try {
      check(probe);
      lines.push("shadow: a v0.3-shaped record passed, which means the rule does not bite");
      process.exitCode = 4;
      return;
    } catch (e) {
      lines.push("shadow: v0.3-shaped record refused at " + e.code + " (informational; v0.3 is unmodified and out of scope for this gate)");
    }
  } catch (e) {
    lines.push("shadow: predecessor not readable (" + e.code + "), shadow check UNRUN");
  }

  process.stdout.write(lines.join("\n") + "\n");
  process.exitCode = 0;
}

main();
