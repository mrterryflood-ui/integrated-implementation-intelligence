import assert from "node:assert/strict";
import test from "node:test";
import {
  PANORAMA_STAKEHOLDERS,
  COUNCIL_JOURNEYS,
} from "../lib/council-stakeholder-journeys";
import {
  advance,
  followupWarning,
  settings,
  decisionPrompt,
  compare,
  interactions,
  selectSupport,
  storyGoal,
  suggest,
  type Stage,
} from "../lib/panorama-impact";

test("all registered perspectives carry authority and a measure across each household", () => {
  assert.equal(PANORAMA_STAKEHOLDERS.length, 28);
  for (const p of PANORAMA_STAKEHOLDERS) {
    const { role, detail, tools } = selectSupport(p.id);
    assert.ok(
      role.authority && role.contribution && detail.measure && tools.length,
      p.id,
    );
    for (const j of COUNCIL_JOURNEYS)
      assert.ok(storyGoal(j.id) && role.questions[j.id]);
  }
});
test("unfamiliar goal suggests possible barriers without inventing expertise", () => {
  assert.deepEqual(
    suggest("A museum has a waiting list for a late shift and no internet")
      .risks,
    ["schedule", "capacity", "access"],
  );
  assert.deepEqual(suggest("Design a rain garden").risks, []);
  assert.notEqual(suggest("chest pain").route.safety, "routine");
  assert.equal(interactions(["capacity", "schedule", "access"]).length, 2);
});
test("delivery is not benefit, withdrawn remains terminal, failures can reopen", () => {
  let h: Stage[] = ["start"];
  assert.deepEqual(advance(h, "benefit"), h);
  for (const step of [
    "request",
    "miss",
    "request",
    "accept",
    "deliver",
    "reopen",
    "request",
    "withdraw",
  ] as const) {
    const next = advance(h, step);
    assert.equal(next.length, h.length + 1);
    h = next;
  }
  assert.equal(advance(h, "request"), h);
});
test("staff comparator isolates technology and ignores the ideal for attribution", () => {
  const rows = [
    ["100", "40"],
    ["200", "60"],
    ["300", "70"],
    ["700", "99"],
  ].map(([cost, count]) => ({ cost, count }));
  const result = compare(rows, "100", "15")!;
  assert.equal(result[0].extra, 30);
  assert.equal(result[1].extra, 10);
  assert.equal(result[1].roi, 50);
  assert.equal(result[1].per, 10);
  assert.equal(compare(rows, "100", "")![1].net, null);
  assert.equal(compare(rows, "100", "0")![1].net, -100);
  for (const invalid of ["", "0", "-100", "2.2", "1e9", "90"])
    assert.equal(compare(rows, invalid, "10"), null);
  rows[2] = { cost: "200", count: "60" };
  assert.equal(compare(rows, "100", "10")![1].roi, null);
  assert.equal(compare(rows, "100", "10")![1].per, null);
  rows[2].count = "";
  assert.equal(compare(rows, "100", "10"), null);
});
test("each perspective faces a different local decision in each institution", () => {
  const prompts = PANORAMA_STAKEHOLDERS.flatMap(({ id }) =>
    (["austin", "learning", "care"] as const).map((s) => decisionPrompt(s, id, "marcus")),
  );
  assert.equal(new Set(prompts).size, 84);
  assert.ok(prompts.every((p) => p.endsWith("?")));
});

test("Austin checks both commitments and preserves existing intake", () => {
  const a = settings.austin;
  assert.match(a.goal, /5:00 pm.*45-minute.*5:45 pm.*15-minute.*5:30 pm/);
  for (const name of [
    "City Workforce Development and Childcare",
    "Workforce Solutions Capital Area",
    "Texas Child Care Connection",
    "CapMetro",
    "LEMI",
  ]) assert.ok(a.asset.includes(name));
  assert.match(a.asset, /Keep existing intake.*No partnership/);
  assert.match(a.added, /same staff.*owner.*callback.*fallback/);
  assert.match(a.measure, /30 days.*completed shift and on-time pickup.*planned shift days/);
  assert.match(a.measure, /repeat contacts and staff minutes/);
  assert.match(a.decision, /anonymous recurring patterns.*service hours/);
});

test("a proposed handoff identifies missing follow-up fields without inventing an owner", () => {
  assert.match(followupWarning("   ", ""), /responsible role and a review date/);
  assert.match(followupWarning("Navigator", ""), /Add a review date in Options/);
  assert.match(followupWarning("", "2027-01-14"), /Add a proposed responsible role in Options/);
  assert.equal(followupWarning("Navigator", "2027-01-14"), "");
});
