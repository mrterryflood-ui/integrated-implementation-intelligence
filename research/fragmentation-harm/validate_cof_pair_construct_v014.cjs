#!/usr/bin/env node
// validate_cof_pair_construct_v014.cjs -- revision 0.14.0-pair-construct
//
// A PAIR ENTRY POINT for the v0.13/0.14 supplement line. It is not a replacement for any shipped
// gate and restates no shipped rule in shipped code. Its record-level sibling is
// research/fragmentation-harm/validate_cof_fields_v013.cjs (blob 708a2f338d478e19d0f6a060b41e8d4d844fd940,
// 46,021 bytes, read at sprint S1716): that file contains checkPair 0 times, R26 0 times and the
// token "pair" 0 times, so the supplement line has no pair entry point at all. The two shipped pair
// gates are validate_cof_measure_v07.cjs and validate_cof_measure_v08.cjs, both bound to clause v0.8
// and both construct-blind (C-S1705-1).
//
// WHAT THIS FILE ADDS, exactly two limbs, both on the pair:
//   R51  construct parity. construct_relation must be present on both records, must be one of
//        vocabularies.construct_relations exactly (case-sensitive), and must be equal. A pair that
//        mixes national_measure with retrospective_analogue or bespoke_cascade is refused.
//   R52  measure-year relation, declared and permitted rather than identity. Each record's
//        measure_year_first_specified must be an integer. A national_measure record's year must be
//        one of vocabularies.measure_year_first_specified's declared values. Unequal years are
//        admitted only when both records are national_measure, both years are declared national
//        measure years, and the pair itself declares measure_year_relation = "different_measure_year"
//        with an integer vintage_sensitivity_days >= 0. Every other unequal-year pair is refused.
// The existing R26 conditions (distinct county_fips; equal period, age_band, index_test,
// index_event_anchor, follow_up_window_days) are reimplemented here from the clause's own R26
// refusal text so the pair envelope can be exercised; that reimplementation is NOT the shipped
// base gate and a pair this file admits is not thereby conformant.
//
// AI review, authored by the DIS-RPLICE campaign loop (sprint S1716, ledger item BB05). Not
// qualified human scientific acceptance, not clinical acceptance, no patient benefit claimed or
// implied. No human has read this revision. It is a proposal: the loop may propose a diff and may
// not merge its own scientific acceptance.
//
// Determinism: dependency-free, offline, clock-free, randomness-free, no environment read, no
// filesystem write. Exactly one filesystem read: the clause file it is given. Every vocabulary
// constant is derived from that clause; the synthetic clause used by controls C14-C16 is built in
// memory and labelled synthetic at every print.
//
// Known residuals, NOT fixed here and not counted as passing: K1 the pair envelope is this file's
// own schema, not a clause-declared object, so an owner adopting it must declare it; K2 R51/R52 are
// proposed codes and the clause's current refusal table stops at R50; K3 no rule here bounds the
// vintage_sensitivity_days value against any measured shift.
"use strict";
const fs = require("fs");
const path = require("path");

const CLAUSE_PATH = process.argv[2] || path.join(__dirname, "cof-measure-clause.v0.13.json");
const OPT = { disableConstructParity: false, constructCompareByIndex: false, disableYearRelation: false,
  allowUnequalYearsForAnalogue: false, allowDeclaredWithoutSensitivity: false, caseInsensitiveConstruct: false };

class Refusal extends Error { constructor(code, message) { super(message); this.code = code; } }
const refuse = (code, message) => { throw new Refusal(code, message); };
const isInt = (v) => typeof v === "number" && Number.isInteger(v);
const isText = (v) => typeof v === "string" && v.trim().length > 0;

function compileClause(clause) {
  const v = clause.vocabularies || {};
  const constructs = v.construct_relations;
  if (!Array.isArray(constructs) || constructs.length === 0) refuse("R51", "clause declares no construct_relations vocabulary");
  const my = v.measure_year_first_specified;
  if (!my || typeof my !== "object") refuse("R52", "clause declares no measure_year_first_specified vocabulary");
  const declaredYears = [...new Set(Object.values(my).filter(isInt))].sort((a, b) => a - b);
  if (declaredYears.length === 0) refuse("R52", "clause declares no integer national measure year");
  const windows = ((v.period_admissible || {}).windows || []).map((w) => w.start + ".." + w.end);
  return { constructs, declaredYears, windows, clauseId: clause.clause_id, revision: clause.revision };
}

