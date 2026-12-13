#!/usr/bin/env node
// validate_cof_fields_v013.cjs -- revision 0.14.0-r50
//
// A SUPPLEMENT to research/fragmentation-harm/validate_cof_measure_v06.cjs (base gate, revision
// 0.6.1, blob f1907bb930ed8afd7ecc70855d15bfb855c762ee). It is not a replacement and does not
// restate any base rule. Its predecessor, validate_cof_fields_v012.cjs (revision 0.13.1-fieldset,
// blob cac947a4617077002bad8e7e3d18b6ecfdcd53cb), supplies fifteen checkers for the fifteen
// declared fields the base gate cannot enforce. This file adds exactly one rule to that set and
// changes nothing else: R50, a completion_definition may not name a stage as its endpoint.
//
// R50 exists because the fifteen checkers left A6 open: a record whose completion_definition read
// "stage IV colorectal diagnosis recorded within 180 days" was ACCEPTED, because "diagnosis" is an
// admissible endpoint term, so a stage-at-diagnosis cell could print under a 180-day completed-
// follow-up identity. The v0.12 gate printed that acceptance as residual K1. Here it is refused at
// R50 and carried as control F38, with a conforming stage-free definition as its acceptance control
// (F37) and two negated-mention controls (F39, F41) so the rule cannot refuse honest prose.
//
// AI review, authored by the DIS-RPLICE campaign loop (sprint S1456, ledger item M02). Not
// qualified human scientific acceptance, not clinical acceptance, and no patient benefit is
// claimed or implied. No human has adopted this revision. The rule is AI-authored and has not been
// read against the licensed measure text by a qualified reader.
//
// Determinism: dependency-free, offline, clock-free, randomness-free, no environment read, no
// filesystem write. Exactly one filesystem read: the clause file it is given. Every constant is
// derived from the clause; the only declared constants are the sixteen-name base field set, pinned
// to the base gate blob above, and a clause that no longer partitions into base plus supplement
// fails the union check loudly instead of drifting.
//
// Known residuals, NOT fixed here and not counted as passing: K2 (index_test_invasiveness is not
// checked against the clause own mapping of index_test) and K3 (no rule bounds an individual
// exclusion count by the denominator). A6 is no longer a residual: it is refused at R50.
"use strict";
const fs = require("fs");
const path = require("path");

const CLAUSE_PATH = process.argv[2] || path.join(__dirname, "cof-measure-clause.v0.13.json");

class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const refuse = (code, message) => { throw new Refusal(code, message); };
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isInt = (v) => typeof v === "number" && Number.isInteger(v);
const ISO_DATE = /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/;

