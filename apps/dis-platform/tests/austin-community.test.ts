import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAustinRows,austinInquiry,AUSTIN_MEASURES,AUSTIN_FIELDS} from '../lib/austin-community';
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

test('all 18 published measures retain their source fields, missing values and signed heat difference',()=>{
 assert.equal(AUSTIN_MEASURES.length,18);
 assert.equal(new Set(AUSTIN_MEASURES.map(m=>m[2])).size,18);
 for(const m of AUSTIN_MEASURES){assert.ok(AUSTIN_FIELDS.includes(m[2]));if(m[4])assert.ok(AUSTIN_FIELDS.includes(m[4]));}
 const row=normalizeAustinRows([{geoid:'48453001311',name:'Tract',temperature_diff:'-4.5',disability_pct:'0',disability_pct_moe:'2.5',le_data_coverage:'0.65',score_lemi:'70',pers_pov:'1',evict_fil_rate:'',uninsured_pct:'101'}])[0];
 assert.equal(row.measures.temperature_diff,-4.5);assert.equal(row.measures.disability_pct,0);assert.equal(row.measures.disability_pct_moe,2.5);assert.equal(row.lifeCoverage,.65);assert.equal(row.composite,70);assert.equal(row.measures.pers_pov,1);assert.equal(row.measures.evict_fil_rate,null);assert.equal(row.measures.uninsured_pct,null);
});
test('Austin HTTP handler returns official release receipt only for the expected coverage',async t=>{
 const {GET}=await import('../app/api/community/austin/route');
 const data=Array.from({length:249},(_,i)=>({geoid:'48453'+String(i).padStart(6,'0'),name:'Synthetic test tract '+i,total_population:'1200'}));
 const mock=t.mock.method(globalThis,'fetch',async()=>Response.json(data));
 const success=await GET();assert.equal(success.status,200);const payload=await success.json();
 assert.equal(payload.tracts.length,249);assert.equal(payload.status,'SOURCE_RETURNED');assert.equal(payload.tracts[0].measures.temperature_diff,null);assert.equal(success.headers.get('Cache-Control'),'no-store');assert.ok(payload.retrievedAt);assert.equal(mock.mock.callCount(),1);
 mock.mock.mockImplementation(async()=>Response.json(data.slice(0,248)));
 const incomplete=await GET();assert.equal(incomplete.status,503);assert.deepEqual((await incomplete.json()).tracts,[]);
 mock.mock.mockImplementation(async()=>{throw Error('Synthetic upstream error')});
 const failed=await GET();assert.equal(failed.status,503);assert.equal((await failed.json()).status,'SOURCE_UNAVAILABLE');
});
