/*
 * 2026-12-05_S1255_G07_domain_census_gate_v3.cjs
 * AI review (Twin DIS-RPLICE loop, sprint S1255). Unverified by human.
 * Not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.
 *
 * Decides one closure limb of ledger item G07 (DEN-08 clinical acceptance): the domain census
 * closes when the acceptance record carries one dedicated gate per G07 acceptance domain
 * (site, clinical, data, patient, capacity, authority, rehearsal, outcome), the CP02 single
 * evidence slot is split into one slot per instrument family, and this gate passes.
 *
 * Dependency-free. No network, no clock, no randomness: output is a pure function of bytes.
 * Exit codes: 0 pass, 1 assertion failure, 63 control failure, 7 usage.
 *
 * Two views are printed separately and never conflated:
 *   DECLARED  - what the record itself declares (acceptance_domains, evidence_slots).
 *   ANALYST   - a hand mapping from gate id to domain for the pre-revision record, which has
 *               no domain field. The analyst mapping is the instrument behind the earlier
 *               "5 of 8" figure and is declared here so it can be checked, not assumed.
 */

var DOMAINS = ["site","clinical","data","patient","capacity","authority","rehearsal","outcome"];
var PROCESS_GATES = ["CP04","CP06","CP08"];
var PATIENT_TOKENS = ["patient acceptance","patient and community","patient review","community representative","community acceptance","lived experience","lived-experience","service user","caregiver","family representative"];
var STATUS_VOCABULARY = ["NOT_ESTABLISHED","PARTIALLY_ESTABLISHED","ESTABLISHED","REFUSED"];

// Analyst mapping for the pre-revision record (no domain field in the record bytes).
var ANALYST_MAPPING = {
  CP01: { primary: "clinical",   bundled: [] },
  CP02: { primary: "authority",  bundled: ["site","data"] },
  CP03: { primary: "capacity",   bundled: [] },
  CP04: { primary: null,         bundled: [] },
  CP05: { primary: "rehearsal",  bundled: [] },
  CP06: { primary: null,         bundled: [] },
  CP07: { primary: "outcome",    bundled: [] },
  CP08: { primary: null,         bundled: [] }
};
// Instrument families the pre-revision CP02 required_evidence names inside its one slot.
var CP02_FAMILY_TOKENS = ["site acceptance","research","privacy","consent","data-use"];

function census(text) {
  var rec = JSON.parse(text);
  var gates = Array.isArray(rec.gates) ? rec.gates : [];

  var declared = { dedicated: {}, byDomain: {}, bundledGates: [], multiDomainGates: [], maxBundled: 0, slotCount: 0, cp02Slots: 0 };
  DOMAINS.forEach(function (d) { declared.dedicated[d] = 0; declared.byDomain[d] = []; });
  gates.forEach(function (g) {
    var ds = Array.isArray(g.acceptance_domains) ? g.acceptance_domains : null;
    if (ds !== null) {
      if (ds.length > 1) declared.multiDomainGates.push(g.id);
      ds.forEach(function (d) {
        if (declared.dedicated[d] !== undefined) { declared.dedicated[d] += 1; declared.byDomain[d].push(g.id); }
      });
    }
    var slots = Array.isArray(g.evidence_slots) ? g.evidence_slots : [];
    declared.slotCount += slots.length;
    if (g.id === "CP02") declared.cp02Slots = slots.length;
    slots.forEach(function (s) {
      var ins = typeof s.instrument === "string" ? s.instrument : "";
      var parts = ins.split(/[;,]| and /).filter(function (x) { return x.trim().length > 0; });
      if (parts.length > declared.maxBundled) declared.maxBundled = parts.length;
    });
  });
  declared.covered = DOMAINS.filter(function (d) { return declared.dedicated[d] >= 1; });
  declared.uncovered = DOMAINS.filter(function (d) { return declared.dedicated[d] === 0; });

  var analyst = { dedicated: {}, byDomain: {}, bundledDomains: [], undeclaredGates: [] };
  DOMAINS.forEach(function (d) { analyst.dedicated[d] = 0; analyst.byDomain[d] = []; });
  gates.forEach(function (g) {
    var m = ANALYST_MAPPING[g.id];
    if (!m) { analyst.undeclaredGates.push(g.id); return; }
    if (m.primary) { analyst.dedicated[m.primary] += 1; analyst.byDomain[m.primary].push(g.id); }
    m.bundled.forEach(function (d) { if (analyst.bundledDomains.indexOf(d) < 0) analyst.bundledDomains.push(d); });
  });
  analyst.covered = DOMAINS.filter(function (d) { return analyst.dedicated[d] >= 1; });
  analyst.uncovered = DOMAINS.filter(function (d) { return analyst.dedicated[d] === 0 && analyst.bundledDomains.indexOf(d) < 0; });
  analyst.dedicatedCount = analyst.covered.length;
  analyst.bundledCount = analyst.bundledDomains.length;
  analyst.absentCount = analyst.uncovered.length;

  var cp02 = gates.filter(function (g) { return g.id === "CP02"; })[0] || null;
  var cp02Families = 0;
  if (cp02) {
    var hay = String(cp02.required_evidence || "").toLowerCase();
    cp02Families = CP02_FAMILY_TOKENS.filter(function (t) { return hay.indexOf(t) >= 0; }).length;
  }

  return { rec: rec, gates: gates, ids: gates.map(function (g) { return g.id; }), declared: declared, analyst: analyst, cp02Families: cp02Families };
}

