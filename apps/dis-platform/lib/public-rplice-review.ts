import { randomUUID } from "node:crypto";
import { readBoundedJsonRequest } from "./bounded-json-request";

import type { PublicReviewProvider } from "./public-review-providers";

const endpoint = "https://www.bettersciencelab.com/api/v1/connect/public-literature-review";

type Source = { id: string; title: string; url: string; abstract: string };
type PeerReply = { framingReceived?: boolean; version?: string; requestId?: string; state?: string; provider?: string; model?: string; responseId?: string; answer?: string };

export function peerReviewPermitted(consent: unknown, reason: string | null, token?: string, namedBackup?: PublicReviewProvider) {
  const creditBlock = ["credits_required", "paid_plan_required", "insufficient_credits"].includes(reason || "");
  // This is called only on a catalog GET, before the first inference or usage reservation.
  // Existing clients consented specifically to a credit-block handoff.
  const catalogBlock = Boolean(namedBackup) && ["rate_limited", "gateway_unavailable", "catalog_unavailable", "model_disabled", "model_unavailable"].includes(reason || "");
  return consent === true && (creditBlock || catalogBlock) &&
    typeof token === "string" && /^[A-Za-z0-9_-]{43,128}$/.test(token);
}

// Called only after the normal DIS daily reservation. A network error may have
// occurred after billing, so the caller never retries or invokes a second model.
export async function publicRpliceReview(question: string, records: Source[], token: string, fetcher: typeof fetch = fetch, framing?: {depth:string;perspectives:string[];challengePerspectives:string[]}, provider: PublicReviewProvider = "Anthropic") {
  const version = provider === "Anthropic" ? "dis-public-literature/v1" : "public-literature/provider-choice/v2";
  const requestId = randomUUID();
  const sources = records.map(({ id, title, url, abstract }) => ({ id, title: title.slice(0,512), url, abstract }));
  const failed = (reason: string) => ({ state: "PEER_REVIEW_UNAVAILABLE", notice:
    "RPLICE did not return a validated draft (" + reason + "). Your DIS research records remain available.",
    handoff: { from: "DIS", to: "RPLICE", requestId, state: reason } });
  try {
    const response = await fetcher(endpoint, { method: "POST", cache: "no-store", redirect: "error",
      credentials: "omit", signal: AbortSignal.timeout(35000),
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ version, consent: true, requestId, question, sources, framing, provider }) });
    if (!response.ok) {
      await response.body?.cancel();
      return failed("HTTP_" + response.status);
    }
    if (!response.headers.get("content-type")?.includes("application/json")) {
      await response.body?.cancel();
      return failed("INVALID_CONTENT_TYPE");
    }
    const draft = await readBoundedJsonRequest(response, 32768) as PeerReply | null;
    if (draft?.version !== version || draft.requestId !== requestId || (framing && draft.framingReceived !== true) || draft.state !== "REVIEW_DRAFT" ||
        draft.provider !== provider || typeof draft.model !== "string" || !/^[A-Za-z0-9_./:-]{1,150}$/.test(draft.model) || (provider === "Anthropic" && !draft.model.startsWith("claude-")) ||
        typeof draft.responseId !== "string" || !/^[a-zA-Z0-9_./:-]{1,200}$/.test(draft.responseId) ||
        typeof draft.answer !== "string" || draft.answer.trim().length < 20 || draft.answer.length > 12000) return failed("INVALID_RECEIPT");
    const citedIds = [...new Set([...draft.answer.matchAll(/\[(S\d+)\]/g)].map(match => match[1]))];
    if (!citedIds.length || citedIds.some(id => !sources.some(source => source.id === id))) return failed("UNMATCHED_CITATIONS");
    return { state: "PUBLIC_AI_DRAFT_REVIEW_REQUIRED", notice: "DIS retrieved the sources. RPLICE returned a preliminary review through " + provider + ".",
      handoff: { from: "DIS", to: "RPLICE", requestId, state: "RETURNED", responseId: draft.responseId },
      modelProvenance: { models: [draft.model], verifiedProviderCount: 1, independentSystemsVerified: false },
      deliberation: { primaryA: draft.answer, primaryB: "No second model ran.", challenge: "Independent review is pending.", synthesis: draft.answer },
      citations: { citedIds, unknownIds: [], checked: "IDENTIFIER_EXISTENCE_ONLY", claimSupport: "NOT_INDEPENDENTLY_VERIFIED" },
      assurance: "The recipient reported one completed model response. Scientific and claim-level review remain pending." };
  } catch { return failed("RESPONSE_UNCONFIRMED"); }
}
