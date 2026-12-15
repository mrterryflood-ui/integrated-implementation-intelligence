import test from 'node:test';
import assert from 'node:assert/strict';
import {admitAustinLeads,isAustinPriority} from '../lib/austin-resource-pathways';
import {searchAustinResources} from '../lib/austin-tinysearch';
test('Austin discovery admits only reviewed source domains and deduplicates',()=>{
 assert.equal(isAustinPriority('Housing stability'),true);assert.equal(isAustinPriority('__proto__'),false);
 const leads=admitAustinLeads({results:[{title:'Official',url:'https://www.austintexas.gov/housing/rental-assistance'},{title:'duplicate',url:'https://www.austintexas.gov/housing/rental-assistance#duplicate'},{title:'unreviewed',url:'https://austintexas.gov.example.com/'},{title:'invalid',url:'http://austintexas.gov/'},{title:'credential URL',url:'https://user@austintexas.gov/'}]},'Housing stability');
 assert.equal(leads.length,1);assert.equal(leads[0].title,'Official');
});
test('unconfigured discovery does not make a provider call',async()=>{
 const r=await searchAustinResources('Housing stability',{},async()=>{throw Error('unexpected dispatch')});assert.equal(r.state,'NOT_CONFIGURED');
});
test('configured search uses the fixed generic topic and one approved origin',async()=>{
 let calls=0;const r=await searchAustinResources('Housing stability',{DIS_TINYSEARCH_ENABLED:'true',TINYFISH_API_KEY:'synthetic-test-key'},async(url,init)=>{
 calls++;const parsed=new URL(String(url));assert.equal(parsed.origin,'https://api.search.tinyfish.ai');assert.match(parsed.searchParams.get('query')||'',/Austin Texas housing/);assert.equal(new Headers(init?.headers).get('x-api-key'),'synthetic-test-key');
 return Response.json({results:[{title:'Official',url:'https://www.austintexas.gov/housing/rental-assistance'}]});
 });assert.equal(calls,1);assert.equal(r.state,'SOURCE_LEADS');assert.equal(r.leads.length,1);
});
test('provider rejection or allowance exhaustion never becomes a successful search',async()=>{
 for(const [status,expected] of [[401,'CREDENTIAL_REJECTED'],[429,'ALLOWANCE_UNAVAILABLE'],[402,'ALLOWANCE_UNAVAILABLE'],[503,'PROVIDER_UNAVAILABLE']] as const){
 const r=await searchAustinResources('Housing stability',{DIS_TINYSEARCH_ENABLED:'true',TINYFISH_API_KEY:'synthetic-test-key'},async()=>Response.json({}, {status}));assert.equal(r.state,expected);assert.deepEqual(r.leads,[]);
 }
});
