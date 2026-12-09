import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import CouncilStakeholderGuide, {CouncilJourneyView} from '../app/council-stakeholder-guide';
import {CHANNELS} from '../lib/panorama-channels';
import PanoramaStoryExplorer from '../app/panorama-story-explorer';
import {publicPanoramaHandoff,readPublicPanoramaHandoff} from '../lib/public-inquiry';
import CouncilExecutionSummary, {type CouncilExecutionReceipt} from '../app/council-execution-summary';
import {ClaimEvidenceDetails,isCouncilResult} from '../app/council-lab';
import {auditPublicAnswer,PUBLIC_CLAIM_CHECK_LABEL} from '../lib/public-inquiry-claim-audit';
import CouncilReadiness from '../app/council-readiness';
import {councilEngagementAssurance} from '../lib/council-engagement-assurance';
import {
  COUNCIL_JOURNEYS, COUNCIL_STAKEHOLDERS, councilJourneyQuestion,
  findCouncilJourney, findCouncilStakeholder, PANORAMA_STAKEHOLDERS, perspectiveDetail, panoramaJourneyQuestion,
} from '../lib/council-stakeholder-journeys';

test('fictional stories retain their different circumstances without inventing diagnoses, eligibility or outcomes', () => {
  const marcus = findCouncilJourney('marcus')!;
  const danielle = findCouncilJourney('danielle')!;
  const bennetts = findCouncilJourney('bennetts')!;
  assert.equal(COUNCIL_JOURNEYS.length, 3);
  assert.match(marcus.context, /45-year-old Black man.*no insurance/);
  assert.match(marcus.context, /six months.*toothache/);
  assert.match(marcus.unknowns, /do not establish a shared cause/);
  assert.match(danielle.context, /26-year-old Black woman.*pregnant and married/);
  assert.match(danielle.context, /law school.*first home.*hypertension.*preeclampsia/);
  assert.match(danielle.unknowns, /Gestation, severity.*outcome are unknown/);
  assert.match(bennetts.context, /White middle-class.*Connecticut/);
  assert.match(bennetts.context, /between jobs.*savings.*cheerleading.*ADHD.*autism/);
  assert.match(bennetts.unknowns, /Diagnoses do not tell us a child’s strengths/);
  assert.equal(findCouncilJourney('other-patient'), undefined);
  assert.equal(findCouncilStakeholder('real-physician'), undefined);
  assert.throws(() => councilJourneyQuestion('other-patient', 'family'), /Choose an available/);
  assert.throws(() => councilJourneyQuestion('marcus', 'real-physician'), /Choose an available/);
});

test('multiple perspectives and declared public context round-trip without changing fictional facts or dropping text',()=>{
 const context={setting:'Community clinic',place:'A comparison county',audience:'Family and service teams',purpose:'Plan a feasible handoff'};
 for(const story of COUNCIL_JOURNEYS){
  for(let i=0;i<PANORAMA_STAKEHOLDERS.length;i++){
   const role=PANORAMA_STAKEHOLDERS[i],others=[PANORAMA_STAKEHOLDERS[(i+1)%28],PANORAMA_STAKEHOLDERS[(i+2)%28]];
   const question=panoramaJourneyQuestion(story.id,role.id,others.map(item=>item.id),context);
   assert.ok(question.startsWith(councilJourneyQuestion(story.id,role.id)));
   for(const other of others)assert.ok(question.includes(other.questions[story.id]));
   for(const value of Object.values(context))assert.ok(question.includes(value));
   assert.match(question,/does not alter the fictional household facts/);
   const handoff=publicPanoramaHandoff(question,'Moderate');
   assert.equal(handoff.ok,true);
   if(handoff.ok){const decoded=readPublicPanoramaHandoff(handoff.href.slice(1));assert.deepEqual(decoded,{ok:true,question,depth:'Standard'});}
  }
 }
 const empty={setting:'',place:'',audience:'',purpose:''};
 for(const ids of [['family'],['dentist','dentist'],['dentist','chw','payer'],['unlisted-invalid']])assert.throws(()=>panoramaJourneyQuestion('marcus','family',ids,empty));
 assert.throws(()=>panoramaJourneyQuestion('invalid','family',[],empty));
 assert.throws(()=>panoramaJourneyQuestion('marcus','family',[],{...empty,purpose:'x'.repeat(81)}));
 assert.throws(()=>panoramaJourneyQuestion('marcus','family',[],{...empty,purpose:'first\nsecond'}));
 const identifying=panoramaJourneyQuestion('marcus','family',[],{...empty,purpose:'Contact person@example.com'});
 assert.equal(publicPanoramaHandoff(identifying,'Moderate').ok,false);
});

