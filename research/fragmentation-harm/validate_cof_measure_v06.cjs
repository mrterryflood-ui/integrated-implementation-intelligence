#!/usr/bin/env node
// validate_cof_measure_v06.cjs  --  revision 0.6.1
// Revision 0.6.1 (sprint S1138, ledger item M02) answers the review comment this loop posted on
// pull request 160 at 2026-12-02T15:43:42Z: seven optional transport fields with checkers (R28),
// a refusal of undeclared own properties (R27), and a third entry point checkPartition() (R29) for
// overlapping or duplicate age bands inside one county-period group. The sixteen required fields,
// the six axes, the pair invariant and every 0.6.0 control are unchanged; 0.6.0 is superseded, not
// deleted. Optional means unchecked nowhere: a field that is present is checked, and a property the
// clause does not declare is refused.
// Dependency-free conformance gate for the v0.5 COF clause (ledger item M02).
// AI review, authored by the DIS-RPLICE campaign loop. Not scientific acceptance, not clinical
// acceptance, no patient benefit claimed or measured. No network, no clock, no randomness,
// no environment read, no filesystem write. Exactly one filesystem read: the clause file itself.
//
// REVISION 0.5.1 (sprint S1107) corrects three defects found by execution at sprint S1106 against
// the 0b8c7d1d61986ed68a9faa5e55a6c2fe831da383 bytes of this file, whose stdout was
// md5 9b5e63c29b0c8d96e786ebe42bbf9845 over 20 controls. That revision is superseded, not deleted:
// its bytes and its transcript stay in the sprint record.
//   C-S1106-2  the gate hard-coded the clause constants and never read the clause. It now derives
//              every constant from cof-measure-clause.v0.5.json, and it FAILS ITSELF when the
//              clause declares a required field the gate cannot enforce or the gate enforces a
//              field the clause does not declare. Binding is now bidirectional.
//   C-S1106-3  print_mode was inspected only when some axis was not VALUED, so a fully resolved
//              record could omit a field the clause declares required. It is now enforced
//              unconditionally, held to the declared vocabulary, and bound in both directions to
//              the axis count.
//   C-S1106-4  ordered_not_completed_clause was a substring test that accepted its own negation.
//              It is now a structural test on the sentence that carries the phrase.
// The thirty controls of revision 0.5.1 are retained with their ids and expected codes.
//
// REVISION 0.6.0 (sprint S1129) closes the residual recorded at S1116 on the 0.5.1 bytes:
//   C-S1129-1  period was presence-checked only, so 1900-01-01..1900-12-31 was admitted. It must now
//              equal one of the windows declared in vocabularies.period_admissible, or R23.
//   C-S1129-2  age_band was presence-checked only, so "0-200" was admitted. It must now be one of the
//              bands declared in vocabularies.age_bands, or R24.
//   C-S1129-3  instrument_locator had no floor, so "x" was admitted. It must now reach
//              vocabularies.min_instrument_locator_chars, or R25.
//   C-S1129-4  two records for the same county on different periods were both admissible, so the
//              pilot comparison could be entered as two non-comparable denominators. A single-record
//              gate cannot see this, so checkPair() enforces the pair invariant as R26.
// Every one of these is derived from the clause file; the gate carries no constant of its own.

"use strict";
const fs = require("fs");
const path = require("path");

const CLAUSE_PATH = process.argv[2] || path.join(__dirname, "cof-measure-clause.v0.6.json");

class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const refuse = (code, message) => { throw new Refusal(code, message); };
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isInt = (v) => typeof v === "number" && Number.isInteger(v);
const ISO_DATE = /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/;
const isWordChar = (ch) => ch >= "a" && ch <= "z";
const words = (s) => String(s).trim().split(/\s+/).filter((w) => w.length > 0);

function hasToken(text, tok) {
  const t = String(text).toLowerCase();
  const k = String(tok).toLowerCase();
  if (k.length === 0) return false;
  let i = 0;
  for (;;) {
    const at = t.indexOf(k, i);
    if (at < 0) return false;
    const before = at === 0 ? " " : t.charAt(at - 1);
    const after = at + k.length >= t.length ? " " : t.charAt(at + k.length);
    if (!isWordChar(before) && !isWordChar(after)) return true;
    i = at + 1;
  }
}

function isIsoDate(s) {
  if (typeof s !== "string" || !ISO_DATE.test(s)) return false;
  const parts = s.split("-");
  const mo = Number(parts[1]);
  const d = Number(parts[2]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
}

// ---------- clause -> spec ----------
const VOCAB_KEYS = [
  "measure_id", "county_fips", "index_tests", "index_event_anchors", "follow_up_window_days",
  "axis_states", "print_modes", "print_mode_when_limited", "print_mode_when_resolved",
  "ordered_not_completed_phrase", "negation_tokens", "completion_endpoint_terms",
  "min_reason_chars", "min_completion_definition_chars", "min_completion_definition_words",
  "min_ordered_head_words", "period_admissible", "age_bands", "min_instrument_locator_chars",
  "min_system_id_chars", "rate_min_exclusive", "rate_max_inclusive", "payer_mix_sum_tolerance"
];

// The admissible period windows and the age band list are read as structures, not as scalars, so a
// malformed block is fatal rather than silently empty: an empty window list would refuse every record
// and an empty band list would refuse every band, and neither is a clause change the gate may invent.
function admissibleWindows(v) {
  const pa = v.period_admissible;
  if (!pa || typeof pa !== "object" || !Array.isArray(pa.windows) || pa.windows.length === 0) throw new Error("CLAUSE_PERIOD_ADMISSIBLE_UNREADABLE");
  return pa.windows.map((w) => {
    if (!w || typeof w !== "object") throw new Error("CLAUSE_PERIOD_WINDOW_UNREADABLE");
    if (!isIsoDate(w.start) || !isIsoDate(w.end) || w.start > w.end) throw new Error("CLAUSE_PERIOD_WINDOW_INVALID: " + JSON.stringify(w));
    if (!isText(w.id)) throw new Error("CLAUSE_PERIOD_WINDOW_UNLABELLED");
    return { id: w.id, start: w.start, end: w.end };
  });
}

function declaredBands(v) {
  if (!Array.isArray(v.age_bands) || v.age_bands.length === 0) throw new Error("CLAUSE_AGE_BANDS_UNREADABLE");
  for (const b of v.age_bands) {
    if (!isText(b)) throw new Error("CLAUSE_AGE_BAND_UNLABELLED");
    if (!/^[0-9]{2}-[0-9]{2}$/.test(b)) throw new Error("CLAUSE_AGE_BAND_NOT_A_BAND: " + JSON.stringify(b));
  }
  if (typeof v.min_instrument_locator_chars !== "number" || !Number.isInteger(v.min_instrument_locator_chars) || v.min_instrument_locator_chars < 1) throw new Error("CLAUSE_LOCATOR_FLOOR_UNREADABLE");
  return v.age_bands.slice();
}

// The transport field names are read from the clause, never hardcoded: a gate that enforces a field
// the clause does not declare, or omits one it does, fails its own structural check.
function transportFields(clause) {
  const tf = clause.transport_fields;
  if (!tf || typeof tf !== "object" || !Array.isArray(tf.fields) || tf.fields.length === 0) throw new Error("CLAUSE_DECLARES_NO_TRANSPORT_FIELDS");
  const names = tf.fields.map((f) => {
    if (!f || typeof f !== "object" || !isText(f.name)) throw new Error("CLAUSE_TRANSPORT_FIELD_UNNAMED");
    return f.name;
  });
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) throw new Error("CLAUSE_TRANSPORT_FIELD_DUPLICATED: " + dup.join(","));
  return names;
}

