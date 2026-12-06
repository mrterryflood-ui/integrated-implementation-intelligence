export const publicReviewProviders = ["Anthropic", "OpenAI", "Gemini", "OpenRouter", "LINER"] as const;
export type PublicReviewProvider = typeof publicReviewProviders[number];

export function publicPeerReviewConfigured(token: string | undefined): boolean {
  return /^[A-Za-z0-9_-]{43,128}$/.test(token || "");
}

export function allowedPublicReviews(config: string | undefined, token: string | undefined): PublicReviewProvider[] {
  if (!publicPeerReviewConfigured(token)) return [];
  const names = (config || "").split(",").map(name => name.trim());
  return publicReviewProviders.filter(provider => names.includes(provider));
}

/** Public labels only. Configuration is not a live provider or quota check. */
export type PublicInquiryConfiguration = {
  defaultProvider: "OpenRouter" | null;
  reviewProviders: PublicReviewProvider[];
  peerReviewConfigured: boolean;
  availability: "NOT_CHECKED";
};

/** Read the same bounded projection at server render and after registry refresh. */
export function readPublicInquiryConfiguration(value: unknown): PublicInquiryConfiguration | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if ((data.defaultProvider !== null && data.defaultProvider !== "OpenRouter") ||
      data.availability !== "NOT_CHECKED" || typeof data.peerReviewConfigured !== "boolean" ||
      !Array.isArray(data.reviewProviders) || data.reviewProviders.length > publicReviewProviders.length ||
      data.reviewProviders.some(provider => !publicReviewProviders.includes(provider)) ||
      new Set(data.reviewProviders).size !== data.reviewProviders.length ||
      (!data.peerReviewConfigured && data.reviewProviders.length > 0)) return null;
  return {
    defaultProvider: data.defaultProvider,
    reviewProviders: [...data.reviewProviders] as PublicReviewProvider[],
    peerReviewConfigured: data.peerReviewConfigured,
    availability: "NOT_CHECKED",
  };
}
