import test from 'node:test';
import assert from 'node:assert/strict';
import {directory} from '../lib/county-shapes';
import {localWorkMatches,pathways,publicPlan,workParams,serviceArea} from '../lib/community-work';
import {planningReturnPath} from '../lib/planning-navigation';
import {coordinationQuestion} from '../lib/coordination-question';
import tools from '../lib/community-tools.json';

test('area, role and privacy boundaries across ordinary and emergency work',()=>{
 assert.deepEqual(tools.map(t=>t.id),Array.from({length:38},(_,i)=>i+1).filter(n=>n!==8&&n!==9));
 assert.equal(new Set(tools.map(t=>t.name)).size,36);
 for(const t of tools)assert.ok(t.paths.length&&t.paths.every(id=>pathways.some(p=>p.id===id)));
 assert.doesNotMatch(JSON.stringify(tools),/shield|atlas|safereport|emergency charitable/i);
 for(const id of Object.keys(directory)){
  const plan=publicPlan(id,'','shift')!;
  assert.ok(plan.setting.includes(directory[id])&&plan.setting.includes(id));
  assert.equal(plan.baseline,'UNKNOWN');
 }
 assert.equal(serviceArea('28049','austin'),'');
 assert.equal(publicPlan('00000','','shift'),null);
 assert.equal(publicPlan('48029','austin','shelter'),null);
 assert.equal(publicPlan('48453','sa','shift'),null);
 assert.equal(publicPlan('48453','','constructor'),null);
 assert.equal(workParams('28049','','care'),'fips=28049&goal=care');
 for(const path of pathways){
  const plan=publicPlan('48029','sa',path.id)!;
  assert.match(plan.setting,/Bexar/);assert.doesNotMatch(JSON.stringify(plan),/Austin/);
  assert.ok(path.steps.every(([role,action,fallback])=>role&&action&&fallback));
 }
 const austin=publicPlan('48453','austin','shelter')!;
 const current={kind:'task',...austin};
 assert.deepEqual(localWorkMatches([current,{...current,kind:'proposal'},{...current,...publicPlan('48029','sa','shelter')},{...current,...publicPlan('48453','austin','care')},null],austin),[current]);
 const route=planningReturnPath({view:'work',goal:'shelter',city:'austin',fips:'48453',guest:'private',tract:'48453000101',step:'admitted'});
 assert.equal(route,'/planning?view=work&fips=48453&goal=shelter&city=austin');
 assert.equal(planningReturnPath({view:'work',goal:'shift',fips:'00000'}),'/planning?view=work');
 assert.equal(coordinationQuestion('How do shelters tell staff they are at capacity?'),true);
 assert.equal(coordinationQuestion('El refugio está lleno'),true);
 assert.equal(coordinationQuestion('I need a shelter tonight'),false);
});
