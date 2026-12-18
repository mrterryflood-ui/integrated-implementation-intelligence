import test from 'node:test';
import assert from 'node:assert/strict';
import {panoramaAccessHelp} from '../lib/panorama-access-help.ts';

test('local access instructions explain authority, expiry and consent without deciding eligibility',()=>{
 for(const question of ['How are Panorama stakeholders selected and given permission?', 'How can I join a workspace?', 'who grants stakeholder permissions?']){
  const result=panoramaAccessHelp(question);
  assert.ok(result);
  assert.match(result.answer,/does not grant access/);
  assert.match(result.steps[2].description,/30 days/);
  for(const step of result.steps)assert.equal(new URL(result.sources[step.source].url).hostname,'www.dynamicintel.io');
 }
 for(const other of ['What is housing eligibility?', 'How are stakeholders selected for research?', 'Can I join a shelter in Panorama?', 'How do I get medical access?'])assert.equal(panoramaAccessHelp(other),null);
});
