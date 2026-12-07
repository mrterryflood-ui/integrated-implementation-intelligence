/** Server-only federation transport. Signing proves an authenticated message,
 * not consent, account ownership, care delivery, or a verified human outcome. */
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify } from "node:crypto";
import {
  ISS_FEDERATION_VERSION, canonicalJson, canonicalSigningBytes,
  validateTransferEnvelope, validateTransferReceipt, assertReceiptMatchesTransfer,
  validateConsentCheckRequest, validateConsentCheckResult, assertConsentCheckMatchesTransfer,
  assertRetainedTransfer, type RetainedTransferProof,
  type TransferEnvelope, type TransferReceipt, type ConsentCheckRequest, type ConsentCheckResult,
} from "./iss-federation-contract";

export type FederationMessageKind = "transfer" | "receipt" | "consent-check" | "consent-result";
export interface FederationSignature { algorithm: "Ed25519"; keyId: string; value: string }
export interface FederationSigningIdentity { appId: string; tenantId: string; keyId: string; privateKeyPem: string }
export interface FederationPeer {
  appId: string; tenantId: string; keyId: string; publicKeyPem: string;
  origin: string; enabled: boolean; expiresAt: string;
}
export interface SignedTransferResponse { receipt: TransferReceipt; signature: FederationSignature; replayed: boolean }
export interface SignedConsentResponse { result: ConsentCheckResult; signature: FederationSignature }
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const APP = /^[a-z][a-z0-9-]{1,63}$/;
export const FEDERATION_NETWORK_TIMEOUT_MS = 5_000;
export const FEDERATION_RESPONSE_LIMIT_BYTES = 32 * 1024;

export function federationDigest(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

function plainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
function exactFields(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}
function requireScope(appId: string, tenantId: string, keyId: string): void {
  if (!APP.test(appId) || !TOKEN.test(tenantId) || !TOKEN.test(keyId)) throw new Error("FEDERATION_KEY_SCOPE_INVALID");
}
function registeredOrigin(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.origin !== value || url.search || url.hash || url.pathname !== "/") {
    throw new Error("FEDERATION_ORIGIN_INVALID");
  }
  return url.origin;
}

/** Registry is operator configuration, never an inbound request. Duplicate key
 * IDs for an app/tenant and conflicting destinations fail closed. Key rotation
 * may register several public keys for the same exact app, tenant and origin. */
export function parseFederationPeers(input: unknown): FederationPeer[] {
  if (!Array.isArray(input) || input.length > 100) throw new Error("FEDERATION_PEER_CONFIGURATION_INVALID");
  const keys = new Set<string>(), origins = new Map<string, string>();
  return input.map((raw) => {
    if (!plainObject(raw) || !exactFields(raw, ["appId", "tenantId", "keyId", "publicKeyPem", "origin", "enabled", "expiresAt"]) ||
        typeof raw.appId !== "string" || typeof raw.tenantId !== "string" || typeof raw.keyId !== "string" ||
        typeof raw.publicKeyPem !== "string" || typeof raw.origin !== "string" || typeof raw.enabled !== "boolean" ||
        typeof raw.expiresAt !== "string" || !Number.isFinite(Date.parse(raw.expiresAt)) || new Date(raw.expiresAt).toISOString() !== raw.expiresAt) {
      throw new Error("FEDERATION_PEER_CONFIGURATION_INVALID");
    }
    requireScope(raw.appId, raw.tenantId, raw.keyId);
    registeredOrigin(raw.origin);
    if (raw.publicKeyPem.length > 8192 || raw.publicKeyPem.includes("PRIVATE KEY") || createPublicKey(raw.publicKeyPem).asymmetricKeyType !== "ed25519") throw new Error("FEDERATION_KEY_TYPE_INVALID");
    const scope = JSON.stringify([raw.appId, raw.tenantId]), key = JSON.stringify([raw.appId, raw.tenantId, raw.keyId]);
    if (keys.has(key) || (origins.has(scope) && origins.get(scope) !== raw.origin)) throw new Error("FEDERATION_PEER_CONFIGURATION_AMBIGUOUS");
    keys.add(key); origins.set(scope, raw.origin);
    return raw as unknown as FederationPeer;
  });
}

