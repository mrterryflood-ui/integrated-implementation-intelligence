import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import CouncilStakeholderGuide, {CouncilJourneyView} from '../app/council-stakeholder-guide';
import {CHANNELS} from '../lib/panorama-channels';
import CouncilExecutionSummary, {type CouncilExecutionReceipt} from '../app/council-execution-summary';
import {
  COUNCIL_JOURNEYS, COUNCIL_STAKEHOLDERS, councilJourneyQuestion,
  findCouncilJourney, findCouncilStakeholder, PANORAMA_STAKEHOLDERS, perspectiveDetail,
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
