import test from 'node:test';
import assert from 'node:assert/strict';
import { manifestFixture } from './fixture.mjs';
import { validateImplementationEvidence, syntheticImplementationFixture } from './ucd-implementation.mjs';

const revision = 'a'.repeat(40), now = new Date('2026-12-04T02:00:00Z');
function fixture() {
  const m = manifestFixture();
  const e = { builder: 'synthetic-builder', checks: { 'REQ-EBEAS-REVIEW': {
    mode: 'manual', artifacts: [{ path: 'audit/synthetic-only.txt' }],
  } }, implementationScience: syntheticImplementationFixture(m, revision, now, 'audit/synthetic-only.txt') };
  return { m, e, r: e.implementationScience };
}
const run = (e, m) => validateImplementationEvidence(e, m, revision, now.getTime());
test('UCD/IS definitions may precede measured long-term outcomes without claiming them', () => {
  const { m, e, r } = fixture();
  assert.deepEqual(r.measurement.observations, []);
  assert.equal(run(e, m).supplement, '2026-12-03');
  assert.match(run(e, m).scope, /not independent proof/);
});
for (const [name, mutate, error] of [
  ['missing review', e => delete e.implementationScience, 'UCD_IS_REVIEW_REQUIRED'],
  ['wrong candidate', e => e.implementationScience.revision = 'b'.repeat(40), 'UCD_IS_REVISION_MISMATCH'],
  ['wrong repository', e => e.implementationScience.repository = 'different/repository', 'UCD_IS_REVISION_MISMATCH'],
  ['builder self-review', e => e.implementationScience.reviewedBy = e.builder, 'UCD_IS_INDEPENDENT_REVIEW_REQUIRED'],
  ['invisible reviewer identity', e => e.implementationScience.reviewedBy = 'reviewer\u200b', 'UCD_IS_INDEPENDENT_REVIEW_REQUIRED'],
  ['future review', e => e.implementationScience.reviewedAt = '2999-01-01T00:00:00Z', 'UCD_IS_REVIEW_TIME_INVALID'],
  ['synthetic research represented as observed', e => e.checks['REQ-EBEAS-REVIEW'].mode = 'synthetic', 'UCD_IS_OBSERVED_REVIEW_REQUIRED'],
  ['unbound research artifact', e => e.implementationScience.context.determinantAssessment = 'not-reviewed.txt', 'UCD_IS_ARTIFACT_NOT_BOUND'],
  ['wrong primary users', e => e.implementationScience.context.primaryPersona = 'Unrelated users', 'UCD_IS_CONTEXT_REQUIRED'],
  ['missing implementer', e => e.implementationScience.context.stakeholders[0].isImplementer = false, 'UCD_IS_USER_AND_IMPLEMENTER_REQUIRED'],
  ['missing protected mechanism', e => e.implementationScience.fidelity.protectedMechanisms = '', 'UCD_IS_FIDELITY_BOUNDARY_REQUIRED'],
  ['core relabeled as adaptable', e => e.implementationScience.fidelity.adaptableElements.push(e.implementationScience.fidelity.coreComponents[0]), 'UCD_IS_CORE_ADAPTATION_CONFLICT'],
  ['missing sustainment owner', e => e.implementationScience.rollout.owner = '', 'UCD_IS_ROLLOUT_REQUIRED'],
  ['unrehearsed rollout', e => e.implementationScience.rollout.rehearsal.executedCases = 0, 'UCD_IS_REHEARSAL_REQUIRED'],
  ['skipped rollout test', e => e.implementationScience.rollout.rehearsal.skippedCases = 1, 'UCD_IS_REHEARSAL_REQUIRED'],
  ['critical failure averaged away', e => e.implementationScience.rollout.rehearsal.criticalFailures = 1, 'UCD_IS_REHEARSAL_REQUIRED'],
  ['failed rollout task', e => e.implementationScience.rollout.rehearsal.failedCases = 1, 'UCD_IS_REHEARSAL_REQUIRED'],
  ['missing decision threshold', e => delete e.implementationScience.measurement.metrics[0].decisionThreshold, 'UCD_IS_MEASUREMENT_PLAN_REQUIRED'],
  ['missing metric kind', e => delete e.implementationScience.measurement.metrics[0].kind, 'UCD_IS_MEASUREMENT_PLAN_REQUIRED'],
  ['missing equity measure', e => e.implementationScience.measurement.metrics = e.implementationScience.measurement.metrics.filter(x => x.outcome !== 'equity'), 'UCD_IS_OUTCOME_MISSING:equity'],
  ['task efficiency relabeled as adoption', e => e.implementationScience.measurement.metrics.find(x => x.outcome === 'adoption').domain = 'usability', 'UCD_IS_OUTCOME_MISSING:adoption'],
  ['metric ID collision', e => e.implementationScience.measurement.metrics[1].id = 'task_success', 'UCD_IS_DUPLICATE_METRIC'],
  ['missing limitations', e => e.implementationScience.limitations = [], 'UCD_IS_LIMITATIONS_REQUIRED'],
]) test('UCD/IS rejects ' + name, () => {
  const { m, e } = fixture(); mutate(e); assert.throws(() => run(e, m), new RegExp(error));
});
function observation() { return { metricId: 'adoption', kind: 'proportion', value: 0.75, numerator: 3,
  denominator: 4, sampleCount: 4, observedAt: now.toISOString(), artifactPath: 'audit/synthetic-only.txt' }; }
test('measured proportion retains its denominator and artifact reference', () => {
  const { m, e, r } = fixture(); r.measurement.observations.push(observation()); assert.doesNotThrow(() => run(e, m));
});
for (const [name, mutate, code] of [
  ['ratio relabeled as number', o => o.kind = 'number', 'UCD_IS_OBSERVATION_KIND_INVALID'],
  ['zero denominator', o => o.denominator = 0, 'UCD_IS_DENOMINATOR_INVALID'],
  ['inconsistent summary', o => o.value = 1, 'UCD_IS_DENOMINATOR_INVALID'],
  ['excluded failed participants', o => o.sampleCount = 3, 'UCD_IS_DENOMINATOR_INVALID'],
  ['future sustained benefit', o => o.observedAt = '2027-12-04T02:00:00Z', 'UCD_IS_OBSERVATION_TIME_INVALID'],
  ['unbound result', o => o.artifactPath = 'unrelated.txt', 'UCD_IS_ARTIFACT_NOT_BOUND'],
  ['unknown metric', o => o.metricId = 'invented', 'UCD_IS_OBSERVATION_INVALID'],
]) test('UCD/IS rejects ' + name, () => {
  const { m, e, r } = fixture(); const o = observation(); mutate(o); r.measurement.observations.push(o);
  assert.throws(() => run(e, m), new RegExp(code));
});

test('number metric cannot smuggle inconsistent proportion fields', () => {
  const { m, e, r } = fixture();
  r.measurement.observations.push({ ...observation(), metricId: 'cost', kind: 'number' });
  assert.throws(() => run(e, m), /UCD_IS_UNEXPECTED_RATIO_FIELDS/);
});