function checkPairBase(a, b, spec) {
  if (a.county_fips === b.county_fips) refuse("R26", "same county twice: " + a.county_fips);
  for (const f of ["age_band", "index_test", "index_event_anchor", "follow_up_window_days"]) {
    if (a[f] !== b[f]) refuse("R26", "pair differs on " + f + ": " + String(a[f]) + " vs " + String(b[f]));
  }
  const pa = a.period && a.period.start + ".." + a.period.end;
  const pb = b.period && b.period.start + ".." + b.period.end;
  if (pa !== pb) refuse("R26", "pair differs on period: " + pa + " vs " + pb);
  if (spec.windows.length > 0 && !spec.windows.includes(pa)) refuse("R23", "period not admissible: " + pa);
  return "ADMITTED";
}

function checkPairExtension(a, b, pair, spec) {
  const ca = a.construct_relation, cb = b.construct_relation;
  const normalise = (x) => (OPT.caseInsensitiveConstruct && typeof x === "string" ? x.toLowerCase() : x);
  if (!OPT.disableConstructParity) {
    for (const [rec, c] of [[a, ca], [b, cb]]) {
      if (!isText(c)) refuse("R51", "construct_relation absent on " + rec.county_fips);
      const declared = spec.constructs.map(normalise);
      if (!declared.includes(normalise(c))) refuse("R51", "construct_relation outside vocabulary: " + String(c));
    }
    if (OPT.constructCompareByIndex) {
      if (spec.constructs.indexOf(normalise(ca)) !== spec.constructs.indexOf(normalise(cb))) refuse("R51", "construct_relation differs: " + ca + " vs " + cb);
    } else if (normalise(ca) !== normalise(cb)) {
      refuse("R51", "construct_relation differs: " + ca + " vs " + cb);
    }
  }
  const ya = a.measure_year_first_specified, yb = b.measure_year_first_specified;
  if (!OPT.disableYearRelation) {
    if (!isInt(ya) || !isInt(yb)) refuse("R52", "measure_year_first_specified not an integer");
    for (const [c, y] of [[ca, ya], [cb, yb]]) {
      if (c === "national_measure" && !spec.declaredYears.includes(y)) refuse("R52", "national_measure year " + y + " not declared");
    }
    if (ya !== yb) {
      if (OPT.allowUnequalYearsForAnalogue && ca !== "national_measure") return "ADMITTED";
      if (ca !== "national_measure" || cb !== "national_measure") refuse("R52", "unequal measure years on a non-national pair: " + ya + " vs " + yb);
      if (!spec.declaredYears.includes(ya) || !spec.declaredYears.includes(yb)) refuse("R52", "unequal years are not both declared: " + ya + " vs " + yb);
      const rel = pair && pair.measure_year_relation;
      if (rel !== "different_measure_year") refuse("R52", "unequal national years without a declared relation");
      if (!OPT.allowDeclaredWithoutSensitivity && (!isInt(pair.vintage_sensitivity_days) || pair.vintage_sensitivity_days < 0)) {
        refuse("R52", "declared unequal years without vintage_sensitivity_days >= 0");
      }
    }
  }
  return "ADMITTED";
}

function checkPair(pair, spec) {
  const a = pair.records[0], b = pair.records[1];
  const base = (() => { try { return checkPairBase(a, b, spec); } catch (e) { if (e instanceof Refusal) return e.code; throw e; } })();
  // A pair the base refuses never reaches the extension: the extension adds limbs to an admissible
  // pair and does not re-adjudicate a base refusal. NOT_EVALUATED is printed, never ADMITTED.
  if (base !== "ADMITTED") return { base, ext: "NOT_EVALUATED" };
  const ext = (() => { try { return checkPairExtension(a, b, pair, spec); } catch (e) { if (e instanceof Refusal) return e.code; throw e; } })();
  return { base, ext };
}

function rec(over) {
  return Object.assign({
    county_fips: "28049", period: { start: "2019-01-01", end: "2023-12-31" }, age_band: "45-75",
    index_test: "fit", index_event_anchor: "result_date", follow_up_window_days: 180,
    construct_relation: "national_measure", measure_year_first_specified: 2027
  }, over);
}
function pairOf(aOver, bOver, env) {
  return Object.assign({ records: [rec(Object.assign({ county_fips: "28049" }, aOver)), rec(Object.assign({ county_fips: "48201" }, bOver))] }, env || {});
}

