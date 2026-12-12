/** Registered public handler, synthetic provider responses only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {previewMarketplace,MarketplaceError} from '../lib/integrations/marketplace';
test('public CMS route exposes no key, rejects origin/content/consent/stream violations and returns only bounded provider data',async()=>{
 const keys=['NODE_ENV','DIS_HOST_PRODUCTION','VERCEL_ENV','DIS_PUBLIC_ORIGIN','CMS_MARKETPLACE_API_KEY','DIS_PUBLIC_QUOTA_SECRET','DIS_CMS_PREVIEW_MINUTE_LIMIT','DIS_CMS_PREVIEW_DAILY_LIMIT','DIS_CMS_PREVIEW_CALLER_DAILY_LIMIT','DIS_CMS_PREVIEW_CONCURRENT_LIMIT'],prior=Object.fromEntries(keys.map(k=>[k,process.env[k]])),original=globalThis.fetch;
 for(const k of keys)delete process.env[k];Object.assign(process.env,{NODE_ENV:'test'});
 const origin='https://coverage.synthetic.test',url=origin+'/api/coverage/marketplace',input={action:'counties',state:'TX',year:2027,zipcode:'77001',consent:true};let calls=0,databaseDown=false;
 const db=new PGlite();await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/016_marketplace_capacity.sql','utf8'));
 const directory=mkdtempSync(join(tmpdir(),'cms-public-route-')),outfile=join(directory,'route.cjs');
 (globalThis as any).__cmsCapacityFixture={transaction:async(actor:string,work:any)=>{if(databaseDown)throw Error('synthetic ledger unavailable');return db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(q);});}};
 await build({entryPoints:['app/api/coverage/marketplace/route.ts'],outfile,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{name:'actual-capacity-sql-fixture',setup(b){b.onResolve({filter:/organizations\/database$/},()=>({path:'database',namespace:'capacity-fixture'}));b.onLoad({filter:/.*/,namespace:'capacity-fixture'},()=>({loader:'js',contents:'export const inOrganizationTransaction=(actor,work)=>globalThis.__cmsCapacityFixture.transaction(actor,work)'}));}}]});
 const {GET,POST}=createRequire(import.meta.url)(outfile);
 const post=(body:unknown,from=origin,content='application/json')=>POST(new Request(url,{method:'POST',headers:{origin:from,'content-type':content},body:JSON.stringify(body)}));
 try{
  globalThis.fetch=(async target=>{calls++;const u=new URL(String(target));assert.equal(u.origin,'https://marketplace.api.healthcare.gov');assert.equal(u.searchParams.get('apikey'),'synthetic-private-key');return Response.json(u.pathname.endsWith('/market-years')?{supported:[2027],current:2027}:{counties:[{fips:'48201',name:'SYNTHETIC COUNTY',state:'TX',zipcode:'77001'}]});}) as typeof fetch;
  const empty=await GET();assert.equal((await empty.json()).configured,false);assert.match(empty.headers.get('cache-control')??'',/no-store/);assert.equal((await post(input)).status,503);assert.equal(calls,0);
  process.env.CMS_MARKETPLACE_API_KEY='synthetic-private-key';const status=await GET();assert.equal(JSON.stringify(await status.json()).includes('synthetic-private-key'),false);
  assert.equal((await post(input,'https://foreign.test')).status,403);assert.equal((await post(input,origin,'text/plain')).status,400);assert.equal((await post({...input,consent:false})).status,400);assert.equal((await post({...input,apiKey:'user-supplied-forbidden'})).status,400);assert.equal(calls,0);
  const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"padding":"'+'x'.repeat(9000)));c.close();}});const over=await POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:stream,duplex:'half'} as RequestInit));assert.equal(over.status,413);assert.equal(calls,0);
  const missingCapacity=await post(input);assert.equal(missingCapacity.status,503);assert.equal((await missingCapacity.json()).code,'PREVIEW_CAPACITY_CONFIGURATION');assert.equal(calls,0);
  Object.assign(process.env,{DIS_PUBLIC_QUOTA_SECRET:'a'.repeat(43),DIS_CMS_PREVIEW_MINUTE_LIMIT:'3'});
  databaseDown=true;const unavailable=await post(input);assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).code,'PREVIEW_CAPACITY_UNAVAILABLE');assert.equal(calls,0);databaseDown=false;
  const success=await post(input);assert.equal(success.status,200);assert.match(success.headers.get('cache-control')??'',/no-store/);assert.match(success.headers.get('set-cookie')??'',/HttpOnly; SameSite=Strict/);const result=await success.json();assert.equal(result.counties[0].fips,'48201');assert.equal(JSON.stringify(result).includes('synthetic-private-key'),false);assert.equal(calls,2);
  const attempts=await Promise.all(Array.from({length:45},()=>post(input)));assert.ok(attempts.some(r=>r.status===429));assert.ok(attempts.every(r=>[200,429].includes(r.status)));
  assert.equal(attempts.filter(r=>r.status===200).length,2);assert.equal(calls,6);
  const stored=JSON.stringify((await db.query('SELECT * FROM dis_marketplace_preview_usage')).rows);assert.doesNotMatch(stored,/77001|synthetic-private-key|annualIncome|people|zipcode|CMS_MARKETPLACE_API_KEY/);
 }finally{globalThis.fetch=original;for(const k of keys){if(prior[k]===undefined)delete process.env[k];else process.env[k]=prior[k];}delete (globalThis as any).__cmsCapacityFixture;await db.close();rmSync(directory,{recursive:true,force:true});}
});
test('deadline covers a producer that stalls after response headers rather than returning a partial quote',async()=>{
 let cancelled=false;const source=new ReadableStream<Uint8Array>({start(c){c.enqueue(new TextEncoder().encode('{"supported":'));},cancel(){cancelled=true;}});
 await assert.rejects(previewMarketplace({action:'counties',state:'TX',year:2027,zipcode:'77001',consent:true},{env:{CMS_MARKETPLACE_API_KEY:'synthetic-key'},timeoutMs:10,fetch:async()=>new Response(source,{headers:{'content-type':'application/json'}})}),e=>e instanceof MarketplaceError&&e.code==='TIMEOUT');
 assert.equal(cancelled,true,'The application cancels a stalled body even when the synthetic transport ignores AbortSignal.');
});
