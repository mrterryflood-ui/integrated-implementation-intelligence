import test from 'node:test';
import assert from 'node:assert/strict';
import {buildConsultationPlanningSnapshot,validateConsultationPlanningSnapshot,consultationPlanningReport,consultationPlanningSections} from '../lib/consultation-planning-handoff';
import {INQUIRY_EXAMPLES,renderInquiryExampleBrief} from '../lib/inquiry-examples';
import {inquiryExampleConsultation,retainInquiryExampleBrief} from '../lib/inquiry-example-consultation';
import {buildPackage,renderPackageMarkdown} from '../lib/consultation-package';

const row=()=>({id:'11111111-1111-4111-8111-111111111111',workspace_id:'22222222-2222-4222-8222-222222222222',version:3,title:'Synthetic education investigation',intake:{mission:'Does the intended school policy change learner experience?',audience:'Synthetic teachers and pupils',desiredOutcome:'UNKNOWN',resources:'UNKNOWN'},research:{records:[{id:'S1',summary:'No observed local result',sourceStatus:'DISCOVERY_ONLY'}],excludedSources:['S2'],conflict:'Unresolved',denominator:{eligible:100,observed:null},stakeholderNotes:'Hypothetical perspectives, not actual interviews'},artifacts:[{id:'challenge',body:'A scheduled activity is not necessarily an experienced benefit.',validation:'DRAFT'}],slides:[{id:'1',notes:'Preserve this full source note.',sourceIds:['S1']}],review_status:'APPROVED'});

test('a complete saved consultation preserves unknowns, exclusions and the author review label without granting authority',()=>{
 const source=row(),snapshot=buildConsultationPlanningSnapshot(source);
 assert.deepEqual(snapshot.research,source.research);assert.deepEqual(snapshot.artifacts,source.artifacts);assert.deepEqual(snapshot.slides,source.slides);
 assert.equal(snapshot.reviewStatus,'APPROVED');assert.equal(snapshot.claimState,'RECORDED_NOT_INDEPENDENTLY_VERIFIED');assert.equal(snapshot.interventionAuthorized,false);
 source.research.conflict='changed after copy';assert.equal(snapshot.research.conflict,'Unresolved');
 const plan=consultationPlanningReport(snapshot);assert.equal(plan.sections.recommendation,'UNKNOWN');assert.match(plan.sections.measures,/denominator/);assert.match(plan.sections.funding,/human support/);
 const appendix=consultationPlanningSections(snapshot).map(section=>section.text).join('\n');assert.ok(appendix.includes('excludedSources'));assert.ok(appendix.includes('Preserve this full source note.'));
});
test('ordinary JSONB key ordering keeps integrity, while evidence edits, source-version edits and extra authority fields fail',()=>{
 const snapshot=buildConsultationPlanningSnapshot(row());
 const reorder=(value:any):any=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).reverse().map(key=>[key,reorder(value[key])])):value;
 assert.deepEqual(validateConsultationPlanningSnapshot(reorder(snapshot)),snapshot);
 for(const mutate of [(value:any)=>value.research.denominator.observed=0,(value:any)=>value.source.sessionVersion++,(value:any)=>value.interventionAuthorized=true,(value:any)=>value.verified=true]){
  const changed=structuredClone(snapshot);mutate(changed);assert.throws(()=>validateConsultationPlanningSnapshot(changed));
 }
});
test('invalid identity, nonfinite/deep content and oversized UTF-8 copies fail without truncation',()=>{
 assert.throws(()=>buildConsultationPlanningSnapshot({...row(),version:1.5}));
 assert.throws(()=>buildConsultationPlanningSnapshot({...row(),research:{outcome:Infinity}}));
 let deep:any={};for(let index=0;index<50;index++)deep={nested:deep};assert.throws(()=>buildConsultationPlanningSnapshot({...row(),research:deep}),/review boundary/);
 assert.throws(()=>buildConsultationPlanningSnapshot({...row(),research:{complete:'界'.repeat(210000)}}),(error:any)=>error.status===413&&/nothing was truncated/.test(error.message));
});
test('example selection produces a domain-specific local draft with the complete source brief and honest search state',()=>{
 for(const example of INQUIRY_EXAMPLES){
  const {intake,intelligence,pkg}=inquiryExampleConsultation(example);
  assert.equal(intake.mission,example.question);assert.equal(pkg.mode,'general');assert.equal(intelligence.coverage.liveSearch,'NOT_RUN');assert.equal(intelligence.coverage.localStudy,'NOT_RUN');
  assert.equal(intelligence.retrievedAt,'Not retrieved live');assert.deepEqual(intelligence.records.map(record=>record.id),example.sources.map(source=>source.id));
  const brief=pkg.documents.find(document=>document.id==='published-investigation-example');assert.equal(brief?.body,renderInquiryExampleBrief(example));
  const markdown=renderPackageMarkdown(pkg);for(const source of example.sources)assert.ok(markdown.includes(source.url));for(const finding of example.evidence)assert.ok(markdown.includes(finding.limitations));
  const snapshot=buildConsultationPlanningSnapshot({...row(),intake:{...intake,mode:'general'},research:intelligence,artifacts:pkg.documents,slides:pkg.slides,review_status:'DRAFT'});
  assert.equal((snapshot.artifacts.find(document=>document.id==='published-investigation-example') as any).body,brief?.body);
 }
});
test('rebuilding a changed local question preserves the original investigation and warns about applicability',()=>{
 const original=inquiryExampleConsultation(INQUIRY_EXAMPLES[0]);
 const next=buildPackage({...original.intake,mission:'What would make this pathway workable in a different setting?'},'general',null);
 const retained=retainInquiryExampleBrief(next,original.pkg),brief=retained.documents.find(document=>document.id==='published-investigation-example');
 assert.equal(brief?.body,renderInquiryExampleBrief(INQUIRY_EXAMPLES[0]));assert.match(brief?.note||'',/original question/);assert.match(brief?.note||'',/applicability must be reassessed/);
 assert.equal(retained.intelligence,null);assert.equal(retainInquiryExampleBrief(retained,original.pkg).documents.filter(document=>document.id==='published-investigation-example').length,1);
 assert.ok(renderPackageMarkdown(retained).includes(INQUIRY_EXAMPLES[0].question));
});
