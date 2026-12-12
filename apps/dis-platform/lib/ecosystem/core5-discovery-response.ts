/** Browser-safe receipt boundary. It verifies shape and scope, not source claims.
 * Keep server adapters and their Node transport out of the client module graph.
 */
import type { DiscoveryCategory, PublicDiscoveryResponse } from './core5-discovery';

const bindings = {
  childcare: {
    capabilityId: 'childcore-public-provider-directory', platformId: 'education',
    sourceUrl: 'https://acoustic-gull-63.convex.cloud/api/query',
    itemUrl: 'https://childcorelearning.com', source: 'ChildCORE / public community-provider directory', limit: 100,
  },
  veteran: {
    capabilityId: 'veteran-public-resource-directory', platformId: 'veterans',
    sourceUrl: 'https://vetmissiontransition.com/api/resources',
    itemUrl: 'https://vetmissiontransition.com/api/resources', source: 'Mission Transition / public resource directory', limit: 1000,
  },
} as const;
const states = new Set(['RETURNED', 'EMPTY_SOURCE_RESULT', 'NEEDS_CONTEXT', 'NOT_CONNECTED', 'AUTHENTICATION_REQUIRED', 'SCOPE_DENIED', 'UPSTREAM_ERROR', 'INVALID_RESPONSE', 'BUDGET_EXHAUSTED', 'CONSENT_REQUIRED']);
const envelopeKeys = ['schemaVersion', 'category', 'receipt', 'code'];
const receiptKeys = ['capabilityId', 'platformId', 'state', 'startedAt', 'finishedAt', 'requestCount', 'httpStatus', 'sourceUrl', 'responseSha256', 'items', 'limitations', 'reason', 'claimVerification', 'privateDataTransferred'];
const itemKeys = ['id', 'title', 'summary', 'url', 'source', 'retrievedAt', 'referencePeriod', 'geography', 'status', 'data'];
const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const sensitiveLinkKey = /(?:token|secret|password|credential|api[-_]?key|authorization|signature)/i;

