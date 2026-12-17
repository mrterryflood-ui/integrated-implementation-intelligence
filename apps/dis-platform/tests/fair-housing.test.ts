import test from 'node:test';
import assert from 'node:assert/strict';
import {fairHousing} from '../lib/fair-housing';

test('offer real contacts for possible housing discrimination without deciding the case',()=>{
 for(const q of ['I applied for HUD assisted housing and feel like I was discriminated against and didn’t get it. What can I do?', 'Section 8 turned me down because of my disability','The landlord treated us differently','Me negaron vivienda y me discriminaron','I need shelter tonight after HUD denied my application']){
  const g=fairHousing(q)?.guidance;
  assert.ok(g,q);
  assert.match(g.steps[1].description,/1-800-669-9777/);
  assert.equal(g.steps.length,2);
  assert.match(fairHousing(q+' Austin, Texas')!.guidance.steps[2].description,/512-974-3251/);
  assert.equal(fairHousing(q+' Denver, CO')!.guidance.sources.length,2);
 }
 assert.equal(fairHousing('Me negaron vivienda y me discriminaron')?.es,true);
 for(const q of ['I need housing','Job discrimination','Housing discrimination statistics','I have chest pain and HUD denied housing'])assert.equal(fairHousing(q),null,q);
});
