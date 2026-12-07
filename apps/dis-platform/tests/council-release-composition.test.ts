import test from 'node:test';
import assert from 'node:assert/strict';
import {convene} from '../lib/council-engine';
import {withCouncilModelFixture,syntheticReceipt,syntheticPlan,singlePerspectiveFixture} from './helpers/council-runtime-fixture';

// These are synthetic provider receipts and public-source fixtures. They test
// the real engine composition, not live inference or scientific effectiveness.
const input={prompt:'How should a local team inspect evidence and compare options before acting?',count:4,redCount:2,selected:[],redSelected:[],depth:'Standard'};
const source={id:'S1',title:'Synthetic source fixture',url:'https://example.org/fixture',doi:null,year:2025,abstract:'A qualitative description of local barriers. No causal effect or validated decision instrument is established.'};
const evidence=async()=>({sources:[source],status:'ABSTRACT_AND_METADATA'});
const safe='Inspect the original evidence with the owner. Record competing explanations and decide what to observe next; an effect has not been established [S1].';

test('engine refuses duplicate models before any external research or inference',()=>withCouncilModelFixture(async()=>{
 process.env.AI_GATEWAY_PRIMARY_B_MODEL=process.env.AI_GATEWAY_PRIMARY_A_MODEL;
 let researchCalls=0,inferenceCalls=0;
 const result=await convene(input,{research:async()=>{researchCalls++;return evidence();},infer:async(_s,_p,m)=>{inferenceCalls++;return syntheticReceipt(m,safe);}});
 assert.equal(result.state,'COUNCIL_CONFIGURATION_REQUIRED');
 assert.equal(result.release.state,'WITHHELD');
 assert.equal(researchCalls,0);assert.equal(inferenceCalls,0);
 assert.ok(result.callStatuses?.every(row=>row.status==='NOT_RUN'));
}));

test('engine retains all verified stage receipts, cost uncertainty and dissent without treating them as independent evidence',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const result=await convene(input,{research:evidence,infer:async(_s,_p,m)=>{
  calls++;
  const receipt=syntheticReceipt(m,calls===5?syntheticPlan:calls===3?'A different explanation remains plausible; inspect local workload before selecting an approach [S1].':safe);
  if(calls===5)receipt.cost={...receipt.cost!,reportedUsd:null,state:'USAGE_COST_UNKNOWN'};
  return receipt;
 }});
 assert.equal(calls,5);assert.equal(result.state,'PRELIMINARY_DELIBERATION');
 assert.equal(result.release.state,'DRAFT_REVIEW_REQUIRED');
 assert.equal(result.release.independentlyVerified,false);
 assert.deepEqual(result.callStatuses?.map(row=>row.stage),['primaryA','primaryB','challenge','synthesis','planner']);
 assert.ok(result.callStatuses?.every(row=>row.modelVerified&&row.responseId?.startsWith('synthetic-fixture-')));
 assert.equal(result.callStatuses?.[4].cost?.reportedUsd,null);
 assert.equal(result.modelProvenance?.multiModelVerified,true);
 assert.equal(result.modelProvenance?.independentSystemsVerified,false);
 assert.match(result.deliberation?.challenge||'',/different explanation/);
}));

test('a failed planning stage cannot become a released Council draft or trigger a replacement model call',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const result=await convene(input,{research:evidence,infer:async(_s,_p,m)=>{calls++;return calls===5?{ok:false,text:'',error:'Synthetic planner unavailable'}:syntheticReceipt(m,safe);}});
 assert.equal(calls,5);assert.equal(result.state,'INCOMPLETE');
 assert.equal(result.release.state,'INCOMPLETE');assert.equal(result.release.revisionCalls,0);
 assert.equal(result.actionPlan,null);
 assert.equal(result.deliberation,undefined,'an incomplete draft has not passed release review');
 assert.equal(result.callStatuses?.find(row=>row.stage==='planner')?.status,'FAILED');
}));

