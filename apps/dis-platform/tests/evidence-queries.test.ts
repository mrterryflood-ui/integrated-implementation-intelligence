import assert from "node:assert/strict";
import test from "node:test";
import { evidenceQueries } from "../lib/evidence-queries";

test("public search keeps international terms, punctuation and operators inside one parameter", () => {
  for (const topic of [
    "salud materna & transporte",
    "糖尿病 + seguimiento",
    "سرطان الثدي",
    "HIV/AIDS #prevention &sort=bad",
    "COVID-19 OR type 2 diabetes",
  ]) {
    const choices = evidenceQueries(topic);
    const urls = choices.map((item) => new URL(item.href));
    assert.deepEqual(urls.map((u) => u.origin + u.pathname), [
      "https://pubmed.ncbi.nlm.nih.gov/",
      "https://clinicaltrials.gov/search",
      "https://scholar.google.com/scholar",
      "https://www.cdc.gov/media/releases/",
      "https://www.fda.gov/news-events/fda-newsroom/press-announcements",
    ]);
    assert.deepEqual([...urls[0].searchParams], [["term", topic], ["sort", "pubdate"]]);
    assert.deepEqual([...urls[1].searchParams], [["term", topic]]);
    assert.deepEqual([...urls[2].searchParams], [["q", topic]]);
    assert.ok(urls.every((u) => !u.hash && !u.username && !u.password));
    assert.ok(urls.slice(3).every((u) => !u.search));
    assert.ok(choices.every((item) => item.label && item.note));
  }
});

test("no links for blank, malformed, overlong or potentially identifying topics", () => {
  for (const topic of [
    "", "  ", "123", "a".repeat(181), "test\ncase", "test\u202ecase",
    "name@example.org", "name＠example.org", "https://example.org",
    "call (512) 555-0101", "case １２３４５", "DOB 3/2/89", "MRN AA",
    "me llamo Rosa", "fecha de nacimiento", "password=hidden",
  ]) assert.deepEqual(evidenceQueries(topic), []);
});
