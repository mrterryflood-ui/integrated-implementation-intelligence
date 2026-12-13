import {approvedModel,approvedInferenceConfigurationIssues} from "./approved-inference";
import {councilExecutionPlan} from "./council-model-policy";
import {allowedPublicReviews,publicPeerReviewConfigured,type PublicInquiryConfiguration} from "./public-review-providers";

type Environment = Record<string, string | undefined>;

/** Pure configuration projection: never retrieve identity tokens, catalogs or answers. */
export function publicInquiryConfiguration(env: Environment = process.env): PublicInquiryConfiguration {
  return {
    defaultProvider: approvedModel(env) ? "OpenRouter" : null,
    reviewProviders: allowedPublicReviews(env.DIS_PUBLIC_RESEARCH_PROVIDERS, env.DIS_PUBLIC_RESEARCH_TOKEN),
    peerReviewConfigured: publicPeerReviewConfigured(env.DIS_PUBLIC_RESEARCH_TOKEN),
    availability: "NOT_CHECKED",
  };
}

/** Preserve the legacy nullable model / boolean shape without exposing raw env values.
 * This projection performs no catalog read, inference or identity-token discovery.
 */
export function privateCouncilConfiguration(env: Environment = process.env) {
  const configuration=approvedModel(env);
  const plan=councilExecutionPlan(env);
  const selectedModelsApproved=Boolean(configuration)&&Object.values(plan.roles).every(model=>Boolean(approvedModel(env,model)));
  const multiModelConfigured=selectedModelsApproved&&plan.ok;
  const transport = configuration ? "openrouter" : "disabled";
  return {
    model: null,
    gatewayConfigured: Boolean(configuration),
    transport,
    availability: "NOT_CHECKED" as const,
    executionMode: !configuration ? "NOT_CONFIGURED" : multiModelConfigured ? "MULTI_MODEL_COUNCIL" : "COUNCIL_CONFIGURATION_REQUIRED",
    multiModelConfigured,
    configuredModelCount: configuration ? plan.configuredModelCount : 0,
    configuredModelOwnerCount: configuration ? plan.configuredModelOwnerCount : 0,
    configurationIssues: !configuration ? approvedInferenceConfigurationIssues(env) : [...plan.issues,...(!selectedModelsApproved?["ROLE_MODEL_NOT_APPROVED"]:[])],
  };
}
