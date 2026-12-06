// ISS UCD–implementation science supplement. Receipt consistency only: actual
// research, independent review and signed provenance remain separate obligations.
export const UCD_IS_SUPPLEMENT = '2026-12-03';
const fail = (condition, code) => { if (!condition) throw new Error(code); };
const text = value => typeof value === 'string' && value.trim().length >= 3 && value.length <= 4000;
const list = value => Array.isArray(value) && value.length > 0 && value.length <= 100;
const identity = value => typeof value === 'string' && !/[\p{Cc}\p{Cf}]/u.test(value)
  ? value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ') : '';
export const IMPLEMENTATION_OUTCOMES = [
  'task_success', 'cognitive_load', 'acceptability', 'appropriateness', 'feasibility',
  'adoption', 'fidelity', 'reach', 'equity', 'cost', 'sustainment',
];

/** Extend the existing executed-evidence gate; never grant release on this alone.
 * Artifact paths must already be hash-verified by the parent gate. Context and
 * rollout evidence is independently collected; future outcome metrics stay plans.
 */
export function validateImplementationEvidence(evidence, manifest, revision, now = Date.now()) {
  const r = evidence.implementationScience;
  fail(r && r.version === UCD_IS_SUPPLEMENT, 'UCD_IS_REVIEW_REQUIRED');
  fail(r.revision === revision && r.repository === manifest.platform.repository, 'UCD_IS_REVISION_MISMATCH');
  fail(identity(r.reviewedBy) && identity(r.reviewedBy) !== identity(evidence.builder), 'UCD_IS_INDEPENDENT_REVIEW_REQUIRED');
  const time = Date.parse(r.reviewedAt);
  fail(typeof r.reviewedAt === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(r.reviewedAt) &&
    Number.isFinite(time) && time <= now + 60000 && time >= now - 86400000, 'UCD_IS_REVIEW_TIME_INVALID');
  const review = evidence.checks?.['REQ-EBEAS-REVIEW'];
  fail(review && ['manual', 'live'].includes(review.mode), 'UCD_IS_OBSERVED_REVIEW_REQUIRED');
  const bound = new Set((review.artifacts ?? []).map(a => a.path));
  const reference = value => fail(typeof value === 'string' && bound.has(value), 'UCD_IS_ARTIFACT_NOT_BOUND');
  reference(r.reviewArtifactPath);

  const c = r.context;
  fail(c && c.primaryPersona === manifest.experienceTrack.ucdNarrative.primaryPersona &&
    text(c.operatingEnvironment) && list(c.tasks) && c.tasks.every(text) &&
    list(c.constraints) && c.constraints.every(text), 'UCD_IS_CONTEXT_REQUIRED');
  fail(list(c.stakeholders) && c.stakeholders.every(s => text(s.role) && text(s.needs) &&
    typeof s.isPrimaryUser === 'boolean' && typeof s.isImplementer === 'boolean'), 'UCD_IS_STAKEHOLDERS_REQUIRED');
  fail(c.stakeholders.some(s => s.isPrimaryUser) && c.stakeholders.some(s => s.isImplementer), 'UCD_IS_USER_AND_IMPLEMENTER_REQUIRED');
  for (const s of c.stakeholders) reference(s.participationEvidence);
  reference(c.determinantAssessment);

  const f = r.fidelity;
  fail(f && list(f.coreComponents) && f.coreComponents.every(text) &&
    Array.isArray(f.adaptableElements) && f.adaptableElements.length <= 100 && f.adaptableElements.every(text) &&
    text(f.changeRationale) && text(f.protectedMechanisms), 'UCD_IS_FIDELITY_BOUNDARY_REQUIRED');
  fail(!f.adaptableElements.some(x => f.coreComponents.some(y => identity(x) === identity(y))), 'UCD_IS_CORE_ADAPTATION_CONFLICT');
  reference(f.verificationEvidence);

  const rollout = r.rollout;
  fail(rollout && ['owner', 'onboarding', 'training', 'support', 'resources', 'workflowFit',
    'feedback', 'rollback'].every(k => text(rollout[k])), 'UCD_IS_ROLLOUT_REQUIRED');
  const rehearsal = rollout.rehearsal;
  fail(rehearsal && rehearsal.result === 'PASSED' && Number.isInteger(rehearsal.executedCases) &&
    rehearsal.executedCases > 0 && rehearsal.criticalFailures === 0 && rehearsal.failedCases === 0 && rehearsal.skippedCases === 0,
    'UCD_IS_REHEARSAL_REQUIRED');
  reference(rehearsal.artifactPath);

  const m = r.measurement;
  fail(m && list(m.metrics) && m.metrics.every(x => text(x.id) && IMPLEMENTATION_OUTCOMES.includes(x.outcome) &&
    ['usability', 'implementation'].includes(x.domain) && ['number', 'proportion'].includes(x.kind) &&
    ['definition', 'denominator', 'decisionThreshold', 'owner', 'cadence', 'adaptationTrigger', 'equityStratification'].every(k => text(x[k]))),
    'UCD_IS_MEASUREMENT_PLAN_REQUIRED');
  fail(new Set(m.metrics.map(x => x.id)).size === m.metrics.length, 'UCD_IS_DUPLICATE_METRIC');
  for (const outcome of IMPLEMENTATION_OUTCOMES) {
    const domain = ['task_success', 'cognitive_load'].includes(outcome) ? 'usability' : 'implementation';
    fail(m.metrics.some(x => x.outcome === outcome && x.domain === domain), 'UCD_IS_OUTCOME_MISSING:' + outcome);
  }
  reference(m.protocolEvidence);
  fail(Array.isArray(m.observations) && m.observations.length <= 1000, 'UCD_IS_OBSERVATIONS_REQUIRED');
  for (const o of m.observations) {
    const metric = m.metrics.find(x => x.id === o.metricId);
    fail(metric && Number.isFinite(o.value) &&
      Number.isInteger(o.sampleCount) && o.sampleCount > 0, 'UCD_IS_OBSERVATION_INVALID');
    const observed = Date.parse(o.observedAt);
    fail(typeof o.observedAt === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(o.observedAt) &&
      Number.isFinite(observed) && observed <= now, 'UCD_IS_OBSERVATION_TIME_INVALID');
    fail(['number', 'proportion'].includes(o.kind) && o.kind === metric.kind, 'UCD_IS_OBSERVATION_KIND_INVALID');
    if (o.kind === 'number') fail(!Object.hasOwn(o, 'numerator') && !Object.hasOwn(o, 'denominator'), 'UCD_IS_UNEXPECTED_RATIO_FIELDS');
    if (o.kind === 'proportion') {
      fail(Number.isInteger(o.numerator) && Number.isInteger(o.denominator) && o.denominator > 0 &&
        o.numerator >= 0 && o.numerator <= o.denominator && o.sampleCount === o.denominator &&
        Math.abs(o.value - o.numerator / o.denominator) < 1e-9, 'UCD_IS_DENOMINATOR_INVALID');
    }
    reference(o.artifactPath);
  }
  fail(list(r.limitations) && r.limitations.every(text), 'UCD_IS_LIMITATIONS_REQUIRED');
  return { supplement: UCD_IS_SUPPLEMENT, scope: 'Receipt consistency; not independent proof of research, adoption, clinical effect or sustainment.' };
}