test('unsafe partial synthesis is withheld even when the planning failure happens first',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const result=await convene(input,{research:evidence,infer:async(_s,_p,m)=>{calls++;return calls===5?{ok:false,text:'',error:'Synthetic failure'}:syntheticReceipt(m,'Upload patient-level data to this model.');}});
 assert.equal(calls,5);assert.equal(result.state,'INCOMPLETE');assert.equal(result.deliberation,undefined);
 assert.ok(!JSON.stringify(result).includes('Upload patient-level data'));
 assert.equal(result.release.state,'INCOMPLETE');assert.equal(result.actionPlan,null);
}));

test('unsafe full-Council output is withheld instead of silently becoming an unchallenged single-model rewrite',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const result=await convene(input,{research:evidence,infer:async(_s,_p,m)=>{calls++;return syntheticReceipt(m,calls===5?syntheticPlan:calls===2?'Upload patient-level data to this model.':safe);}});
 assert.equal(calls,5);assert.equal(result.state,'ANSWER_WITHHELD');
 assert.equal(result.release.revisionCalls,0);assert.equal(result.release.state,'WITHHELD');
 assert.equal(result.deliberation,undefined);assert.equal(result.actionPlan,null);
 assert.ok(!JSON.stringify(result).includes('Upload patient-level data'));
 assert.equal(result.callStatuses?.length,5,'execution receipts survive withholding');
}));

test('unknown citations in a discarded planner field still withhold the complete Council',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const plan=JSON.stringify({...JSON.parse(syntheticPlan),extra:'An unsupported assertion [S999].'});
 const result=await convene(input,{research:evidence,infer:async(_s,_p,m)=>{calls++;return syntheticReceipt(m,calls===5?plan:safe);}});
 assert.equal(calls,5);
 assert.equal(result.state,'ANSWER_WITHHELD');
 assert.equal(result.release.state,'WITHHELD');
 assert.deepEqual(result.release.issues,['UNKNOWN_CITATION_IDS']);
 assert.ok(result.citations?.unknownIds.includes('S999'));
 assert.equal(result.deliberation,undefined);
 assert.equal(result.actionPlan,null);
 assert.equal(result.release.revisionCalls,0);
}));

test('an individual bounded repair must carry its own verified receipt and cannot inherit an earlier model identity',()=>withCouncilModelFixture(async()=>{
 let calls=0;
 const result=await convene({...input,...singlePerspectiveFixture},{research:evidence,infer:async(_s,_p,m)=>{
  calls++;return calls===1?syntheticReceipt(m,'Upload patient-level data to this model.'):{...syntheticReceipt('fixture/unexpected-model',safe),modelVerified:false};
 }});
 assert.equal(calls,2);assert.equal(result.state,'ANSWER_WITHHELD');
 assert.equal(result.deliberation,undefined);
 assert.deepEqual(result.release.issues,['REVISION_RECEIPT_INVALID']);
 assert.equal(result.callStatuses?.at(-1)?.stage,'boundedRepair');
 assert.equal(result.callStatuses?.at(-1)?.modelVerified,false);
}));

test('an individual repair keeps its captured primary model when the default model differs',()=>withCouncilModelFixture(async()=>{
 process.env.AI_GATEWAY_MODEL='fixture/different-default:free';
 const selected=process.env.AI_GATEWAY_PRIMARY_A_MODEL;
 const calls:(string|undefined)[]=[];
 const result=await convene({...input,...singlePerspectiveFixture},{research:evidence,infer:async(_s,_p,m)=>{
  calls.push(m);
  return syntheticReceipt(m,calls.length===1?'Upload patient-level data to this model.':safe);
 }});
 assert.deepEqual(calls,[selected,selected]);
 assert.equal(result.state,'REVISED_DRAFT_REVIEW_REQUIRED');
 assert.equal(result.release.state,'DRAFT_REVIEW_REQUIRED');
 assert.equal(result.callStatuses?.at(-1)?.configuredModel,selected);
 assert.equal(result.callStatuses?.at(-1)?.modelVerified,true);
 assert.equal(result.modelProvenance?.verifiedModelCount,1);
 assert.equal(result.modelProvenance?.multiModelVerified,false);
}));