function evaluate(text) {
  var C = census(text);
  var rec = C.rec, A = [];
  function a(id, desc, ok, detail) { A.push({ id: id, description: desc, pass: !!ok, detail: detail === undefined ? null : detail }); return !!ok; }

  a("A1", "record parses as an object carrying a gates array", rec && typeof rec === "object" && Array.isArray(rec.gates), C.ids.length);
  a("A2", "gate ids are unique and non-empty", new Set(C.ids).size === C.ids.length && C.ids.every(function (x) { return typeof x === "string" && x.length > 0; }), C.ids.join(","));

  var badStatus = [];
  C.gates.forEach(function (g) {
    var vocab = Array.isArray(g.status_vocabulary) ? g.status_vocabulary : STATUS_VOCABULARY;
    if (vocab.indexOf(g.status) < 0) badStatus.push(g.id + "=" + String(g.status));
  });
  a("A3", "every gate status sits inside its own declared vocabulary", badStatus.length === 0, badStatus.join(",") || "all inside");

  var badSlot = [];
  C.gates.forEach(function (g) {
    var slots = Array.isArray(g.evidence_slots) ? g.evidence_slots : [];
    if (slots.length === 0) badSlot.push(g.id + ":no-slots");
    slots.forEach(function (s, i) {
      if (!s || typeof s.instrument !== "string" || s.instrument.trim().length === 0) badSlot.push(g.id + "[" + i + "]:instrument");
      if (!Array.isArray(g.status_vocabulary) || g.status_vocabulary.indexOf(s.status) < 0) badSlot.push(g.id + "[" + i + "]:status");
      ["evidence_reference", "accepted_by", "accepted_at"].forEach(function (f) {
        if (s[f] !== null && s[f] !== undefined) badSlot.push(g.id + "[" + i + "]:" + f + "=" + String(s[f]));
      });
    });
  });
  a("A4", "every slot declares an instrument and a vocabulary status, and carries null evidence, signer and timestamp", badSlot.length === 0, badSlot.slice(0, 8).join(" ") || "all slots null");

  var badDomain = [], missingDomainField = [];
  C.gates.forEach(function (g) {
    var ds = Array.isArray(g.acceptance_domains) ? g.acceptance_domains : null;
    if (ds === null) { missingDomainField.push(g.id); return; }
    ds.forEach(function (d) { if (DOMAINS.indexOf(d) < 0) badDomain.push(g.id + ":" + String(d)); });
  });
  a("A5", "every gate declares acceptance domains drawn from the eight-domain vocabulary", badDomain.length === 0 && missingDomainField.length === 0, (badDomain.concat(missingDomainField)).join(",") || "vocabulary clean");

  a("A7", "no gate bundles two acceptance domains and no slot names more than one instrument family", C.declared.multiDomainGates.length === 0 && C.declared.maxBundled === 1, "multiDomainGates=" + (C.declared.multiDomainGates.join(",") || "none") + " maxBundled=" + C.declared.maxBundled);

  var noPartial = [];
  C.gates.forEach(function (g) {
    var vocab = Array.isArray(g.status_vocabulary) ? g.status_vocabulary : [];
    if (vocab.indexOf("PARTIALLY_ESTABLISHED") < 0) noPartial.push(g.id);
  });
  a("A8", "every gate can represent a partially established state", noPartial.length === 0, noPartial.join(",") || "all gates");

  var patientMisnamed = [];
  C.gates.forEach(function (g) {
    var hay = (String(g.name || "") + " " + String(g.required_evidence || "")).toLowerCase();
    var names = PATIENT_TOKENS.some(function (t) { return hay.indexOf(t) >= 0; });
    var ds = Array.isArray(g.acceptance_domains) ? g.acceptance_domains : [];
    if (names && ds.indexOf("patient") < 0) patientMisnamed.push(g.id);
  });
  a("A9", "no gate names patient or community acceptance without declaring the patient domain", patientMisnamed.length === 0, patientMisnamed.join(",") || "none misnamed");

  var notDedicated = DOMAINS.filter(function (d) { return C.declared.dedicated[d] !== 1; });
  a("A6", "each of the eight acceptance domains has exactly one dedicated gate", notDedicated.length === 0, "domains not carrying exactly one gate: " + (notDedicated.join(",") || "none") + "; covered " + C.declared.covered.length + " of 8");

  var declaredProcess = Array.isArray(rec.process_gates_without_domain) ? rec.process_gates_without_domain.slice().sort().join(",") : "";
  var actualProcess = C.gates.filter(function (g) { return Array.isArray(g.acceptance_domains) && g.acceptance_domains.length === 0; }).map(function (g) { return g.id; }).sort().join(",");
  a("A10", "the declared process gates without a domain are exactly the gates carrying no domain", declaredProcess === actualProcess && declaredProcess === PROCESS_GATES.slice().sort().join(","), "declared=" + declaredProcess + " actual=" + actualProcess);

  var booleans = ["clinical_pathway_accepted","patient_enrollment_authorized","clinical_effect_observed","independent_human_decision_study_completed","software_is_accepted_clinical_record_system"];
  var trueBooleans = booleans.filter(function (b) { return rec[b] !== false; });
  a("A11", "no acceptance boolean is asserted true", trueBooleans.length === 0, trueBooleans.join(",") || "5 of 5 false");

  var boundRoles = Object.keys(rec.roles || {}).filter(function (r) { var o = rec.roles[r] || {}; return o.accepted_name !== null || o.accepted_at !== null || o.acceptance_evidence !== null; });
  a("A12", "no role binds a name, a timestamp or evidence", boundRoles.length === 0, boundRoles.join(",") || "8 of 8 roles null");

  var unevidencedEstablished = [];
  C.gates.forEach(function (g) {
    if (g.status === "ESTABLISHED" || g.status === "PARTIALLY_ESTABLISHED") {
      var slots = Array.isArray(g.evidence_slots) ? g.evidence_slots : [];
      var evidenced = slots.filter(function (s) { return s.evidence_reference !== null && s.evidence_reference !== undefined && s.accepted_by !== null && s.accepted_by !== undefined && s.accepted_at !== null && s.accepted_at !== undefined; });
      if (evidenced.length === 0) unevidencedEstablished.push(g.id + "=" + g.status);
    }
  });
  a("A13", "no gate claims an established or partial state without a slot carrying evidence, a signer and a timestamp", unevidencedEstablished.length === 0, unevidencedEstablished.join(",") || "no gate claims establishment");

  return { assertions: A, census: C };
}