function compileClause(clause) {
  if (!clause || typeof clause !== "object" || Array.isArray(clause)) throw new Error("CLAUSE_UNREADABLE");
  const v = clause.vocabularies;
  if (!v || typeof v !== "object") throw new Error("CLAUSE_DECLARES_NO_VOCABULARIES");
  const missing = VOCAB_KEYS.filter((k) => !(k in v));
  if (missing.length) throw new Error("CLAUSE_VOCABULARY_INCOMPLETE: " + missing.join(","));
  if (!Array.isArray(clause.cof_axes) || clause.cof_axes.length === 0) throw new Error("CLAUSE_DECLARES_NO_AXES");
  if (!Array.isArray(clause.required_fields) || clause.required_fields.length === 0) throw new Error("CLAUSE_DECLARES_NO_REQUIRED_FIELDS");
  return {
    measureId: v.measure_id,
    fips: v.county_fips.slice(),
    indexTests: v.index_tests.slice(),
    anchors: v.index_event_anchors.slice(),
    windowDays: v.follow_up_window_days,
    states: v.axis_states.slice(),
    printModes: v.print_modes.slice(),
    modeLimited: v.print_mode_when_limited,
    modeResolved: v.print_mode_when_resolved,
    phrase: v.ordered_not_completed_phrase,
    negations: v.negation_tokens.slice(),
    endpointTerms: v.completion_endpoint_terms.slice(),
    minReason: v.min_reason_chars,
    minCompletionChars: v.min_completion_definition_chars,
    minCompletionWords: v.min_completion_definition_words,
    minHeadWords: v.min_ordered_head_words,
    periodWindows: admissibleWindows(v),
    ageBands: declaredBands(v),
    minLocator: v.min_instrument_locator_chars,
    axes: clause.cof_axes.map((a) => a.id),
    requiredFields: clause.required_fields.map((f) => f.name),
    transportFields: transportFields(clause),
    minSystemId: v.min_system_id_chars,
    rateMin: v.rate_min_exclusive,
    rateMax: v.rate_max_inclusive,
    payerTolerance: v.payer_mix_sum_tolerance,
    refusalCodes: Object.keys(clause.refusal_codes || {})
  };
}

// ---------- field checkers, one per declared required field ----------
function checkPeriod(m, ctx, spec) {
  const p = m.period;
  if (!p || typeof p !== "object" || Array.isArray(p)) refuse("R16", "period is not an object");
  if (!isIsoDate(p.start) || !isIsoDate(p.end)) refuse("R16", "period.start and period.end must both be ISO YYYY-MM-DD dates");
  if (p.start > p.end) refuse("R16", "period.start " + p.start + " is later than period.end " + p.end);
  const hit = spec.periodWindows.find((w) => w.start === p.start && w.end === p.end);
  if (!hit) refuse("R23", "period " + p.start + ".." + p.end + " is not one of the declared admissible windows (" + spec.periodWindows.map((w) => w.id + " " + w.start + ".." + w.end).join("; ") + ")");
}

function checkCompletionDefinition(m, ctx, spec) {
  const s = m.completion_definition;
  if (!isText(s)) refuse("R20", "completion_definition is required");
  const t = s.trim();
  if (t.length < spec.minCompletionChars) refuse("R20", "completion_definition is " + t.length + " characters, below the declared floor of " + spec.minCompletionChars);
  if (words(t).length < spec.minCompletionWords) refuse("R20", "completion_definition carries " + words(t).length + " words, below the declared floor of " + spec.minCompletionWords);
  const named = spec.endpointTerms.filter((term) => hasToken(t, term));
  if (named.length === 0) refuse("R20", "completion_definition names no endpoint from the declared vocabulary (" + spec.endpointTerms.join(", ") + ")");
}

// Structural test for the ordered-not-completed clause. The reviewed revision asked only whether
// the phrase occurs somewhere in the string, which accepts the sentence that denies the rule.
// This test locates the phrase, isolates the sentence that carries it, and refuses when that
// sentence negates the assertion either before or after the phrase, or when the phrase is not
// attached to a stated subject.
function checkOrderedClause(m, ctx, spec) {
  const raw = m.ordered_not_completed_clause;
  if (!isText(raw)) refuse("R21", "the ordered-not-completed clause is absent");
  const text = String(raw);
  const lower = text.toLowerCase();
  const at = lower.indexOf(spec.phrase.toLowerCase());
  if (at < 0) refuse("R21", "the ordered-not-completed clause does not contain the declared phrase");
  const before = text.slice(0, at);
  const after = text.slice(at + spec.phrase.length);
  let cut = -1;
  for (const ch of [".", ";", "!", "?", "\n"]) {
    const idx = before.lastIndexOf(ch);
    if (idx > cut) cut = idx;
  }
  const head = before.slice(cut + 1);
  let end = after.length;
  for (const ch of [".", ";", "!", "?", "\n"]) {
    const idx = after.indexOf(ch);
    if (idx >= 0 && idx < end) end = idx;
  }
  const tail = after.slice(0, end);
  if (words(head).length < spec.minHeadWords) refuse("R21", "the phrase is not attached to a stated subject: " + JSON.stringify(head.trim()));
  for (const tok of spec.negations) {
    if (hasToken(head, tok)) refuse("R21", "the clause is negated before the phrase by the token " + JSON.stringify(tok) + ", so it states that no such rule is made");
    if (hasToken(tail, tok)) refuse("R21", "the clause is denied after the phrase by the token " + JSON.stringify(tok));
  }
}