function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function only(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every(key => keys.includes(key));
}
function text(value: unknown, maximum: number, allowEmpty = false): value is string {
  return typeof value === 'string' && value.length <= maximum && (allowEmpty || value.trim().length > 0) && !controlCharacters.test(value);
}
function timestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}
function publicLink(value: unknown): value is string {
  if (!text(value, 2000) || value !== value.trim() || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    !sensitiveLinkKey.test([...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()].join(' '));
}

/** Returns the complete admitted response, or null. No partial catalog, coercion,
 * truncation, credential-bearing link or unrecognized receipt is displayed.
 * The bounds also apply to non-rendered data so an unexpected object cannot
 * bypass the display boundary's size and structural limits.
 */
export function readPublicDiscoveryResponse(value: unknown, category: DiscoveryCategory): PublicDiscoveryResponse | null {
  try {
    if (category !== 'childcare' && category !== 'veteran') return null;
    if (!record(value) || !only(value, envelopeKeys) || value.schemaVersion !== 'panorama-public-discovery-v1' || value.category !== category || !record(value.receipt)) return null;
    if (value.code !== undefined && (typeof value.code !== 'string' || !/^[A-Z0-9_]{1,100}$/.test(value.code))) return null;
    const receipt = value.receipt, binding = bindings[category];
    if (!only(receipt, receiptKeys) || receipt.capabilityId !== binding.capabilityId || receipt.platformId !== binding.platformId || typeof receipt.state !== 'string' || !states.has(receipt.state) ||
      receipt.claimVerification !== 'NOT_PERFORMED' || receipt.privateDataTransferred !== false ||
      !timestamp(receipt.startedAt) || !timestamp(receipt.finishedAt) || receipt.startedAt > receipt.finishedAt ||
      !Number.isInteger(receipt.requestCount) || ![0, 1].includes(receipt.requestCount as number) ||
      !(receipt.httpStatus === null || Number.isInteger(receipt.httpStatus) && Number(receipt.httpStatus) >= 100 && Number(receipt.httpStatus) <= 599) ||
      receipt.sourceUrl !== binding.sourceUrl || !publicLink(receipt.sourceUrl) ||
      !(receipt.responseSha256 === null || typeof receipt.responseSha256 === 'string' && /^[a-f0-9]{64}$/.test(receipt.responseSha256)) ||
      !text(receipt.reason, 4000) || !Array.isArray(receipt.limitations) || receipt.limitations.length > 32 || !receipt.limitations.every(item => text(item, 4000)) ||
      !Array.isArray(receipt.items) || receipt.items.length > binding.limit) return null;
    const successful = receipt.state === 'RETURNED' || receipt.state === 'EMPTY_SOURCE_RESULT';
    if (successful && (receipt.requestCount !== 1 || receipt.httpStatus !== 200 || receipt.responseSha256 === null || value.code !== undefined) ||
      receipt.state === 'RETURNED' && receipt.items.length === 0 || receipt.state !== 'RETURNED' && receipt.items.length !== 0) return null;

    let remainingCharacters = 4 * 1024 * 1024, remainingNodes = 60000;
    const seen = new Set<object>();
    const boundedJson = (entry: unknown, depth: number): boolean => {
      if (--remainingNodes < 0 || depth > 5) return false;
      if (entry === null || typeof entry === 'boolean') return true;
      if (typeof entry === 'number') return Number.isFinite(entry);
      if (typeof entry === 'string') { remainingCharacters -= entry.length; return remainingCharacters >= 0 && text(entry, 32000, true); }
      if (!entry || typeof entry !== 'object' || seen.has(entry)) return false;
      seen.add(entry);
      if (Array.isArray(entry)) return entry.length <= 80 && entry.every(item => boundedJson(item, depth + 1));
      if (!record(entry)) return false;
      const keys = Object.keys(entry);
      return keys.length <= 80 && keys.every(key => text(key, 120) && !['__proto__', 'constructor', 'prototype'].includes(key) && !sensitiveLinkKey.test(key) && boundedJson(entry[key], depth + 1));
    };
    const identities = new Set<string>();
    for (const item of receipt.items) {
      if (!record(item) || !only(item, itemKeys) || !text(item.id, 160) || identities.has(item.id) ||
        !text(item.title, 300) || !text(item.summary, 32000) || item.url !== binding.itemUrl || !publicLink(item.url) ||
        item.source !== binding.source || !text(item.source, 300) || !timestamp(item.retrievedAt) ||
        item.retrievedAt < receipt.startedAt || item.retrievedAt > receipt.finishedAt || item.referencePeriod !== null ||
        !text(item.geography, 2000) || item.status !== 'SOURCE_REPORTED_NOT_CLAIM_VERIFIED' || !record(item.data) || !boundedJson(item.data, 0)) return null;
      remainingCharacters -= item.title.length + item.summary.length + item.geography.length;
      if (remainingCharacters < 0) return null;
      identities.add(item.id);
      if (item.data.resourceUrl !== undefined && !publicLink(item.data.resourceUrl)) return null;
      if (category === 'veteran' && !publicLink(item.data.resourceUrl)) return null;
      for (const flag of ['receiverDeploymentVerified', 'listingIndependentlyVerified', 'eligibilityVerified', 'serviceDeliveryVerified', 'projectionTruncated']) {
        if (item.data[flag] !== false) return null;
      }
      if (item.data.sourceUpdatedAt !== null || item.data.sourceVerifiedAt !== null) return null;
      if (category === 'childcare' && (item.data.availabilityVerified !== false || item.data.geographicMatchPerformed !== false)) return null;
    }
    return value as PublicDiscoveryResponse;
  } catch {
    // URL parsing, unusual prototypes and hostile getters are all invalid input.
    return null;
  }
}