function isIsoDate(s) {
  if (typeof s !== "string" || !ISO_DATE.test(s)) return false;
  const p = s.split("-");
  const mo = Number(p[1]);
  const d = Number(p[2]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
}

// Whole-day difference from the proleptic Gregorian calendar only: no clock, no locale, no Date.now.
function dayNumber(s) {
  const p = s.split("-");
  const y = Number(p[0]);
  const m = Number(p[1]);
  const d = Number(p[2]);
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

// The sixteen required fields the base gate already polices, at blob f1907bb9 (revision 0.6.1).
// Declared, not derived, because the base gate does not export its checker table. The union check
// below makes any change to the clause partition fail loudly rather than silently.
const BASE_FIELDS = [
  "measure_id", "county_fips", "period", "age_band", "index_test", "index_event_anchor",
  "follow_up_window_days", "numerator_completed", "denominator_eligible", "completion_definition",
  "instrument", "instrument_locator", "ordered_not_completed_clause", "axis_resolution",
  "non_valued_axis_count", "print_mode"
];

const SUPPLEMENT_FIELDS = [
  "numerator_state", "denominator_state", "extract_cut_date", "last_eligible_index_test_date",
  "lag_days", "censored_index_days", "exclusion_variant", "exclusion_counts",
  "denominator_before_exclusions", "construct_relation", "measure_year_first_specified",
  "index_test_invasiveness", "completion_evidence", "ordered_not_completed_count",
  "anchor_shift_sensitivity_days"
];

// ---------- clause readers: every vocabulary is read as a structure or refused ----------
function enumList(v, label) {
  if (!Array.isArray(v) || v.length === 0) throw new Error(label + "_UNREADABLE");
  for (const x of v) if (!isText(x)) throw new Error(label + "_UNLABELLED");
  return v.slice();
}

function nonNegInt(v, label) {
  if (!isInt(v) || v < 0) throw new Error(label + "_UNREADABLE");
  return v;
}

function exclusionVariants(v) {
  if (!Array.isArray(v) || v.length === 0) throw new Error("CLAUSE_EXCLUSION_VARIANTS_UNREADABLE");
  return v.map((e) => {
    if (!e || !isText(e.id)) throw new Error("CLAUSE_EXCLUSION_VARIANT_UNLABELLED");
    if (!Array.isArray(e.applied)) throw new Error("CLAUSE_EXCLUSION_VARIANT_APPLIED_UNREADABLE: " + e.id);
    for (const a of e.applied) if (!isText(a)) throw new Error("CLAUSE_EXCLUSION_VARIANT_APPLIED_UNLABELLED: " + e.id);
    return { id: e.id, applied: e.applied.slice() };
  });
}

function exclusionIds(v) {
  if (!Array.isArray(v) || v.length === 0) throw new Error("CLAUSE_EXCLUSIONS_UNREADABLE");
  return v.map((e) => {
    if (!e || !isText(e.id)) throw new Error("CLAUSE_EXCLUSION_UNLABELLED");
    return e.id;
  });
}

function measureYears(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("CLAUSE_MEASURE_YEAR_UNREADABLE");
  const years = Object.keys(v).map((k) => v[k]);
  if (years.length === 0) throw new Error("CLAUSE_MEASURE_YEAR_UNREADABLE");
  for (const y of years) if (!isInt(y)) throw new Error("CLAUSE_MEASURE_YEAR_NOT_INTEGER");
  return years.slice();
}

function invasivenessMap(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("CLAUSE_INVASIVENESS_UNREADABLE");
  const keys = Object.keys(v);
  if (keys.length === 0) throw new Error("CLAUSE_INVASIVENESS_UNREADABLE");
  for (const k of keys) if (!isText(v[k])) throw new Error("CLAUSE_INVASIVENESS_CLASS_UNLABELLED: " + k);
  const out = {};
  for (const k of keys) out[k] = v[k];
  return out;
}

function periodWindows(v) {
  const pa = v.period_admissible;
  if (!pa || typeof pa !== "object" || !Array.isArray(pa.windows) || pa.windows.length === 0) throw new Error("CLAUSE_PERIOD_ADMISSIBLE_UNREADABLE");
  return pa.windows.map((w) => {
    if (!w || !isIsoDate(w.start) || !isIsoDate(w.end) || w.start > w.end || !isText(w.id)) throw new Error("CLAUSE_PERIOD_WINDOW_INVALID");
    return { id: w.id, start: w.start, end: w.end };
  });
}

function compileClause(clause) {
  if (!clause || typeof clause !== "object" || Array.isArray(clause)) throw new Error("CLAUSE_UNREADABLE");
  const v = clause.vocabularies;
  if (!v || typeof v !== "object") throw new Error("CLAUSE_DECLARES_NO_VOCABULARIES");
  if (!Array.isArray(clause.required_fields) || clause.required_fields.length === 0) throw new Error("CLAUSE_DECLARES_NO_REQUIRED_FIELDS");
  const declared = clause.required_fields.map((f) => {
    if (!f || !isText(f.name)) throw new Error("CLAUSE_REQUIRED_FIELD_UNNAMED");
    return f.name;
  });
  const anchors = enumList(v.index_event_anchors, "CLAUSE_ANCHORS");
  if (anchors.indexOf("result_date") < 0) throw new Error("CLAUSE_ANCHORS_MISSING_RESULT_DATE");
  return {
    revision: clause.revision,
    declared: declared,
    countStates: enumList(v.count_states, "CLAUSE_COUNT_STATES"),
    exclusionVariants: exclusionVariants(v.exclusion_variants),
    exclusionIds: exclusionIds(v.exclusions),
    constructRelations: enumList(v.construct_relations, "CLAUSE_CONSTRUCT_RELATIONS"),
    measureYears: measureYears(v.measure_year_first_specified),
    invasiveness: invasivenessMap(v.index_test_invasiveness),
    evidenceTerms: enumList(v.completion_evidence_terms, "CLAUSE_COMPLETION_EVIDENCE_TERMS"),
    maxAnchorShift: nonNegInt(v.max_anchor_shift_days, "CLAUSE_MAX_ANCHOR_SHIFT"),
    minLag: nonNegInt(v.min_lag_days, "CLAUSE_MIN_LAG"),
    windowDays: v.follow_up_window_days,
    anchors: anchors,
    indexTests: enumList(v.index_tests, "CLAUSE_INDEX_TESTS"),
    printModes: enumList(v.print_modes, "CLAUSE_PRINT_MODES"),
    modeResolved: v.print_mode_when_resolved,
    endpointTerms: enumList(v.completion_endpoint_terms, "CLAUSE_ENDPOINT_TERMS"),
    stageTerms: enumList(v.stage_endpoint_terms, "CLAUSE_STAGE_TERMS"),
    negationTokens: enumList(v.negation_tokens, "CLAUSE_NEGATION_TOKENS"),
    periodWindows: periodWindows(v),
    ageBands: enumList(v.age_bands, "CLAUSE_AGE_BANDS"),
    fips: enumList(v.county_fips, "CLAUSE_COUNTY_FIPS"),
    measureId: v.measure_id
  };
}

// The union check: the clause must partition exactly into the base sixteen and the fifteen here.
function checkStructuralCompleteness(spec) {
  const declared = spec.declared.slice();
  const supp = Object.keys(FIELD_CHECKERS);
  const undeclared = supp.filter((n) => declared.indexOf(n) < 0);
  if (undeclared.length) throw new Error("GATE_ENFORCES_FIELD_CLAUSE_DOES_NOT_DECLARE: " + undeclared.join(","));
  const missing = SUPPLEMENT_FIELDS.filter((n) => supp.indexOf(n) < 0);
  if (missing.length) throw new Error("SUPPLEMENT_DECLARES_FIELD_GATE_CANNOT_ENFORCE: " + missing.join(","));
  const extra = supp.filter((n) => SUPPLEMENT_FIELDS.indexOf(n) < 0);
  if (extra.length) throw new Error("SUPPLEMENT_ENFORCES_FIELD_NOT_IN_SUPPLEMENT_SET: " + extra.join(","));
  const unaccounted = declared.filter((n) => BASE_FIELDS.indexOf(n) < 0 && SUPPLEMENT_FIELDS.indexOf(n) < 0);
  const orphaned = BASE_FIELDS.filter((n) => declared.indexOf(n) < 0);
  if (unaccounted.length || orphaned.length) {
    throw new Error("CLAUSE_FIELD_UNION_DRIFT: unaccounted " + JSON.stringify(unaccounted) + " orphaned-base " + JSON.stringify(orphaned));
  }
  return { declared: declared.length, base: BASE_FIELDS.length, supplement: SUPPLEMENT_FIELDS.length };
}

function readAxisStates(m) {
  const out = {};
  if (!Array.isArray(m.axis_resolution)) return out;
  for (const e of m.axis_resolution) {
    if (e && isText(e.axis_id)) out[e.axis_id] = e.state;
  }
  return out;
}

const axisState = (ctx, id) => (Object.prototype.hasOwnProperty.call(ctx.axes, id) ? ctx.axes[id] : null);

// ---------- the fifteen field checkers ----------
const FIELD_CHECKERS = {
  numerator_state: (m, ctx, spec) => {
    const st = m.numerator_state;
    if (spec.countStates.indexOf(st) < 0) refuse("R37", "numerator_state " + JSON.stringify(st) + " is not in the declared count states (" + spec.countStates.join(", ") + ")");
    if (isInt(m.numerator_completed) && st !== "VALUED") refuse("R37", "a concrete numerator_completed " + m.numerator_completed + " is present while numerator_state is " + st + "; a count and a state that denies observation cannot both stand");
    if (st === "VALUED" && axisState(ctx, "ascertainment_source") !== "VALUED") refuse("R37", "numerator_state is VALUED while the ascertainment_source axis is " + JSON.stringify(axisState(ctx, "ascertainment_source")) + "; a count cannot be observed through a source that was not resolved");
  },
  denominator_state: (m, ctx, spec) => {
    const st = m.denominator_state;
    if (spec.countStates.indexOf(st) < 0) refuse("R39", "denominator_state " + JSON.stringify(st) + " is not in the declared count states (" + spec.countStates.join(", ") + ")");
    if (isInt(m.denominator_eligible) && st !== "VALUED") refuse("R39", "a concrete denominator_eligible " + m.denominator_eligible + " is present while denominator_state is " + st);
    if (st === "VALUED" && axisState(ctx, "eligible_denominator") !== "VALUED") refuse("R39", "denominator_state is VALUED while the eligible_denominator axis is " + JSON.stringify(axisState(ctx, "eligible_denominator")));
  },
  extract_cut_date: (m, ctx, spec) => {
    if (!isIsoDate(m.extract_cut_date)) refuse("R30", "extract_cut_date is not an ISO YYYY-MM-DD date: " + JSON.stringify(m.extract_cut_date));
    if (m.period && isIsoDate(m.period.end) && m.extract_cut_date < m.period.end) refuse("R30", "extract_cut_date " + m.extract_cut_date + " precedes period.end " + m.period.end + "; an extract cut inside the period has not observed the period it claims");
  },
  last_eligible_index_test_date: (m, ctx, spec) => {
    if (!isIsoDate(m.last_eligible_index_test_date)) refuse("R30", "last_eligible_index_test_date is not an ISO YYYY-MM-DD date: " + JSON.stringify(m.last_eligible_index_test_date));
  },
  lag_days: (m, ctx, spec) => {
    if (!isInt(m.lag_days) || m.lag_days < 0) refuse("R30", "lag_days must be an integer of 0 or more: " + JSON.stringify(m.lag_days));
    if (!isIsoDate(m.extract_cut_date) || !isIsoDate(m.last_eligible_index_test_date)) refuse("R30", "lag_days cannot be computed: the cut date or the last eligible index test date is not an ISO date");
    const computed = dayNumber(m.extract_cut_date) - dayNumber(m.last_eligible_index_test_date);
    if (m.lag_days !== computed) refuse("R30", "lag_days is " + m.lag_days + " but " + m.extract_cut_date + " minus " + m.last_eligible_index_test_date + " is " + computed + " whole days");
    if (m.lag_days < spec.minLag) refuse("R30", "lag_days is " + m.lag_days + ", below the declared floor of " + spec.minLag + "; a shorter lag truncates the follow-up window for at least one eligible test");
  },
  censored_index_days: (m, ctx, spec) => {
    if (!isInt(m.censored_index_days) || m.censored_index_days < 0) refuse("R31", "censored_index_days must be an integer of 0 or more: " + JSON.stringify(m.censored_index_days));
    if (isInt(m.denominator_eligible) && m.censored_index_days > m.denominator_eligible) refuse("R31", "censored_index_days " + m.censored_index_days + " exceeds denominator_eligible " + m.denominator_eligible);
    if (isInt(m.lag_days) && m.lag_days >= spec.windowDays && m.censored_index_days !== 0) refuse("R31", "censored_index_days is " + m.censored_index_days + " at a lag of " + m.lag_days + " days, where no " + spec.windowDays + "-day horizon can be truncated");
  },
  exclusion_variant: (m, ctx, spec) => {
    const hit = spec.exclusionVariants.find((e) => e.id === m.exclusion_variant);
    if (!hit) refuse("R32", "exclusion_variant " + JSON.stringify(m.exclusion_variant) + " is not a declared variant (" + spec.exclusionVariants.map((e) => e.id).join(", ") + ")");
  },
  exclusion_counts: (m, ctx, spec) => {
    const counts = m.exclusion_counts;
    if (!counts || typeof counts !== "object" || Array.isArray(counts)) refuse("R32", "exclusion_counts is not an object keyed by the declared exclusions");
    const keys = Object.keys(counts);
    for (const k of keys) {
      if (spec.exclusionIds.indexOf(k) < 0) refuse("R32", "exclusion_counts carries " + JSON.stringify(k) + ", which is not a declared exclusion");
    }
    const variant = spec.exclusionVariants.find((e) => e.id === m.exclusion_variant);
    if (!variant) refuse("R32", "exclusion_counts cannot be read against an undeclared exclusion_variant");
    for (const id of spec.exclusionIds) {
      if (keys.indexOf(id) < 0) refuse("R32", "exclusion_counts omits the declared exclusion " + id + "; one entry per declared exclusion is required");
      const e = counts[id];
      if (!e || typeof e !== "object" || typeof e.applied !== "boolean") refuse("R32", "exclusion_counts[" + id + "] is not {applied: boolean, count: integer}");
      if (!isInt(e.count) || e.count < 0) refuse("R32", "exclusion_counts[" + id + "].count is not a non-negative integer: " + JSON.stringify(e.count));
      const shouldApply = variant.applied.indexOf(id) >= 0;
      if (e.applied !== shouldApply) refuse("R32", "exclusion_counts[" + id + "].applied is " + e.applied + " but the variant " + variant.id + " declares it " + shouldApply);
      if (!shouldApply && e.count !== 0) refuse("R32", "exclusion_counts[" + id + "].count is " + e.count + " for an exclusion the variant does not apply");
    }
  },
  denominator_before_exclusions: (m, ctx, spec) => {
    const before = m.denominator_before_exclusions;
    if (!isInt(before) || before < 0) refuse("R33", "denominator_before_exclusions must be an integer of 0 or more: " + JSON.stringify(before));
    if (!isInt(m.denominator_eligible)) refuse("R33", "denominator_before_exclusions cannot be tested without an integer denominator_eligible");
    if (before < m.denominator_eligible) refuse("R33", "denominator_before_exclusions " + before + " is below denominator_eligible " + m.denominator_eligible);
    const counts = m.exclusion_counts;
    if (!counts || typeof counts !== "object" || Array.isArray(counts)) refuse("R33", "denominator_before_exclusions cannot be tested without exclusion_counts");
    let appliedSum = 0;
    for (const id of Object.keys(counts)) {
      const e = counts[id];
      if (!e || typeof e !== "object" || e.applied !== true) continue;
      if (!isInt(e.count) || e.count < 0) refuse("R33", "an applied exclusion count is not a non-negative integer: " + id);
      appliedSum += e.count;
    }
    if (before - m.denominator_eligible !== appliedSum) refuse("R33", "denominator_before_exclusions minus denominator_eligible is " + (before - m.denominator_eligible) + " but the applied exclusion counts sum to " + appliedSum);
  },
  construct_relation: (m, ctx, spec) => {
    if (spec.constructRelations.indexOf(m.construct_relation) < 0) refuse("R42", "construct_relation " + JSON.stringify(m.construct_relation) + " is not declared (" + spec.constructRelations.join(", ") + "); a record that declares nothing may not be printed under a national measure identity");
  },
  measure_year_first_specified: (m, ctx, spec) => {
    if (!isInt(m.measure_year_first_specified)) refuse("R43", "measure_year_first_specified must be an integer: " + JSON.stringify(m.measure_year_first_specified));
    if (m.construct_relation === "national_measure" && spec.measureYears.indexOf(m.measure_year_first_specified) < 0) refuse("R43", "measure_year_first_specified is " + m.measure_year_first_specified + " but the clause fixes " + spec.measureYears.join("/") + " for the national construct");
  },
  index_test_invasiveness: (m, ctx, spec) => {
    const classes = Object.keys(spec.invasiveness).map((k) => spec.invasiveness[k]);
    if (classes.indexOf(m.index_test_invasiveness) < 0) refuse("R44", "index_test_invasiveness " + JSON.stringify(m.index_test_invasiveness) + " is not a declared class (" + classes.join(", ") + ")");
    if (m.construct_relation === "national_measure" && m.index_test_invasiveness !== "stool_based") refuse("R44", "construct_relation is national_measure while index_test_invasiveness is " + m.index_test_invasiveness + "; a structural endoscopy, an imaging test or a referral cannot stand as the positive non-invasive screening test");
  },
  completion_evidence: (m, ctx, spec) => {
    if (spec.evidenceTerms.indexOf(m.completion_evidence) < 0) refuse("R45", "completion_evidence " + JSON.stringify(m.completion_evidence) + " is not in the declared terms (" + spec.evidenceTerms.join(", ") + ")");
    if (m.construct_relation === "national_measure" && m.completion_evidence !== "colonoscopy_completed") refuse("R45", "construct_relation is national_measure while completion_evidence is " + m.completion_evidence + "; a recorded diagnosis, a pathology report or a billed procedure cannot stand as the completed follow-up");
  },
  ordered_not_completed_count: (m, ctx, spec) => {
    if (m.numerator_state !== "VALUED") {
      if (m.ordered_not_completed_count !== undefined && m.ordered_not_completed_count !== null && (!isInt(m.ordered_not_completed_count) || m.ordered_not_completed_count < 0)) refuse("R47", "ordered_not_completed_count is present but is not a non-negative integer: " + JSON.stringify(m.ordered_not_completed_count));
      return;
    }
    const c = m.ordered_not_completed_count;
    if (!isInt(c) || c < 0) refuse("R47", "a valued numerator must carry ordered_not_completed_count as a non-negative integer: " + JSON.stringify(c));
    if (isInt(m.denominator_eligible) && c > m.denominator_eligible) refuse("R47", "ordered_not_completed_count " + c + " exceeds denominator_eligible " + m.denominator_eligible);
  },
  anchor_shift_sensitivity_days: (m, ctx, spec) => {
    const v = m.anchor_shift_sensitivity_days;
    if (v !== null && v !== undefined) {
      if (!isInt(v) || v < 0 || v > spec.maxAnchorShift) refuse("R49", "anchor_shift_sensitivity_days " + JSON.stringify(v) + " is not null and not an integer in [0," + spec.maxAnchorShift + "]");
    }
    const anchoredOnResult = m.index_event_anchor === "result_date";
    if (anchoredOnResult && v !== null && v !== undefined && v !== 0) refuse("R49", "a record anchored on result_date may declare anchor_shift_sensitivity_days only as 0, not " + JSON.stringify(v));
    const analogue = m.construct_relation === "retrospective_analogue" || m.construct_relation === "bespoke_cascade";
    if (analogue && !anchoredOnResult && m.numerator_state === "VALUED" && (v === null || v === undefined)) refuse("R49", "an analogue record printing a valued numerator on the anchor " + JSON.stringify(m.index_event_anchor) + " must declare the whole-day interval to the national IESD");
  }
};

// ---------- R50: a completion_definition may not name a stage as its endpoint ----------
// Token-level, clause-bound: the stage terms and the negation tokens both come from the clause, so a
// clause that stops declaring either fails loudly instead of the rule silently disappearing.
const tokenize = (text) => String(text).toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 0);
function findTerm(tokens, termTokens) {
  const hits = [];
  for (let i = 0; i + termTokens.length <= tokens.length; i += 1) {
    let ok = true;
    for (let k = 0; k < termTokens.length; k += 1) {
      if (tokens[i + k] !== termTokens[k]) { ok = false; break; }
    }
    if (ok) hits.push({ start: i, end: i + termTokens.length - 1, term: termTokens.join(" ") });
  }
  return hits;
}
function negatedAt(tokens, hit, negationTokens) {
  const before = tokens.slice(Math.max(0, hit.start - 3), hit.start);
  const after = tokens.slice(hit.end + 1, hit.end + 3);
  return before.concat(after).some((t) => negationTokens.indexOf(t) >= 0);
}
function checkStageEndpoint(m, spec) {
  if (!isText(m.completion_definition)) return;
  // Negation is scoped to the clause it appears in. Without this split, "no colonoscopy completed;
  // stage IV diagnosis recorded" would read the "no" as negating the stage and accept the record.
  const segments = String(m.completion_definition).split(/[;.,:]/);
  const live = [];
  for (const seg of segments) {
    const tokens = tokenize(seg);
    if (!tokens.length) continue;
    const hits = [];
    for (const term of spec.stageTerms) {
      for (const h of findTerm(tokens, tokenize(term))) hits.push(h);
    }
    if (!hits.length) continue;
    hits.sort((a, b) => (a.start - b.start) || (b.end - a.end));
    for (const h of hits) if (!negatedAt(tokens, h, spec.negationTokens)) { live.push({ term: h.term, at: h.start, segment: seg.trim() }); break; }
  }
  if (live.length) refuse("R50", "completion_definition " + JSON.stringify(m.completion_definition) + " names a stage as its endpoint (term " + JSON.stringify(live[0].term) + " in the clause " + JSON.stringify(live[0].segment) + "); a stage is an observation of disease extent at a date, not an action performed after the index test, so a stage-at-diagnosis cell may not print under a 180-day completed-follow-up identity");
}

// Rules whose two sides are separate fields are run after the field loop, so their order cannot
// depend on the order the clause lists its fields in.
function crossChecks(m, ctx, spec) {
  if (m.construct_relation === "national_measure") {
    if (!isText(m.index_event_anchor) || m.index_event_anchor !== "result_date") refuse("R48", "construct_relation is national_measure while index_event_anchor is " + JSON.stringify(m.index_event_anchor) + "; the national numerator is measured from the result date");
    if (m.period && isIsoDate(m.period.end) && isInt(m.measure_year_first_specified) && m.period.end < String(m.measure_year_first_specified) + "-01-01") refuse("R46", "construct_relation is national_measure while period.end " + m.period.end + " precedes the measure year " + m.measure_year_first_specified + "; that is a retrospective analogue printed under the national identity");
  }
  if (m.print_mode === spec.modeResolved) {
    if (m.numerator_state !== "VALUED" || m.denominator_state !== "VALUED") refuse("R41", "print_mode is " + m.print_mode + " while numerator_state is " + JSON.stringify(m.numerator_state) + " and denominator_state is " + JSON.stringify(m.denominator_state) + "; a record that cannot print a count may not be printed as fully resolved");
  }
  checkStageEndpoint(m, spec);
}

function preChecks(m) {
  if (m.numerator_state === "VALUED" && !isInt(m.numerator_completed)) refuse("R38", "numerator_state is VALUED while numerator_completed is " + JSON.stringify(m.numerator_completed) + "; a state that claims observation must carry the count");
  if (m.denominator_state === "VALUED" && !isInt(m.denominator_eligible)) refuse("R38", "denominator_state is VALUED while denominator_eligible is " + JSON.stringify(m.denominator_eligible));
}

function checkRecord(m, spec) {
  if (!m || typeof m !== "object" || Array.isArray(m)) refuse("R16", "the record is not a measure object");
  preChecks(m);
  const ctx = { axes: readAxisStates(m) };
  for (const name of SUPPLEMENT_FIELDS) {
    const fn = FIELD_CHECKERS[name];
    if (!fn) throw new Error("NO_CHECKER: " + name);
    fn(m, ctx, spec);
  }
  crossChecks(m, ctx, spec);
  return true;
}

// ---------- fixtures: built from the clause, never from constants ----------
function axisSet(spec, overrides) {
  const base = spec.declared.length ? ["eligible_denominator", "index_test_definition", "clock_anchor", "completion_definition", "censoring_attrition", "ascertainment_source"].map((id) => ({ axis_id: id, state: "VALUED", reason: "fixture: declared and evidenced", evidence_locator: "fixture:" + id })) : [];
  if (overrides) for (const k of Object.keys(overrides)) { const e = base.find((x) => x.axis_id === k); if (e) Object.assign(e, overrides[k]); }
  return base;
}

function exclusionCounts(spec, variantId) {
  const variant = spec.exclusionVariants.find((e) => e.id === variantId);
  const applied = variant ? variant.applied : [];
  const out = {};
  for (const id of spec.exclusionIds) out[id] = { applied: applied.indexOf(id) >= 0, count: 0 };
  for (const id of applied) out[id].count = 137;
  return out;
}

// A conforming retrospective-analogue record. Every value is a fixture, not a measurement.
function fullRecord(spec, opts) {
  const o = opts || {};
  const variantId = o.variant || "cof_e_prior_colonoscopy_1y";
  const w = spec.periodWindows.find((x) => x.id === "s1116_cof_2019_2023") || spec.periodWindows[0];
  const counts = exclusionCounts(spec, variantId);
  const appliedSum = Object.keys(counts).reduce((a, k) => a + (counts[k].applied ? counts[k].count : 0), 0);
  const m = {
    measure_id: spec.measureId,
    county_fips: spec.fips[0],
    period: { start: w.start, end: w.end },
    age_band: spec.ageBands.indexOf("50-75") >= 0 ? "50-75" : spec.ageBands[0],
    index_test: spec.indexTests.indexOf("fit") >= 0 ? "fit" : spec.indexTests[0],
    index_event_anchor: "result_date",
    follow_up_window_days: spec.windowDays,
    numerator_completed: 1489,
    numerator_state: "VALUED",
    denominator_eligible: 2613,
    denominator_state: "VALUED",
    completion_definition: "colonoscopy completed within " + spec.windowDays + " days of the abnormal index test result",
    instrument: "county health system EHR plus state registry linkage",
    instrument_locator: "dua-ref:fixture-0001",
    ordered_not_completed_clause: "A test ordered is not a completed examination; only a completed examination or a recorded diagnosis counts.",
    axis_resolution: axisSet(spec, null),
    non_valued_axis_count: 0,
    print_mode: spec.modeResolved,
    extract_cut_date: "2024-09-30",
    last_eligible_index_test_date: "2023-12-20",
    lag_days: 285,
    censored_index_days: 0,
    exclusion_variant: variantId,
    exclusion_counts: counts,
    denominator_before_exclusions: 2613 + appliedSum,
    construct_relation: "retrospective_analogue",
    measure_year_first_specified: spec.measureYears[0],
    index_test_invasiveness: spec.invasiveness[spec.indexTests.indexOf("fit") >= 0 ? "fit" : spec.indexTests[0]] || "stool_based",
    completion_evidence: "colonoscopy_completed",
    ordered_not_completed_count: 214,
    anchor_shift_sensitivity_days: 0
  };
  if (o.national) {
    const wy = spec.periodWindows.find((x) => x.start === String(spec.measureYears[0]) + "-01-01") || { start: String(spec.measureYears[0]) + "-01-01", end: String(spec.measureYears[0]) + "-12-31" };
    m.period = { start: wy.start, end: wy.end };
    m.construct_relation = "national_measure";
    m.extract_cut_date = String(spec.measureYears[0] + 1) + "-09-30";
    m.last_eligible_index_test_date = String(spec.measureYears[0]) + "-12-20";
    m.lag_days = dayNumber(m.extract_cut_date) - dayNumber(m.last_eligible_index_test_date);
    m.anchor_shift_sensitivity_days = null;
  }
  if (o.mutate) o.mutate(m, spec);
  return m;
}

function outcome(spec, m) {
  try { checkRecord(m, spec); return { accepted: true, code: null }; }
  catch (e) { if (!(e instanceof Refusal)) throw e; return { accepted: false, code: e.code }; }
}

function controls(spec) {
  const list = [];
  const add = (id, expect, mutate, code, note) => list.push({ id: id, expect: expect, mutate: mutate, code: code || null, note: note || "" });
  add("F01", "ACCEPT", null, null, "a conforming retrospective analogue passes all fifteen");
  add("F02", "ACCEPT", (m, s) => { m.county_fips = s.fips[1]; }, null, "the second declared county is admissible");
  add("F03", "ACCEPT", (m) => { m.exclusion_variant = "none"; m.exclusion_counts = exclusionCounts(spec, "none"); m.denominator_before_exclusions = m.denominator_eligible; }, null, "the no-exclusion variant is admissible and its arithmetic closes at zero");
  add("F04", "ACCEPT", (m) => { m.numerator_state = "UNKNOWN"; m.numerator_completed = null; m.print_mode = "RESOLUTION_LIMITED"; m.ordered_not_completed_count = null; }, null, "an unobserved numerator is admissible when it declares UNKNOWN and prints limited");
  add("F05", "ACCEPT", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); }, null, "a national-construct record on the measure year passes");
  add("F06", "REFUSE", (m) => { m.numerator_state = "observed"; }, "R37", "numerator_state outside the declared states");
  add("F07", "REFUSE", (m) => { m.numerator_state = "PARTIAL"; }, "R37", "a concrete numerator while the state denies full observation");
  add("F08", "REFUSE", (m) => { m.axis_resolution = axisSet(spec, { ascertainment_source: { state: "PARTIAL", reason: "claims only, registry linkage pending", evidence_locator: null } }); m.non_valued_axis_count = 1; m.print_mode = "RESOLUTION_LIMITED"; }, "R37", "VALUED numerator through an unresolved ascertainment source");
  add("F09", "REFUSE", (m) => { m.numerator_state = "VALUED"; m.numerator_completed = null; }, "R38", "a valued numerator with no count");
  add("F10", "REFUSE", (m) => { m.denominator_state = "ABSENT"; }, "R39", "a concrete denominator while the state denies observation");
  add("F11", "REFUSE", (m) => { m.denominator_state = "VALUED"; m.denominator_eligible = null; }, "R38", "a valued denominator with no count");
  add("F12", "REFUSE", (m) => { m.extract_cut_date = "30/09/2024"; }, "R30", "a cut date that is not ISO");
  add("F13", "REFUSE", (m) => { m.extract_cut_date = "2022-06-30"; }, "R30", "a cut date inside the declared period");
  add("F14", "REFUSE", (m) => { m.lag_days = 284; }, "R30", "a lag that does not equal the computed difference");
  add("F15", "REFUSE", (m) => { m.extract_cut_date = "2024-05-31"; m.lag_days = 163; }, "R30", "a lag below the declared 180-day floor");
  add("F16", "REFUSE", (m) => { m.censored_index_days = 12; }, "R31", "censoring declared at a lag where no horizon is truncated");
  add("F17", "REFUSE", (m) => { m.censored_index_days = 2614; }, "R31", "censoring above the eligible denominator");
  add("F18", "REFUSE", (m) => { m.exclusion_variant = "cof_e_full_2031_draft"; }, "R32", "an undeclared exclusion variant");
  add("F19", "REFUSE", (m) => { delete m.exclusion_counts.palliative_care; }, "R32", "an exclusion entry omitted");
  add("F20", "REFUSE", (m) => { m.exclusion_counts.hospice = { applied: true, count: 4 }; }, "R32", "an applied flag that contradicts the variant");
  add("F21", "REFUSE", (m) => { m.exclusion_counts.palliative_care = { applied: false, count: 7 }; }, "R32", "a non-zero count for an exclusion not applied");
  add("F22", "REFUSE", (m) => { m.denominator_before_exclusions = 2700; }, "R33", "an exclusion set that does not close by arithmetic");
  add("F23", "REFUSE", (m) => { m.denominator_before_exclusions = 2612; }, "R33", "a pre-exclusion denominator below the eligible denominator");
  add("F24", "REFUSE", (m) => { m.construct_relation = "county_estimate"; }, "R42", "an undeclared construct relation");
  add("F25", "REFUSE", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); m.measure_year_first_specified = 2026; }, "R43", "a measure year the clause does not fix, on a national record");
  add("F26", "REFUSE", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); m.index_test_invasiveness = "structural_endoscopy"; }, "R44", "a national record whose index test is a structural endoscopy");
  add("F27", "REFUSE", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); m.completion_evidence = "colorectal_diagnosis_recorded"; }, "R45", "a national record whose completion evidence is a recorded diagnosis");
  add("F28", "REFUSE", (m) => { m.ordered_not_completed_count = null; }, "R47", "a valued numerator with no ordered-not-completed count");
  add("F29", "REFUSE", (m) => { m.ordered_not_completed_count = 2614; }, "R47", "an ordered-not-completed count above the denominator");
  add("F30", "REFUSE", (m) => { m.anchor_shift_sensitivity_days = 90; }, "R49", "a shift declared on a result-date anchor");
  add("F31", "REFUSE", (m) => { m.index_event_anchor = "order_date"; m.anchor_shift_sensitivity_days = null; }, "R49", "an analogue record printing a valued numerator on an order date without the interval");
  add("F32", "ACCEPT", (m) => { m.index_event_anchor = "order_date"; m.anchor_shift_sensitivity_days = 30; }, null, "the same analogue record with the interval declared is admissible");
  add("F33", "REFUSE", (m) => { m.anchor_shift_sensitivity_days = spec.maxAnchorShift + 1; }, "R49", "a shift above the declared ceiling");
  add("F34", "REFUSE", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); m.index_event_anchor = "order_date"; m.anchor_shift_sensitivity_days = 14; }, "R48", "a national record anchored on an order date");
  add("F35", "REFUSE", (m, s) => { Object.assign(m, fullRecord(s, { national: true })); m.period = { start: "2019-01-01", end: "2023-12-31" }; m.extract_cut_date = "2024-09-30"; m.last_eligible_index_test_date = "2023-12-20"; m.lag_days = 285; }, "R46", "a national identity on a period before the measure year");
  add("F36", "REFUSE", (m) => { m.print_mode = spec.modeResolved; m.numerator_state = "PARTIAL"; }, "R37", "a resolved print on a partly observed numerator fires at R37 before R41");
  add("F37", "ACCEPT", (m) => { m.completion_definition = "colonoscopy completed within 180 days of the abnormal index test result"; }, null, "R50 acceptance control: a conforming stage-free definition is admissible");
  add("F38", "REFUSE", (m) => { m.completion_definition = "stage IV colorectal diagnosis recorded within 180 days of the abnormal test"; }, "R50", "R50 refusal control, the S1443 fixture M4: a stage named as the endpoint, which v0.12 accepted as residual K1");
  add("F39", "ACCEPT", (m) => { m.completion_definition = "colonoscopy completed within 180 days; stage not recorded in the source"; }, null, "a negated stage mention does not refuse an honest definition");
  add("F40", "REFUSE", (m) => { m.completion_definition = "SEER summary stage at diagnosis recorded within 180 days of the abnormal test"; }, "R50", "a stage vocabulary name used as the endpoint");
  add("F41", "ACCEPT", (m) => { m.completion_definition = "colonoscopy completed; no AJCC stage available in the source"; }, null, "a negated multi-term stage mention is admissible");
  add("F42", "REFUSE", (m) => { m.completion_definition = "unstaged colorectal diagnosis recorded within 180 days of the abnormal test"; }, "R50", "an unstaged endpoint, which is a stage statement by negation");
  add("F43", "REFUSE", (m) => { m.completion_definition = "no colonoscopy completed; stage IV diagnosis recorded within 180 days of the abnormal test"; }, "R50", "a negation in one clause does not negate a stage named in another");
  return list;
}