function checkAxisResolution(m, ctx, spec) {
  const res = m.axis_resolution;
  if (!Array.isArray(res)) refuse("R20", "axis_resolution is absent");
  if (res.length !== spec.axes.length) refuse("R20", "axis_resolution binds " + res.length + " axes, not " + spec.axes.length);
  const seen = [];
  for (const e of res) {
    if (!e || !isText(e.axis_id)) refuse("R20", "an axis entry carries no axis_id");
    if (spec.axes.indexOf(e.axis_id) < 0) refuse("R20", "undeclared axis " + e.axis_id);
    if (seen.indexOf(e.axis_id) >= 0) refuse("R20", "axis " + e.axis_id + " bound twice");
    seen.push(e.axis_id);
  }
  const unbound = spec.axes.filter((a) => seen.indexOf(a) < 0);
  if (unbound.length) refuse("R20", "axes left unbound: " + unbound.join(", "));
  let nonValued = 0;
  for (const e of res) {
    if (spec.states.indexOf(e.state) < 0) refuse("R20", "axis " + e.axis_id + " carries state " + JSON.stringify(e.state));
    if (!isText(e.reason) || e.reason.trim().length < spec.minReason) refuse("R20", "axis " + e.axis_id + " carries a reason too thin to review");
    if (e.state === "VALUED" && !isText(e.evidence_locator)) refuse("R20", "axis " + e.axis_id + " is VALUED with no evidence locator");
    if (e.state !== "VALUED") nonValued += 1;
  }
  ctx.nonValued = nonValued;
}

const FIELD_CHECKERS = {
  measure_id: (m, ctx, spec) => {
    if (m.measure_id !== spec.measureId) refuse("R16", "measure_id is not " + spec.measureId);
  },
  county_fips: (m, ctx, spec) => {
    if (spec.fips.indexOf(m.county_fips) < 0) refuse("R16", "county_fips is not a declared pilot county");
  },
  period: (m, ctx, spec) => { checkPeriod(m, ctx, spec); },
  age_band: (m, ctx, spec) => {
    if (!isText(m.age_band)) refuse("R16", "age_band is required");
    if (spec.ageBands.indexOf(m.age_band.trim()) < 0) refuse("R24", "age_band " + JSON.stringify(m.age_band) + " is not one of the declared bands (" + spec.ageBands.join(", ") + ")");
  },
  index_test: (m, ctx, spec) => {
    if (spec.indexTests.indexOf(m.index_test) < 0) refuse("R19", "index_test " + JSON.stringify(m.index_test) + " is not in the declared vocabulary");
  },
  index_event_anchor: (m, ctx, spec) => {
    if (spec.anchors.indexOf(m.index_event_anchor) < 0) refuse("R19", "index_event_anchor " + JSON.stringify(m.index_event_anchor) + " is not in the declared vocabulary");
  },
  follow_up_window_days: (m, ctx, spec) => {
    if (m.follow_up_window_days !== spec.windowDays) refuse("R18", "follow_up_window_days is " + JSON.stringify(m.follow_up_window_days) + ", not " + spec.windowDays);
  },
  numerator_completed: (m, ctx, spec) => {
    if (!isInt(m.numerator_completed) || m.numerator_completed < 0) refuse("R17", "numerator_completed must be an integer of 0 or more");
  },
  denominator_eligible: (m, ctx, spec) => {
    if (!isInt(m.denominator_eligible) || m.denominator_eligible <= 0) refuse("R17", "denominator_eligible must be an integer greater than zero");
    if (isInt(m.numerator_completed) && m.numerator_completed > m.denominator_eligible) refuse("R17", "numerator_completed exceeds denominator_eligible");
  },
  completion_definition: (m, ctx, spec) => { checkCompletionDefinition(m, ctx, spec); },
  instrument: (m, ctx, spec) => {
    if (!isText(m.instrument)) refuse("R22", "instrument is required");
  },
  instrument_locator: (m, ctx, spec) => {
    if (!isText(m.instrument_locator)) refuse("R22", "instrument_locator is required");
    if (m.instrument_locator.trim().length < spec.minLocator) refuse("R25", "instrument_locator is " + m.instrument_locator.trim().length + " characters, below the declared floor of " + spec.minLocator);
  },
  ordered_not_completed_clause: (m, ctx, spec) => { checkOrderedClause(m, ctx, spec); },
  axis_resolution: (m, ctx, spec) => { checkAxisResolution(m, ctx, spec); },
  non_valued_axis_count: (m, ctx, spec) => {
    if (ctx.nonValued === null) throw new Error("FIELD_ORDER_BROKEN: non_valued_axis_count read before axis_resolution");
    if (m.non_valued_axis_count !== ctx.nonValued) refuse("R20", "non_valued_axis_count is " + JSON.stringify(m.non_valued_axis_count) + " but " + ctx.nonValued + " axes are not VALUED");
  },
  print_mode: (m, ctx, spec) => {
    if (!isText(m.print_mode) || spec.printModes.indexOf(m.print_mode) < 0) refuse("R20", "print_mode " + JSON.stringify(m.print_mode) + " is not in the declared vocabulary");
    if (ctx.nonValued === null) throw new Error("FIELD_ORDER_BROKEN: print_mode read before axis_resolution");
    if (ctx.nonValued > 0 && m.print_mode !== spec.modeLimited) refuse("R20", "a measure with " + ctx.nonValued + " unresolved axes must print " + spec.modeLimited);
    if (ctx.nonValued === 0 && m.print_mode !== spec.modeResolved) refuse("R20", "a measure with every axis VALUED must print " + spec.modeResolved + ", not " + m.print_mode);
  }
};