test('home stories disclose fictional imagery and handoff boundaries before any user action',()=>{
 const never=()=>{throw Error('Rendering must never dispatch, replace a question or alter preferences')};
 const html=renderToStaticMarkup(createElement(PanoramaStoryExplorer,{lang:'en',perspective:'dentist',additionalPerspectives:['chw'],storyId:'marcus',onStory:never,onPerspective:never,onAdditional:never}));
 for(const story of COUNCIL_JOURNEYS)assert.ok(html.includes('/panorama/households/'+story.id+'.webp'));
 assert.equal((html.match(/<img /g)||[]).length,3);
 assert.match(html,/Images show imagined scenes, not real participants/);
 assert.match(html,/Choosing a perspective changes discovery, never permissions/);
 assert.match(html,/not saved with your board/);
 assert.doesNotMatch(html,/#panorama-inquiry=/,'question handoff stays hidden until deliberately prepared');
});

function displayReport(){
 const primary=[{id:'deming',name:'Synthetic reference',perspective:'Quality systems',question:'What would measurement show?'}];
 const red=[{id:'socrates',name:'Synthetic reference',challenge:'Which assumption needs testing?'}];
 const sources=[{id:'S1',title:'Synthetic source record',doi:null,url:'https://example.org/fixture',year:2025,abstract:'Synthetic excerpt, not retrieved evidence.'}];
 const deliberation={primaryA:'Synthetic analysis',primaryB:'Synthetic analysis',challenge:'Synthetic challenge',synthesis:'Synthetic draft [S1]'};
 return {state:'PRELIMINARY_DELIBERATION',assurance:'Synthetic display contract only',primary,red,sources,deliberation,stages:['Review evidence'],
  release:{state:'DRAFT_REVIEW_REQUIRED'},selection:{primaryMode:'auto',redMode:'auto',ancientPair:'Conceptual anchors',focusGroups:['Systems'],reasons:{deming:'Test measurement',socrates:'Test assumptions'}},
  capacity:{depth:'Standard',sourceCount:1,maxSources:6,maxOutputTokens:2000,truncatedAbstracts:[]},
  quota:{requestId:'synthetic-request',state:'COMPLETED',accounting:'CONFIRMED',callerRemainingAtReservation:1},
  routing:{primary:'Synthetic primary',primaryReason:'Synthetic unavailable',backup:'Synthetic backup',backupAnswered:true},
  handoff:{from:'DIS',to:'RPLICE',requestId:'synthetic-request',state:'RETURNED',responseId:'synthetic-response'},
  modelProvenance:{models:['synthetic/model',null],verifiedModelCount:1,verifiedProviderCount:1,multiModelVerified:false,separatelyExecutedChallenge:false,executionMode:'SINGLE_PERSPECTIVE'},
  callStatuses:[{stage:'primaryA',status:'COMPLETED',ok:true,configuredModel:'synthetic/model',model:'synthetic/model',modelVerified:true,responseId:'synthetic-response',error:null}],
  citations:{citedIds:['S1'],unknownIds:[],checked:'IDENTIFIER_EXISTENCE_ONLY',claimSupport:'NOT_INDEPENDENTLY_VERIFIED'},
  engagementAssurance:councilEngagementAssurance({primary,red,sources,deliberation},'Synthetic public methods question')};
}

test('Council display guard accepts current diagnostic shapes without claiming release or independent verification',()=>{
 const report=displayReport();
 assert.equal(isCouncilResult(report),true);
 assert.doesNotThrow(()=>renderToStaticMarkup(createElement(CouncilExecutionSummary,{report})));
 assert.doesNotThrow(()=>renderToStaticMarkup(createElement(CouncilReadiness,{assurance:report.engagementAssurance})));
 assert.equal(isCouncilResult({state:'MODEL_NOT_CONFIGURED',assurance:'No model executed',primary:[],red:[],stages:[]}),true,'optional diagnostics can be absent');
 assert.equal(isCouncilResult({...report,state:'SYNTHETIC_ONLY'}),true,'structural recognition does not release an unknown execution state');
});

test('public draft display binds the audited text and quotation to the actual retained source',()=>{
 const base=displayReport(),passage=base.sources[0].abstract;
 const claimAudit=auditPublicAnswer(JSON.stringify({blocks:[{kind:'answer',text:passage,citations:[{sourceId:'S1',quote:passage}]}]}),base.sources.map(source=>({id:source.id,url:source.url,passages:[source.abstract]})));
 const valid={...base,state:'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',claimAudit,citations:{checked:PUBLIC_CLAIM_CHECK_LABEL,claimSupport:claimAudit.claimSupport,citedIds:claimAudit.citedIds,unknownIds:claimAudit.unknownIds},deliberation:{...base.deliberation,primaryA:claimAudit.renderedAnswer,synthesis:claimAudit.renderedAnswer}};
 assert.equal(isCouncilResult(valid),true);
 assert.equal(isCouncilResult({...valid,claimAudit:undefined}),false);
 assert.equal(isCouncilResult({...valid,deliberation:{...valid.deliberation,synthesis:'A different unaudited conclusion.'}}),false);
 assert.equal(isCouncilResult({...valid,deliberation:{...valid.deliberation,primaryA:'Hidden unaudited primary output.'}}),false);
 assert.equal(isCouncilResult({...valid,sources:[{...base.sources[0],abstract:'A different retained passage with no support for the original quote.'}]}),false);
 assert.equal(isCouncilResult({...valid,sources:[base.sources[0],base.sources[0]]}),false);
 assert.equal(isCouncilResult({...valid,sources:[{...base.sources[0],url:'javascript:alert(1)'}]}),false);
 assert.equal(isCouncilResult({...valid,citations:{citedIds:['S999'],unknownIds:[],checked:'VERIFIED',claimSupport:'VERIFIED'}}),false);
});

test('a withheld outer answer keeps audited claim text and quoted passages out of the actual evidence markup',()=>{
 const sources=displayReport().sources,passage=sources[0].abstract;
 const audit=auditPublicAnswer(JSON.stringify({blocks:[{kind:'answer',text:passage,citations:[{sourceId:'S1',quote:passage}]}]}),sources.map(source=>({id:source.id,url:source.url,passages:[source.abstract]})));
 assert.equal(audit.state,'PASSAGE_CHECKED_DRAFT');
 const accepted=renderToStaticMarkup(createElement(ClaimEvidenceDetails,{audit,sources,answerVisible:true}));
 assert.ok(accepted.includes(passage));
 assert.match(accepted,/<blockquote/);
 const withheld=renderToStaticMarkup(createElement(ClaimEvidenceDetails,{audit,sources,answerVisible:false}));
 assert.equal(withheld.includes(passage),false);
 assert.doesNotMatch(withheld,/<blockquote/);
 assert.match(withheld,/Claim support has not been independently verified/);
});

test('source scope records distinguish unknown context, attempted searches and excluded unsafe leads',()=>{
 const sourceAudit={intent:'SCIENTIFIC_RESEARCH',scopeStatus:'DISCOVERY_ONLY',requestedScope:{jurisdiction:'NOT_REQUIRED',geography:null,population:null,referencePeriod:null,outcome:null},searchedScopes:[{provider:'Synthetic source',query:'Synthetic public query',scope:'Fixture records only',status:'RETURNED'}],limitations:['Synthetic only; not an executed retrieval.'],candidates:[{id:'S1',title:'Synthetic unsafe lead',url:'javascript:alert(1)',decision:'EXCLUDED',reasons:['INVALID_PUBLIC_SOURCE_URL'],matchedTerms:[]}]};
 const valid={...displayReport(),sourceAudit};
 assert.equal(isCouncilResult(valid),true,'an excluded invalid URL can remain a non-link audit entry');
 assert.equal(isCouncilResult({...valid,sourceAudit:{...sourceAudit,candidates:[{...sourceAudit.candidates[0],decision:'ADMITTED'}]}}),false);
 assert.equal(isCouncilResult({...valid,sourceAudit:{...sourceAudit,searchedScopes:null}}),false);
 assert.equal(isCouncilResult({...valid,sourceAudit:{...sourceAudit,requestedScope:{...sourceAudit.requestedScope,population:{count:0}}}}),false);
 assert.equal(isCouncilResult({...valid,sourceAudit:{...sourceAudit,candidates:[{...sourceAudit.candidates[0],matchedTerms:{term:'fictional'}}]}}),false);
});

test('malformed optional Council diagnostics fail before mapped or rendered fields can crash the answer panel',()=>{
 const mutations:Array<[string,(report:any)=>void]>=[
  ['capacity list',r=>{r.capacity.truncatedAbstracts=null}],
  ['capacity number',r=>{r.capacity.sourceCount={count:1}}],
  ['call collection',r=>{r.callStatuses={length:1}}],
  ['call entry',r=>{r.callStatuses=[null]}],
  ['call text',r=>{r.callStatuses[0].responseId={id:'bad'}}],
  ['inherited stage label',r=>{r.callStatuses[0].stage='toString'}],
  ['model collection',r=>{r.modelProvenance.models={length:1}}],
  ['model entry',r=>{r.modelProvenance.models=[{}]}],
  ['model count',r=>{r.modelProvenance.verifiedModelCount={count:1}}],
  ['selection groups',r=>{r.selection.focusGroups='Systems'}],
  ['selection reason',r=>{r.selection.reasons.deming={text:'bad'}}],
  ['inherited selection reason',r=>{r.primary[0].id='toString'}],
  ['selection text',r=>{r.selection.ancientPair={text:'bad'}}],
  ['readiness envelope',r=>{r.engagementAssurance={}}],
  ['readiness blockers',r=>{r.engagementAssurance.blockers='Review needed'}],
  ['readiness action',r=>{r.engagementAssurance.nextAction={text:'bad'}}],
  ['inquiry state',r=>{r.engagementAssurance.inquiryMethod.assessment.state={state:'bad'}}],
  ['inquiry questions',r=>{r.engagementAssurance.inquiryMethod.assessment.methodologicalQuestions=null}],
  ['inquiry leads',r=>{r.engagementAssurance.inquiryMethod.sourceLeadIds=null}],
  ['mesh repeated groups',r=>{r.engagementAssurance.evidenceMesh.repeatedReferenceGroups=null}],
  ['mesh issues',r=>{r.engagementAssurance.evidenceMesh.issues={length:1}}],
  ['mesh source ids',r=>{r.engagementAssurance.evidenceMesh.issues=[{code:'SOURCE_METADATA_MISSING',explanation:'Synthetic',nextCheck:'Inspect',sourceIds:'S1'}]}],
  ['mesh source kind',r=>{r.engagementAssurance.evidenceMesh.sources[0].kind={kind:'bad'}}],
  ['routing text',r=>{r.routing.primary={provider:'bad'}}],
  ['quota request',r=>{r.quota.requestId={id:'bad'}}],
  ['handoff response',r=>{r.handoff.responseId={id:'bad'}}],
  ['source year',r=>{r.sources[0].year={year:2025}}],
  ['status notice',r=>{r.notice={text:'bad'}}],
  ['release state',r=>{r.release.state={state:'DRAFT_REVIEW_REQUIRED'}}],
 ];
 for(const [label,mutate] of mutations){
  const report=structuredClone(displayReport());mutate(report);
  assert.doesNotThrow(()=>isCouncilResult(report),label);
  assert.equal(isCouncilResult(report),false,label);
 }
});

test('all stakeholder questions carry context and limits into the smallest existing public contract', () => {
  assert.deepEqual(COUNCIL_STAKEHOLDERS.map(item => item.id), ['family', 'care', 'research', 'implementation', 'hospital', 'community', 'payer', 'policy', 'funder', 'school-employer', 'veterans']);
  const before = JSON.stringify([COUNCIL_JOURNEYS, COUNCIL_STAKEHOLDERS]);
  const prompts = new Set<string>();
  for (const journey of COUNCIL_JOURNEYS) {
    for (const stakeholder of COUNCIL_STAKEHOLDERS) {
      const question = councilJourneyQuestion(journey.id, stakeholder.id);
      assert.ok(question.length <= 500, `${journey.id}/${stakeholder.id} must fit the 500-character peer route without truncation`);
      assert.match(question, /^Fictional:/);
      assert.ok(question.includes(journey.questionLimits));
      assert.ok(question.includes(stakeholder.questions[journey.id]));
      assert.match(question, /consent and human authority/);
      assert.ok(!prompts.has(question));
      prompts.add(question);
      if (stakeholder.id === 'veterans') assert.match(question, /(?:veteran status is not supplied|No veteran status is supplied)/);
    }
  }
  assert.equal(prompts.size, 33);
  assert.equal(JSON.stringify([COUNCIL_JOURNEYS, COUNCIL_STAKEHOLDERS]), before);
});

test('each viewpoint retains the same story and exposes contribution, responsible humans and a testable next step', () => {
  for (const journey of COUNCIL_JOURNEYS) {
    for (const stakeholder of COUNCIL_STAKEHOLDERS) {
      const html = renderToStaticMarkup(createElement(CouncilJourneyView, {journey, stakeholder}));
      assert.ok(html.includes(journey.title));
      assert.ok(html.includes(stakeholder.decision));
      assert.match(html, /Your contribution, collaborators and decision rights/);
      assert.match(html, /You contribute:/);
      assert.match(html, /Who decides:/);
      assert.match(html, /What could be feasible next/);
      assert.match(html, /A plausible risk to investigate, not a predicted outcome/);
      assert.match(html, /No observed outcome/);
      assert.match(html, /Different models can share errors/);
    }
  }
});

test('guide exposes labeled choices and local question action without invoking callbacks during rendering', () => {
  const html = renderToStaticMarkup(createElement(CouncilStakeholderGuide, {
    currentQuestion: 'An existing question that must not be silently overwritten',
    onUseQuestion: () => {throw Error('Rendering must not replace or submit a question');},
  }));
  assert.equal((html.match(/<select/g) || []).length, 2);
  assert.equal((html.match(/<option/g) || []).length, 31);
  assert.match(html, /Follow a story/);
  assert.match(html, /Choose your perspective/);
  assert.match(html, /Use this question/);
  assert.match(html, /does not run research, contact a service, share records or create a commitment/);
  assert.doesNotMatch(html, /role="dialog"/);
});

test('execution display requires completed multi-model and challenge evidence, not merely model count', () => {
  const completed: CouncilExecutionReceipt = {
    state: 'PRELIMINARY_DELIBERATION',
    release: {state: 'DRAFT_REVIEW_REQUIRED'},
    modelProvenance: {models: ['owner/a', 'owner/b', 'owner/c'], verifiedModelCount: 3, verifiedProviderCount: 1, multiModelVerified: true, separatelyExecutedChallenge: true, executionMode: 'MULTI_MODEL_COUNCIL'},
    callStatuses: [{stage: 'challenge', status: 'COMPLETED', ok: true, model: 'owner/c', modelVerified: true, responseId: 'synthetic-test-response'}],
  };
  const render = (report: CouncilExecutionReceipt, scope: 'private' | 'public' = 'private') => renderToStaticMarkup(createElement(CouncilExecutionSummary, {report, scope}));
  const html = render(completed);
  assert.match(html, /Multi-model draft completed/);
  assert.match(html, /human review remains/);
  assert.match(html, /Model-owner namespaces:/);
  assert.match(html, /not independent experts, independent data or validated conclusions/);
  assert.match(html, /Challenge and dissent/);
  assert.match(html, /synthetic-test-response/);
  assert.doesNotMatch(html, /Verified independent provider families/);
  for (const report of [
    {...completed, state: 'INCOMPLETE'},
    {...completed, state: 'ANSWER_WITHHELD'},
    {...completed, release: {state: 'WITHHELD'}},
    {...completed, release: undefined},
    {...completed, modelProvenance: {...completed.modelProvenance, separatelyExecutedChallenge: false}},
    {...completed, modelProvenance: {...completed.modelProvenance, multiModelVerified: false}},
  ]) {
    assert.doesNotMatch(render(report), /Multi-model draft completed/);
    assert.match(render(report), /completion not verified/);
  }
  assert.doesNotMatch(render(completed, 'public'), /Multi-model draft completed/);
});

test('single, public and unavailable-source paths remain distinct in the rendered execution record', () => {
  const render = (report: CouncilExecutionReceipt, scope: 'private' | 'public' = 'private') => renderToStaticMarkup(createElement(CouncilExecutionSummary, {report, scope}));
  const single: CouncilExecutionReceipt = {state: 'SINGLE_PERSPECTIVE_DRAFT', release: {state: 'DRAFT_REVIEW_REQUIRED'}, modelProvenance: {executionMode: 'SINGLE_PERSPECTIVE'}};
  assert.match(render(single), /Single-perspective draft — human review remains/);
  assert.match(render(single), /One analytical perspective is not a multi-model Council/);
  assert.match(render({...single, state: 'REVISED_DRAFT_REVIEW_REQUIRED'}), /Single-perspective draft — human review remains/);
  for (const report of [
    {...single, state: 'ANSWER_WITHHELD'},
    {...single, state: 'INCOMPLETE'},
    {...single, release: {state: 'WITHHELD'}},
    {...single, release: undefined},
  ]) {
    assert.match(render(report), /Single-perspective completion not verified/);
    assert.doesNotMatch(render(report), /Single-perspective draft — human review remains/);
  }
  assert.match(render({state: 'PUBLIC_AI_DRAFT_REVIEW_REQUIRED', deliberation: {synthesis: 'synthetic draft'}}, 'public'), /one-model review at most/);
  const sources = render({state: 'MODEL_NOT_CONFIGURED', sources: [{id: 'S1'}], notice: 'No model was called.'}, 'public');
  assert.match(sources, /Public source discovery — no AI answer returned/);
  assert.match(sources, /No model was called/);
  assert.match(render({state: 'COUNCIL_CONFIGURATION_REQUIRED', notice: 'Three configured analysis models are required.'}), /Multi-model Council completion not verified/);
  assert.equal(renderToStaticMarkup(createElement(CouncilExecutionSummary, {})), '');
});

test('expanded public perspectives preserve a shared story and distinct measurable roles', () => {
  assert.equal(PANORAMA_STAKEHOLDERS.length,28);
  const ids = new Set(PANORAMA_STAKEHOLDERS.map(role=>role.id));
  assert.equal(ids.size,28);
  for(const id of ['chw','dentist','primary-care','rehab','home-health','payer','school','employer','other']) assert.ok([...ids].some(value=>value===id));
  const prompts=new Set<string>();
  for(const role of PANORAMA_STAKEHOLDERS){
    const detail=perspectiveDetail(role.id);
    assert.ok(detail.usual&&detail.proposed&&detail.measure);
    assert.ok(detail.channels.length>0);
    for(const id of detail.channels) assert.ok(CHANNELS.some(channel=>channel.id===id),role.id+': '+id);
    for(const story of COUNCIL_JOURNEYS){
      const question=councilJourneyQuestion(story.id,role.id);
      assert.ok(question.length<=500,story.id+'/'+role.id+': '+question.length);
      assert.ok(question.includes(story.questionLimits));
      prompts.add(question);
    }
  }
  assert.equal(prompts.size,84);
  assert.notEqual(perspectiveDetail('dentist').measure,perspectiveDetail('chw').measure);
  assert.notDeepEqual(perspectiveDetail('dentist').channels,perspectiveDetail('employer').channels);
});
