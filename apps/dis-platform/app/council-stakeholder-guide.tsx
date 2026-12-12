'use client';

import {useEffect, useId, useState, type CSSProperties} from 'react';
import {
  COUNCIL_JOURNEYS, PANORAMA_STAKEHOLDERS, councilJourneyQuestion, perspectiveDetail,
  findCouncilJourney, findCouncilStakeholder,
  type CouncilJourney, type CouncilStakeholder,
} from '../lib/council-stakeholder-journeys';

const choiceStyle: CSSProperties = {display: 'block', width: '100%', minHeight: 44, padding: '10px 12px', marginTop: 8, font: 'inherit', color: '#203f50', background: '#fff', border: '1px solid #8ea8b5', borderRadius: 8};
const gridStyle: CSSProperties = {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))', gap: 12, margin: '16px 0'};
const cardStyle: CSSProperties = {padding: 16, border: '1px solid #ccdbe0', borderRadius: 10, background: '#f8faf9', minWidth: 0, overflowWrap: 'anywhere'};

/** A view of the same facts through a chosen responsibility; no new testimony is generated. */
export function CouncilJourneyView({journey, stakeholder}: {journey: CouncilJourney; stakeholder: CouncilStakeholder}) {
  return <>
    <article aria-label="Fictional household context" data-testid="council-story-context">
      <p className="consult-focus-label">Fictional teaching scenario · No observed outcome</p>
      <h4>{journey.title}</h4>
      <p>{journey.context}</p>
      <details><summary style={{minHeight: 44}}>What this story does not tell us</summary><p>{journey.unknowns}</p></details>
    </article>
    <div style={gridStyle} aria-label="Counterfactual, ideal and feasible next step">
      <section style={cardStyle}><h5 style={{fontSize: '1em', marginTop: 0}}>What could continue</h5><p>{journey.risk}</p><small>A plausible risk to investigate, not a predicted outcome.</small></section>
      <section style={cardStyle}><h5 style={{fontSize: '1em', marginTop: 0}}>What better would look like</h5><p>{journey.ideal}</p><small>The desired experience, not an achieved result.</small></section>
      <section style={cardStyle}><h5 style={{fontSize: '1em', marginTop: 0}}>What could be feasible next</h5><p>{journey.feasible}</p><small>A proposal for the people involved to review.</small></section>
    </div>
    <section aria-label="Your Council decision" style={{...cardStyle, borderLeft: '4px solid #3b6a75', background: '#fff'}} data-testid="council-stakeholder-decision">
      <p className="consult-focus-label">Your perspective · {stakeholder.label}</p>
      <h4>{stakeholder.decision}</h4>
      <p><strong>Ask the Council:</strong> {stakeholder.questions[journey.id]}</p>
      <p><strong>What you could use:</strong> {stakeholder.usefulOutput}</p><p><strong>Existing pathway:</strong> {perspectiveDetail(stakeholder.id).usual}</p><p><strong>Proposed change:</strong> {perspectiveDetail(stakeholder.id).proposed}</p><p><strong>Candidate outcome:</strong> {perspectiveDetail(stakeholder.id).measure}</p>
      <details><summary style={{minHeight: 44}}>Your contribution, collaborators and decision rights</summary>
        <p><strong>You contribute:</strong> {stakeholder.contribution}</p>
        <p><strong>Work with:</strong> {stakeholder.collaborators}</p>
        <p><strong>Who decides:</strong> {stakeholder.authority}</p>
        <p><strong>How the ecosystem fits:</strong> {stakeholder.systems}</p>
      </details>
    </section>
    <details style={{marginTop: 16}}>
      <summary style={{minHeight: 44}}>Follow the work from question to sustained help</summary>
      <ol style={{...gridStyle, paddingLeft: 24}} aria-label="Council and human follow-through">
        <li style={cardStyle}><strong>Frame and listen</strong><p>Start with the person’s priorities, existing services and permitted sources. Ask whose experience is missing.</p></li>
        <li style={cardStyle}><strong>Analyze and challenge</strong><p>A configured multi-model Council runs separate analyses and a challenge. Check the actual execution record; a selected perspective is not a completed model call.</p></li>
        <li style={cardStyle}><strong>People decide and coordinate</strong><p>Review sources, alternatives and dissent. Obtain consent and accepted responsibilities before acting; draft owners are proposals.</p></li>
        <li style={cardStyle}><strong>Observe and adapt</strong><p>{journey.nextObservation}</p></li>
      </ol>
      <p>Ask who will maintain the work, what recurring resources it needs and what change would make the plan unsuitable. Different models can share errors; human participation and evidence checks remain necessary.</p>
    </details>
  </>;
}

