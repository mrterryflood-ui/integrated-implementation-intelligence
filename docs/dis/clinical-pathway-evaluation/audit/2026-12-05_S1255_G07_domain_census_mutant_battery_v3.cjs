/*
 * 2026-12-05_S1255_G07_domain_census_mutant_battery_v3.cjs
 * AI review (Twin DIS-RPLICE loop, sprint S1255). Unverified by human. No clinical or scientific claim.
 *
 * Nine record mutants, each of which must be refused by the domain-census gate at a named
 * assertion, and two gate mutants that test whether the gate's own control battery catches a
 * weakened predicate. Dependency-free. No network, no clock, no randomness.
 */

var RECORD_MUTANTS = [
  ["M01", "delete the patient gate CP11", "A6", function (o) { o.gates = o.gates.filter(function (g) { return g.id !== "CP11"; }); }],
  ["M02", "mark the patient gate ESTABLISHED with no evidenced slot", "A13", function (o) { o.gates.filter(function (g) { return g.id === "CP11"; })[0].status = "ESTABLISHED"; }],
  ["M03", "stamp a timestamp on a site-acceptance slot", "A4", function (o) { o.gates.filter(function (g) { return g.id === "CP09"; })[0].evidence_slots[0].accepted_at = "2026-12-05T00:00:00Z"; }],
  ["M04", "duplicate the data gate id onto the site gate", "A2", function (o) { o.gates.filter(function (g) { return g.id === "CP09"; })[0].id = "CP10"; }],
  ["M05", "collapse CP02 back to one bundled slot", "A7", function (o) { var g = o.gates.filter(function (x) { return x.id === "CP02"; })[0]; g.evidence_slots = [{ instrument: "research approval; site acceptance", required_evidence: "bundled", status: "NOT_ESTABLISHED", evidence_reference: null, accepted_by: null, accepted_at: null }]; }],
  ["M06", "remove partial-state representability from CP03", "A8", function (o) { o.gates.filter(function (g) { return g.id === "CP03"; })[0].status_vocabulary = ["NOT_ESTABLISHED","ESTABLISHED"]; }],
  ["M07", "rename the patient gate and strip its domain", "A9", function (o) { var g = o.gates.filter(function (x) { return x.id === "CP11"; })[0]; g.name = "Community representative liaison"; g.acceptance_domains = []; }],
  ["M08", "add a domain outside the vocabulary", "A5", function (o) { o.gates.filter(function (g) { return g.id === "CP09"; })[0].acceptance_domains = ["site","geography"]; }],
  ["M09", "assert clinical acceptance true", "A11", function (o) { o.clinical_pathway_accepted = true; }]
];

var GATE_MUTANTS = [
  ["GM01", "weaken A6 from exactly one dedicated gate to at least one", "A6", "notDedicated = DOMAINS.filter(function (d) { return C.declared.dedicated[d] !== 1; });", "notDedicated = DOMAINS.filter(function (d) { return C.declared.dedicated[d] < 1; });"],
  ["GM02", "stop checking that slot evidence fields are null", "A4", "if (s[f] !== null && s[f] !== undefined) badSlot.push", "if (false) badSlot.push"]
];

function runBattery(gateFactory, headText, candidateText) {
  var runGate = gateFactory();
  var opts = { headRecordText: headText, candidateRecordText: candidateText };
  var results = [];
  var baseline = runGate(candidateText, opts);
  results.push({ id: "BASE", description: "unmutated candidate record", expected: "exit 0", got: baseline.exitCode, verdict: baseline.verdict, pass: baseline.exitCode === 0 });

  RECORD_MUTANTS.forEach(function (m) {
    var o = JSON.parse(candidateText); m[3](o);
    var r = runGate(JSON.stringify(o), opts);
    var first = (r.assertions || []).filter(function (a) { return !a.pass; }).map(function (a) { return a.id; })[0] || null;
    results.push({ id: m[0], description: m[1], expected: m[2], got: first, exitCode: r.exitCode, pass: r.exitCode !== 0 && first === m[2] });
  });

  GATE_MUTANTS.forEach(function (m) {
    var src = gateFactory.source();
    if (src.indexOf(m[3]) < 0) { results.push({ id: m[0], description: m[1], expected: m[2], got: "mutation target not found", pass: false }); return; }
    var mutated = src.replace(m[3], m[4]);
    var g2;
    try { g2 = new Function(mutated + "\nreturn runGate;")(); } catch (e) { results.push({ id: m[0], description: m[1], expected: m[2], got: "compile error", pass: false }); return; }
    var o2 = JSON.parse(candidateText);
    if (m[0] === "GM01") { o2.gates.push({ id: "CP12", name: "Duplicate patient gate", acceptance_domains: ["patient"], status_vocabulary: ["NOT_ESTABLISHED","PARTIALLY_ESTABLISHED","ESTABLISHED","REFUSED"], status: "NOT_ESTABLISHED", required_evidence: "x", evidence_slots: [{ instrument: "dup", required_evidence: "x", status: "NOT_ESTABLISHED", evidence_reference: null, accepted_by: null, accepted_at: null }] }); }
    if (m[0] === "GM02") { o2.gates[0].evidence_slots[0].accepted_by = "Fabricated Name"; }
    var r2;
    try { r2 = g2(JSON.stringify(o2), opts); } catch (e) { r2 = { exitCode: 63, assertions: [], controls: [], message: String(e) }; }
    var caughtAtControl = r2.exitCode === 63;
    var first2 = (r2.assertions || []).filter(function (a) { return !a.pass; }).map(function (a) { return a.id; })[0] || null;
    results.push({ id: m[0], description: m[1], expected: m[2], got: caughtAtControl ? "refused at control stage" : first2, pass: caughtAtControl || first2 === m[2] });
  });

  var refused = results.filter(function (r) { return r.pass; }).length;
  return {
    battery: "2026-12-05_S1255_G07_domain_census_mutant_battery_v3",
    ai_review: true,
    mutants_total: results.length,
    mutants_refused_or_caught: refused,
    results: results,
    verdict: refused === results.length ? "ALL_MUTANTS_REFUSED" : "SOME_MUTANTS_SURVIVED"
  };
}

if (typeof module !== "undefined" && typeof require === "function" && require.main === module) {
  var fs = require("fs");
  var args = process.argv.slice(2);
  if (args.length < 3) { process.stderr.write("usage: node battery.cjs <gate.cjs> <head.json> <candidate.json>\n"); process.exit(7); }
  var gatePath = args[0];
  var factory = function () { var src = fs.readFileSync(gatePath, "utf8"); return new Function(src + "\nreturn runGate;")(); };
  factory.source = function () { return fs.readFileSync(gatePath, "utf8"); };
  var out = runBattery(factory, fs.readFileSync(args[1], "utf8"), fs.readFileSync(args[2], "utf8"));
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
  process.exit(out.verdict === "ALL_MUTANTS_REFUSED" ? 0 : 1);
}
