import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/api/council/provider-debug/route';

test('the retired provider diagnostic cannot spend or expose credentials in preview or any other environment',async()=>{
 const original=globalThis.fetch,keys=['VERCEL_ENV','AI_GATEWAY_API_KEY','VERCEL_OIDC_TOKEN','AI_GATEWAY_MODEL'] as const;
 const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('Provider transport must not run');};
 try{
  process.env.AI_GATEWAY_API_KEY='synthetic';process.env.VERCEL_OIDC_TOKEN='synthetic';process.env.AI_GATEWAY_MODEL='synthetic-model';
  for(const environment of ['preview','production','development',undefined]){
   if(environment===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=environment;
   const response=await GET();assert.equal(response.status,404);assert.equal(response.headers.get('cache-control'),'no-store');
   assert.deepEqual(await response.json(),{error:'Not found'});
  }
  assert.equal(calls,0);
 }finally{globalThis.fetch=original;for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}}
});