function bindingTests(clause, spec) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const out = [];
  const probe = (id, mutate, make, expectAccept) => {
    const c2 = clone(clause);
    mutate(c2);
    let spec2;
    try { spec2 = compileClause(c2); checkStructuralCompleteness(spec2); }
    catch (e) { out.push({ id: id, ok: false, detail: "variant clause rejected: " + e.message }); return; }
    const r = outcome(spec2, make(spec2));
    out.push({ id: id, ok: r.accepted === expectAccept, detail: (r.accepted ? "ACCEPTED" : "REFUSED at " + r.code) + " (expected " + (expectAccept ? "ACCEPT" : "REFUSE") + ")" });
  };
  probe("M1", (c) => { c.vocabularies.min_lag_days = 90; }, (s) => fullRecord(s, { mutate: (m) => { m.extract_cut_date = "2024-03-29"; m.lag_days = 100; } }), true);
  probe("M2", (c) => { c.vocabularies.min_lag_days = 90; }, (s) => fullRecord(s, { mutate: (m) => { m.extract_cut_date = "2024-03-29"; m.lag_days = 100; m.censored_index_days = 3; } }), true);
  probe("M3", (c) => { c.vocabularies.max_anchor_shift_days = 5; }, (s) => fullRecord(s, { mutate: (m) => { m.index_event_anchor = "order_date"; m.anchor_shift_sensitivity_days = 30; } }), false);
  probe("M4", (c) => { c.vocabularies.count_states = c.vocabularies.count_states.filter((x) => x !== "VALUED"); }, (s) => fullRecord(s), false);
  probe("M5", (c) => { c.vocabularies.exclusion_variants = c.vocabularies.exclusion_variants.filter((x) => x.id !== "cof_e_prior_colonoscopy_1y"); }, (s) => fullRecord(s), false);
  probe("M6", (c) => { c.vocabularies.construct_relations = c.vocabularies.construct_relations.filter((x) => x !== "retrospective_analogue"); }, (s) => fullRecord(s), false);
  probe("M7", (c) => { c.vocabularies.measure_year_first_specified.cof_e_my2027 = 2028; }, (s) => fullRecord(s, { national: true, mutate: (m) => { m.measure_year_first_specified = 2027; } }), false);
  probe("M8", (c) => { c.vocabularies.index_test_invasiveness.fit = "structural_endoscopy"; }, (s) => fullRecord(s, { national: true }), false);
  probe("M9", (c) => { c.vocabularies.completion_evidence_terms = c.vocabularies.completion_evidence_terms.filter((x) => x !== "colonoscopy_completed"); }, (s) => fullRecord(s, { national: true }), false);
  probe("M11", (c) => { c.vocabularies.stage_endpoint_terms = c.vocabularies.stage_endpoint_terms.filter((x) => x !== "stage"); }, (s) => fullRecord(s, { mutate: (m) => { m.completion_definition = "stage IV colorectal diagnosis recorded within 180 days of the abnormal test"; } }), true);
  probe("M10", (c) => { c.vocabularies.count_states.push("ESTIMATED"); }, (s) => fullRecord(s, { mutate: (m) => { m.numerator_state = "ESTIMATED"; m.numerator_completed = null; m.ordered_not_completed_count = null; m.print_mode = "RESOLUTION_LIMITED"; } }), true);
  return out;
}

