/** Public discovery only. Transactional referrals keep their existing protected API. */
import { BoundedJsonRequestError, readBoundedJsonRequest } from '../bounded-json-request';
import { assertSameOriginRequest, RequestOriginError } from '../request-origin';
import type { ReleaseEnvironment } from '../release-gates';
import { ECOSYSTEM_CAPABILITIES } from './catalog';
import { CHILDCORE_DIRECTORY_SERVICE, readChildcoreDirectory } from './childcore-public-directory-adapter';
import { VETERAN_RESOURCE_SERVICE, readVeteranResources } from './public-resource-adapters';
import { ContractError, emptyReceipt, type CapabilityReceipt, type EngagementInput, type ReceiptState } from './contracts';
import { NetworkBudget } from './transport';

export type DiscoveryCategory = 'childcare' | 'veteran';
export type PublicDiscoveryResponse = {
  schemaVersion: 'panorama-public-discovery-v1';
  category: DiscoveryCategory;
  receipt: CapabilityReceipt;
  code?: string;
};
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
class DiscoveryRequestError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

async function readRequest(request: Request): Promise<unknown> {
  if (!request.body) throw new BoundedJsonRequestError('JSON body required', 400);
  const source = request.body.getReader();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; void source.cancel('Request deadline exceeded').catch(() => {}); }, 5000);
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      try {
        const next = await source.read();
        if (next.done) controller.close(); else controller.enqueue(next.value);
      } catch { controller.error(new BoundedJsonRequestError('Invalid JSON stream', 400)); }
    },
    async cancel() { await source.cancel(); },
  });
  try {
    const parsed = await readBoundedJsonRequest({ body, headers: request.headers }, 512);
    if (timedOut) throw new DiscoveryRequestError('REQUEST_TIMEOUT', 'The discovery request took too long. Try again.', 408);
    return parsed;
  } catch (error) {
    if (timedOut) throw new DiscoveryRequestError('REQUEST_TIMEOUT', 'The discovery request took too long. Try again.', 408);
    throw error;
  } finally {
    clearTimeout(timer);
    // Cancellation also releases an oversized request producer without reading
    // the remaining bytes. No content or identifiers are retained.
    try { await source.cancel(); } catch { /* The typed response remains authoritative. */ }
    source.releaseLock();
  }
}

function receiptState(error: ContractError): ReceiptState {
  if (error.code === 'AUTHENTICATION_REQUIRED') return 'AUTHENTICATION_REQUIRED';
  if (error.code === 'SCOPE_DENIED') return 'SCOPE_DENIED';
  if (error.code === 'BUDGET_EXHAUSTED') return 'BUDGET_EXHAUSTED';
  if (/SCHEMA|JSON|RESPONSE|GEOGRAPHY_CONFLICT|CONTENT_TYPE|SENSITIVE/.test(error.code)) return 'INVALID_RESPONSE';
  return 'UPSTREAM_ERROR';
}

/** Process-local overload protection for two fixed, non-billable public reads.
 * This is not a durable per-person quota or a cross-instance capacity claim.
 * No client ID, address, cookie, profile, free text or provider key is collected.
 */
export function createCore5DiscoveryHandler(deps: { fetcher?: typeof fetch; now?: () => number; env?: ReleaseEnvironment } = {}) {
  const now = deps.now ?? Date.now;
  let active = 0, windowStart = now(), calls = 0;
  return async function POST(request: Request): Promise<Response> {
    let reserved = false;
    try {
      assertSameOriginRequest(request, {}, deps.env ?? process.env);
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? ''))
        throw new DiscoveryRequestError('JSON_REQUIRED', 'Send a JSON discovery request.', 415);
      const raw = await readRequest(request);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new DiscoveryRequestError('INVALID_INPUT', 'Choose a supported discovery category.', 400);
      const body = raw as Record<string, unknown>;
      if (Object.keys(body).some(key => !['category', 'externalConsent'].includes(key)))
        throw new DiscoveryRequestError('UNKNOWN_FIELD', 'Only a category and explicit permission are accepted. Do not include personal information.', 400);
      if (body.category !== 'childcare' && body.category !== 'veteran') throw new DiscoveryRequestError('INVALID_CATEGORY', 'Choose childcare or veteran resources.', 400);
      if (body.externalConsent !== true) throw new DiscoveryRequestError('CONSENT_REQUIRED', 'Choose to read this public directory before continuing.', 403);
      const category = body.category;
      const service = category === 'childcare' ? CHILDCORE_DIRECTORY_SERVICE : VETERAN_RESOURCE_SERVICE;
      const capability = ECOSYSTEM_CAPABILITIES.find(item => item.id === service.capabilityId);
      if (!capability) throw new DiscoveryRequestError('NOT_CONNECTED', 'The reviewed directory connection is not configured.', 503);
      if (now() - windowStart >= 60000) { windowStart = now(); calls = 0; }
      if (active >= 4 || calls >= 40) throw new DiscoveryRequestError('CAPACITY_LIMIT', 'Directory capacity is temporarily full. The official source links remain available.', 429);
      active++; calls++; reserved = true;
      const budget = new NetworkBudget(1, 10000, 262144, deps.fetcher ?? fetch);
      const input: EngagementInput = {
        problem: 'Browse the selected public resource directory.', audience: 'Public exploration',
        geography: { kind: 'unspecified' }, domains: category === 'childcare' ? ['education'] : ['veterans'], externalConsent: true,
      };
      try {
        const receipt = category === 'childcare'
          ? await readChildcoreDirectory(capability, input, budget)
          : await readVeteranResources(capability, input, budget);
        const response: PublicDiscoveryResponse = { schemaVersion: 'panorama-public-discovery-v1', category, receipt };
        return Response.json(response, { headers });
      } catch (error) {
        const known = error instanceof ContractError;
        const code = known ? error.code : 'TRANSPORT_ERROR';
        const receipt: CapabilityReceipt = {
          ...emptyReceipt(capability, known ? receiptState(error) : 'UPSTREAM_ERROR', known ? error.message : 'The public directory is unavailable. No absence of services is inferred.'),
          requestCount: budget.requests, sourceUrl: service.endpoint,
          httpStatus: /HTTP_\d{3}$/.test(code) ? Number(code.slice(-3)) : code === 'AUTHENTICATION_REQUIRED' ? 401 : code === 'SCOPE_DENIED' ? 403 : null,
          limitations: ['No directory records were admitted. Source failure is different from an empty catalog, no matching resource or a service shortage.'],
        };
        const response: PublicDiscoveryResponse = { schemaVersion: 'panorama-public-discovery-v1', category, receipt, code };
        return Response.json(response, { status: code === 'TIMEOUT' ? 504 : 502, headers });
      }
    } catch (error) {
      const status = error instanceof DiscoveryRequestError || error instanceof RequestOriginError || error instanceof BoundedJsonRequestError ? error.status : 503;
      const code = error instanceof DiscoveryRequestError ? error.code : error instanceof RequestOriginError ? 'ORIGIN_DENIED' : error instanceof BoundedJsonRequestError ? 'INVALID_REQUEST' : 'DISCOVERY_UNAVAILABLE';
      const message = error instanceof DiscoveryRequestError || error instanceof RequestOriginError || error instanceof BoundedJsonRequestError ? error.message : 'Discovery is unavailable. The official source links remain available.';
      return Response.json({ code, error: message }, { status, headers: { ...headers, ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
    } finally { if (reserved) active--; }
  };
}
