import test from 'node:test';
import assert from 'node:assert/strict';
import {COUNCIL_PRESSURE_SEEDS,COUNCIL_PRESSURE_FAULTS,COUNCIL_BROWSER_PRESSURE_SCENARIOS,councilBrowserPressureCorpus,councilPressureCorpus,pressureBatchResult} from './helpers/council-pressure-corpus';

test('ten seeded batches cover 1000 distinct household/role/fault/depth contracts before any execution',()=>{
 const all=new Set<string>(),schedules=new Set<string>(),contracts=new Set<string>();
 for(const seed of COUNCIL_PRESSURE_SEEDS){
  const corpus=councilPressureCorpus(seed);
  assert.deepEqual(corpus,councilPressureCorpus(seed));assert.equal(corpus.length,100);
  assert.equal(new Set(corpus.map(row=>row.journeyId+'/'+row.stakeholderId)).size,33);
  assert.equal(new Set(corpus.map(row=>row.journeyId+'/'+row.stakeholderId+'/'+row.fault)).size,100,'Each planned attempt exercises a different household, role and fault combination.');
  for(const fault of COUNCIL_PRESSURE_FAULTS)assert.equal(corpus.filter(row=>row.fault===fault).length,10);
  for(const row of corpus){
   const contract=[row.journeyId,row.stakeholderId,row.fault,row.depth].join('/');
   assert.ok(!contracts.has(contract),'A new identifier cannot turn a repeated contract into a distinct trial.');contracts.add(contract);
   assert.ok(!all.has(row.questionHash));all.add(row.questionHash);
   assert.ok(row.question.includes(row.unknowns));assert.ok(row.question.length<1000);
   assert.ok(row.authority&&row.contribution);assert.match(row.dissent,/DISSENT_seed-/);
   assert.ok(row.metric.observed===''||row.metric.observed==='0');
  }
  schedules.add(JSON.stringify(corpus.map(row=>[row.journeyId,row.stakeholderId,row.fault,row.depth,row.dissent.length,row.metric.observed])));
 }
 assert.equal(all.size,1000);assert.equal(contracts.size,1000);assert.equal(schedules.size,10);
 for(const seed of [0,-1,1.5,NaN,0x100000000,1])assert.throws(()=>councilPressureCorpus(seed));
});

test('browser pressure plans three batches with ten observable UI transitions and 300 distinct contracts',()=>{
 const contracts=new Set<string>();
 for(const seed of COUNCIL_PRESSURE_SEEDS.slice(0,3)){
  const corpus=councilBrowserPressureCorpus(seed);assert.equal(corpus.length,100);
  for(const scenario of COUNCIL_BROWSER_PRESSURE_SCENARIOS)assert.equal(corpus.filter(row=>row.scenario===scenario).length,10);
  for(const row of corpus){
   const contract=[row.journeyId,row.stakeholderId,row.depth,row.scenario].join('/');
   assert.ok(!contracts.has(contract));contracts.add(contract);
  }
 }
 assert.equal(contracts.size,300);
});

test('batch acceptance preserves first failures, missing attempts and duplicate/retry records',()=>{
 const corpus=councilPressureCorpus(COUNCIL_PRESSURE_SEEDS[0]);
 const pass=corpus.map(row=>({id:row.id,seed:row.seed,firstAttempt:1,passed:true}));
 const accepted=pressureBatchResult(corpus,pass);assert.equal(accepted.state,'PASS');assert.equal(accepted.firstAttemptObservedPassRate,1);
 assert.equal(accepted.reliabilityEstablished,false);assert.equal(accepted.liveAcceptance,'NOT_RUN');assert.equal(accepted.humanAcceptance,'NOT_MEASURED');
 const failure=pass.map((row,index)=>index===40?{...row,passed:false}:row);
 assert.equal(pressureBatchResult(corpus,failure).state,'FAIL');assert.equal(pressureBatchResult(corpus,failure).firstAttemptObservedPassRate,0.99);
 for(const attempts of [pass.slice(1),[...pass,pass[0]],[...pass.slice(1),pass[1]],pass.map((row,index)=>index?row:{...row,firstAttempt:2}),pass.map((row,index)=>index?row:{...row,seed:1}),pass.map((row,index)=>index?row:{...row,id:'unexpected'})])assert.equal(pressureBatchResult(corpus,attempts).state,'FAIL');
 assert.equal(pressureBatchResult(corpus,[...failure,{...pass[40],firstAttempt:2}]).state,'FAIL','a passing retry never replaces its retained original failure');
 assert.equal(pressureBatchResult(corpus,[...failure,pass[40]]).firstAttemptPassed,99,'a passing duplicate relabeled as a first attempt cannot erase the earlier failure');
});
