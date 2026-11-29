export const publicReviewProviders = ["Anthropic", "OpenAI", "Gemini", "OpenRouter", "LINER"] as const;
export type PublicReviewProvider = typeof publicReviewProviders[number];

export function allowedPublicReviews(config: string | undefined, token: string | undefined): PublicReviewProvider[] {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token || "")) return [];
  const names = (config || "").split(",").map(name => name.trim());
  return publicReviewProviders.filter(provider => names.includes(provider));
}
