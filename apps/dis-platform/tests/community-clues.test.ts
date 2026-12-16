import assert from "node:assert/strict";
import test from "node:test";
import { communityClues } from "../lib/community-clues";

test("a mismatched color remains visible alongside Austin evidence and independent choices", () => {
  const result = communityClues("yellow breast cancer bus at El Buen");
  assert.ok(result);
  assert.match(result.title, /Possible match.*Lone Star Circle of Care.*Big Pink Bus/);
  assert.match(result.conflict, /color conflicts/);
  assert.match(result.question, /another vehicle/);
  assert.match(result.explanation, /December 11, 2026.*December 16, 2026.*does not establish current availability/);
  assert.deepEqual(result.pathways.map(p => p.label), [
    "Explore a partnership", "Research the evidence", "Find the service", "Wrong match",
  ]);
  assert.ok(result.pathways.every(p => p.next.length > 30));
  assert.equal(result.sources.length, 3);
  assert.ok(result.sources.every(s => new URL(s.href).origin === "https://lonestarcares.org"));
});

test("prior operator and current host are distinct even with punctuation or missing spaces", () => {
  for (const q of ["Wasn’t it Seton’s Big Pink Bus?", "LoneStar pink bus Austin", "mobile mammography at El-Buen", "Austin mammogram van", "Texas Lone Star has a pink cancer bus at El Buen"]) {
    const result = communityClues(q);
    assert.ok(result, q);
    assert.match(result.explanation, /Ascension Seton was the previous operator/, q);
    assert.match(result.explanation, /clinic at El Buen Samaritano/, q);
    assert.doesNotMatch(result.conflict, /color conflicts/);
  }
});

test("Spanish preserves the uncertainty, public references and choices", () => {
  const result = communityClues("¿El autobús amarillo de mamografías en El Buen?");
  assert.ok(result);
  assert.match(result.title, /Posible coincidencia/);
  assert.match(result.conflict, /color no coincide/);
  assert.match(result.question, /otro vehículo/);
  assert.equal(result.pathways.length, 4);
  assert.deepEqual(result.sources.map(s => s.href), communityClues("Big Pink Bus")?.sources.map(s => s.href));
});

test("partial, contradictory and rejected matches withhold operator and actions", () => {
  for (const q of ["I do not mean the Big Pink Bus at El Buen", "Big Pink Bus in Portland, Oregon", "The Big Pink Bus in Boise", "yellow bus", "pink cancer bus", "mobile mammograms", "El Buen and Lone Star", "Yellow breast cancer bus in Dallas at El Buen", "not the Big Pink Bus at El Buen", "mammogram bus at El Buen, not Austin", "Big Pink Bus Austin MN", "No era el Big Pink Bus", "otro autobús de mamografías en El Buen"]) {
    const result = communityClues(q);
    assert.ok(result, q);
    assert.equal(result.sources.length, 0, q);
    assert.equal(result.pathways.length, 0, q);
    assert.doesNotMatch(JSON.stringify(result), /Lone Star|Big Pink Bus|lonestarcares/, q);
  }
});

test("unrelated, safety-priority and oversized inputs leave first contact in control", () => {
  for (const q of ["", "I need a bus to El Buen for groceries", "Blue mobile phone", "El Buen food pantry", "Austin yellow school bus", "bus route to Lone Star", "El Buen mammogram bus chest pain", "Big Pink Bus dolor de pecho", "Big Pink Bus " + "a".repeat(2400)]) {
    assert.equal(communityClues(q), null, q.slice(0, 40));
  }
  assert.doesNotMatch(JSON.stringify(communityClues("Big Pink Bus user@example.org")), /user@example/);
});