// Deliberately fabricated unit-test input. Must never become acceptance evidence.
export function syntheticImplementationFixture(manifest, revision, now, artifactPath) {
  return {
    version: UCD_IS_SUPPLEMENT, repository: manifest.platform.repository, revision,
    reviewedAt: now.toISOString(), reviewedBy: 'synthetic-independent-reviewer', reviewArtifactPath: artifactPath,
    context: { primaryPersona: manifest.experienceTrack.ucdNarrative.primaryPersona,
      operatingEnvironment: 'Synthetic fixture environment; no observed users.',
      tasks: ['Test receipt consistency only.'], constraints: ['Synthetic fixture; no product acceptance.'],
      stakeholders: [{ role: 'Synthetic user and implementer', needs: 'Exercise rejection paths.',
        isPrimaryUser: true, isImplementer: true, participationEvidence: artifactPath }], determinantAssessment: artifactPath },
    fidelity: { coreComponents: ['Synthetic protected integrity boundary'], adaptableElements: ['Synthetic presentation copy'],
      protectedMechanisms: 'Synthetic authority and evidence boundaries.', changeRationale: 'Test the declared core/adaptation contract.', verificationEvidence: artifactPath },
    rollout: { ...Object.fromEntries(['owner', 'onboarding', 'training', 'support', 'resources', 'workflowFit', 'feedback', 'rollback'].map(k => [k, 'Synthetic fixture ' + k])),
      rehearsal: { result: 'PASSED', executedCases: 1, criticalFailures: 0, failedCases: 0, skippedCases: 0, artifactPath } },
    measurement: { metrics: IMPLEMENTATION_OUTCOMES.map(outcome => ({ id: outcome, outcome, kind: ['adoption', 'task_success', 'fidelity', 'reach'].includes(outcome) ? 'proportion' : 'number',
      domain: ['task_success', 'cognitive_load'].includes(outcome) ? 'usability' : 'implementation',
      ...Object.fromEntries(['definition', 'denominator', 'decisionThreshold', 'owner', 'cadence', 'adaptationTrigger', 'equityStratification'].map(k => [k, 'Synthetic fixture ' + k])) })),
      protocolEvidence: artifactPath, observations: [] },
    limitations: ['Entire record is fabricated test input; no real research or product outcomes.'],
  };
}
