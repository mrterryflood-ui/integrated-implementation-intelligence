import test from 'node:test';
import assert from 'node:assert/strict';
import {requestPublicInference} from '../lib/approved-inference';
import {officeGuidance} from '../lib/office-guidance';

test('one credit refusal skips the remaining paid routes but keeps private free fallback',async()=>{
 const sent:string[]=[];
 const paid={prompt:0.15,completion:0.75};
 const routes=[{model:'fixture/one',paid},{model:'fixture/two',paid},{model:'fixture/free:free'}].map(r=>({...r,contextLength:32000}));
 const result=await requestPublicInference({ok:true,configuration:{provider:'OpenRouter',transport:'openrouter',model:routes[0].model,token:'fixture-free',paidToken:'fixture-paid'},contextLength:32000,checkedAt:Date.now(),catalogSha256:'fixture',verifiedRoutes:routes},
  [{role:'user',content:'test'}],64,()=>true,async(_url,init)=>{
   const body=JSON.parse(String(init?.body));
   sent.push(body.model);
   assert.equal(body.provider.data_collection,'deny');
   if(body.model!==routes[2].model)return Response.json({error:{message:'Insufficient credits'}},{status:402});
   return Response.json({id:'fixture-result',model:body.model,usage:{cost:0},choices:[{finish_reason:'stop',message:{content:'fixture'}}]});
  });
 assert.deepEqual(sent,['fixture/one','fixture/free:free']);
 assert.deepEqual(result.attempts.map(a=>a.outcome),['PROVIDER_HTTP_402','ANSWERED']);
 assert.equal(result.attempts[0].costMicroUsd,0);
});

test('Austin housing tool lookup returns the official directory without AI',()=>{
 for(const q of ['How can an Austin resident find the city’s affordable housing search tool?','Where can I find Austin’s affordable housing search tool?','¿Dónde encuentro la herramienta de búsqueda de vivienda asequible en Austin?']){
  const result=officeGuidance(q);
  assert.equal(result?.kind,'REVIEWED_GENERAL_GUIDANCE');
  assert.match(result?.sources[0]?.url??'',/^https:\/\/www\.austintexas\.gov\/housing\/programs\/affordable-housing-online-search-tool-ahost$/);
 }
});
test('directory lookup does not intercept emergencies, other cities or eligibility decisions',()=>{
 for(const q of ['I need a shelter tonight in Austin','Where can I find Houston’s affordable housing search tool?','Am I eligible for Austin AHOST?','Austin AHOST I am in danger']){
  assert.doesNotMatch(officeGuidance(q)?.answer??'',/AHOST/);
 }
});