export function signFederation(kind: FederationMessageKind, value: unknown, identity: FederationSigningIdentity): FederationSignature {
  requireScope(identity.appId, identity.tenantId, identity.keyId);
  if (typeof identity.privateKeyPem !== "string" || identity.privateKeyPem.length > 8192) throw new Error("FEDERATION_SIGNING_NOT_CONFIGURED");
  const key = createPrivateKey(identity.privateKeyPem);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("FEDERATION_KEY_TYPE_INVALID");
  return { algorithm: "Ed25519", keyId: identity.keyId, value: sign(null, canonicalSigningBytes(kind, value), key).toString("base64url") };
}

/** Signature identity is selected from a registered exact scope, not accepted
 * from the body's app/tenant claims. Callers then run the semantic contract. */
export function verifyFederationSignature(kind: FederationMessageKind, value: unknown, signature: unknown,
  peers: readonly FederationPeer[], options: { expectedAppId: string; expectedTenantId: string; nowMs: number }): FederationPeer {
  if (!plainObject(signature) || !exactFields(signature, ["algorithm", "keyId", "value"]) ||
      signature.algorithm !== "Ed25519" || typeof signature.keyId !== "string" || !TOKEN.test(signature.keyId) ||
      typeof signature.value !== "string" || !/^[A-Za-z0-9_-]{86}$/.test(signature.value) ||
      Buffer.from(signature.value, "base64url").toString("base64url") !== signature.value || !Number.isFinite(options.nowMs)) {
    throw new Error("FEDERATION_SIGNATURE_INVALID");
  }
  const registry = parseFederationPeers(peers);
  const peer = registry.find((p) => p.appId === options.expectedAppId && p.tenantId === options.expectedTenantId && p.keyId === signature.keyId);
  if (!peer || !peer.enabled || Date.parse(peer.expiresAt) <= options.nowMs) throw new Error("FEDERATION_PEER_NOT_AUTHORIZED");
  if (!verify(null, canonicalSigningBytes(kind, value), createPublicKey(peer.publicKeyPem), Buffer.from(signature.value, "base64url"))) throw new Error("FEDERATION_SIGNATURE_INVALID");
  return peer;
}

export function registeredFederationPeer(peers: readonly FederationPeer[], appId: string, tenantId: string, nowMs: number): FederationPeer {
  if (!Number.isFinite(nowMs)) throw new Error("FEDERATION_CLOCK_INVALID");
  const peer = parseFederationPeers(peers).find((p) => p.appId === appId && p.tenantId === tenantId && p.enabled && Date.parse(p.expiresAt) > nowMs);
  if (!peer) throw new Error("FEDERATION_PEER_NOT_AUTHORIZED");
  return peer;
}

async function boundedJsonPost(peer: FederationPeer, path: "/api/federation/v1/consents/introspect" | "/api/federation/v1/transfers" | "/api/federation/v1/receipts", body: unknown, fetchImpl: typeof fetch): Promise<unknown> {
  const url = `${registeredOrigin(peer.origin)}${path}`;
  // Body is a caller-validated fixed wire wrapper. Its content includes no
  // access token, session cookie or credential from the initiating person.
  const serialized = JSON.stringify(body);
  if (Buffer.byteLength(serialized) > 288 * 1024) throw new Error("FEDERATION_REQUEST_TOO_LARGE");
  const response = await fetchImpl(url, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: serialized, redirect: "error", credentials: "omit", cache: "no-store",
    signal: AbortSignal.timeout(FEDERATION_NETWORK_TIMEOUT_MS),
  });
  if (!response.ok || response.redirected || (response.url && response.url !== url)) throw new Error("FEDERATION_REMOTE_REJECTED");
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")) throw new Error("FEDERATION_RESPONSE_TYPE_INVALID");
  const length = response.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > FEDERATION_RESPONSE_LIMIT_BYTES)) throw new Error("FEDERATION_RESPONSE_TOO_LARGE");
  if (!response.body) throw new Error("FEDERATION_RESPONSE_EMPTY");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > FEDERATION_RESPONSE_LIMIT_BYTES) throw new Error("FEDERATION_RESPONSE_TOO_LARGE");
      chunks.push(item.value);
    }
  } catch (error) { await reader.cancel().catch(() => undefined); throw error; }
  finally { reader.releaseLock(); }
  const bytes = Buffer.concat(chunks);
  const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  // Reject noncanonical/unsafe object keys and deeply nested resource attacks.
  canonicalJson(parsed);
  return parsed;
}