// ---------- transport field checkers, one per declared optional field ----------
// Optional means absent is acceptable; present means checked. Every rule below is a value or a
// cross-field consistency rule, never a presence check, because a presence check is what let the
// period 1900-01-01..1900-12-31 and the band 0-200 through revision 0.5.
const TRANSPORT_CHECKERS = {
  system_id: (m, ctx, spec) => {
    if (!isText(m.system_id)) refuse("R28", "system_id is present but empty");
    if (m.system_id.trim().length < spec.minSystemId) refuse("R28", "system_id is " + m.system_id.trim().length + " characters, below the declared floor of " + spec.minSystemId);
  },
  index_positivity_rate: (m, ctx, spec) => {
    const v = m.index_positivity_rate;
    if (typeof v !== "number" || !isFinite(v)) refuse("R28", "index_positivity_rate is not a finite number");
    if (!(v > spec.rateMin)) refuse("R28", "index_positivity_rate " + JSON.stringify(v) + " is not greater than " + spec.rateMin);
    if (!(v <= spec.rateMax)) refuse("R28", "index_positivity_rate " + JSON.stringify(v) + " exceeds " + spec.rateMax);
  },
  total_colonoscopy_count: (m, ctx, spec) => {
    const v = m.total_colonoscopy_count;
    if (!isInt(v) || v < 0) refuse("R28", "total_colonoscopy_count must be an integer of 0 or more");
    if (isInt(m.numerator_completed) && v < m.numerator_completed) refuse("R28", "total_colonoscopy_count " + v + " is below numerator_completed " + m.numerator_completed + "; the total includes the follow-up procedures");
  },
  surveillance_share: (m, ctx, spec) => {
    const v = m.surveillance_share;
    if (typeof v !== "number" || !isFinite(v)) refuse("R28", "surveillance_share is not a finite number");
    if (v < spec.rateMin || v > spec.rateMax) refuse("R28", "surveillance_share " + JSON.stringify(v) + " is outside [0,1]");
  },
  days_to_followup_median: (m, ctx, spec) => {
    const v = m.days_to_followup_median;
    if (!isInt(v) || v < 0) refuse("R28", "days_to_followup_median must be an integer of 0 or more");
  },
  days_to_followup_p90: (m, ctx, spec) => {
    const v = m.days_to_followup_p90;
    if (!isInt(v) || v < 0) refuse("R28", "days_to_followup_p90 must be an integer of 0 or more");
    if (isInt(m.days_to_followup_median) && v < m.days_to_followup_median) refuse("R28", "days_to_followup_p90 " + v + " is below days_to_followup_median " + m.days_to_followup_median);
  },
  payer_mix_by_band: (m, ctx, spec) => {
    const mix = m.payer_mix_by_band;
    if (!mix || typeof mix !== "object" || Array.isArray(mix)) refuse("R28", "payer_mix_by_band is not an object keyed by declared age bands");
    const keys = Object.keys(mix);
    if (keys.length === 0) refuse("R28", "payer_mix_by_band is empty");
    for (const k of keys) {
      if (spec.ageBands.indexOf(k) < 0) refuse("R28", "payer_mix_by_band is keyed by " + JSON.stringify(k) + ", which is not a declared age band");
      const v = mix[k];
      if (typeof v !== "number" || !isFinite(v) || v < spec.rateMin || v > spec.rateMax) refuse("R28", "payer_mix_by_band[" + k + "] is not a share in [0,1]");
    }
    if (isText(m.age_band) && keys.indexOf(m.age_band.trim()) < 0) refuse("R28", "payer_mix_by_band does not carry the record's own age_band " + JSON.stringify(m.age_band));
    const total = keys.reduce((acc, k) => acc + mix[k], 0);
    if (Math.abs(total - 1) > spec.payerTolerance) refuse("R28", "payer_mix_by_band sums to " + total + ", outside the declared tolerance of " + spec.payerTolerance);
  }
};

// The clause and the gate are mutually binding: neither can drift without the other failing.
function checkStructuralCompleteness(spec) {
  const declared = spec.requiredFields.slice();
  const enforced = Object.keys(FIELD_CHECKERS);
  const unenforced = declared.filter((n) => enforced.indexOf(n) < 0);
  if (unenforced.length) throw new Error("CLAUSE_DECLARES_FIELD_GATE_CANNOT_ENFORCE: " + unenforced.join(","));
  const undeclared = enforced.filter((n) => declared.indexOf(n) < 0);
  if (undeclared.length) throw new Error("GATE_ENFORCES_FIELD_CLAUSE_DOES_NOT_DECLARE: " + undeclared.join(","));
  const tDeclared = spec.transportFields.slice();
  const tEnforced = Object.keys(TRANSPORT_CHECKERS);
  const tUnenforced = tDeclared.filter((n) => tEnforced.indexOf(n) < 0);
  if (tUnenforced.length) throw new Error("CLAUSE_DECLARES_TRANSPORT_FIELD_GATE_CANNOT_ENFORCE: " + tUnenforced.join(","));
  const tUndeclared = tEnforced.filter((n) => tDeclared.indexOf(n) < 0);
  if (tUndeclared.length) throw new Error("GATE_ENFORCES_TRANSPORT_FIELD_CLAUSE_DOES_NOT_DECLARE: " + tUndeclared.join(","));
  return true;
}

function checkMeasure(m, spec) {
  if (!m || typeof m !== "object" || Array.isArray(m)) refuse("R16", "the pilot primary outcome is not a measure object");
  const ctx = { nonValued: null };
  const declaredKeys = spec.requiredFields.concat(spec.transportFields);
  for (const k of Object.keys(m)) {
    if (declaredKeys.indexOf(k) < 0) refuse("R27", "the measure object carries an own property the clause does not declare: " + JSON.stringify(k));
  }
  for (const name of spec.requiredFields) {
    const fn = FIELD_CHECKERS[name];
    if (!fn) throw new Error("NO_CHECKER: " + name);
    fn(m, ctx, spec);
  }
  const checkedTransport = [];
  for (const name of spec.transportFields) {
    if (!Object.prototype.hasOwnProperty.call(m, name)) continue;
    const fn = TRANSPORT_CHECKERS[name];
    if (!fn) throw new Error("NO_TRANSPORT_CHECKER: " + name);
    fn(m, ctx, spec);
    checkedTransport.push(name);
  }
  return { nonValued: ctx.nonValued, rate: m.numerator_completed / m.denominator_eligible, printMode: m.print_mode, transportChecked: checkedTransport };
}

// The pair invariant. A completion share for Hinds against Harris is one comparison only when both
// records were built on the same period, band, index test, clock anchor and window. Neither record
// can see the other, so this is the one rule a single-record gate cannot express and the reason the
// pair check exists as a separate entry point.
function checkPair(a, b, spec) {
  checkMeasure(a, spec);
  checkMeasure(b, spec);
  if (a.county_fips === b.county_fips) refuse("R26", "both records carry county_fips " + a.county_fips + "; a pair must be one record per pilot county");
  for (const k of ["age_band", "index_test", "index_event_anchor", "follow_up_window_days"]) {
    if (a[k] !== b[k]) refuse("R26", "the two county records differ on " + k + ": " + JSON.stringify(a[k]) + " against " + JSON.stringify(b[k]));
  }
  if (a.period.start !== b.period.start || a.period.end !== b.period.end) refuse("R26", "the two county records differ on period: " + a.period.start + ".." + a.period.end + " against " + b.period.start + ".." + b.period.end);
  return true;
}

// The band partition. The clause declares overlapping bands on purpose (40-44 with 40-49, 35-39 with
// 35-44 and others), so two records for one county on one period can each pass every single-record
// check and still count the shared ages twice. This entry point sees the set, not the record.
function bandRange(band) {
  const m = /^([0-9]{2})-([0-9]{2})$/.exec(String(band));
  if (!m) return null;
  return { lo: Number(m[1]), hi: Number(m[2]) };
}

