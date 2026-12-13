export type CouncilExecutionReceipt = {
  state?: string;
  error?: string;
  notice?: string;
  release?: {state?: string};
  sources?: readonly unknown[];
  deliberation?: {synthesis?: string};
  modelProvenance?: {
    models?: (string | null)[];
    verifiedModelCount?: number;
    verifiedProviderCount?: number;
    multiModelVerified?: boolean;
    separatelyExecutedChallenge?: boolean;
    executionMode?: string;
  };
  callStatuses?: {
    stage?: string;
    status?: string;
    ok?: boolean;
    configuredModel?: string | null;
    model?: string | null;
    modelVerified?: boolean;
    responseId?: string | null;
    error?: string | null;
  }[];
};

const stageLabels: Record<string, string> = {primaryA: 'First analysis', primaryB: 'Second analysis', challenge: 'Challenge and dissent', synthesis: 'Synthesis', planner: 'Proposed next steps', boundedRepair: 'Bounded answer repair'};

/** Show observed execution separately from selected conceptual lenses and evidence quality. */
export default function CouncilExecutionSummary({report, scope = 'private'}: {report?: CouncilExecutionReceipt | null; scope?: 'public' | 'private'}) {
  if (!report) return null;
  const provenance = report.modelProvenance;
  const solo = provenance?.executionMode === 'SINGLE_PERSPECTIVE' || report.state === 'SINGLE_PERSPECTIVE_DRAFT';
  const publicDraft = scope === 'public' || report.state?.startsWith('PUBLIC_');
  const guidance = report.state === 'REVIEWED_GENERAL_GUIDANCE';
  const sourcesOnly = publicDraft && !report.deliberation?.synthesis && !(provenance?.models?.length);
  const released = report.release?.state === 'DRAFT_REVIEW_REQUIRED';
  const soloDraft = !publicDraft && solo && released && ['SINGLE_PERSPECTIVE_DRAFT', 'REVISED_DRAFT_REVIEW_REQUIRED'].includes(report.state || '');
  const complete = !publicDraft && released && report.state === 'PRELIMINARY_DELIBERATION' && provenance?.multiModelVerified === true && provenance.separatelyExecutedChallenge === true;
  return <section className="truth-note" aria-label="Council execution record" data-testid="council-execution-record">
    <h4>{guidance ? 'Reviewed general guidance — no model or live search' : complete ? 'Multi-model draft completed — human review remains' : soloDraft ? 'Single-perspective draft — human review remains' : sourcesOnly ? report.sources?.length ? 'Public source discovery — no AI answer returned' : 'Public inquiry needs attention' : publicDraft ? 'Public inquiry — one-model review at most' : solo ? 'Single-perspective completion not verified' : 'Multi-model Council completion not verified'}</h4>
    <p>{guidance ? 'The response uses the cited, reviewed general guidance. Selected lenses did not execute; no current opportunity was verified.' : complete ? 'Separate model analyses and a challenge were returned. Agreement is not proof of accuracy, and disagreement remains part of the review.' : solo ? 'One analytical perspective is not a multi-model Council or an independent challenge.' : publicDraft ? 'Public exploration can retrieve sources and request one model answer. Selecting several perspectives does not turn that answer into a multi-model Council.' : 'Check the status and missing stage before relying on a Council conclusion. Selected perspectives do not establish executed analysis.'}</p>
    {report.state && <p><strong>Recorded state:</strong> {report.state.replaceAll('_', ' ')}{(report.notice || report.error) && <>. {report.notice || report.error}</>}</p>}
    {provenance && <>
      <p><strong>Distinct returned model identities:</strong> {provenance.verifiedModelCount ?? 'not recorded'}.
        {' '}<strong>Model-owner namespaces:</strong> {provenance.verifiedProviderCount ?? 'not recorded'}.
        {' '}<strong>Separately executed challenge:</strong> {provenance.separatelyExecutedChallenge ? 'confirmed in this execution record' : 'not confirmed'}.</p>
      <p>These counts describe model provenance, not independent experts, independent data or validated conclusions.</p>
    </>}
    {report.callStatuses?.length ? <details><summary style={{minHeight: 44}}>Inspect each stage and returned model</summary>
      <ul>{report.callStatuses.map((call, index) => <li key={(call.stage || 'stage') + '-' + index}>
        <strong>{stageLabels[call.stage || ''] || call.stage || `Stage ${index + 1}`}:</strong> {call.status || (call.ok ? 'COMPLETED' : 'NOT CONFIRMED')}.
        {' '}Returned model: {call.modelVerified && call.model ? call.model : 'not verified'}.
        {call.responseId && <> Response: {call.responseId}.</>}{call.error && <> {call.error}</>}
      </li>)}</ul>
    </details> : provenance?.models?.length ? <details><summary style={{minHeight: 44}}>Inspect returned model identities</summary><ul>{provenance.models.map((model, index) => <li key={index}>{model || 'Not verified'}</li>)}</ul></details> : null}
  </section>;
}