function runGate(recordText, options) {
  options = options || {};
  var controls = [];
  function ctl(id, desc, ok, detail) { controls.push({ id: id, description: desc, pass: !!ok, detail: detail === undefined ? null : detail }); return !!ok; }

  if (!options.headRecordText || !options.candidateRecordText) {
    return { gate: "2026-12-05_S1255_G07_domain_census_gate_v3", exitCode: 7, usage: "runGate(recordText, {headRecordText, candidateRecordText})", controls: controls, assertions: [] };
  }

  var H, Cn;
  try { H = census(options.headRecordText); } catch (e) { ctl("C00", "head record parses", false, String(e)); return { exitCode: 63, controls: controls, message: "control failure" }; }
  try { Cn = census(options.candidateRecordText); } catch (e) { ctl("C00", "candidate record parses", false, String(e)); return { exitCode: 63, controls: controls, message: "control failure" }; }

  var ok = true;
  ok = ctl("C01", "head record carries the eight gates CP01-CP08", H.ids.join(",") === "CP01,CP02,CP03,CP04,CP05,CP06,CP07,CP08", H.ids.join(",")) && ok;
  ok = ctl("C02", "head record has no dedicated patient gate", H.analyst.dedicated.patient === 0 && H.declared.dedicated.patient === 0, "analyst=" + H.analyst.dedicated.patient + " declared=" + H.declared.dedicated.patient) && ok;
  ok = ctl("C03", "analyst mapping reproduces 5 dedicated, 2 bundled, 1 absent on the head record", H.analyst.dedicatedCount === 5 && H.analyst.bundledCount === 2 && H.analyst.absentCount === 1, H.analyst.dedicatedCount + "/" + H.analyst.bundledCount + "/" + H.analyst.absentCount) && ok;
  ok = ctl("C04", "head record declares no domain field and no evidence slot", H.declared.slotCount === 0 && H.declared.covered.length === 0, "slots=" + H.declared.slotCount + " covered=" + H.declared.covered.length) && ok;
  ok = ctl("C05", "head CP02 names five instrument families in its single evidence string", H.cp02Families === 5, H.cp02Families) && ok;
  ok = ctl("C06", "candidate CP02 carries five instrument slots", Cn.declared.cp02Slots === 5, Cn.declared.cp02Slots) && ok;
  ok = ctl("C07", "candidate has no bundled domain and no bundled slot", Cn.declared.multiDomainGates.length === 0 && Cn.declared.maxBundled === 1, "maxBundled=" + Cn.declared.maxBundled) && ok;
  ok = ctl("C08", "candidate covers 8 of 8 domains with exactly one gate each", Cn.declared.covered.length === 8 && DOMAINS.every(function (d) { return Cn.declared.dedicated[d] === 1; }), Cn.declared.covered.join(",")) && ok;
  ok = ctl("C09", "candidate patient domain is carried by exactly one gate", Cn.declared.byDomain.patient.join(",") === "CP11", Cn.declared.byDomain.patient.join(",")) && ok;
  ok = ctl("C10", "two censuses of identical bytes agree", JSON.stringify(census(options.headRecordText)) === JSON.stringify(H), "byte-identical") && ok;

  function mutate(text, fn) { var o = JSON.parse(text); fn(o); return JSON.stringify(o); }
  function firstFail(text) { var r = evaluate(text); var f = r.assertions.filter(function (x) { return !x.pass; }); return f.length ? f[0].id : null; }

  var negs = [
    ["C11", "A4", "a slot carrying a fabricated signer is refused at A4", mutate(options.candidateRecordText, function (o) { o.gates[0].evidence_slots[0].accepted_by = "Fabricated Name"; })],
    ["C12", "A9", "a patient-named gate stripped of the patient domain is refused at A9", mutate(options.candidateRecordText, function (o) { var g = o.gates.filter(function (x) { return x.id === "CP11"; })[0]; g.acceptance_domains = []; })],
    ["C13", "A2", "a duplicated gate id is refused at A2", mutate(options.candidateRecordText, function (o) { o.gates[1].id = o.gates[0].id; })],
    ["C14", "A3", "an unknown gate status is refused at A3", mutate(options.candidateRecordText, function (o) { o.gates[0].status = "LIKELY_OK"; })],
    ["C15", "A5", "a domain outside the vocabulary is refused at A5", mutate(options.candidateRecordText, function (o) { o.gates[0].acceptance_domains = ["clinical","geography"]; })],
    ["C16", "A6", "a second gate claiming the patient domain is refused at A6", mutate(options.candidateRecordText, function (o) { o.gates.push({ id: "CP12", name: "Second patient gate", acceptance_domains: ["patient"], status_vocabulary: ["NOT_ESTABLISHED","PARTIALLY_ESTABLISHED","ESTABLISHED","REFUSED"], status: "NOT_ESTABLISHED", required_evidence: "duplicate", evidence_slots: [{ instrument: "duplicate", required_evidence: "duplicate", status: "NOT_ESTABLISHED", evidence_reference: null, accepted_by: null, accepted_at: null }] }); })],
    ["C17", "A13", "a gate marked ESTABLISHED with no evidenced slot is refused at A13", mutate(options.candidateRecordText, function (o) { o.gates[0].status = "ESTABLISHED"; })]
  ];
  negs.forEach(function (n) { var got = firstFail(n[3]); ok = ctl(n[0], n[1], got === n[1], "first failing assertion: " + String(got)) && ok; });

  if (!ok) return { gate: "2026-12-05_S1255_G07_domain_census_gate_v3", exitCode: 63, controls: controls, assertions: [], message: "control failure - no result byte printed" };

  var ev = evaluate(recordText);
  var A = ev.assertions, C = ev.census;
  var failed = A.filter(function (x) { return !x.pass; });
  var partialRepresentable = A.filter(function (x) { return x.id === "A8"; })[0].pass;

  return {
    gate: "2026-12-05_S1255_G07_domain_census_gate_v3",
    ai_review: true,
    human_verification: "NONE - not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured",
    unit: "the acceptance record, not a patient",
    record_under_test: { gates: C.ids.length, slots: C.declared.slotCount },
    declared_census: {
      domains: DOMAINS,
      dedicated_gate_count: C.declared.dedicated,
      gates_by_domain: C.declared.byDomain,
      domains_covered: C.declared.covered.length,
      domains_uncovered: C.declared.uncovered,
      multi_domain_gates: C.declared.multiDomainGates,
      cp02_slot_count: C.declared.cp02Slots,
      max_instrument_families_per_slot: C.declared.maxBundled
    },
    analyst_census_on_head: {
      dedicated: C.analyst.dedicatedCount,
      bundled: C.analyst.bundledCount,
      absent: C.analyst.absentCount,
      bundled_domains: C.analyst.bundledDomains,
      absent_domains: C.analyst.uncovered,
      cp02_instrument_families_named: C.cp02Families
    },
    three_numbers_printed_together: {
      domains_with_exactly_one_dedicated_gate: C.declared.covered.length + " of 8",
      gates_able_to_represent_a_partial_state: partialRepresentable ? C.ids.length + " of " + C.ids.length : "0 of " + C.ids.length,
      gates_carrying_an_evidence_reference_and_a_named_signer: "0 of " + C.ids.length
    },
    assertions: A,
    controls: controls,
    verdict: failed.length === 0 ? "LIMB_CLOSES_ON_THIS_RECORD" : "LIMB_DOES_NOT_CLOSE",
    exitCode: failed.length === 0 ? 0 : 1
  };
}

if (typeof module !== "undefined" && typeof require === "function" && require.main === module) {
  var fs = require("fs");
  var args = process.argv.slice(2);
  if (args.length < 3) { process.stderr.write("usage: node gate.cjs <record> <head-record> <candidate-record>\n"); process.exit(7); }
  var out = runGate(fs.readFileSync(args[0], "utf8"), { headRecordText: fs.readFileSync(args[1], "utf8"), candidateRecordText: fs.readFileSync(args[2], "utf8") });
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
  process.exit(out.exitCode);
}