function checkPartition(records, spec) {
  if (!Array.isArray(records) || records.length === 0) throw new Error("PARTITION_INPUT_UNREADABLE");
  for (const r of records) checkMeasure(r, spec);
  const groups = {};
  for (const r of records) {
    const key = r.county_fips + "|" + r.period.start + "|" + r.period.end;
    (groups[key] = groups[key] || []).push(r);
  }
  for (const key of Object.keys(groups)) {
    const g = groups[key];
    const seen = {};
    for (const r of g) {
      const band = String(r.age_band).trim();
      if (seen[band]) refuse("R29", "within one county and one period the band " + band + " appears twice");
      seen[band] = true;
    }
    const bands = g.map((r) => ({ band: String(r.age_band).trim(), range: bandRange(String(r.age_band).trim()) }));
    for (let i = 0; i < bands.length; i += 1) {
      for (let j = i + 1; j < bands.length; j += 1) {
        const x = bands[i].range;
        const y = bands[j].range;
        if (!x || !y) continue;
        if (x.lo <= y.hi && y.lo <= x.hi) refuse("R29", "within one county and one period the bands " + bands[i].band + " and " + bands[j].band + " overlap, so the shared ages would be counted twice");
      }
    }
  }
  return true;
}

// ---------- fixtures, built from the clause and not from constants ----------
function axisSet(spec, overrides) {
  const base = spec.axes.map((id) => ({ axis_id: id, state: "VALUED", reason: "declared and evidenced for this fixture", evidence_locator: "fixture:" + id }));
  if (!overrides) return base;
  for (const k of Object.keys(overrides)) {
    const e = base.find((x) => x.axis_id === k);
    Object.assign(e, overrides[k]);
  }
  return base;
}

function fullMeasure(spec) {
  return {
    measure_id: spec.measureId,
    county_fips: spec.fips[0],
    period: { start: "2019-01-01", end: "2023-12-31" },
    age_band: "50-75",
    index_test: spec.indexTests[0],
    index_event_anchor: spec.anchors[1],
    follow_up_window_days: spec.windowDays,
    numerator_completed: 1489,
    denominator_eligible: 2613,
    completion_definition: spec.endpointTerms[0] + " completed within " + spec.windowDays + " days of the abnormal index test result",
    instrument: "county health system EHR plus state registry linkage",
    instrument_locator: "dua-ref:example-0001",
    ordered_not_completed_clause: "A test ordered is " + spec.phrase + "; only a completed examination or a recorded diagnosis counts.",
    axis_resolution: axisSet(spec, null),
    non_valued_axis_count: 0,
    print_mode: spec.modeResolved
  };
}

// A fully populated transport block. Shares are exact halves so the sum test is not measuring
// floating point; the tolerance exists for real extracts, not for fixtures.
function fullTransport(spec, band) {
  const b = band || "50-75";
  const other = spec.ageBands.find((x) => x !== b);
  const mix = {};
  mix[b] = 0.5;
  mix[other] = 0.5;
  return {
    system_id: "fixture-system-01",
    index_positivity_rate: 0.0612,
    total_colonoscopy_count: 3000,
    surveillance_share: 0.21,
    days_to_followup_median: 62,
    days_to_followup_p90: 171,
    payer_mix_by_band: mix
  };
}

