import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {sanitizeIntake} from '../lib/consultation';
import {buildPackage,renderPackageMarkdown} from '../lib/consultation-package';
import {preserveDraftExportArtifacts} from '../lib/consultation-export-artifacts';
import {exportDocx} from '../lib/consultation-export';
import {isReleasedCouncilDraft,retainCouncilDraft} from '../lib/ecosystem/continuity';

const intake=sanitizeIntake({mission:'Investigate a synthetic service coordination question with local stakeholders'});
const evidence=(title='Current source',url='https://example.test/current')=>({
 query:intake.mission,retrievedAt:'2026-12-07T00:00:00Z',records:[{
  id:'S1',title,url,summary:'Synthetic discovery excerpt; original source appraisal is pending.',
  kind:'SCHOLARLY' as const,source:'Synthetic fixture',retrievedAt:'2026-12-07T00:00:00Z',sourceStatus:'DISCOVERY_ONLY' as const
 }],errors:[],coverage:{},researchStandard:'Synthetic fixture, not field evidence'
});
function report(){
 return {
  state:'PRELIMINARY_DELIBERATION',release:{state:'DRAFT_REVIEW_REQUIRED',independentlyVerified:false},
  deliberation:{
   primaryA:'Analysis A: local constraints remain an open question [S1].',
   primaryB:'Analysis B: alternative explanations must be assessed [S1].',
   challenge:'Challenge: '+('Investigate contradictory observations. '.repeat(180))+'LATE_DISSENT_MARKER: do not infer a service benefit.',
   synthesis:'Synthesis: ask the responsible person to review the competing explanations [S1].'
  },
  modelProvenance:{models:['fixture/model-a','fixture/model-b','fixture/model-c','fixture/model-a','fixture/model-b'],verifiedModelCount:3,verifiedProviderCount:1,multiModelVerified:true,separatelyExecutedChallenge:true,independentSystemsVerified:false,executionMode:'MULTI_MODEL_COUNCIL'},
  callStatuses:['primaryA','primaryB','challenge','synthesis','planner'].map((stage,index)=>({
   stage,status:'COMPLETED',ok:true,configuredModel:`fixture/model-${['a','b','c','a','b'][index]}:free`,model:`fixture/model-${['a','b','c','a','b'][index]}`,
   modelVerified:true,fallbackUsed:false,responseId:'synthetic-retained-receipt-'+index,error:null as string|null,
   cost:{catalogZeroPriceVerified:true,providerMaximumUsd:0,reportedUsd:0,state:'PROVIDER_REPORTED_ZERO',catalogSha256:'f'.repeat(64)}
  })),
  evidenceHandoff:{sourceRefresh:'RETRIEVED_SERVER_SIDE_FOR_THIS_RUN',inputSourceHash:'synthetic-current-snapshot'}
 };
}
const annex=(pkg:ReturnType<typeof buildPackage>)=>pkg.documents.find(d=>d.id==='ecosystem-council-review')!;

test('complete released analyses, late dissent and model receipts survive initial retention, serialization and real Word export',async()=>{
 const source=report(),pkg=retainCouncilDraft(null,intake,'general',evidence(),source);
 const body=annex(pkg).body;
 for(const text of Object.values(source.deliberation))assert.ok(body.includes(text));
 for(const call of source.callStatuses)assert.ok(body.includes(call.responseId));
 assert.match(body,/"multiModelVerified": true/);
 assert.match(body,/"independentSystemsVerified": false/);
 assert.match(body,/"configuredModel": "fixture\/model-c:free"/);
 assert.match(body,/not an authenticated execution receipt/);
 assert.match(body,/does not establish truth, human approval, service delivery or measured benefit/);
 assert.ok(pkg.documents.every(d=>d.validation==='DRAFT'));

 // The session and Office routes use this same artifact contract. Exercise the
 // serialization/reopen boundary, without pretending this is a database test.
 const stored=JSON.parse(JSON.stringify({artifacts:pkg.documents}));
 const reopened=preserveDraftExportArtifacts(buildPackage(intake,'general',evidence()),stored.artifacts);
 assert.equal(annex(reopened).body,body);
 assert.match(annex(reopened).note!,/not independent evidence verification/);
 assert.match(renderPackageMarkdown(reopened),/LATE_DISSENT_MARKER/);
 const zip=await JSZip.loadAsync(await exportDocx(reopened));
 const xml=await zip.file('word/document.xml')!.async('string');
 for(const marker of ['Analysis A: local constraints','Analysis B: alternative explanations','LATE_DISSENT_MARKER','synthetic-retained-receipt-0','synthetic-retained-receipt-4','synthetic-current-snapshot'])assert.ok(xml.includes(marker));
 assert.match(xml,/not an authenticated execution receipt/);
});

