import test from "node:test";
import assert from "node:assert/strict";
import {buildResearchProgram,type ResearchProgramSpec} from "../lib/research-program";
import {jacksonCancerCase,unsourcedResearchCase} from "../lib/jackson-cancer-case";

/**
 * Cross-county doctrine closure test (ledger G13; AI-authored, unverified by human - not scientific
 * acceptance, not clinical acceptance, no patient benefit claimed or measured).
 *
 * This is the smallest test the G13 closure condition names: a colorectal programme authored for a site other
 * than Jackson must receive the same cancer doctrine as the Jackson colorectal programme. It is written
 * against the exported ResearchProgramSpec type because no shipped builder can produce a non-Jackson case id.
 */

const jacksonColorectal=buildResearchProgram(jacksonCancerCase("colorectal"));
const harrisColorectal=buildResearchProgram({...jacksonCancerCase("colorectal"),id:"harris-tx-late-stage-colorectal"} as ResearchProgramSpec);
const primaryDistal=(p:typeof jacksonColorectal)=>p.successMeasures.find(x=>x.role==="PRIMARY_DISTAL")!.name;

test("a non-Jackson colorectal programme receives the same cancer doctrine as the Jackson colorectal programme",()=>{
  assert.equal(primaryDistal(harrisColorectal),"Late-stage diagnosis burden by cancer site");
  assert.equal(harrisColorectal.pathway.length,jacksonColorectal.pathway.length);
  assert.equal(harrisColorectal.successMeasures.length,jacksonColorectal.successMeasures.length);
  assert.equal(harrisColorectal.interpretationGuardrails.length,jacksonColorectal.interpretationGuardrails.length);
  assert.deepEqual(harrisColorectal.pathway.map(x=>x.stage),jacksonColorectal.pathway.map(x=>x.stage));
});

test("the shipped Jackson cells keep the doctrine they had before the selector changed",()=>{
  assert.equal(primaryDistal(jacksonColorectal),"Late-stage diagnosis burden by cancer site");
  assert.equal(primaryDistal(buildResearchProgram(jacksonCancerCase("breast"))),"Late-stage diagnosis burden by cancer site");
  const allSites=buildResearchProgram(jacksonCancerCase("general"));
  assert.equal(primaryDistal(allSites),"Late-stage diagnosis burden by cancer site");
  assert.equal(allSites.interpretationGuardrails.length,jacksonColorectal.interpretationGuardrails.length);
});

test("a service study with no declared condition keeps the generic doctrine",()=>{
  const p=buildResearchProgram(unsourcedResearchCase("How can we reduce missed public services?","Another City"));
  assert.equal(primaryDistal(p),"Relevant beneficiary or system outcome");
  assert.ok(p.interpretationGuardrails.length<jacksonColorectal.interpretationGuardrails.length);
  assert.ok(p.pathway.length<jacksonColorectal.pathway.length);
});

test("an unrecognised case id at a declared clinical site keeps the cancer doctrine (fail-closed)",()=>{
  const p=buildResearchProgram({...jacksonCancerCase("colorectal"),id:"unknown-site-late-stage-colorectal"} as ResearchProgramSpec);
  assert.equal(primaryDistal(p),"Late-stage diagnosis burden by cancer site");
});