function syntheticClause(spec) {
  return Object.assign({}, spec, { declaredYears: [2027, 2028], synthetic: true });
}

function controls(spec) {
  const out = [];
  const add = (id, label, pair, expectBase, expectExt, useSpec) => {
    const s = useSpec || spec;
    const r = checkPair(pair, s);
    out.push({ id, label, base: r.base, ext: r.ext, expectBase, expectExt, ok: r.base === expectBase && r.ext === expectExt });
  };
  const syn = syntheticClause(spec);
  const nat = (y) => ({ construct_relation: "national_measure", measure_year_first_specified: y });
  const ana = (y) => ({ construct_relation: "retrospective_analogue", measure_year_first_specified: y });

  add("C01", "same county twice is refused at R26", pairOf({}, { county_fips: "28049" }), "R26", "NOT_EVALUATED");
  add("C02", "period difference is refused at R26", pairOf({}, { period: { start: "2017-01-01", end: "2021-12-31" } }), "R26", "NOT_EVALUATED");
  add("C03", "age_band difference is refused at R26", pairOf({}, { age_band: "50-75" }), "R26", "NOT_EVALUATED");
  add("C04", "index_test difference is refused at R26", pairOf({}, { index_test: "mt_sdna" }), "R26", "NOT_EVALUATED");
  add("C05", "anchor difference is refused at R26", pairOf({}, { index_event_anchor: "order_date" }), "R26", "NOT_EVALUATED");
  add("C06", "window difference is refused at R26", pairOf({}, { follow_up_window_days: 365 }), "R26", "NOT_EVALUATED");
  add("C07", "honest analogue pair on one year is admitted", pairOf(ana(2026), ana(2026)), "ADMITTED", "ADMITTED");
  add("C08", "DEFECT: mixed national/analogue pair on one year is admitted by base R26 and refused at R51", pairOf(nat(2027), ana(2026)), "ADMITTED", "R51");
  add("C09", "honest analogue pair on one year passes the extension", pairOf(ana(2026), ana(2026)), "ADMITTED", "ADMITTED");
  add("C10", "national pair on one declared year passes the extension", pairOf(nat(2027), nat(2027)), "ADMITTED", "ADMITTED");
  add("C11", "P2a: mixed construct pair is refused at R51", pairOf(nat(2027), ana(2027)), "ADMITTED", "R51");
  add("C12", "absent construct_relation is refused at R51", pairOf({ construct_relation: undefined }, nat(2027)), "ADMITTED", "R51");
  add("C13", "construct_relation outside the vocabulary is refused at R51", pairOf({ construct_relation: "bespoke_cascade_v2" }, nat(2027)), "ADMITTED", "R51");
  add("C14", "SYNTHETIC: unequal national years with a declared relation and sensitivity are admitted", pairOf(nat(2027), nat(2028), { measure_year_relation: "different_measure_year", vintage_sensitivity_days: 30 }), "ADMITTED", "ADMITTED", syn);
  add("C15", "SYNTHETIC: unequal national years without a declared relation are refused at R52", pairOf(nat(2027), nat(2028)), "ADMITTED", "R52", syn);
  add("C16", "SYNTHETIC: declared unequal years without vintage_sensitivity_days are refused at R52", pairOf(nat(2027), nat(2028), { measure_year_relation: "different_measure_year" }), "ADMITTED", "R52", syn);
  add("C17", "SYNTHETIC: declared unequal years with a negative sensitivity are refused at R52", pairOf(nat(2027), nat(2028), { measure_year_relation: "different_measure_year", vintage_sensitivity_days: -1 }), "ADMITTED", "R52", syn);
  add("C18", "unequal analogue years are refused at R52", pairOf(ana(2026), ana(2027)), "ADMITTED", "R52");
  add("C19", "unequal years across constructs are refused at R51 before R52 fires", pairOf(nat(2027), ana(2026)), "ADMITTED", "R51");
  add("C20", "national record on an undeclared year is refused at R52", pairOf(nat(2029), nat(2029)), "ADMITTED", "R52");
  add("C21", "the verdict is order-invariant", (() => { const p = pairOf(nat(2027), ana(2027)); return { records: [p.records[1], p.records[0]] }; })(), "ADMITTED", "R51");
  add("C22", "a same-construct same-year analogue pair is not over-refused by the extension", pairOf(ana(2026), ana(2026)), "ADMITTED", "ADMITTED");
  add("C23", "a case-variant construct value is outside the vocabulary and refused at R51", pairOf({ construct_relation: "National_Measure" }, nat(2027)), "ADMITTED", "R51");
  add("C24", "a non-integer measure year is refused at R52", pairOf({ measure_year_first_specified: 2027.5 }, nat(2027)), "ADMITTED", "R52");
  return out;
}