function withTransport(m, spec) {
  Object.assign(m, fullTransport(spec, m.age_band));
  return m;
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

function controls(spec) {
  return [
    { id: "C01", expect: "ACCEPT", make: () => fullMeasure(spec) },
    { id: "C02", expect: "ACCEPT", make: () => { const m = fullMeasure(spec); m.county_fips = spec.fips[1]; m.index_test = spec.indexTests[1]; m.index_event_anchor = spec.anchors[0]; m.numerator_completed = 0; return m; } },
    { id: "C03", expect: "ACCEPT", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { censoring_attrition: { state: "PARTIAL", reason: "deaths identified but disenrollment not yet resolved", evidence_locator: null } }); m.non_valued_axis_count = 1; m.print_mode = spec.modeLimited; return m; } },
    { id: "C04", expect: "ACCEPT", make: () => { const m = fullMeasure(spec); m.numerator_completed = m.denominator_eligible; return m; } },
    { id: "C05", expect: "REFUSE", code: "R27", note: "0.6.1: the v0.4 R13 bare outcome carries five undeclared own properties, so R27 now fires before R16; the object is still refused, more specifically", make: () => v04AcceptedBareOutcome() },
    { id: "C06", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(spec); m.denominator_eligible = 0; return m; } },
    { id: "C07", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(spec); m.numerator_completed = m.denominator_eligible + 1; return m; } },
    { id: "C08", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(spec); m.numerator_completed = 1489.5; return m; } },
    { id: "C09", expect: "REFUSE", code: "R17", make: () => { const m = fullMeasure(spec); m.numerator_completed = -1; return m; } },
    { id: "C10", expect: "REFUSE", code: "R18", make: () => { const m = fullMeasure(spec); m.follow_up_window_days = 90; return m; } },
    { id: "C11", expect: "REFUSE", code: "R19", make: () => { const m = fullMeasure(spec); m.index_test = "abnormal colorectal test"; return m; } },
    { id: "C12", expect: "REFUSE", code: "R19", make: () => { const m = fullMeasure(spec); m.index_event_anchor = "unspecified"; return m; } },
    { id: "C13", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, null).slice(0, spec.axes.length - 1); return m; } },
    { id: "C14", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { clock_anchor: { state: "VALUED", reason: "clock anchor is declared", evidence_locator: null } }); return m; } },
    { id: "C15", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { completion_definition: { state: "UNKNOWN", reason: "not published at county level", evidence_locator: null } }); return m; } },
    { id: "C16", expect: "REFUSE", code: "R21", make: () => { const m = fullMeasure(spec); m.ordered_not_completed_clause = "reported elsewhere"; return m; } },
    { id: "C17", expect: "REFUSE", code: "R22", make: () => { const m = fullMeasure(spec); m.instrument_locator = ""; return m; } },
    { id: "C18", expect: "REFUSE", code: "R16", make: () => { const m = fullMeasure(spec); m.county_fips = "00000"; return m; } },
    { id: "C19", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { eligible_denominator: { state: "PARTIAL", reason: "denominator assembled from two sources", evidence_locator: null } }); return m; } },
    { id: "C20", expect: "REFUSE", code: "R20", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { eligible_denominator: { state: "VALUED", reason: "short", evidence_locator: "x" } }); return m; } },
    { id: "C21", expect: "REFUSE", code: "R20", note: "closes C-S1106-3: print_mode omitted on a fully resolved record", make: () => { const m = fullMeasure(spec); delete m.print_mode; return m; } },
    { id: "C22", expect: "REFUSE", code: "R20", note: "print_mode RESOLVED while one axis is UNKNOWN", make: () => { const m = fullMeasure(spec); m.axis_resolution = axisSet(spec, { censoring_attrition: { state: "UNKNOWN", reason: "disenrollment not resolvable from claims", evidence_locator: null } }); m.non_valued_axis_count = 1; return m; } },
    { id: "C23", expect: "REFUSE", code: "R20", note: "new: print_mode RESOLUTION_LIMITED while every axis is VALUED", make: () => { const m = fullMeasure(spec); m.print_mode = spec.modeLimited; return m; } },
    { id: "C24", expect: "REFUSE", code: "R20", note: "print_mode outside the declared vocabulary", make: () => { const m = fullMeasure(spec); m.print_mode = "MAYBE"; return m; } },
    { id: "C25", expect: "REFUSE", code: "R21", note: "closes C-S1106-4: the clause negated before the phrase", make: () => { const m = fullMeasure(spec); m.ordered_not_completed_clause = "No statement that a test ordered is " + spec.phrase + " is made anywhere in this record."; return m; } },
    { id: "C26", expect: "REFUSE", code: "R21", note: "the clause denied after the phrase", make: () => { const m = fullMeasure(spec); m.ordered_not_completed_clause = "A test ordered is " + spec.phrase + ", which is false for claims data."; return m; } },
    { id: "C27", expect: "REFUSE", code: "R20", note: "closes C-S1106-5: a three-character completion_definition", make: () => { const m = fullMeasure(spec); m.completion_definition = "abc"; return m; } },
    { id: "C28", expect: "REFUSE", code: "R16", note: "closes C-S1106-5: period.end earlier than period.start", make: () => { const m = fullMeasure(spec); m.period = { start: "2024-01-01", end: "2019-01-01" }; return m; } },
    { id: "C29", expect: "REFUSE", code: "R16", note: "period dates that are not ISO", make: () => { const m = fullMeasure(spec); m.period = { start: "Jan 2019", end: "Dec 2023" }; return m; } },
    { id: "C30", expect: "REFUSE", code: "R20", note: "completion_definition names no endpoint from the declared vocabulary", make: () => { const m = fullMeasure(spec); m.completion_definition = "the patient was seen and the file was closed as handled"; return m; } },
    { id: "C31", expect: "REFUSE", code: "R23", note: "closes C-S1129-1: a well-formed period outside every declared window", make: () => { const m = fullMeasure(spec); m.period = { start: "1900-01-01", end: "1900-12-31" }; return m; } },
    { id: "C32", expect: "REFUSE", code: "R24", note: "closes C-S1129-2: an age band that parses as two numbers but is not declared", make: () => { const m = fullMeasure(spec); m.age_band = "0-200"; return m; } },
    { id: "C33", expect: "REFUSE", code: "R25", note: "closes C-S1129-3: a one-character locator", make: () => { const m = fullMeasure(spec); m.instrument_locator = "x"; return m; } },
    { id: "C34", expect: "ACCEPT", note: "the second declared window is admissible on its own", make: () => { const m = fullMeasure(spec); const w = spec.periodWindows[spec.periodWindows.length - 1]; m.period = { start: w.start, end: w.end }; return m; } },
    { id: "C35", expect: "ACCEPT", note: "a declared five-year band is admissible", make: () => { const m = fullMeasure(spec); m.age_band = spec.ageBands.indexOf("45-49") >= 0 ? "45-49" : spec.ageBands[0]; return m; } },
    { id: "C36", expect: "ACCEPT", note: "0.6.1: all seven transport fields present and valid", make: () => withTransport(fullMeasure(spec), spec) },
    { id: "C37", expect: "REFUSE", code: "R27", note: "0.6.1: an own property the clause does not declare", make: () => { const m = withTransport(fullMeasure(spec), spec); m.system = "added outside the clause"; return m; } },
    { id: "C38", expect: "REFUSE", code: "R28", note: "0.6.1: index_positivity_rate above 1", make: () => { const m = withTransport(fullMeasure(spec), spec); m.index_positivity_rate = 1.4; return m; } },
    { id: "C39", expect: "REFUSE", code: "R28", note: "0.6.1: total_colonoscopy_count below numerator_completed", make: () => { const m = withTransport(fullMeasure(spec), spec); m.total_colonoscopy_count = m.numerator_completed - 1; return m; } },
    { id: "C40", expect: "REFUSE", code: "R28", note: "0.6.1: p90 below the median", make: () => { const m = withTransport(fullMeasure(spec), spec); m.days_to_followup_p90 = m.days_to_followup_median - 1; return m; } },
    { id: "C41", expect: "REFUSE", code: "R28", note: "0.6.1: payer mix that does not sum to one", make: () => { const m = withTransport(fullMeasure(spec), spec); const k = Object.keys(m.payer_mix_by_band)[0]; m.payer_mix_by_band[k] = 0.4; return m; } },
    { id: "C42", expect: "REFUSE", code: "R28", note: "0.6.1: payer mix keyed by a band that is not declared", make: () => { const m = withTransport(fullMeasure(spec), spec); m.payer_mix_by_band["0-200"] = 0; return m; } },
    { id: "C43", expect: "ACCEPT", note: "0.6.1: transport fields absent is admissible, so an extract that cannot supply them is not blocked", make: () => fullMeasure(spec) },
    { id: "C44", expect: "REFUSE", code: "R28", note: "0.6.1: a system_id of spaces", make: () => { const m = withTransport(fullMeasure(spec), spec); m.system_id = "   "; return m; } },
    { id: "C45", expect: "REFUSE", code: "R28", note: "0.6.1: surveillance_share below zero", make: () => { const m = withTransport(fullMeasure(spec), spec); m.surveillance_share = -0.1; return m; } }
  ];
}

