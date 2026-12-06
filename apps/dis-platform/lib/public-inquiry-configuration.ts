import {neonGatewayConfigured} from "./ai-gateway-neon";
import {publicAiModel} from "./public-inquiry";
import {allowedPublicReviews,publicPeerReviewConfigured,type PublicInquiryConfiguration} from "./public-review-providers";

type Environment = Record<string, string | undefined>;

/** Pure configuration projection: never retrieve identity tokens, catalogs or answers. */
export function publicInquiryConfiguration(env: Environment = process.env): PublicInquiryConfiguration {
  return {
    defaultProvider: publicAiModel(env) && neonGatewayConfigured(env) ? "Neon" : null,
    reviewProviders: allowedPublicReviews(env.DIS_PUBLIC_RESEARCH_PROVIDERS, env.DIS_PUBLIC_RESEARCH_TOKEN),
    peerReviewConfigured: publicPeerReviewConfigured(env.DIS_PUBLIC_RESEARCH_TOKEN),
    availability: "NOT_CHECKED",
  };
}

/** Preserve the legacy nullable model / boolean shape without exposing raw env values.
 * Private inference still owns token discovery and its unchanged execution policy.
 */
export function privateCouncilConfiguration(env: Environment = process.env) {
  const transport = env.DIS_AI_TRANSPORT === "neon" ? "neon" : "vercel";
  return {
    model: null,
    gatewayConfigured: transport === "neon"
      ? neonGatewayConfigured(env)
      : Boolean(env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN),
    transport,
    availability: "NOT_CHECKED" as const,
  };
}