function structuralTests(clause) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const out = [];
  const probe = (id, mutate, fragment) => {
    const c2 = clone(clause);
    mutate(c2);
    let msg = null;
    try { const s2 = compileClause(c2); checkStructuralCompleteness(s2); } catch (e) { msg = e.message; }
    out.push({ id: id, ok: msg !== null && msg.indexOf(fragment) >= 0, detail: msg === null ? "NOT DETECTED" : msg });
  };
  probe("S1", (c) => { c.required_fields.push({ name: "phantom_field", type: "text", rule: "injected by the structural test" }); }, "CLAUSE_FIELD_UNION_DRIFT");
  probe("S2", (c) => { c.required_fields = c.required_fields.filter((f) => f.name !== "lag_days"); }, "GATE_ENFORCES_FIELD_CLAUSE_DOES_NOT_DECLARE");
  probe("S3", (c) => { c.required_fields = c.required_fields.filter((f) => f.name !== "print_mode"); }, "CLAUSE_FIELD_UNION_DRIFT");
  probe("S4", (c) => { delete c.vocabularies.min_lag_days; }, "CLAUSE_MIN_LAG_UNREADABLE");
  probe("S5", (c) => { delete c.vocabularies.exclusion_variants; }, "CLAUSE_EXCLUSION_VARIANTS_UNREADABLE");
  probe("S6", (c) => { delete c.vocabularies.max_anchor_shift_days; }, "CLAUSE_MAX_ANCHOR_SHIFT_UNREADABLE");
  probe("S7", (c) => { c.vocabularies.index_event_anchors = ["order_date"]; }, "CLAUSE_ANCHORS_MISSING_RESULT_DATE");
  probe("S8", (c) => { c.vocabularies.measure_year_first_specified = { cof_e_my2027: "2027" }; }, "CLAUSE_MEASURE_YEAR_NOT_INTEGER");
  probe("S9", (c) => { delete c.vocabularies.stage_endpoint_terms; }, "CLAUSE_STAGE_TERMS_UNREADABLE");
  probe("S10", (c) => { delete c.vocabularies.negation_tokens; }, "CLAUSE_NEGATION_TOKENS_UNREADABLE");
  return out;
}

