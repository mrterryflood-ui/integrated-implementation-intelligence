"use client";

import {useId, useState} from "react";
import {
  findInquiryExample,
  INQUIRY_EXAMPLES,
  type InquiryExample,
} from "../lib/inquiry-examples";

export type InquiryExamplesPanelProps = Readonly<{
  onUseQuestion: (question: string) => void;
  onUseBrief?: (example: InquiryExample) => void;
}>;

const summaryStyle = {minHeight: 44, boxSizing: "border-box" as const};
const linkStyle = {textDecoration: "underline", textUnderlineOffset: 3};

/** Local published-evidence examples; callbacks continue the existing inquiry. */
export function InquiryExamplesPanel({onUseQuestion, onUseBrief}: InquiryExamplesPanelProps) {
  const instanceId = useId();
  const [selectedId, setSelectedId] = useState(INQUIRY_EXAMPLES[0].id);
  const [notice, setNotice] = useState("");
  const example = findInquiryExample(selectedId);
  const titleId = instanceId + "-examples-title";
  const pickerId = instanceId + "-example-picker";
  const bodyId = instanceId + "-example-body";
  const scopeId = instanceId + "-example-scope";

  return (
    <section className="consult-panel" aria-labelledby={titleId} data-testid="inquiry-examples-panel">
      <h3 id={titleId}>Explore a research example</h3>
      <p id={scopeId}>
        Published evidence, competing explanations, and a question you can adapt.
        The proposed investigations are illustrative, not results produced by Panorama.
      </p>
      <label htmlFor={pickerId}><strong>Choose an example</strong></label>
      <select
        id={pickerId}
        value={selectedId}
        aria-describedby={scopeId}
        aria-controls={bodyId}
        onChange={(event) => {
          const next = findInquiryExample(event.currentTarget.value);
          if (next) {
            setSelectedId(next.id);
            setNotice("");
          }
        }}
        style={{display: "block", width: "100%", minHeight: 44, margin: "8px 0 16px", padding: "10px 12px", font: "inherit", color: "#203F50", background: "#FFFFFF", border: "1px solid #8EA8B5", borderRadius: 8}}
      >
        {INQUIRY_EXAMPLES.map((item) => <option key={item.id} value={item.id}>{item.shortTitle}</option>)}
      </select>

      {!example ? <p role="alert">This example is unavailable. Choose another example.</p> : (
        <article id={bodyId} key={example.id} aria-labelledby={instanceId + "-example-title"}>
          <p className="consult-focus-label">{example.statusLabel} · Evidence reviewed {example.reviewedOn}</p>
          <h4 id={instanceId + "-example-title"}>{example.title}</h4>
          <p>{example.summary}</p>
          <p><strong>Question to investigate:</strong> {example.question}</p>
          <div className="consult-actions">
            {onUseBrief && (
              <button type="button" className="primary-cta" style={{minHeight: 44}} onClick={() => {
                onUseBrief(example);
                setNotice("Investigation brief selected with its evidence, sources, and limitations.");
              }}>Use this investigation brief</button>
            )}
            <button type="button" style={{minHeight: 44}} className={onUseBrief ? undefined : "primary-cta"} onClick={() => {
              onUseQuestion(example.question);
              setNotice("Question selected. The published evidence remains available in this example.");
            }}>{onUseBrief ? "Use question only" : "Use this question"}</button>
          </div>
          <p><small>Selecting an example continues your local draft. It does not run a study, contact a service, or send information to an external provider.</small></p>

          <div style={{display: "grid", gap: 10}}>
            <details className="research-import">
              <summary style={summaryStyle}>Evidence and counterevidence ({example.evidence.length} findings)</summary>
              <p><strong>Intended benefit:</strong> {example.intendedOutcome}</p>
              {example.evidence.map((point) => {
                const source = example.sources.find((item) => item.id === point.sourceId);
                return (
                  <div key={point.id} style={{borderTop: "1px solid #CCDBE0", paddingTop: 12, marginTop: 12}}>
                    <h5 style={{fontSize: "1em", margin: "0 0 8px"}}>{point.label}</h5>
                    <p>{point.finding}</p>
                    <p><strong>Limits:</strong> {point.limitations}</p>
                    {source ? <a href={source.url} target="_blank" rel="noopener noreferrer" style={linkStyle}>
                      Read source {source.id} ({source.year}; opens in a new tab)
                    </a> : <p role="alert">Source record unavailable for this finding.</p>}
                  </div>
                );
              })}
              <p><strong>Supported connection:</strong> {example.connection.established}</p>
              <p><strong>Hypothesis to examine:</strong> {example.connection.plausible_but_unsettled}</p>
              <p><strong>Not established:</strong> {example.connection.not_established}</p>
            </details>

            <details className="research-import">
              <summary style={summaryStyle}>What to measure: activity, benefit, and missing outcomes</summary>
              <h5 style={{fontSize: "1em"}}>Activities to record</h5>
              <ul>{example.measurement.activities.map((item) => <li key={item}>{item}</li>)}</ul>
              <h5 style={{fontSize: "1em"}}>Outcomes to distinguish</h5>
              <ul>{example.measurement.outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
              <p><strong>Denominators and timing:</strong> {example.measurement.denominatorsAndTiming}</p>
              <p><strong>Observations for a proposed investigation:</strong> {example.investigation.discriminating_observations}</p>
            </details>

            <details className="research-import">
              <summary style={summaryStyle}>Implementation, resources, and sustained human responsibility</summary>
              <p><strong>Published implementation evidence:</strong> {example.implementation.reported}</p>
              <h5 style={{fontSize: "1em"}}>Local hypotheses to investigate</h5>
              <ul>{example.implementation.localHypotheses.map((item) => <li key={item}>{item}</li>)}</ul>
              <h5 style={{fontSize: "1em"}}>Possible facilitators</h5>
              <ul>{example.implementation.possibleFacilitators.map((item) => <li key={item}>{item}</li>)}</ul>
              <h5 style={{fontSize: "1em"}}>Proposed responsibilities</h5>
              <ul>{example.sustainment.map((item) => <li key={item.role}><strong>{item.role}:</strong> {item.action}</li>)}</ul>
              <p>These are proposed roles, not appointments or commitments from an institution.</p>
            </details>

            <details className="research-import">
              <summary style={summaryStyle}>Choices you retain and questions that could change the explanation</summary>
              <p>Use these choices as you adapt the inquiry to your setting and priorities.</p>
              <ul>{example.userChoices.map((choice) => <li key={choice.label}>
                <strong>{choice.label}:</strong> {choice.options.join(" / ")}. {choice.reason}
              </li>)}</ul>
              <h5 style={{fontSize: "1em"}}>Discriminating next questions</h5>
              <ol>{example.nextQuestions.map((question) => <li key={question}>{question}</li>)}</ol>
              <p><strong>Proposed comparison:</strong> {example.investigation.comparison}</p>
              <p><strong>Interpretation:</strong> {example.investigation.interpretation}</p>
              <p><strong>Challenge the explanation:</strong> {example.challenge}</p>
            </details>

            <details className="research-import">
              <summary style={summaryStyle}>Original sources and review limits ({example.sources.length} sources)</summary>
              <p><strong>Illustrative context:</strong> {example.scenario}</p>
              <p>These are source-reported findings with the review scope shown below. The review date is not a live retrieval timestamp.</p>
              <ol>{example.sources.map((source) => <li key={source.id} style={{marginBottom: 16, overflowWrap: "anywhere"}}>
                <p><strong>{source.id}:</strong> {source.citation}</p>
                <a href={source.url} target="_blank" rel="noopener noreferrer" style={linkStyle}>Open original source (new tab)</a>
                {" · "}<a href={"https://doi.org/" + source.doi} target="_blank" rel="noopener noreferrer" style={linkStyle}>DOI {source.doi} (new tab)</a>
                <p><strong>Review scope:</strong> {source.reviewDepth}</p>
              </li>)}</ol>
              <ul>{example.limitations.map((limit) => <li key={limit}>{limit}</li>)}</ul>
            </details>
          </div>
        </article>
      )}
      <p role="status" aria-live="polite" aria-atomic="true">{notice}</p>
    </section>
  );
}

export default InquiryExamplesPanel;
