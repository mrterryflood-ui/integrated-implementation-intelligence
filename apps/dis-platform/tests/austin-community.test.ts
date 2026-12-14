import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAustinRows,austinInquiry} from '../lib/austin-community';
test('tract data retains identifiers, nulls and zero without fabrication',()=>{
 const row=normalizeAustinRows([{geoid:'48453001311',name:'Census Tract 13.11',total_population:'123',total_population_moe:'21',med_hh_income:'',disability_pct:'0',evict_fil_rate:'-1'}])[0];
 assert.equal(row.geoid,'48453001311');assert.equal(row.population,123);assert.equal(row.populationMoe,21);assert.equal(row.income,null);assert.equal(row.disability,0);assert.equal(row.eviction,null);
});
test('invalid or duplicate geographic identities fail closed',()=>{
 assert.throws(()=>normalizeAustinRows([{geoid:'78702',name:'ZIP'}]));
 const row={geoid:'48453001311',name:'Tract'};assert.throws(()=>normalizeAustinRows([row,row]));
 assert.throws(()=>normalizeAustinRows([]));
});
test('user-directed handoff requires recognized choices and carries no invented measures',()=>{
 assert.equal(austinInquiry('family',[],null),null);
 assert.equal(austinInquiry('unknown',['Transportation'],null),null);
 const question=austinInquiry('family',['Transportation','untrusted text'],null)!;
 assert.match(question,/Transportation/);assert.doesNotMatch(question,/untrusted text/);assert.match(question,/No tract selected/);
});
