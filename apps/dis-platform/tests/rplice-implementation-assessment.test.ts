import test from 'node:test';
import assert from 'node:assert/strict';
import {assessImplementation,parseImplementationAssessment} from '../lib/rplice-implementation-assessment';
const input={checklist:[{id:'step-1',passed:true,critical:true},{id:'step-2',passed:false,critical:true}],severity:'warning',hitl_triggers:['gate_hold']};
const env={DIS_RPLICE_METHODS_READ_KEY:'rplice_'+'a'.repeat(40)};
const envelope=(result:unknown,mode='live')=>({result,mode,provenance:{mode,runtime:'remote',generated_at:new Date().toISOString(),model:'deterministic',temperature:0,citations:['SYNTHETIC']} });
const fidelity=()=>envelope({total:2,passed:1,score:0.5,stage:'Unverified Checklist',validation_state:'NOT_INDEPENDENTLY_VERIFIED',critical_missed:['step-2']});
const triage=()=>envelope({level:'L3',requires_checkpoint:true,severity:'warning',hitl_triggers:['gate_hold']});
test('real stateless adapter calls exact fidelity/triage routes with no project text or caller identity',async()=>{
 const requests:any[]=[];
 const result=await assessImplementation(input,env,async(raw,init)=>{
  const url=new URL(String(raw)),body=JSON.parse(String(init?.body));requests.push({url:url.href,body});
  assert.equal(url.origin,'https://www.bettersciencelab.com');assert.equal(init?.method,'POST');assert.equal(init?.redirect,'error');
  assert.equal(new Headers(init?.headers).get('authorization'),'Bearer '+env.DIS_RPLICE_METHODS_READ_KEY);
  return Response.json(url.pathname.endsWith('/fidelity')?fidelity():triage());
 });
 assert.deepEqual(requests.map(r=>new URL(r.url).pathname),['/api/v1/public/fidelity','/api/v1/public/triage']);
 assert.deepEqual(requests[0].body,{subject:'DIS implementation checklist',discipline:'implementation_science',checklist:input.checklist});
 assert.deepEqual(requests[1].body,{severity:'warning',hitl_triggers:['gate_hold'],signals:['Uncompleted core step: step-2']});
 assert.equal(result.checklist.score,0.5);assert.equal(result.review.checkpointCreated,false);assert.equal(result.review.approvalGranted,false);
 assert.equal(result.networkRequests,2);assert.ok(result.receipts.every(r=>/^[a-f0-9]{64}$/.test(r.responseSha256)));
 assert.ok(!JSON.stringify(result).includes(env.DIS_RPLICE_METHODS_READ_KEY));
});
test('absent dedicated credentials, coerced booleans, repeated IDs, and private extra fields fail before egress',async()=>{
 let calls=0;const never:typeof fetch=async()=>{calls++;throw Error('Unexpected request')};
 await assert.rejects(assessImplementation(input,{},never),/not configured/);
 for(const bad of [{...input,tenantId:'private'}, {...input,checklist:[{id:'step-1',passed:'true',critical:false}]},{...input,checklist:[input.checklist[0],input.checklist[0]]},{...input,hitl_triggers:['approve_everything']},{...input,subject:'Private project name'}]){
  assert.throws(()=>parseImplementationAssessment(bad));await assert.rejects(assessImplementation(bad,env,never));
 }
 assert.equal(calls,0);
});
test('upstream denial, sandbox results, false arithmetic, and approval-shaped output do not become acceptance',async()=>{
 for(const [body,status] of [[{},401],[{},403],[{},503],[{...fidelity(),mode:'sandbox'},200],[{...fidelity(),result:{...fidelity().result as object,score:1}},200],[{...fidelity(),result:{...fidelity().result as object,stage:'Independently Accepted'}},200]] as const){
  let calls=0;await assert.rejects(assessImplementation(input,env,async()=>{calls++;return Response.json(body,{status})}));assert.equal(calls,1);
 }
 await assert.rejects(assessImplementation(input,env,async(raw)=>Response.json(String(raw).endsWith('/fidelity')?fidelity():{...triage(),result:{...triage().result as object,requires_checkpoint:false}})),/review priority/);
});
