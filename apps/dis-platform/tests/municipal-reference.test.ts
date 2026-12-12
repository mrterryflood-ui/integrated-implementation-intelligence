import assert from 'node:assert/strict';
import test from 'node:test';
import {AUSTIN_DEPARTMENTS,AUSTIN_LEVERS,isAustin,municipalBrief} from '../lib/municipal-reference';
import {publicPanoramaHandoff,readPublicPanoramaHandoff} from '../lib/public-inquiry';

test('Austin overlay preserves the 18 published levers in three groups',()=>{
 assert.equal(AUSTIN_LEVERS.length,18);
 assert.equal(new Set(AUSTIN_LEVERS.map(l=>l.label)).size,18);
 for(const theme of new Set(AUSTIN_LEVERS.map(l=>l.theme)))assert.equal(AUSTIN_LEVERS.filter(l=>l.theme===theme).length,6);
 const b=municipalBrief({city:'Austin',state:'TX',center:'Austin Public Health'})!;
 assert.equal(b.status,'SOURCE_NAVIGATION_ONLY');
 assert.equal(b.levers.length,18);
 assert.match(b.focus,/Health trends/);
 assert.match(b.question,/18-lever/);
 assert.ok(b.sources.some(s=>s.href==='https://www.austintexas.gov/health'));
});
test('every listed Austin department has a unique perspective and a reviewable question',()=>{
 assert.equal(new Set(AUSTIN_DEPARTMENTS.map(d=>d[0])).size,AUSTIN_DEPARTMENTS.length);
 assert.equal(new Set(AUSTIN_DEPARTMENTS.map(d=>d[1])).size,AUSTIN_DEPARTMENTS.length);
 for(const [center,focus] of AUSTIN_DEPARTMENTS){
  const b=municipalBrief({city:'Austin',state:'Texas',center})!;
  assert.equal(b.center,center);assert.equal(b.focus,focus);assert.ok(b.question.includes(center));
  const handoff=publicPanoramaHandoff(b.question,'Deep');
  assert.equal(handoff.ok,true);
  if(handoff.ok){const result=readPublicPanoramaHandoff(new URL(handoff.href,'https://example.test').hash);assert.equal(result.ok,true);if(result.ok)assert.equal(result.question,b.question);}
 }
});
test('nationwide discovery does not import the Austin framework into an unrelated locality',()=>{
 const b=municipalBrief({city:'Austin',state:'MN',center:'Austin Public Health'})!;
 assert.equal(b.austin,false);assert.equal(b.center,'Community-wide');assert.equal(b.levers.length,0);
 assert.ok(b.sources.some(s=>s.href==='https://www.usa.gov/state-local-governments/'));
 assert.ok(b.sources.some(s=>s.href==='https://211.org/about-us/your-local-211'));
 assert.ok(b.sources.every(s=>['https://www.usa.gov','https://211.org','https://data.census.gov','https://www.cdc.gov'].includes(new URL(s.href).origin)));
 assert.match(b.question,/No local framework has been loaded/);
});
test('invalid or sensitive-looking place fields do not produce an inquiry',()=>{
 for(const city of ['','78702','123 Main St','name@example.com','<script>','A'.repeat(81)])assert.equal(municipalBrief({city,state:'TX',center:''}),null);
 assert.equal(municipalBrief({city:'Austin',state:'',center:''}),null);
 assert.equal(isAustin({city:' Austin ',state:' texas ',center:''}),true);
});
test('unrecognized department is not falsely represented as an official entity',()=>{
 const b=municipalBrief({city:'Austin',state:'TX',center:'Unverified department'})!;
 assert.equal(b.center,'Community-wide');assert.ok(!b.question.includes('Unverified department'));
});