// ---------- binding tests: mutate the clause in memory, gate behaviour must follow ----------
function bindingTests(clause, spec) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const out = [];
  const probe = (id, mutate, makeRecord, expectAccept) => {
    const c2 = clone(clause);
    mutate(c2);
    let spec2;
    try { spec2 = compileClause(c2); checkStructuralCompleteness(spec2); } catch (e) {
      out.push({ id: id, ok: false, detail: "variant clause rejected: " + e.message });
      return;
    }
    const m = makeRecord(spec2);
    let accepted = true;
    let code = null;
    try { checkMeasure(m, spec2); } catch (e) { if (!(e instanceof Refusal)) throw e; accepted = false; code = e.code; }
    out.push({ id: id, ok: accepted === expectAccept, detail: accepted ? "ACCEPTED" : "REFUSED at " + code });
  };
  probe("B1", (c) => { c.cof_axes.push({ id: "phantom_seventh_axis", mechanism_family: "measurement_artefact", why_it_decides: "injected by the binding test" }); }, (s) => fullMeasure(s), true);
  probe("B2", (c) => { c.cof_axes.push({ id: "phantom_seventh_axis", mechanism_family: "measurement_artefact", why_it_decides: "injected by the binding test" }); }, (s) => { const m = fullMeasure(s); m.axis_resolution = axisSet(s, null).slice(0, s.axes.length - 1); return m; }, false);
  probe("B3", (c) => { c.vocabularies.county_fips = [c.vocabularies.county_fips[0]]; }, (s) => { const m = fullMeasure(s); m.county_fips = "48201"; return m; }, false);
  probe("B4", (c) => { c.vocabularies.follow_up_window_days = 365; }, (s) => { const m = fullMeasure(s); m.follow_up_window_days = 365; return m; }, true);
  probe("B5", (c) => { c.vocabularies.follow_up_window_days = 365; }, (s) => { const m = fullMeasure(s); m.follow_up_window_days = 180; return m; }, false);
  probe("B6", (c) => { c.vocabularies.index_tests = c.vocabularies.index_tests.filter((t) => t !== "fit"); }, (s) => { const m = fullMeasure(s); m.index_test = "fit"; return m; }, false);
  probe("B7", (c) => { c.vocabularies.ordered_not_completed_phrase = "is not the same as a completed test"; }, (s) => { const m = fullMeasure(s); return m; }, true);
  probe("B8", (c) => { c.vocabularies.negation_tokens = []; }, (s) => { const m = fullMeasure(s); m.ordered_not_completed_clause = "No statement that a test ordered is " + s.phrase + " is made anywhere in this record."; return m; }, true);
  probe("B9", (c) => { c.vocabularies.period_admissible.windows = c.vocabularies.period_admissible.windows.filter((w) => w.start !== "2019-01-01"); }, (s) => fullMeasure(s), false);
  probe("B10", (c) => { c.vocabularies.age_bands.push("30-34"); }, (s) => { const m = fullMeasure(s); m.age_band = "30-34"; return m; }, true);
  probe("B11", (c) => { c.vocabularies.min_instrument_locator_chars = 4; }, (s) => { const m = fullMeasure(s); m.instrument_locator = "abc1"; return m; }, true);
  return out;
}

function completenessTests(clause) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const out = [];
  const probe = (id, mutate, expectErrorFragment) => {
    const c2 = clone(clause);
    mutate(c2);
    let msg = null;
    try { const s2 = compileClause(c2); checkStructuralCompleteness(s2); } catch (e) { msg = e.message; }
    const ok = msg !== null && msg.indexOf(expectErrorFragment) >= 0;
    out.push({ id: id, ok: ok, detail: msg === null ? "NOT DETECTED" : msg });
  };
  probe("D1", (c) => { c.required_fields.push({ name: "phantom_field", type: "text", rule: "injected by the completeness test" }); }, "CLAUSE_DECLARES_FIELD_GATE_CANNOT_ENFORCE");
  probe("D2", (c) => { c.required_fields = c.required_fields.filter((f) => f.name !== "print_mode"); }, "GATE_ENFORCES_FIELD_CLAUSE_DOES_NOT_DECLARE");
  probe("D3", (c) => { delete c.vocabularies.print_mode_when_resolved; }, "CLAUSE_VOCABULARY_INCOMPLETE");
  probe("D4", (c) => { delete c.vocabularies.period_admissible; }, "CLAUSE_VOCABULARY_INCOMPLETE");
  probe("D5", (c) => { c.vocabularies.period_admissible.windows = []; }, "CLAUSE_PERIOD_ADMISSIBLE_UNREADABLE");
  probe("D6", (c) => { c.vocabularies.age_bands = ["zero to two hundred"]; }, "CLAUSE_AGE_BAND_NOT_A_BAND");
  probe("D7", (c) => { c.transport_fields.fields.push({ name: "phantom_transport", type: "text", rule: "injected by the completeness test" }); }, "CLAUSE_DECLARES_TRANSPORT_FIELD_GATE_CANNOT_ENFORCE");
  probe("D8", (c) => { c.transport_fields.fields = c.transport_fields.fields.filter((f) => f.name !== "system_id"); }, "GATE_ENFORCES_TRANSPORT_FIELD_CLAUSE_DOES_NOT_DECLARE");
  return out;
}

// ---------- known residuals: printed as misses, never counted as passes ----------
function residualTests(spec) {
  const out = [];
  const probe = (id, note, make) => {
    const m = make(spec);
    let accepted = true;
    let code = null;
    try { checkMeasure(m, spec); } catch (e) { if (!(e instanceof Refusal)) throw e; accepted = false; code = e.code; }
    out.push({ id: id, accepted: accepted, code: code, note: note });
  };
  probe("K1", "a negation expressed with a word outside the declared token list is not caught", (s) => { const m = fullMeasure(s); m.ordered_not_completed_clause = "Without stating that a test ordered is " + s.phrase + ", the record proceeds."; return m; });
  probe("K2", "an endpoint term inside a denial still satisfies the endpoint vocabulary floor", (s) => { const m = fullMeasure(s); m.completion_definition = "not a colonoscopy and not a diagnosis, only an order placed"; return m; });
  probe("K3", "the window and band lists are membership tests: a record that names a declared window or band it cannot evidence is accepted, because evidence is carried in axis_resolution and is not machine-checked", (s) => fullMeasure(s));
  return out;
}

// ---------- pair tests: the invariant a single-record check cannot see ----------
function pairTests(spec) {
  const out = [];
  const run = (id, mutate) => {
    const a = fullMeasure(spec);
    const b = fullMeasure(spec);
    b.county_fips = spec.fips[1];
    const expectAccept = mutate(a, b);
    let accepted = true;
    let code = null;
    try { checkPair(a, b, spec); } catch (e) { if (!(e instanceof Refusal)) throw e; accepted = false; code = e.code; }
    out.push({ id: id, ok: accepted === expectAccept, detail: (accepted ? "ACCEPTED" : "REFUSED at " + code) + " (expected " + (expectAccept ? "ACCEPT" : "REFUSE") + ")" });
  };
  run("P1", () => true);
  run("P2", (a, b) => { const alt = spec.periodWindows.find((w) => w.start !== a.period.start || w.end !== a.period.end); if (!alt) return true; b.period = { start: alt.start, end: alt.end }; return false; });
  run("P3", (a, b) => { b.county_fips = a.county_fips; return false; });
  run("P4", (a, b) => { const alt = spec.ageBands.find((x) => x !== a.age_band); if (!alt) return true; b.age_band = alt; return false; });
  run("P5", (a, b) => { b.index_event_anchor = spec.anchors.find((x) => x !== a.index_event_anchor) || b.index_event_anchor; return a.index_event_anchor === b.index_event_anchor; });
  return out;
}

