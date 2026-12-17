import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotReady,requestPublicPilot} from '../lib/public-openai-pilot';
test('pilot needs a dedicated key and expires after 30 days without renewal',()=>{
 const start='2026-12-18T00:00:00Z',now=Date.parse(start);
 const env={DIS_PILOT_START_UTC:start,DIS_PILOT_OPENAI_KEY:'sk-'+'a'.repeat(40)};
 assert.equal(pilotReady(now,{OPENROUTER_API_KEY:env.DIS_PILOT_OPENAI_KEY,DIS_PILOT_START_UTC:start}),false);
 assert.equal(pilotReady(now-1,env),false);
 assert.equal(pilotReady(now,env),true);
 assert.equal(pilotReady(now+30*86400000,env),false);
});
test('pilot rejects oversized inputs, excess output and unverifiable model before showing an answer',async()=>{
 const saved=globalThis.fetch,oldKey=process.env.DIS_PILOT_OPENAI_KEY,oldStart=process.env.DIS_PILOT_START_UTC;
 try{
  process.env.DIS_PILOT_START_UTC=new Date().toISOString();
  process.env.DIS_PILOT_OPENAI_KEY='sk-'+'a'.repeat(40);
  let calls=0;
  globalThis.fetch=async()=>{calls++;return Response.json({id:'chatcmpl-test',model:'unexpected',usage:{prompt_tokens:4,completion_tokens:1}})};
  await assert.rejects(requestPublicPilot([{role:'user',content:'é'.repeat(21000)}],1000),{disposition:'NOT_SENT'});
  await assert.rejects(requestPublicPilot([],6001),{disposition:'NOT_SENT'});
  assert.equal(calls,0);
  await assert.rejects(requestPublicPilot([{role:'user',content:'example'}],1000),{disposition:'UNCONFIRMED'});
  assert.equal(calls,1);
 }finally{
  globalThis.fetch=saved;
  if(oldKey===undefined)delete process.env.DIS_PILOT_OPENAI_KEY;else process.env.DIS_PILOT_OPENAI_KEY=oldKey;
  if(oldStart===undefined)delete process.env.DIS_PILOT_START_UTC;else process.env.DIS_PILOT_START_UTC=oldStart;
 }
});
