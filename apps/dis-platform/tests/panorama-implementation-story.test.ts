import test from 'node:test';
import assert from 'node:assert/strict';
import {IMPLEMENTATION_REASON_IDS,PANORAMA_IMPLEMENTATION_STORY,PANORAMA_IMPLEMENTATION_SOURCES} from '../lib/panorama-implementation-story';
import {IMPLEMENTATION_TERMS} from '../lib/implementation-science';

test('all eight implementation barriers retain stable identity and a response and measure in both languages',()=>{
 assert.equal(IMPLEMENTATION_REASON_IDS.length,8);
 assert.equal(new Set(IMPLEMENTATION_REASON_IDS).size,8);
 for(const lang of ['en','es'] as const){
  const copy=PANORAMA_IMPLEMENTATION_STORY[lang];
  assert.deepEqual(copy.reasons.map(r=>r.id),[...IMPLEMENTATION_REASON_IDS]);
  assert.equal(new Set(copy.reasons.map(r=>r.title)).size,8);
  for(const reason of copy.reasons)for(const field of [reason.title,reason.challenge,reason.response,reason.measure])assert.ok(field.trim().length>10);
  assert.ok(copy.usual.trim()&&copy.alternative.trim()&&copy.compareMeasure.trim()&&copy.boundary.trim());
 }
 assert.match(PANORAMA_IMPLEMENTATION_STORY.en.boundary,/not a forecast/);
 assert.match(PANORAMA_IMPLEMENTATION_STORY.en.boundary,/credible evaluation/);
 assert.match(PANORAMA_IMPLEMENTATION_STORY.en.compareMeasure,/only when authorized and available/);
 assert.match(PANORAMA_IMPLEMENTATION_STORY.es.boundary,/no una predicción/);
 assert.equal(new Set(PANORAMA_IMPLEMENTATION_SOURCES.map(s=>s.url)).size,PANORAMA_IMPLEMENTATION_SOURCES.length);
 for(const source of PANORAMA_IMPLEMENTATION_SOURCES)assert.equal(new URL(source.url).protocol,'https:');
});

test('Rosetta preserves scientific counterfactual meaning and distinct contextual definitions',()=>{
 const terms=IMPLEMENTATION_TERMS;
 assert.equal(new Set(terms.map(t=>t.id)).size,terms.length);
 const counterfactual=terms.find(t=>t.id==='counterfactual');
 assert.ok(counterfactual);
 assert.match(counterfactual.definition,/only one path is observed/);
 for(const id of ['context-completion','context-access','context-readiness','context-fidelity','context-sustainment','context-value']){
  const term=terms.find(t=>t.id===id);
  assert.ok(term,id);
  assert.ok(term.definition.length>80&&term.boundary.length>80);
 }
 const completion=terms.find(t=>t.id==='context-completion');
 assert.match(completion!.definition,/transportation/);
 assert.match(completion!.definition,/education/);
 assert.match(completion!.definition,/clinical care/);
 assert.match(completion!.boundary,/cannot silently become proof/);
});