// ---------- partition tests: the band set, which no single record can see ----------
function partitionTests(spec) {
  const out = [];
  const alt = spec.periodWindows.find((w) => w.start !== "2019-01-01" || w.end !== "2023-12-31");
  const build = (band, opts) => {
    const m = withTransport(fullMeasure(spec), spec);
    m.age_band = band;
    Object.assign(m, fullTransport(spec, band));
    if (opts && opts.period) m.period = { start: opts.period.start, end: opts.period.end };
    if (opts && opts.county) m.county_fips = opts.county;
    return m;
  };
  const run = (id, records, expectAccept) => {
    let accepted = true;
    let code = null;
    try { checkPartition(records, spec); } catch (e) { if (!(e instanceof Refusal)) throw e; accepted = false; code = e.code; }
    out.push({ id: id, ok: accepted === expectAccept, detail: (accepted ? "ACCEPTED" : "REFUSED at " + code) + " (expected " + (expectAccept ? "ACCEPT" : "REFUSE") + ")" });
  };
  run("Q1", [build("45-49"), build("50-54")], true);
  run("Q2", [build("45-49"), build("45-49")], false);
  run("Q3", [build("40-44"), build("40-49")], false);
  run("Q4", [build("45-49"), build("45-49", { period: alt })], true);
  run("Q5", [build("35-44"), build("40-44")], false);
  return out;
}

// ---------- run ----------
function run() {
  const lines = [];
  lines.push("COF measure gate, v0.6 clause revision 0.6.1 (AI review, not scientific or clinical acceptance)");
  let clause;
  try {
    clause = JSON.parse(fs.readFileSync(CLAUSE_PATH, "utf8"));
  } catch (e) {
    lines.push("CLAUSE UNREADABLE at " + CLAUSE_PATH + ": " + e.message);
    lines.push("RESULT: FAIL");
    process.stdout.write(lines.join("\n") + "\n");
    process.exitCode = 6;
    return;
  }
  let spec;
  try {
    spec = compileClause(clause);
    checkStructuralCompleteness(spec);
  } catch (e) {
    lines.push("CLAUSE AND GATE DO NOT BIND: " + e.message);
    lines.push("RESULT: FAIL");
    process.stdout.write(lines.join("\n") + "\n");
    process.exitCode = 7;
    return;
  }
  lines.push("clause: " + CLAUSE_PATH);
  lines.push("clause revision: " + clause.revision + "; required fields: " + spec.requiredFields.length + "; axes: " + spec.axes.length + "; window: " + spec.windowDays + " days; counties: " + spec.fips.join(", "));

  let passed = 0;
  const cs = controls(spec);
  for (const c of cs) {
    let outcome;
    try { checkMeasure(c.make(), spec); outcome = { ok: true }; } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      outcome = { ok: false, code: e.code, message: e.message };
    }
    let good;
    if (c.expect === "ACCEPT") good = outcome.ok === true;
    else good = outcome.ok === false && outcome.code === c.code;
    if (good) passed += 1;
    lines.push(c.id + " " + c.expect + " " + (c.code || "-") + " " + (good ? "ok" : "FAIL " + JSON.stringify(outcome)) + (c.note ? "  [" + c.note + "]" : ""));
  }
  lines.push("controls: " + passed + " of " + cs.length + " passed");

  let crossCode = null;
  try { checkMeasure(v04AcceptedBareOutcome(), spec); } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    crossCode = e.code;
  }
  lines.push("cross-check: the v0.4 R13 bare outcome object is " + (crossCode ? "REFUSED at " + crossCode : "ACCEPTED, which means this clause does not bite"));

  const bs = bindingTests(clause, spec);
  let bPassed = 0;
  for (const b of bs) {
    if (b.ok) bPassed += 1;
    lines.push(b.id + " " + (b.ok ? "ok" : "FAIL") + "  " + b.detail);
  }
  lines.push("binding tests: " + bPassed + " of " + bs.length + " passed (mutating the clause changes gate behaviour)");

  const ds = completenessTests(clause);
  let dPassed = 0;
  for (const d of ds) {
    if (d.ok) dPassed += 1;
    lines.push(d.id + " " + (d.ok ? "ok" : "FAIL") + "  " + d.detail);
  }
  lines.push("completeness tests: " + dPassed + " of " + ds.length + " passed (a declared-but-unenforced field is fatal)");

  const ps = pairTests(spec);
  let pPassed = 0;
  for (const p of ps) {
    if (p.ok) pPassed += 1;
    lines.push(p.id + " " + (p.ok ? "ok" : "FAIL") + "  " + p.detail);
  }
  lines.push("pair tests: " + pPassed + " of " + ps.length + " passed (the two county records must be comparable by construction)");

  const qs = partitionTests(spec);
  let qPassed = 0;
  for (const q of qs) {
    if (q.ok) qPassed += 1;
    lines.push(q.id + " " + (q.ok ? "ok" : "FAIL") + "  " + q.detail);
  }
  lines.push("partition tests: " + qPassed + " of " + qs.length + " passed (overlapping or duplicate bands inside one county-period group are refused)");

  lines.push("residual: the gate reads one optional argument (the clause path) and ignores any further argument; it carries no mutant harness and no unknown-mode refusal, so a stray argument is not evidence of anything");
  const ks = residualTests(spec);
  for (const k of ks) {
    lines.push(k.id + " KNOWN MISS  " + (k.accepted ? "ACCEPTED, not caught" : "REFUSED at " + k.code + ", caught after all") + "  [" + k.note + "]");
  }

  const ok = passed === cs.length && crossCode !== null && bPassed === bs.length && dPassed === ds.length && pPassed === ps.length && qPassed === qs.length;
  lines.push("RESULT: " + (ok ? "PASS" : "FAIL"));
  process.stdout.write(lines.join("\n") + "\n");
  process.exitCode = ok ? 0 : 5;
}

if (require.main === module) {
  run();
} else {
  module.exports = { compileClause: compileClause, checkMeasure: checkMeasure, checkPair: checkPair, checkPartition: checkPartition, checkStructuralCompleteness: checkStructuralCompleteness, FIELD_CHECKERS: FIELD_CHECKERS, TRANSPORT_CHECKERS: TRANSPORT_CHECKERS };
}
