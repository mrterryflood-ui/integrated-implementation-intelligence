import test from "node:test";
import assert from "node:assert/strict";
import {
  EVIDENCE_REVIEWED_ON,
  FALLBACK_PAGE_EVIDENCE,
  PANORAMA_EVIDENCE_SOURCES,
  PANORAMA_PAGE_EVIDENCE,
  getPageEvidence,
  type PageEvidenceSource,
} from "../lib/panorama-page-evidence";

test("route evidence uses the most specific complete route and isolates query content", () => {
  assert.equal(getPageEvidence("/research-program/method-validation").pathPrefix, "/research-program/method-validation");
  assert.equal(getPageEvidence("/research-program/evidence-action/nested/").pathPrefix, "/research-program/evidence-action");
  assert.equal(getPageEvidence("/workspace/case?record=private#details").pathPrefix, "/workspace/case");
  assert.equal(getPageEvidence("/workspace-extra"), FALLBACK_PAGE_EVIDENCE);
  assert.equal(getPageEvidence("/unknown"), FALLBACK_PAGE_EVIDENCE);
  assert.equal(getPageEvidence("/"), PANORAMA_PAGE_EVIDENCE.find(x => x.pathPrefix === "/"));
  assert.equal(getPageEvidence("/?question=private-sensitive-input"), getPageEvidence("/"));
  assert.doesNotMatch(JSON.stringify(getPageEvidence("/workspace/case?record=private-sensitive-input")), /private-sensitive-input/);
  for (const invalid of [null, undefined, "", "https://example.org/privacy", "//example.org/privacy"]) {
    assert.equal(getPageEvidence(invalid), FALLBACK_PAGE_EVIDENCE);
  }
});

test("public design evidence separates supported rationale, source limits and capability claims", () => {
  assert.equal(EVIDENCE_REVIEWED_ON, "2026-12-08");
  const records = Object.values(PANORAMA_EVIDENCE_SOURCES);
  assert.equal(new Set(records.map(x => x.id)).size, records.length);
  assert.equal(new Set(PANORAMA_PAGE_EVIDENCE.map(x => x.pathPrefix)).size, PANORAMA_PAGE_EVIDENCE.length);
  const knownSources = new Set<PageEvidenceSource>(records);
  for (const source of records) {
    const url = new URL(source.url);
    assert.equal(url.protocol, "https:");
    assert.equal(url.username, "");
    assert.equal(url.password, "");
    assert.ok(source.title && source.publisher && source.supports && source.limits && source.kind);
    assert.ok(source.year === null || (Number.isInteger(source.year) && source.year <= 2026));
  }
  for (const page of [...PANORAMA_PAGE_EVIDENCE, FALLBACK_PAGE_EVIDENCE]) {
    assert.ok(page.summary && page.designRationale && page.drivers.length && page.limitations.length);
    assert.match(page.designRationale, /^Product decision:/);
    assert.ok(["public-preview", "pilot", "co-build"].includes(page.status));
    for (const source of page.sources) assert.ok(knownSources.has(source));
  }
  assert.match(PANORAMA_EVIDENCE_SOURCES.ahcEvaluation.limits, /mixed/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.deidentification.limits, /not an HHS safe harbor/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.identity.limits, /link alone does not verify/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.hematuria.limits, /not a diagnosis/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.maternalWarningSigns.supports, /immediate medical care/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.maternalWarningSigns.limits, /does not validate/);
  assert.ok(getPageEvidence('/').sources.includes(PANORAMA_EVIDENCE_SOURCES.maternalWarningSigns));
  assert.match(PANORAMA_EVIDENCE_SOURCES.emergencyGuidance.limits, /not exhaustive/);
  assert.match(PANORAMA_EVIDENCE_SOURCES.safeguarding.limits, /cannot erase browsing history/);
});

test("each current public page and Core-5 entry has an explicit mapping", () => {
  for (const path of ["/", "/austin", "/marketplace", "/privacy", "/tour", "/workspace", "/workspace/case", "/voices/review", "/council", "/rosetta", "/planning", "/integrations", "/coverage", "/collaborate", "/research-program", "/research-program/method-validation", "/research-program/evidence-action", "/decision-lab", "/showcase/connected-wraparound", "/showcase/wichita-wraparound", "/realty-atlas"]) {
    assert.equal(getPageEvidence(path).pathPrefix, path, `Missing deliberate mapping: ${path}`);
  }
  const uncited = getPageEvidence("/decision-lab");
  assert.equal(uncited.sources.length, 0);
  assert.match(uncited.limitations.join(" "), /No external validation/);
});


test("Austin source guide connects the real city measures, resources and story without asserting referrals", () => {
  const page = getPageEvidence("/austin");
  assert.equal(page.pathPrefix, "/austin");
  assert.equal(page.guideUpdatedOn, "2026-12-14");
  assert.ok(page.sources.includes(PANORAMA_EVIDENCE_SOURCES.austinMobilityData));
  assert.ok(page.sources.includes(PANORAMA_EVIDENCE_SOURCES.austinMobility));
  assert.ok(page.sources.includes(PANORAMA_EVIDENCE_SOURCES.childcareAvailability));
  assert.ok(page.sources.includes(PANORAMA_EVIDENCE_SOURCES.texas211));
  assert.equal(page.sources.length, 9);
  assert.match(page.limitations.join(" "), /fictional/);
  assert.match(page.limitations.join(" "), /direct confirmation/);
  assert.match(page.limitations.join(" "), /not an accepted referral/);
  assert.equal(getPageEvidence("/austin-extra"), FALLBACK_PAGE_EVIDENCE);
});
