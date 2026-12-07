import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {research} from '../lib/council-runtime';

// Synthetic network fixtures exercise the actual retrieval boundary. No live
// research, provider inference, or independent claim validation is asserted.
const record={id:'https://openalex.org/W123',title:'Synthetic scholarly fixture',doi:'https://doi.org/10.0000/fixture',publication_year:2025,abstract_inverted_index:{Synthetic:[0],evidence:[1]}};

test('scholarly retrieval preserves its response digest and retrieval time under a bounded same-origin request',async()=>{
 const body=JSON.stringify({results:[record]});
 let calls=0;
 const before=Date.now();
 const result=await research('Synthetic source question',async(url,init)=>{
  calls++;
  const parsed=new URL(String(url));
  assert.equal(parsed.origin,'https://api.openalex.org');
  assert.equal(parsed.searchParams.get('per-page'),'12');
  assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store');
  assert.ok(init?.signal);
  return new Response(body,{headers:{'content-type':'application/json'}});
 },{limit:12});
 assert.equal(calls,1);assert.equal(result.status,'ABSTRACT_AND_METADATA');
 const source=result.sources[0];
 assert.equal(source.abstract,'Synthetic evidence');assert.equal(source.abstractTruncated,false);
 assert.equal(source.evidenceKind,'SCHOLARLY_ABSTRACT');
 assert.equal(source.receiptHash,createHash('sha256').update(body).digest('hex'));
 assert.ok(Date.parse(source.retrievedAt!)>=before&&Date.parse(source.retrievedAt!)<=Date.now());
});

test('only a valid empty results list reports no results; malformed or wrong-content-type responses remain unavailable',async()=>{
 const empty=await research('Synthetic question',async()=>Response.json({results:[]}));
 assert.equal(empty.status,'NO_RESULTS');assert.deepEqual(empty.sources,[]);
 for(const response of [Response.json({}),Response.json(null),Response.json([]),Response.json({results:null}),Response.json({results:[null]}),Response.json({results:[{id:'missing-title'}]}),new Response(JSON.stringify({results:[record]}),{headers:{'content-type':'text/html'}}),new Response('{',{headers:{'content-type':'application/json'}})]){
  const result=await research('Synthetic question',async()=>response);
  assert.equal(result.status,'UNAVAILABLE');assert.deepEqual(result.sources,[]);
 }
});

test('oversized scholarly responses are rejected by declared length and streamed bytes without retry',async()=>{
 let cancelled=0;
 const encoded=new TextEncoder().encode('x'.repeat(2097153));
 const streamed=()=>new Response(new ReadableStream<Uint8Array>({start(controller){controller.enqueue(encoded);},cancel(){cancelled++;}}),{headers:{'content-type':'application/json'}});
 const responses=[new Response(JSON.stringify({results:[record]}),{headers:{'content-type':'application/json','content-length':'2097153'}}),streamed()];
 for(const response of responses){
  let calls=0;
  const result=await research('Synthetic question',async()=>{calls++;return response;});
  assert.equal(calls,1);assert.equal(result.status,'UNAVAILABLE');assert.deepEqual(result.sources,[]);
 }
 assert.equal(cancelled,1);
});

test('unexpected source origins and redirects never become research evidence',async()=>{
 for(const changed of [{redirected:true},{url:'https://unexpected.example.test/works'}]){
  const response=Response.json({results:[record]});
  for(const [key,value] of Object.entries(changed))Object.defineProperty(response,key,{value});
  const result=await research('Synthetic question',async()=>response);
  assert.equal(result.status,'UNAVAILABLE');assert.deepEqual(result.sources,[]);
 }
});

test('upstream failure remains unavailable and truncated abstracts retain their limitation',async()=>{
 const failure=await research('Synthetic question',async()=>Response.json({error:'Synthetic outage'},{status:503}));
 assert.equal(failure.status,'UNAVAILABLE');assert.match(failure.error||'',/HTTP 503/);
 const truncated=await research('Synthetic question',async()=>Response.json({results:[{...record,abstract_inverted_index:{Synthetic:[0],omitted:[20001]}}]}));
 assert.equal(truncated.status,'ABSTRACT_AND_METADATA');assert.equal(truncated.sources[0].abstractTruncated,true);
 assert.equal(truncated.sources[0].abstract,'Synthetic');
});
