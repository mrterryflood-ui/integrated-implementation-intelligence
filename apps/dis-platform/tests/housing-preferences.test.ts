import test from "node:test";
import assert from "node:assert/strict";
import { HOUSING_LANES, laneQuery, normalizePlaces, type HousingKind, type HousingPlace } from "../lib/housing-finder";
import {
  emptyHousingPreferences as base, evaluateHousingPreferences, hudPreferenceFields,
  readHudPreferenceEvidence, relevantHousingSource, type HousingPreferences,
} from "../lib/housing-preferences";

const attrs = { PROJECT: "Property A", STD_ADDR: "1 Example Street", STD_CITY: "Austin", STD_ST: "TX",
  STD_ZIP5: "78702", CURCNTY: "453", N_UNITS: 8, N_0BR: 0, N_1BR: 3, N_2BR: 5, N_3BR: 0, N_4BR: 0, INC_CEIL: "2" };
const record = (extra: Record<string, unknown> = {}, kind: HousingKind = "tax-credit") =>
  normalizePlaces(kind, { features: [{ attributes: { ...attrs, ...extra } }] }, "zip")[0];
const evaluate = (place: HousingPlace, preferences: Partial<HousingPreferences>) =>
  evaluateHousingPreferences(place, { ...base, ...preferences });

test("only the LIHTC query requests the schema-verified project inputs", () => {
  for (const lane of HOUSING_LANES) {
    const fields = new URL(laneQuery(lane, { zip: "78702" })).searchParams.get("outFields")!.split(",");
    assert.ok(fields.includes("OBJECTID"));
    for (const name of hudPreferenceFields) assert.equal(fields.includes(name), lane.kind === "tax-credit");
  }
  assert.equal(record({OBJECTID:29}).sourceObjectId,29);
  assert.equal(record({OBJECTID:"29/data"}).sourceObjectId,undefined);
});

test("property size and project election can match independently of availability or household eligibility", () => {
  const place = record();
  const fit = evaluate(place, { bedrooms: 2, incomeElection: "60" });
  assert.equal(fit.status, "match");
  assert.match(fit.checks[0].detail, /5 units/);
  assert.match(fit.checks[1].detail, /specific unit and household size/);
  assert.equal(evaluate(place, { bedrooms: 0 }).status, "excluded");
  assert.equal(evaluate(place, { incomeElection: "50" }).status, "excluded");
  assert.equal(evaluate(record({ INC_CEIL: "3" }), { incomeElection: "average" }).status, "match");
});

test("unreported counts, sentinel values, contradictory totals and unusable codes stay unknown", () => {
  for (const source of [
    { N_2BR: null }, { N_2BR: -1 }, { N_2BR: 0 }, { N_2BR: 12 }, { N_2BR: "" }, { N_2BR: 1.5 },
    { N_0BR: 0, N_1BR: 0, N_2BR: 0, N_3BR: 0, N_4BR: 0, N_UNITS: 279 },
  ]) assert.equal(evaluate(record(source), { bedrooms: 2 }).status, "unknown");
  for (const code of [null, "", "9", "60", "__proto__", "unknown"]) {
    assert.equal(evaluate(record({ INC_CEIL: code }), { incomeElection: "60" }).status, "unknown");
  }
  assert.equal(readHudPreferenceEvidence({ N_UNITS: 2, N_0BR: 1 }).bedrooms[0], 1);
});

test("voucher, accessible features and transit require individual verification and never satisfy a filter by default", () => {
  const place = record({ TRGT_DIS: "1", RENTASSIST: "1", LAT: 30, LON: -97 });
  for (const which of ["voucher", "accessibility", "transit"] as const) {
    assert.equal(evaluate(place, { bedrooms: 2, [which]: true }).status, "unknown");
    assert.equal(evaluate(place, { [which]: true, includeUnknown: true }).status, "unknown");
  }
  assert.equal(evaluate(place, { bedrooms: 3, voucher: true, includeUnknown: true }).status, "excluded");
  const office = record({ FORMAL_PARTICIPANT_NAME: "Example Authority", HA_PROGRAM_TYPE: "Section 8", SECTION8_UNITS_CNT: 100 }, "housing-authority");
  assert.equal(evaluate(office, { voucher: true }).status, "unknown");
  assert.equal(evaluate(office, { bedrooms: 2 }).status, "unknown");
});

test("older API responses, non-LIHTC records and unmapped ZIPs safely omit unsupported evidence", () => {
  const { preferenceEvidence: _unused, ...legacy } = record();
  assert.equal(evaluate(legacy, { bedrooms: 2 }).status, "unknown");
  assert.deepEqual(evaluate(legacy, {}), { status: "match", checks: [] });
  const publicRecord = record({ PROJECT_NAME: "Public A", PCT_BED2: 90 }, "public-housing");
  assert.equal(evaluate(publicRecord, { bedrooms: 2 }).status, "unknown");
  assert.equal(relevantHousingSource("78702", [legacy]), "austin");
  assert.equal(relevantHousingSource("78702", [{ ...legacy, scope: "county" }]), null);
  assert.equal(relevantHousingSource("28472", [record({ STD_ST: "NC", STD_CITY: "Whiteville", STD_ZIP5: "28472", CURCNTY: "047" })]), "ecs");
  assert.equal(relevantHousingSource("28301", [record({ STD_ST: "NC", STD_CITY: "Fayetteville", STD_ZIP5: "28301", CURCNTY: "051" })]), null);
  assert.equal(relevantHousingSource("78702", []), null);
});