test('a refreshed Council annex preserves edited work and its earlier evidence binding',()=>{
 const earlier=evidence('Earlier source','https://example.test/earlier'),previous=buildPackage(intake,'general',earlier);
 previous.documents[0].body='USER_EDIT: retain my original interpretation [S1].';
 const current=evidence(),next=retainCouncilDraft(previous,intake,'general',current,report());
 assert.equal(next.documents[0].body,previous.documents[0].body);
 assert.equal(next.intelligence,earlier);
 assert.deepEqual(next.slides,previous.slides);
 const sourceUrls=[...annex(next).body.matchAll(/https:\/\/[^\s<>"']+/g)].map(match=>new URL(match[0]).href);
 assert.deepEqual(sourceUrls,[current.records[0].url]);
 assert.equal(sourceUrls.some(url=>url===earlier.records[0].url),false);
 assert.match(annex(next).body,/belong only to the following register/);
 const repeated=retainCouncilDraft(next,intake,'general',current,report());
 assert.equal(repeated.documents.filter(d=>d.id==='ecosystem-council-review').length,1);
 assert.equal(repeated.documents[0].body,previous.documents[0].body);
});

test('only explicitly released Council and single-perspective draft states can seed a package',()=>{
 for(const state of ['PRELIMINARY_DELIBERATION','SINGLE_PERSPECTIVE_DRAFT','REVISED_DRAFT_REVIEW_REQUIRED'])assert.equal(isReleasedCouncilDraft({...report(),state}),true);
 for(const state of ['INCOMPLETE','ANSWER_WITHHELD','PRIVATE_RECORD_INPUT_BLOCKED','CITATION_IDS_INVALID','PUBLIC_AI_DRAFT_REVIEW_REQUIRED','UNKNOWN'])assert.equal(isReleasedCouncilDraft({...report(),state}),false);
 for(const state of ['WITHHELD','INCOMPLETE','UNKNOWN'])assert.equal(isReleasedCouncilDraft({...report(),release:{state}}),false);
 assert.equal(isReleasedCouncilDraft({state:'PRELIMINARY_DELIBERATION'}),false);
});

test('an incomplete planner run cannot promote raw analysis or an action plan; status and all call outcomes remain visible',()=>{
 const incomplete={...report(),state:'INCOMPLETE',release:{state:'INCOMPLETE'},
  deliberation:{primaryA:'UNRELEASED_RAW_MARKER',primaryB:'UNRELEASED_RAW_MARKER',challenge:'UNRELEASED_RAW_MARKER',synthesis:'UNRELEASED_RAW_MARKER'},
  actionPlan:{tasks:[{title:'UNRELEASED_ACTION_MARKER'}]}};
 incomplete.callStatuses[4]={...incomplete.callStatuses[4],status:'FAILED',ok:false,error:'PLANNER_FAILED'};
 const next=retainCouncilDraft(null,intake,'general',evidence(),incomplete);
 const all=JSON.stringify(next);
 assert.ok(!all.includes('UNRELEASED_RAW_MARKER'));assert.ok(!all.includes('UNRELEASED_ACTION_MARKER'));
 assert.match(annex(next).body,/No deliberation text was released/);
 assert.match(annex(next).body,/Run status: INCOMPLETE/);
 assert.match(annex(next).body,/PLANNER_FAILED/);
 assert.match(annex(next).body,/synthetic-retained-receipt-4/);
});

test('withheld raw text is omitted, including any private content inside it',()=>{
 const withheld={...report(),state:'ANSWER_WITHHELD',release:{state:'WITHHELD'},deliberation:{synthesis:'MRN: 12345678; unsafe private narrative'}};
 const next=retainCouncilDraft(null,intake,'general',evidence(),withheld);
 assert.ok(!JSON.stringify(next).includes('12345678'));
 assert.match(annex(next).body,/Run status: ANSWER_WITHHELD/);
 assert.match(annex(next).body,/Review status: WITHHELD/);
});

test('provider payloads, headers and secret fields are not copied into retained metadata',()=>{
 const source:any=report();
 source.apiKey='DO_NOT_RETAIN_TOP_LEVEL';source.modelProvenance.authorization='DO_NOT_RETAIN_PROVENANCE';
 source.callStatuses[0].headers={authorization:'DO_NOT_RETAIN_HEADER'};
 source.callStatuses[0].request={prompt:'DO_NOT_RETAIN_REQUEST'};
 source.callStatuses[0].cost.raw='DO_NOT_RETAIN_RAW_COST';
 const next=retainCouncilDraft(null,intake,'general',evidence(),source);
 assert.ok(!annex(next).body.includes('DO_NOT_RETAIN_'));
 assert.match(annex(next).body,/synthetic-retained-receipt-0/);
});

test('possible private records or credentials prevent replacing a safely retained review',()=>{
 const previous=retainCouncilDraft(null,intake,'general',evidence(),report());
 for(const text of ['MRN: 12345678; a clinical narrative','Bearer abcdefghijklmnopqrstuvwxyz123456','api_key=abcdefghijklmnopqrstuvwxyz123456']){
  const nextReport=report();nextReport.deliberation.primaryA=text;
  const next=retainCouncilDraft(previous,intake,'general',evidence(),nextReport);
  assert.deepEqual(next.documents,previous.documents);
  assert.ok(next.quality.knownGaps.some(g=>g.startsWith('The latest Council review was not retained')));
  assert.ok(!JSON.stringify(next).includes(text));
 }
 const privateEvidence=evidence();privateEvidence.records[0].summary='MRN: 12345678; sensitive source input';
 const next=retainCouncilDraft(previous,intake,'general',privateEvidence,report());
 assert.deepEqual(next.documents,previous.documents);assert.ok(!JSON.stringify(next).includes('12345678'));
});

test('per-section and combined save/export limits reject a whole new annex without silently clipping dissent or erasing the earlier review',()=>{
 const previous=retainCouncilDraft(null,intake,'general',evidence(),report());
 const cases=[
  {...report(),deliberation:{...report().deliberation,challenge:'x'.repeat(60001)+'END_OF_DISSENT'}},
  {...report(),deliberation:{primaryA:'a'.repeat(26000),primaryB:'b'.repeat(26000),challenge:'c'.repeat(26000)+'END_OF_DISSENT',synthesis:'s'.repeat(26000)}},
  {...report(),deliberation:{primaryA:'界'.repeat(20000),primaryB:'界'.repeat(20000),challenge:'界'.repeat(20000)+'END_OF_DISSENT',synthesis:'Review the full dissent.'}}
 ];
 for(const candidate of cases){
  const next=retainCouncilDraft(previous,intake,'general',evidence(),candidate);
  assert.deepEqual(next.documents,previous.documents);
  assert.ok(next.quality.knownGaps.some(g=>g.startsWith('The latest Council review was not retained')));
 }
});

test('a successful later retention clears the stale attachment warning without clearing other evidence gaps',()=>{
 const oversized={...report(),deliberation:{...report().deliberation,challenge:'x'.repeat(60001)}};
 const failed=retainCouncilDraft(null,intake,'general',evidence(),oversized);
 assert.ok(failed.quality.knownGaps.some(g=>g.startsWith('The latest Council review was not retained')));
 const recovered=retainCouncilDraft(failed,intake,'general',evidence(),report());
 assert.ok(!recovered.quality.knownGaps.some(g=>g.startsWith('The latest Council review was not retained')));
 assert.ok(recovered.quality.knownGaps.length>0);
 assert.match(annex(recovered).body,/LATE_DISSENT_MARKER/);
});
