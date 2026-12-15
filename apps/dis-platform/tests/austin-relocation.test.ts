import test from 'node:test';
import assert from 'node:assert/strict';
import {austinHandoffChoices,austinPlanReport,austinRelocation,relocationResources,readAustinPlan,writeAustinPlan,discardAustinPlan,AUSTIN_PLAN_PREFIX,AUSTIN_PLAN_TTL} from '../lib/austin-plan-handoff';
const nonce='6fbb0b34-45ab-49de-a89f-a09531db7e44';
function storage(){const data=new Map<string,string>();return {get length(){return data.size;},key:(i:number)=>[...data.keys()][i]??null,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}}}
test('moving carries historical status and optional check-in through private handoff but reopens each need',()=>{
 const store=storage(),move=austinRelocation({city:' Pflugerville ',state:'tx'})!;
 const choices=austinHandoffChoices(['Transportation','Housing stability'],{Transportation:'self-confirmed','Housing stability':'waiting'},{Transportation:{timing:'This week',barrier:'Getting there',hasNextStep:true}});
 writeAustinPlan(store,nonce,choices,1000,move);
 const saved=readAustinPlan(store,nonce,2000)!;
 assert.equal(saved.schemaVersion,'panorama.austin-plan.v2');
 assert.deepEqual(saved.relocation,{city:'Pflugerville',state:'TX'});
 assert.deepEqual(saved.choices,choices);
 const report=austinPlanReport(saved.choices,saved.relocation);
 assert.match(report.sections.scope,/New user-declared locality: Pflugerville, TX/);
 assert.match(report.sections.gaps,/Transportation — Reassess in Pflugerville, TX\nPrior Austin update: Self-reported addressed/);
 assert.match(report.sections.gaps,/Housing stability — Reassess in Pflugerville, TX\nPrior Austin update: Waiting for a response/);
 assert.match(report.sections.gaps,/Prior Check-in at preparation/);
 assert.ok(report.sections.assets.split("\n").includes("Find nearby services through 211: https://211.org/about-us/your-local-211 — Local resource navigation; confirm provider eligibility and availability"));
 assert.doesNotMatch(report.sections.assets,/capmetro|austintexas/);
 assert.match(report.sections.questions,/What changed after the move/);
 assert.equal(readAustinPlan(store,nonce,1000+AUSTIN_PLAN_TTL),null);
});
test('relocation rejects addresses and malformed destinations; Austin remains explicitly historical after an internal move',()=>{
 for(const value of [{city:'123 Main St',state:'TX'},{city:'Austin',state:'Texas'},{city:'Austin',state:'ZZ'},{city:'Austin',state:'TX',address:'private'},{city:'<script>',state:'TX'},null])assert.equal(austinRelocation(value),null);
 const store=storage(),choices=austinHandoffChoices(['Transportation'],{Transportation:'self-confirmed'});
 const same={city:'Austin',state:'TX'};
 assert.equal(relocationResources(same),null);
 const report=austinPlanReport(choices,same);
 assert.match(report.sections.gaps,/Reassess in Austin, TX\nPrior Austin update: Self-reported addressed/);
 assert.match(report.sections.assets,/capmetro/);
 assert.throws(()=>writeAustinPlan(store,nonce,choices,1000,{city:'Austin',state:'ZZ'}));
 writeAustinPlan(store,nonce,choices,1000,{city:'Manor',state:'TX'});
 const key=AUSTIN_PLAN_PREFIX+nonce,payload=JSON.parse(store.getItem(key)!);
 for(const corrupt of [{...payload,relocation:{city:'123 address',state:'TX'}},{...payload,relocation:undefined},{...payload,schemaVersion:['panorama.austin-plan.v2']},{...payload,schemaVersion:'panorama.austin-plan.v1'}]){
  store.setItem(key,JSON.stringify(corrupt));assert.equal(readAustinPlan(store,nonce,2000),null);assert.equal(store.length,0);
 }
 writeAustinPlan(store,nonce,choices,1000);
 assert.equal(readAustinPlan(store,nonce,2000)?.schemaVersion,'panorama.austin-plan.v1');
 assert.equal(readAustinPlan(store,nonce,2000)?.relocation,undefined);
});