export async function fetchCurrentConsent(options: {
  envelope: TransferEnvelope; recipientIdentity: FederationSigningIdentity;
  peers: readonly FederationPeer[]; fetchImpl?: typeof fetch; now?: () => number;
  phase?: "ADMISSION" | "APPLY"; retainedTransfer?: RetainedTransferProof;
}): Promise<{ request: ConsentCheckRequest; result: ConsentCheckResult; signature: FederationSignature; peer: FederationPeer }> {
  const clock = options.now ?? Date.now, nowMs = clock(), e = options.envelope;
  const phase = options.phase ?? "ADMISSION";
  if (phase !== "ADMISSION" && phase !== "APPLY") throw new Error("FEDERATION_PHASE_INVALID");
  if (phase === "APPLY") assertRetainedTransfer(e, options.retainedTransfer, federationDigest(e), nowMs);
  if (!validateTransferEnvelope(e, { nowMs: phase === "APPLY" ? Date.parse(e.issuedAt) : nowMs }).ok) throw new Error("FEDERATION_ENVELOPE_INVALID");
  if (options.recipientIdentity.appId !== e.recipientAppId || options.recipientIdentity.tenantId !== e.recipientTenantId) throw new Error("FEDERATION_WRONG_RECIPIENT");
  const peer = registeredFederationPeer(options.peers, e.senderAppId, e.senderTenantId, nowMs);
  const request: ConsentCheckRequest = {
    schemaVersion: ISS_FEDERATION_VERSION, phase, transferId: e.transferId, envelopeSha256: federationDigest(e),
    senderAppId: e.senderAppId, senderTenantId: e.senderTenantId, recipientAppId: e.recipientAppId,
    recipientTenantId: e.recipientTenantId, subjectLinkId: e.subjectLinkId,
    grantId: e.consent.grantId, revision: e.consent.revision, nonce: randomBytes(32).toString("hex"),
    issuedAt: new Date(nowMs).toISOString(), expiresAt: new Date(Math.min(nowMs + 60_000, Date.parse(phase === "APPLY" ? e.consent.expiresAt : e.expiresAt))).toISOString(),
  };
  if (!validateConsentCheckRequest(request, { nowMs }).ok) throw new Error("FEDERATION_CONSENT_REQUEST_INVALID");
  assertConsentCheckMatchesTransfer(request, e, federationDigest(e));
  const raw = await boundedJsonPost(peer, "/api/federation/v1/consents/introspect", {
    request, signature: signFederation("consent-check", request, options.recipientIdentity),
  }, options.fetchImpl ?? fetch);
  if (!plainObject(raw) || !exactFields(raw, ["result", "signature"])) throw new Error("FEDERATION_CONSENT_RESPONSE_INVALID");
  const checkedAt = clock();
  const signer = verifyFederationSignature("consent-result", raw.result, raw.signature, options.peers,
    { expectedAppId: e.senderAppId, expectedTenantId: e.senderTenantId, nowMs: checkedAt });
  const checked = validateConsentCheckResult(raw.result, { nowMs: checkedAt, request, requestDigest: federationDigest(request) });
  if (!checked.ok) throw new Error("FEDERATION_CONSENT_RESPONSE_INVALID");
  // No cache: invoke this function again immediately before applying data. An
  // inactive result discloses no grant and never authorizes a downstream write.
  return { request, result: checked.value, signature: raw.signature as unknown as FederationSignature, peer: signer };
}

