export const COUNCIL_STAGES = ['primaryA', 'primaryB', 'challenge', 'synthesis', 'planner'] as const;
export type CouncilStage = typeof COUNCIL_STAGES[number];
export type CouncilModelRoles = Record<CouncilStage, string>;
type Environment = Record<string, string | undefined>;

const modelPattern = /^[a-z][a-z0-9_-]{0,49}\/[A-Za-z0-9][A-Za-z0-9._-]{0,119}(?::free)?$/;

/** A free catalog variant and its canonical response identify one model. */
export function canonicalCouncilModel(model: string): string {
  return model.trim().replace(/:free$/, '');
}

/** Configuration only: this does not establish availability, execution or independence.
 * The approved inference transport separately verifies live zero-price eligibility
 * and the actual response identity for every request. No credential is returned.
 */
export function councilExecutionPlan(env: Environment = process.env) {
  const base = (env.AI_GATEWAY_MODEL || '').trim();
  const roles: CouncilModelRoles = {
    primaryA: (env.AI_GATEWAY_PRIMARY_A_MODEL || base).trim(),
    primaryB: (env.AI_GATEWAY_PRIMARY_B_MODEL || base).trim(),
    challenge: (env.AI_GATEWAY_RED_MODEL || base).trim(),
    synthesis: (env.AI_GATEWAY_SYNTHESIS_MODEL || base).trim(),
    planner: (env.AI_GATEWAY_PLAN_MODEL || base).trim(),
  };
  const issues: string[] = [];
  if (![base, ...Object.values(roles)].every(value => modelPattern.test(value) && !value.startsWith('openrouter/'))) {
    issues.push('CONFIGURED_MODEL_ID_INVALID');
  }
  const analysisModels = [roles.primaryA, roles.primaryB, roles.challenge].map(canonicalCouncilModel);
  const configuredModelCount = new Set(analysisModels.filter(Boolean)).size;
  const configuredModelOwnerCount = new Set(analysisModels.filter(value => modelPattern.test(value)).map(value => value.split('/')[0])).size;
  if (configuredModelCount !== 3) issues.push('THREE_DISTINCT_ANALYSIS_MODELS_REQUIRED');
  return {ok: issues.length === 0, mode: 'MULTI_MODEL_COUNCIL' as const, roles, configuredModelCount, configuredModelOwnerCount, issues};
}
