import { randomUUID } from "node:crypto";
import { readBoundedJsonRequest } from "./bounded-json-request";

import type { PublicReviewProvider } from "./public-review-providers";

const endpoint = "https://www.bettersciencelab.com/api/v1/connect/public-literature-review";

type Source = { id: string; title: string; url: string; abstract: string };
type PeerReply = { requestedProvider?: string; failoverUsed?: boolean; attempts?: {provider?: string; outcome?: string; status?: number}[]; framingReceived?: boolean; version?: string; requestId?: string; state?: string; provider?: string; model?: string; responseId?: string; answer?: string };

export function peerReviewPermitted(consent: unknown, reason: string | null, token?: string, namedBackup?: PublicReviewProvider) {
  const creditBlock = ["credits_required", "paid_plan_required", "insufficient_credits"].includes(reason || "");
  // This is called only on a catalog GET, before the first inference or usage reservation.
  // Existing clients consented specifically to a credit-block handoff.
  const catalogBlock = Boolean(namedBackup) && ["rate_limited", "gateway_unavailable", "catalog_unavailable", "model_disabled", "model_unavailable", "ZERO_PRICE_NOT_VERIFIED", "CONTEXT_LIMIT_UNVERIFIED"].includes(reason || "");
  return consent === true && (creditBlock || catalogBlock) &&
    typeof token === "string" && /^[A-Za-z0-9_-]{43,128}$/.test(token);
}

// Called only after the normal DIS daily reservation. A network error may have
// occurred after billing, so the caller never retries or invokes a second model.
export async function publicRpliceReview(question: string, records: Source[], token: string, fetcher: typeof fetch = fetch, framing?: {depth:string;perspectives:string[];challengePerspectives:string[]}, provider: PublicReviewProvider = "Anthropic", fallback?: PublicReviewProvider) {
  const version = provider === "Anthropic" && !fallback ? "dis-public-literature/v1" : "public-literature/provider-choice/v2";
  const requestId = randomUUID();
  const sources = records.map(({ id, title, url, abstract }) => ({ id, title: title.slice(0,512), url, abstract }));
  const failed = (reason: string) => ({ state: "PEER_REVIEW_UNAVAILABLE", notice:
    "RPLICE did not return a validated draft (" + reason + "). Your DIS research records remain available.",
    handoff: { from: "DIS", to: "RPLICE", requestId, state: reason } });
  try {
    const response = await fetcher(endpoint, { method: "POST", cache: "no-store", redirect: "error",
      credentials: "omit", signal: AbortSignal.timeout(35000),
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ version, consent: true, requestId, question, sources, framing, provider, ...(version === "public-literature/provider-choice/v2" ? {allowFailover: Boolean(fallback), fallbackProvider: fallback} : {}) }) });
    if (!response.ok) {
      await response.body?.cancel();
      return failed("HTTP_" + response.status);
    }
    if (!response.headers.get("content-type")?.includes("application/json")) {
      await response.body?.cancel();
      return failed("INVALID_CONTENT_TYPE");
    }
    const draft = await readBoundedJsonRequest(response, 32768) as PeerReply | null;
    const attempts = draft?.attempts;
    const primary = Array.isArray(attempts) ? attempts[0] : undefined;
    // Wire JSON is untrusted even when cast to PeerReply. A successful attempt
    // may omit its HTTP status or explicitly report an integer 2xx status.
    const answered = (attempt: NonNullable<PeerReply["attempts"]>[number] | undefined, expected: PublicReviewProvider) =>
      attempt?.provider === expected && attempt.outcome === "answered" &&
      (attempt.status === undefined || (typeof attempt.status === "number" && Number.isInteger(attempt.status) && attempt.status >= 200 && attempt.status < 300));
    const usedBackup = Boolean(fallback && fallback !== provider && draft?.provider === fallback &&
      draft.requestedProvider === provider && draft.failoverUsed === true && attempts?.length === 2 &&
      primary?.provider === provider && ((primary.outcome === "not_configured" && primary.status === undefined) ||
        (primary.outcome === "rejected" && [401,404,429].includes(primary.status ?? 0))) &&
      answered(attempts[1], fallback));
    // V2 identifies the selected provider and records every attempt, even when
    // the primary answers. A provider label alone is not a routing receipt.
    // V1 remains compatible with the original Anthropic-only response.
    const primaryReceiptValid = version === "dis-public-literature/v1" ||
      (draft?.requestedProvider === provider && draft.failoverUsed === false &&
       Array.isArray(attempts) && attempts.length === 1 &&
       answered(primary, provider));
    if (draft?.version !== version || draft.requestId !== requestId || (framing && draft.framingReceived !== true) || draft.state !== "REVIEW_DRAFT" ||
        (!usedBackup && (draft.provider !== provider || draft.failoverUsed === true || !primaryReceiptValid)) || typeof draft.model !== "string" || !/^[A-Za-z0-9_./:-]{1,150}$/.test(draft.model) || (draft.provider === "Anthropic" && !draft.model.startsWith("claude-")) ||
        typeof draft.responseId !== "string" || !/^[a-zA-Z0-9_./:-]{1,200}$/.test(draft.responseId) ||
        typeof draft.answer !== "string" || draft.answer.trim().length < 20 || draft.answer.length > 12000) return failed("INVALID_RECEIPT");
    const citedIds = [...new Set([...draft.answer.matchAll(/\[(S\d+)\]/g)].map(match => match[1]))];
    if (!citedIds.length || citedIds.some(id => !sources.some(source => source.id === id))) return failed("UNMATCHED_CITATIONS");
    return { state: "PUBLIC_AI_DRAFT_REVIEW_REQUIRED", notice: "DIS retrieved the sources. RPLICE returned a preliminary review through " + draft.provider + (usedBackup ? ", the backup you selected for " + provider + "." : "."),
      handoff: { from: "DIS", to: "RPLICE", requestId, state: "RETURNED", requestedProvider: provider, actualProvider: draft.provider, failoverUsed: usedBackup, responseId: draft.responseId },
      modelProvenance: { models: [draft.model], verifiedProviderCount: 1, independentSystemsVerified: false },
      deliberation: { primaryA: draft.answer, primaryB: "One completed model answer was returned.", challenge: "Independent review is pending.", synthesis: draft.answer },
      citations: { citedIds, unknownIds: [], checked: "IDENTIFIER_EXISTENCE_ONLY", claimSupport: "NOT_INDEPENDENTLY_VERIFIED" },
      assurance: "The recipient reported one completed model response. Scientific and claim-level review remain pending." };
  } catch { return failed("RESPONSE_UNCONFIRMED"); }
}