export default function CouncilStakeholderGuide({currentQuestion, onUseQuestion, disabled = false}: {
  currentQuestion: string;
  onUseQuestion: (question: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {setHydrated(true);}, []);
  const [journeyId, setJourneyId] = useState('marcus');
  const [stakeholderId, setStakeholderId] = useState('family');
  const [replacePending, setReplacePending] = useState<{currentQuestion: string; journeyId: string; stakeholderId: string} | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {setReplacePending(null);}, [currentQuestion, journeyId, stakeholderId]);
  const journey = findCouncilJourney(journeyId);
  const stakeholder = findCouncilStakeholder(stakeholderId);
  // A new rendered context must never inherit an earlier overwrite confirmation.
  const replacementIsCurrent = replacePending?.currentQuestion === currentQuestion
    && replacePending.journeyId === journeyId && replacePending.stakeholderId === stakeholderId;
  function useQuestion() {
    if (disabled || !hydrated || !journey || !stakeholder) return;
    onUseQuestion(councilJourneyQuestion(journey.id, stakeholder.id));
    setReplacePending(null);
    setNotice('Fictional question selected with its context and unknowns. Review it before choosing research or Council analysis. Nothing was sent.');
  }
  function confirmReplacement() {
    if (!replacementIsCurrent) {setReplacePending(null); return;}
    useQuestion();
  }
  return <section className="consult-panel" aria-labelledby={id + '-title'} data-testid="council-stakeholder-guide" data-hydrated={hydrated ? "true" : "false"} aria-busy={!hydrated}>
    <h3 id={id + '-title'}>What could the Council help you decide?</h3>
    <p>Follow one household, then change your viewpoint. The facts stay the same; the question, contribution and responsibility change.</p>
    <div style={gridStyle}>
      <label htmlFor={id + '-story'}><strong>Follow a story</strong><select id={id + '-story'} style={choiceStyle} value={journeyId} disabled={disabled || !hydrated} onChange={e => {setReplacePending(null); setJourneyId(e.currentTarget.value); setNotice('');}} data-testid="council-story-picker">
        {COUNCIL_JOURNEYS.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label htmlFor={id + '-stakeholder'}><strong>Choose your perspective</strong><select id={id + '-stakeholder'} style={choiceStyle} value={stakeholderId} disabled={disabled || !hydrated} onChange={e => {setReplacePending(null); setStakeholderId(e.currentTarget.value); setNotice('');}} data-testid="council-stakeholder-picker">
        {PANORAMA_STAKEHOLDERS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
    </div>
    {!journey || !stakeholder ? <p role="alert">This example is unavailable. Choose a listed story and perspective.</p> : <>
      <CouncilJourneyView journey={journey} stakeholder={stakeholder}/>
      <div className="consult-actions" style={{marginTop: 16}}>
        <button type="button" style={{minHeight: 44}} disabled={disabled || !hydrated} onClick={() => {
          if (currentQuestion.trim() && currentQuestion !== councilJourneyQuestion(journey.id, stakeholder.id)) {setReplacePending({currentQuestion, journeyId, stakeholderId}); setNotice('');}
          else useQuestion();
        }}>Use this question</button>
      </div>
      {replacementIsCurrent && <div role="group" aria-label="Confirm question replacement" style={{...cardStyle, marginTop: 12}}>
        <p><strong>Replace the question you have started?</strong> This changes the question only. Your other notes and saved work remain; review their fit with this fictional example before continuing.</p>
        <div className="consult-actions"><button type="button" disabled={disabled || !hydrated} onClick={confirmReplacement} style={{minHeight: 44}}>Replace my question</button><button type="button" onClick={() => {setReplacePending(null); setNotice('Your current question was kept.');}} style={{minHeight: 44}}>Keep my question</button></div>
      </div>}
      <p><small>These are discussion prompts, not patient records, stakeholder testimony or evidence of benefit. Selecting one does not run research, contact a service, share records or create a commitment.</small></p>
    </>}
    <p role="status" aria-live="polite" aria-atomic="true">{notice}</p>
  </section>;
}
