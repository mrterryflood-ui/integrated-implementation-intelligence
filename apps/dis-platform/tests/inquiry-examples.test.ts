import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import InquiryExamplesPanel from "../app/inquiry-examples-panel";
import {
  findInquiryExample,
  INQUIRY_EXAMPLES,
  renderInquiryExampleBrief,
} from "../lib/inquiry-examples";

test("published examples retain distinct identities, original source links, and explicit proposal status", () => {
  assert.deepEqual(INQUIRY_EXAMPLES.map((example) => example.id), [
    "oral_health_glycemic", "whole_life_navigation", "school_policy_learning",
  ]);
  const expectedDois: Record<string, string> = {
    "BIO-04": "10.1002/14651858.CD004714.pub4",
    "BIO-05": "10.1001/jama.2013.282431",
    "WL-02": "10.1370/afm.250265",
    "WL-04": "10.18043/001c.94877",
    "WL-05": "10.1097/MLR.0000000000002144",
    "WL-07": "10.1001/jamanetworkopen.2020.0701",
    "WL-09": "10.1186/s43058-024-00619-3",
    "WL-10": "10.1186/s12966-022-01345-6",
    "WL-11": "10.1186/s12966-025-01776-x",
    "WL-12": "10.1123/jpah.2019-0595",
  };
  for (const example of INQUIRY_EXAMPLES) {
    assert.equal(example.status, "ILLUSTRATIVE_PROPOSED_INVESTIGATION");
    assert.ok(example.question.length < 1200, "question fits the existing inquiry input");
    assert.equal(new Set(example.sources.map((source) => source.id)).size, example.sources.length);
    assert.equal(new Set(example.evidence.map((point) => point.id)).size, example.evidence.length);
    for (const source of example.sources) {
      assert.equal(source.doi, expectedDois[source.id]);
      assert.equal(new URL(source.url).protocol, "https:");
      assert.ok(source.citation.includes(source.doi));
      assert.equal(source.status, "PUBLISHED_SOURCE_REPORT");
      assert.match(source.reviewedOn, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(source.reviewDepth.length > 20);
    }
    for (const point of example.evidence) {
      assert.ok(example.sources.some((source) => source.id === point.sourceId));
      assert.ok(point.limitations);
    }
  }
  assert.equal(findInquiryExample("not-a-registered-study"), undefined);
  assert.equal(findInquiryExample(" oral_health_glycemic"), undefined);
});

test("evidence contrasts preserve time, overlap, denominator and endpoint qualifications", () => {
  const oral = findInquiryExample("oral_health_glycemic")!;
  const oralText = renderInquiryExampleBrief(oral);
  assert.match(oralText, /six-month pooled mean difference of −0\.30 percentage points/);
  assert.match(oralText, /trial is included in the Cochrane review/);
  assert.match(oralText, /−0\.05 percentage points/);
  const navigation = renderInquiryExampleBrief(findInquiryExample("whole_life_navigation")!);
  assert.match(navigation, /1,224 patients referred; 461 reached \(37\.7%\)/);
  assert.match(navigation, /400 with at least one need resolved OR resolution in progress/);
  assert.match(navigation, /32\.7% of all referred; 86\.8% of reached/);
  assert.match(navigation, /not a head-to-head ranking or proof of equivalence/);
  assert.match(navigation, /approximately 30–31%/);
  const school = renderInquiryExampleBrief(findInquiryExample("school_policy_learning")!);
  assert.match(school, /not directly measured student activity/);
  assert.match(school, /93\.4% posterior probability of noninferiority/);
  assert.match(school, /−7\.48 scheduled minutes\/week \(95% credible interval −19\.18 to 4\.10\)/);
  assert.match(school, /−16\.4-minute margin/);
  assert.match(school, /interval crosses the margin.*interval-based rule does not demonstrate noninferiority/);
  assert.match(school, /authors retain a favorable overall conclusion/);
  assert.match(school, /same trial, not independent confirmations/);
  assert.match(school, /12-school trial, with 1,502 children participating/);
  assert.match(school, /accelerometer-measured increase of 3\.0 minutes.*per school day.*95% CI 2\.2–3\.8/);
  assert.match(school, /student-activity endpoint from the earlier trial, not the 61-school scheduling endpoint or the 48-school adaptation comparison/);
  assert.match(school, /Benefits to learners in the proposed local setting/);
  assert.doesNotMatch(school, /96%|noninferiority margin was not independently appraised|Not established: Actual learner activity/);
  assert.match(school, /not add 12, 61 and 48 schools as a deduplicated total/);
});

test("reusable brief retains sources, limitations, choices and proposed responsibilities without mutation", () => {
  for (const example of INQUIRY_EXAMPLES) {
    const before = JSON.stringify(example);
    const brief = renderInquiryExampleBrief(example);
    assert.match(brief, /not Panorama results/);
    assert.match(brief, /not a live retrieval timestamp/);
    assert.ok(brief.includes(example.question));
    assert.ok(brief.includes(example.challenge));
    assert.ok(brief.includes(example.measurement.denominatorsAndTiming));
    for (const point of example.evidence) {
      assert.ok(brief.includes("[" + point.sourceId + "] " + point.label));
      assert.ok(brief.includes(point.finding));
      assert.ok(brief.includes(point.limitations));
    }
    for (const source of example.sources) {
      assert.ok(brief.includes(source.url));
      assert.ok(brief.includes(source.doi));
      assert.ok(brief.includes(source.reviewDepth));
    }
    for (const choice of example.userChoices) {
      assert.ok(brief.includes(choice.reason));
      for (const option of choice.options) assert.ok(brief.includes(option));
    }
    for (const item of example.sustainment) assert.ok(brief.includes(item.action));
    assert.equal(JSON.stringify(example), before);
  }
});

test("brief rendering rejects orphaned or ambiguous citations and unsafe source URLs", () => {
  const example = INQUIRY_EXAMPLES[0];
  assert.throws(() => renderInquiryExampleBrief({...example, sources: example.sources.slice(1)}), /missing source/);
  assert.throws(() => renderInquiryExampleBrief({...example, sources: [...example.sources, example.sources[0]]}), /unique/);
  assert.throws(() => renderInquiryExampleBrief({...example, sources: [{...example.sources[0], url: "http://example.org"}, example.sources[1]]}), /HTTPS/);
  assert.throws(() => renderInquiryExampleBrief({...example, sources: [{...example.sources[0], doi: "unverified"}, example.sources[1]]}), /DOI/);
});

test("panel renders a labeled native selector, closed disclosures and explicit local handoff actions", () => {
  let callbackCount = 0;
  const html = renderToStaticMarkup(createElement(InquiryExamplesPanel, {
    onUseQuestion: () => { callbackCount++; },
    onUseBrief: () => { callbackCount++; },
  }));
  assert.equal(callbackCount, 0, "rendering an example must not initiate a handoff");
  assert.match(html, /<label for="[^"]+">.*Choose an example/);
  assert.match(html, /<select[^>]+aria-describedby=/);
  assert.equal((html.match(/<option /g) || []).length, 3);
  assert.equal((html.match(/<details/g) || []).length, 5);
  assert.doesNotMatch(html, /<details[^>]+open/);
  assert.match(html, /Use this investigation brief/);
  assert.match(html, /Use question only/);
  assert.match(html, /not results produced by Panorama/);
  assert.match(html, /role="status"/);
  assert.ok(html.includes(INQUIRY_EXAMPLES[0].sources[0].url));
  const questionOnly = renderToStaticMarkup(createElement(InquiryExamplesPanel, {onUseQuestion: () => {}}));
  assert.match(questionOnly, /Use this question/);
  assert.doesNotMatch(questionOnly, /Use this investigation brief/);
});
