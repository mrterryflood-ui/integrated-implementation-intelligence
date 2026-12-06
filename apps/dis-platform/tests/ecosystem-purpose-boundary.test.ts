import test from 'node:test';
import assert from 'node:assert/strict';
import {planEngagement, publicPlan} from '../lib/ecosystem/planner';
import {executeEngagement} from '../lib/ecosystem/orchestrator';

const base={audience:'People, care teams and community partners',geography:{kind:'county',stateFips:'48',countyFips:'48453'},externalConsent:true};
const ordinaryQuestions=[
 'Help a military veteran with healthcare and transportation.',
 'Improve emergency department follow-up and continuity of care.',
 'Coordinate Wraparound health services during a community disaster.',
 'Review wildfire and smoke exposure for a community clinic.',
 'Understand patient defense mechanisms and behavioral health.',
 'Compare a public health atlas with local service needs.',
 'Support maternal health during a flood emergency.',
 'Maintain continuity of mental health care after military transition.'
];

test('health, veteran, community and hazard questions do not infer defense capability selection',()=>{
 for(const problem of ordinaryQuestions){
  const plan=planEngagement({...base,problem,domains:['health','social-care','veterans','hazards']});
  assert.ok(plan.selected.every(c=>c.platformId!=='defense'&&!c.domains.includes('defense')),problem);
  assert.ok(!plan.deferred.some(c=>c.capabilityId==='continuity-and-emergency-intelligence'),problem);
  assert.ok(plan.selected.some(c=>c.platformId==='health'),problem);
 }
});

test('an explicit defense domain preserves the separate public defense capability',()=>{
 const problem='Assess public emergency continuity interface readiness.';
 const selected=planEngagement({...base,problem,domains:['defense']}).selected;
 assert.ok(selected.some(c=>c.id==='continuity-and-emergency-intelligence'));
 const unselected=publicPlan({...base,problem,domains:[]});
 assert.ok(unselected.selected.every(c=>c.platformId!=='defense'));
 assert.equal(unselected.networkRequests,0);
});

test('actual healthcare orchestration never contacts ATLAS through ambiguous words',async()=>{
 const called:string[]=[];
 const result=await executeEngagement({...base,problem:ordinaryQuestions[1],domains:['health']},{kind:'PUBLIC_ONLY'},{fetcher:async(url)=>{
  called.push(String(url));
  return new Response(JSON.stringify({error:'synthetic unavailable source'}),{status:503,headers:{'content-type':'application/json'}});
 }});
 assert.ok(called.every(url=>!url.includes('shieldatlas.app')&&!url.includes('secureassure.app')));
 assert.ok(result.receipts.every(r=>r.capabilityId!=='continuity-and-emergency-intelligence'));
 assert.equal(result.implementationState,'NOT_EXECUTED');
 assert.equal(result.outcomeState,'NOT_MEASURED');
});