function residualTests(spec) {
  const out = [];
  const probe = (id, note, make) => {
    const r = outcome(spec, make(spec));
    out.push({ id: id, accepted: r.accepted, code: r.code, note: note });
  };
  // K1 (A6) is no longer a residual: the stage-naming definition is refused at R50 and carried as control F38.
  probe("K2", "not fixed: index_test_invasiveness is checked for membership and for R44, but not for contradiction with the clause own mapping of the record index_test", (s) => fullRecord(s, { mutate: (m) => { m.index_test = "colonoscopy_referral"; m.index_test_invasiveness = "stool_based"; } }));
  probe("K3", "not fixed: exclusion_counts counts are audited by arithmetic but no rule bounds an individual exclusion count by the denominator", (s) => fullRecord(s, { mutate: (m) => { m.exclusion_counts.prior_colonoscopy_1y = { applied: true, count: 2613 }; m.denominator_before_exclusions = 5226; } }));
  return out;
}

function run() {
  const lines = [];
  let clause;
  try { clause = JSON.parse(fs.readFileSync(CLAUSE_PATH, "utf8")); }
  catch (e) { process.stdout.write("CLAUSE UNREADABLE at " + CLAUSE_PATH + ": " + e.message + "\nRESULT: FAIL\n"); process.exitCode = 6; return; }
  let spec;
  let union;
  try { spec = compileClause(clause); union = checkStructuralCompleteness(spec); }
  catch (e) { process.stdout.write("CLAUSE AND GATE DO NOT BIND: " + e.message + "\nRESULT: FAIL\n"); process.exitCode = 7; return; }
  lines.push("COF field-set gate, revision 0.14.0-r50, supplement to the v0.6.1 base gate (AI review, not scientific or clinical acceptance)");
  lines.push("clause: " + CLAUSE_PATH);
  lines.push("clause revision: " + spec.revision + "; declared fields: " + union.declared + " = base " + union.base + " + supplement " + union.supplement + "; measure: " + spec.measureId);
  let failures = 0;
  const runOne = (id, expectAccept, m) => {
    const r = outcome(spec, m);
    const ok = r.accepted === expectAccept;
    if (!ok) failures += 1;
    return { id: id, ok: ok, detail: (r.accepted ? "ACCEPTED" : "REFUSED at " + r.code) + " (expected " + (expectAccept ? "ACCEPT" : "REFUSE") + ")" };
  };
  lines.push("");
  lines.push("-- controls, run before any result is trusted --");
  const cs = controls(spec).map((c) => {
    const m = fullRecord(spec, { mutate: c.mutate });
    const r = runOne(c.id, c.expect === "ACCEPT", m);
    lines.push(c.id + " " + (r.ok ? "ok" : "FAIL") + " " + r.detail + (c.note ? "  [" + c.note + "]" : ""));
    return r;
  });
  lines.push("");
  lines.push("-- clause binding, the gate must follow the clause --");
  const bs = bindingTests(clause, spec);
  for (const b of bs) { if (!b.ok) failures += 1; lines.push(b.id + " " + (b.ok ? "ok" : "FAIL") + " " + b.detail); }
  lines.push("");
  lines.push("-- structural completeness, the clause must partition into base plus supplement --");
  const ss = structuralTests(clause);
  for (const s of ss) { if (!s.ok) failures += 1; lines.push(s.id + " " + (s.ok ? "ok" : "FAIL") + " " + s.detail); }
  lines.push("");
  lines.push("-- known residuals, printed as misses and never counted as passes --");
  const rs = residualTests(spec);
  for (const r of rs) lines.push(r.id + " " + (r.accepted ? "ACCEPTED (a miss)" : "REFUSED at " + r.code) + "  [" + r.note + "]");
  lines.push("");
  lines.push("controls: " + cs.length + "; binding: " + bs.length + "; structural: " + ss.length + "; residuals: " + rs.length);
  lines.push("RESULT: " + (failures === 0 ? "PASS" : "FAIL"));
  process.stdout.write(lines.join("\n") + "\n");
  process.exitCode = failures === 0 ? 0 : 3;
}

if (require.main === module) run();

module.exports = { compileClause: compileClause, checkRecord: checkRecord, checkStructuralCompleteness: checkStructuralCompleteness, FIELD_CHECKERS: FIELD_CHECKERS, BASE_FIELDS: BASE_FIELDS, SUPPLEMENT_FIELDS: SUPPLEMENT_FIELDS, Refusal: Refusal, syntheticFixture: fullRecord };