export async function sendFederationTransfer(options: {
  envelope: TransferEnvelope; payload: unknown; senderIdentity: FederationSigningIdentity;
  peers: readonly FederationPeer[]; fetchImpl?: typeof fetch; now?: () => number;
}): Promise<SignedTransferResponse> {
  const clock = options.now ?? Date.now, e = options.envelope, nowMs = clock();
  if (!validateTransferEnvelope(e, { nowMs }).ok || federationDigest(options.payload) !== e.payloadSha256) throw new Error("FEDERATION_ENVELOPE_INVALID");
  if (options.senderIdentity.appId !== e.senderAppId || options.senderIdentity.tenantId !== e.senderTenantId) throw new Error("FEDERATION_WRONG_SENDER");
  const peer = registeredFederationPeer(options.peers, e.recipientAppId, e.recipientTenantId, nowMs);
  const raw = await boundedJsonPost(peer, "/api/federation/v1/transfers", {
    envelope: e, payload: options.payload, signature: signFederation("transfer", e, options.senderIdentity),
  }, options.fetchImpl ?? fetch);
  if (!plainObject(raw) || !exactFields(raw, ["receipt", "signature", "replayed"]) || typeof raw.replayed !== "boolean") throw new Error("FEDERATION_TRANSFER_RESPONSE_INVALID");
  const checkedAt = clock();
  verifyFederationSignature("receipt", raw.receipt, raw.signature, options.peers,
    { expectedAppId: e.recipientAppId, expectedTenantId: e.recipientTenantId, nowMs: checkedAt });
  const checked = validateTransferReceipt(raw.receipt, { nowMs: checkedAt });
  if (!checked.ok) throw new Error("FEDERATION_RECEIPT_INVALID");
  assertReceiptMatchesTransfer(checked.value, e);
  // Transport acknowledgment is distinct from responsibility, application and
  // benefit. Persist the returned receipt and validate its local chain.
  return { receipt: checked.value, signature: raw.signature as unknown as FederationSignature, replayed: raw.replayed };
}

/** Deliver an already signed, retained receipt back to the other bound party.
 * The TLS response confirms receipt storage only; it is not a new care outcome
 * or a substitute for verifying and retaining the original signed receipt. */
export async function sendFederationReceipt(options: {
  receipt: TransferReceipt; signature: FederationSignature; peers: readonly FederationPeer[];
  fetchImpl?: typeof fetch; now?: () => number;
}): Promise<{ received: true; receiptId: string; sha256: string }> {
  const nowMs = (options.now ?? Date.now)(), receipt = options.receipt;
  if (!validateTransferReceipt(receipt, { nowMs }).ok) throw new Error("FEDERATION_RECEIPT_INVALID");
  const signature = options.signature;
  if (!plainObject(signature) || !exactFields(signature, ["algorithm", "keyId", "value"]) || signature.algorithm !== "Ed25519" ||
      !TOKEN.test(signature.keyId) || !/^[A-Za-z0-9_-]{86}$/.test(signature.value) || Buffer.from(signature.value, "base64url").toString("base64url") !== signature.value) throw new Error("FEDERATION_SIGNATURE_INVALID");
  const fromRecipient = receipt.issuerAppId === receipt.recipientAppId && receipt.issuerTenantId === receipt.recipientTenantId;
  const fromSender = receipt.status === "REVOKED" && receipt.issuerAppId === receipt.senderAppId && receipt.issuerTenantId === receipt.senderTenantId;
  if (!fromRecipient && !fromSender) throw new Error("WRONG_RECEIPT_ISSUER");
  const peer = registeredFederationPeer(options.peers, fromRecipient ? receipt.senderAppId : receipt.recipientAppId,
    fromRecipient ? receipt.senderTenantId : receipt.recipientTenantId, nowMs);
  const raw = await boundedJsonPost(peer, "/api/federation/v1/receipts", { receipt, signature }, options.fetchImpl ?? fetch);
  const sha256 = federationDigest(receipt);
  if (!plainObject(raw) || !exactFields(raw, ["received", "receiptId", "sha256"]) || raw.received !== true || raw.receiptId !== receipt.receiptId || raw.sha256 !== sha256) throw new Error("FEDERATION_RECEIPT_ACK_INVALID");
  return { received: true, receiptId: receipt.receiptId, sha256 };
}
