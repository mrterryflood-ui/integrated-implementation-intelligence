import {approvedModel} from "./approved-inference";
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
  const transport = configuration ? "openrouter" : "disabled";
  return {
    model: null,
    gatewayConfigured: Boolean(configuration),
    transport,
    availability: "NOT_CHECKED" as const,
  };
}
