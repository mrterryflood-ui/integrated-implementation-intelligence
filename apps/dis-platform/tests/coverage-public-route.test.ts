/** Registered public handler, synthetic provider responses only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {GET,POST} from '../app/api/coverage/marketplace/route';
import {previewMarketplace,MarketplaceError} from '../lib/integrations/marketplace';
test('public CMS route exposes no key, rejects origin/content/consent/stream violations and returns only bounded provider data',async()=>{
 const keys=['NODE_ENV','DIS_HOST_PRODUCTION','VERCEL_ENV','DIS_PUBLIC_ORIGIN','CMS_MARKETPLACE_API_KEY'],prior=Object.fromEntries(keys.map(k=>[k,process.env[k]])),original=globalThis.fetch;
 for(const k of keys)delete process.env[k];Object.assign(process.env,{NODE_ENV:'test'});
 const origin='https://coverage.synthetic.test',url=origin+'/api/coverage/marketplace',input={action:'counties',state:'TX',year:2027,zipcode:'77001',consent:true};let calls=0;
 const post=(body:unknown,from=origin,content='application/json')=>POST(new Request(url,{method:'POST',headers:{origin:from,'content-type':content},body:JSON.stringify(body)}));
 try{
  globalThis.fetch=(async target=>{calls++;const u=new URL(String(target));assert.equal(u.origin,'https://marketplace.api.healthcare.gov');assert.equal(u.searchParams.get('apikey'),'synthetic-private-key');return Response.json(u.pathname.endsWith('/market-years')?{supported:[2027],current:2027}:{counties:[{fips:'48201',name:'SYNTHETIC COUNTY',state:'TX',zipcode:'77001'}]});}) as typeof fetch;
  const empty=await GET();assert.equal((await empty.json()).configured,false);assert.match(empty.headers.get('cache-control')??'',/no-store/);assert.equal((await post(input)).status,503);assert.equal(calls,0);
  process.env.CMS_MARKETPLACE_API_KEY='synthetic-private-key';const status=await GET();assert.equal(JSON.stringify(await status.json()).includes('synthetic-private-key'),false);
  assert.equal((await post(input,'https://foreign.test')).status,403);assert.equal((await post(input,origin,'text/plain')).status,400);assert.equal((await post({...input,consent:false})).status,400);assert.equal((await post({...input,apiKey:'user-supplied-forbidden'})).status,400);assert.equal(calls,0);
  const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"padding":"'+'x'.repeat(9000)));c.close();}});const over=await POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:stream,duplex:'half'} as RequestInit));assert.equal(over.status,413);assert.equal(calls,0);
  const success=await post(input);assert.equal(success.status,200);assert.match(success.headers.get('cache-control')??'',/no-store/);const result=await success.json();assert.equal(result.counties[0].fips,'48201');assert.equal(JSON.stringify(result).includes('synthetic-private-key'),false);assert.equal(calls,2);
  const attempts=await Promise.all(Array.from({length:45},()=>post(input)));assert.ok(attempts.some(r=>r.status===429));assert.ok(attempts.every(r=>[200,429].includes(r.status)));
 }finally{globalThis.fetch=original;for(const k of keys){if(prior[k]===undefined)delete process.env[k];else process.env[k]=prior[k];}}
});
test('deadline covers a producer that stalls after response headers rather than returning a partial quote',async()=>{
 let cancelled=false;const source=new ReadableStream<Uint8Array>({start(c){c.enqueue(new TextEncoder().encode('{"supported":'));},cancel(){cancelled=true;}});
 await assert.rejects(previewMarketplace({action:'counties',state:'TX',year:2027,zipcode:'77001',consent:true},{env:{CMS_MARKETPLACE_API_KEY:'synthetic-key'},timeoutMs:10,fetch:async()=>new Response(source,{headers:{'content-type':'application/json'}})}),e=>e instanceof MarketplaceError&&e.code==='TIMEOUT');
 assert.equal(cancelled,true,'The application cancels a stalled body even when the synthetic transport ignores AbortSignal.');
});
