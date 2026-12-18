import test from 'node:test';
import assert from 'node:assert/strict';
import {NetworkBudget,retiredProvider} from '../lib/ecosystem/transport';
import {CHILDCORE_DIRECTORY_SERVICE} from '../lib/ecosystem/childcore-public-directory-adapter';
import {FUNDING_PUBLIC_SERVICE} from '../lib/ecosystem/funding-opportunities-adapter';
test('the real network path refuses Vercel, Convex and Neon before anything is sent',async()=>{
 const original=globalThis.fetch;let sent=0;
 globalThis.fetch=(async()=>{sent++;return Response.json({});}) as typeof fetch;
 try{
  for(const url of [CHILDCORE_DIRECTORY_SERVICE.endpoint,FUNDING_PUBLIC_SERVICE.endpoint,'https://x.vercel.app/a','https://db.neon.tech/a']){
   const budget=new NetworkBudget(),origin=new URL(url).origin;
   await assert.rejects(budget.request(url,{},origin),{code:'RETIRED_PROVIDER'});
   await assert.rejects(budget.scope().request(url,{},origin),{code:'RETIRED_PROVIDER'});
   assert.equal(budget.requests,0);
  }
  assert.equal(sent,0);
  await new NetworkBudget().request('https://api.grants.gov/v1/api/search2',{},'https://api.grants.gov');assert.equal(sent,1);
 }finally{globalThis.fetch=original;}
 for(const host of ['dis-platform-production.up.railway.app','notvercel.app','example.com','x.replit.app'])assert.equal(retiredProvider(host),false,host);
 assert.equal(retiredProvider('X.Convex.Cloud.'),true);
});