function reachSweep(spec) {
  const constructs = spec.constructs;
  const years = [2026, 2027];
  let baseAdmit = 0, extAdmit = 0, cells = 0;
  for (const ca of constructs) for (const cb of constructs) for (const ya of years) for (const yb of years) {
    cells += 1;
    const r = checkPair(pairOf({ construct_relation: ca, measure_year_first_specified: ya }, { construct_relation: cb, measure_year_first_specified: yb }), spec);
    if (r.base === "ADMITTED") baseAdmit += 1;
    if (r.base === "ADMITTED" && r.ext === "ADMITTED") extAdmit += 1;
  }
  return { cells, baseAdmit, extAdmit };
}

function mutants(spec) {
  const defs = [
    { id: "M1", opt: "disableConstructParity", control: "C11", wantExt: "R51" },
    { id: "M2", opt: "constructCompareByIndex", control: "C13", wantExt: "R51", nullMutant: true,
      why: "equivalent by construction: both operands are first validated against the vocabulary, so index comparison and value comparison are the same function on every admissible input; declared a null mutant and reported surviving, not counted as a failure" },
    { id: "M3", opt: "disableYearRelation", control: "C15", wantExt: "R52", useSpec: syntheticClause(spec) },
    { id: "M4", opt: "allowUnequalYearsForAnalogue", control: "C18", wantExt: "R52" },
    { id: "M5", opt: "allowDeclaredWithoutSensitivity", control: "C16", wantExt: "R52", useSpec: syntheticClause(spec) },
    { id: "M6", opt: "caseInsensitiveConstruct", control: "C23", wantExt: "R51" }
  ];
  const out = [];
  for (const d of defs) {
    for (const k of Object.keys(OPT)) OPT[k] = false;
    OPT[d.opt] = true;
    const s = d.useSpec || spec;
    const list = controls(s);
    const c = list.find((x) => x.id === d.control);
    out.push({ id: d.id, option: d.opt, control: d.control, observed: c.ext, expectedWithoutMutant: d.wantExt, nullMutant: !!d.nullMutant, refused: c.ext !== d.wantExt });
    for (const k of Object.keys(OPT)) OPT[k] = false;
  }
  return out;
}

function run() {
  const clause = JSON.parse(fs.readFileSync(CLAUSE_PATH, "utf8"));
  const spec = compileClause(clause);
  const out = [];
  const say = (s) => out.push(s);
  say("validate_cof_pair_construct_v014.cjs -- revision 0.14.0-pair-construct");
  say("AI review, unverified by human. Not scientific acceptance, not clinical acceptance, no patient benefit claimed or measured.");
  say("clause: " + spec.clauseId + " revision " + spec.revision + " | constructs " + spec.constructs.join(",") + " | declared national years " + spec.declaredYears.join(",") + " | admissible windows " + spec.windows.length);
  const list = controls(spec);
  for (const c of list) say((c.ok ? "PASS " : "FAIL ") + c.id + " base=" + c.base + " ext=" + c.ext + " | " + c.label);
  const sweep = reachSweep(spec);
  say("REACH cells=" + sweep.cells + " base_admitted=" + sweep.baseAdmit + " extension_admitted=" + sweep.extAdmit);
  const mut = mutants(spec);
  for (const m of mut) say((m.refused ? "MUTANT-REFUSED " : (m.nullMutant ? "NULL-MUTANT-SURVIVED-DECLARED " : "MUTANT-SURVIVED ")) + m.id + " " + m.option + " at " + m.control + " observed=" + m.observed + " expected=" + m.expectedWithoutMutant);
  const failures = list.filter((c) => !c.ok).length + mut.filter((m) => !m.refused && !m.nullMutant).length;
  say("CONTROLS " + list.length + " FAILURES " + failures + " NULL_MUTANTS_DECLARED " + mut.filter((m) => m.nullMutant).length);
  process.stdout.write(out.join("\n") + "\n");
  process.exit(failures === 0 ? 0 : 1);
}
run();
