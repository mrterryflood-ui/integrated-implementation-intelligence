import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  federationDigest, signFederation, verifyFederationSignature, parseFederationPeers,
  fetchCurrentConsent, sendFederationTransfer, sendFederationReceipt, FEDERATION_RESPONSE_LIMIT_BYTES,
  type FederationPeer, type FederationSigningIdentity,
} from "../lib/iss-federation-wire";
import type { TransferEnvelope, ConsentCheckRequest, ConsentCheckResult, TransferReceipt, ActiveConsentGrant } from "../lib/iss-federation-contract";
const fixture = JSON.parse(readFileSync(new URL("./fixtures/iss-federation-transfer-v1.json", import.meta.url), "utf8"));
const envelope: TransferEnvelope = fixture.envelope;
const now = Date.parse(fixture.now), iso = (offset = 0) => new Date(now + offset).toISOString();
function identity(appId: string, tenantId: string) {
  const pair = generateKeyPairSync("ed25519");
  const signer: FederationSigningIdentity = { appId, tenantId, keyId: "synthetic-key", privateKeyPem: pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString() };
  const peer: FederationPeer = { appId, tenantId, keyId: signer.keyId, publicKeyPem: pair.publicKey.export({ type: "spki", format: "pem" }).toString(), origin: `https://${appId}.example.test`, enabled: true, expiresAt: iso(3600000) };
  return { signer, peer };
}
const sender = identity(envelope.senderAppId, envelope.senderTenantId), recipient = identity(envelope.recipientAppId, envelope.recipientTenantId);
const peers = [sender.peer, recipient.peer];
const scope = { senderAppId: envelope.senderAppId, senderTenantId: envelope.senderTenantId, recipientAppId: envelope.recipientAppId, recipientTenantId: envelope.recipientTenantId, subjectLinkId: envelope.subjectLinkId };
const grant: ActiveConsentGrant = { ...scope, ...envelope.consent, status: "ACTIVE", purpose: envelope.purpose, dataCategories: envelope.dataCategories };
function result(request: ConsentCheckRequest, active = true): ConsentCheckResult {
  return { schemaVersion: "iss-federation/1", active, currentRevision: active ? grant.revision : null,
    evaluatedAt: iso(), expiresAt: iso(30000), requestDigest: federationDigest(request), ...(active ? { grant } : {}) };
}
function response(value: unknown) { return new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } }); }
const consentOptions = { envelope, recipientIdentity: recipient.signer, peers, now: () => now };

test("wire verifies exact registered app, tenant, key, domain and enabled lifetime", () => {
  const signature = signFederation("transfer", envelope, sender.signer);
  const verifyOptions = { expectedAppId: sender.peer.appId, expectedTenantId: sender.peer.tenantId, nowMs: now };
  assert.equal(verifyFederationSignature("transfer", envelope, signature, peers, verifyOptions), sender.peer);
  assert.throws(() => verifyFederationSignature("receipt", envelope, signature, peers, verifyOptions), /SIGNATURE_INVALID/);
  assert.throws(() => verifyFederationSignature("transfer", { ...envelope, purpose: "research" }, signature, peers, verifyOptions), /SIGNATURE_INVALID/);
  assert.throws(() => verifyFederationSignature("transfer", envelope, signature, peers, { ...verifyOptions, expectedTenantId: "another-tenant" }), /PEER_NOT_AUTHORIZED/);
  assert.throws(() => verifyFederationSignature("transfer", envelope, signature, [{ ...sender.peer, enabled: false }], verifyOptions), /PEER_NOT_AUTHORIZED/);
  assert.throws(() => verifyFederationSignature("transfer", envelope, signature, peers, { ...verifyOptions, nowMs: now + 3600001 }), /PEER_NOT_AUTHORIZED/);
  assert.throws(() => verifyFederationSignature("transfer", envelope, { ...signature, algorithm: "HS256" }, peers, verifyOptions), /SIGNATURE_INVALID/);
});

test("ambiguous destinations, private keys in peer registry and unbounded origins fail", () => {
  assert.throws(() => parseFederationPeers([...peers, sender.peer]), /AMBIGUOUS/);
  assert.throws(() => parseFederationPeers([sender.peer, { ...sender.peer, keyId: "rotation", origin: "https://different.example.test" }]), /AMBIGUOUS/);
  for (const origin of ["http://source.example.test", "https://source.example.test/path", "https://user:password@source.example.test", "https://source.example.test?destination=evil", "https://source.example.test#fragment"]) {
    assert.throws(() => parseFederationPeers([{ ...sender.peer, origin }]), /ORIGIN_INVALID/);
  }
  assert.throws(() => parseFederationPeers([{ ...sender.peer, publicKeyPem: sender.signer.privateKeyPem }]), /KEY_TYPE_INVALID/);
});

test("custodian introspection binds recipient signature, source signature, envelope and nonce", async () => {
  let calls = 0;
  const fetchImpl: typeof fetch = async (url, init) => {
    calls++;
    assert.equal(url, sender.peer.origin + "/api/federation/v1/consents/introspect");
    assert.equal(init?.redirect, "error"); assert.equal(init?.credentials, "omit"); assert.equal(init?.cache, "no-store");
    assert.ok(init?.signal);
    const body = JSON.parse(String(init?.body));
    verifyFederationSignature("consent-check", body.request, body.signature, peers, { expectedAppId: recipient.peer.appId, expectedTenantId: recipient.peer.tenantId, nowMs: now });
    assert.equal(body.request.envelopeSha256, federationDigest(envelope));
    const checked = result(body.request);
    return response({ result: checked, signature: signFederation("consent-result", checked, sender.signer) });
  };
  const first = await fetchCurrentConsent({ ...consentOptions, fetchImpl });
  const second = await fetchCurrentConsent({ ...consentOptions, fetchImpl });
  assert.equal(first.result.active, true); assert.equal(calls, 2);
  assert.notEqual(first.request.nonce, second.request.nonce);
});

test("revocation is rechecked; old signed allow cannot be reused for another request", async () => {
  let previous: unknown, calls = 0;
  const fetchImpl: typeof fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body)).request;
    const checked = result(request, calls++ === 0);
    const signed = { result: checked, signature: signFederation("consent-result", checked, sender.signer) };
    previous ??= signed;
    return response(signed);
  };
  assert.equal((await fetchCurrentConsent({ ...consentOptions, fetchImpl })).result.active, true);
  assert.equal((await fetchCurrentConsent({ ...consentOptions, fetchImpl })).result.active, false);
  await assert.rejects(fetchCurrentConsent({ ...consentOptions, fetchImpl: async () => response(previous) }), /CONSENT_RESPONSE_INVALID/);
});

test("APPLY has a fresh request window but cannot replay expired transport admission", async () => {
  const later = now + 600000;
  const retainedTransfer = { envelopeSha256: federationDigest(envelope), payloadSha256: envelope.payloadSha256,
    grantRevision: grant.revision, receiptId: "9f0b6d51-cf4f-462a-9bba-608ddbd943ee", admittedAt: iso(), signatureVerified: true as const };
  const fetchImpl: typeof fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body)).request;
    assert.equal(request.phase, "APPLY");
    assert.equal(Date.parse(request.issuedAt), later);
    const checked = { ...result(request), evaluatedAt: new Date(later).toISOString(), expiresAt: new Date(later + 30000).toISOString() };
    return response({ result: checked, signature: signFederation("consent-result", checked, sender.signer) });
  };
  assert.equal((await fetchCurrentConsent({ ...consentOptions, phase: "APPLY", retainedTransfer, now: () => later, fetchImpl })).result.active, true);
  await assert.rejects(fetchCurrentConsent({ ...consentOptions, phase: "APPLY", now: () => later, fetchImpl }), /RETAINED_ADMISSION_REQUIRED/);
  await assert.rejects(fetchCurrentConsent({ ...consentOptions, now: () => later, fetchImpl }), /ENVELOPE_INVALID/);
});

test("remote failures, redirects, invalid JSON, oversized stream and wrong signer fail closed", async () => {
  for (const invalid of [
    new Response("denied", { status: 403 }),
    new Response("<html>login</html>", { headers: { "content-type": "text/html" } }),
    new Response("not-json", { headers: { "content-type": "application/json" } }),
    new Response("x".repeat(FEDERATION_RESPONSE_LIMIT_BYTES + 1), { headers: { "content-type": "application/json" } }),
  ]) await assert.rejects(fetchCurrentConsent({ ...consentOptions, fetchImpl: async () => invalid }));
  await assert.rejects(fetchCurrentConsent({ ...consentOptions, fetchImpl: async (_url, init) => {
    const checked = result(JSON.parse(String(init?.body)).request);
    return response({ result: checked, signature: signFederation("consent-result", checked, recipient.signer) });
  } }), /SIGNATURE_INVALID/);
  await assert.rejects(fetchCurrentConsent({ ...consentOptions, peers: [], fetchImpl: async () => { throw new Error("MUST_NOT_CALL"); } }), /PEER_NOT_AUTHORIZED/);
});

test("transfer returns a signed receipt for delivery, without inventing care completion", async () => {
  const receipt: TransferReceipt = {
    schemaVersion: "iss-federation/1", ...scope, receiptId: "9f0b6d51-cf4f-462a-9bba-608ddbd943ee",
    transferId: envelope.transferId, correlationId: envelope.correlationId, payloadSha256: envelope.payloadSha256,
    grantId: grant.grantId, grantRevision: grant.revision,
    issuerAppId: recipient.peer.appId, issuerTenantId: recipient.peer.tenantId,
    actorRef: "synthetic-receiver", status: "RECEIVED", issuedAt: iso(), previousReceiptSha256: null,
    evidence: { kind: "DELIVERY", recordId: "synthetic-persisted-transfer", sha256: federationDigest(envelope), observedAt: iso() },
  };
  const responseBody = { receipt, signature: signFederation("receipt", receipt, recipient.signer), replayed: false };
  const sendOptions = { envelope, payload: fixture.payload, senderIdentity: sender.signer, peers, now: () => now };
  const sent = await sendFederationTransfer({ ...sendOptions, fetchImpl: async (url, init) => {
    assert.equal(url, recipient.peer.origin + "/api/federation/v1/transfers");
    const body = JSON.parse(String(init?.body));
    verifyFederationSignature("transfer", body.envelope, body.signature, peers, { expectedAppId: sender.peer.appId, expectedTenantId: sender.peer.tenantId, nowMs: now });
    assert.deepEqual(body.payload, fixture.payload);
    return response(responseBody);
  } });
  assert.equal(sent.receipt.status, "RECEIVED");
  const acknowledgment = await sendFederationReceipt({ receipt, signature: responseBody.signature, peers, now: () => now,
    fetchImpl: async (url, init) => {
      assert.equal(url, sender.peer.origin + "/api/federation/v1/receipts");
      assert.deepEqual(JSON.parse(String(init?.body)), { receipt, signature: responseBody.signature });
      return response({ received: true, receiptId: receipt.receiptId, sha256: federationDigest(receipt) });
    } });
  assert.equal(acknowledgment.received, true);
  await assert.rejects(sendFederationReceipt({ receipt, signature: responseBody.signature, peers, now: () => now,
    fetchImpl: async () => response({ received: true, receiptId: receipt.receiptId, sha256: "0".repeat(64) }) }), /ACK_INVALID/);
  await assert.rejects(sendFederationTransfer({ ...sendOptions, payload: { changed: true }, fetchImpl: async () => response(responseBody) }), /ENVELOPE_INVALID/);
  const wrong = { ...receipt, transferId: "8e3ddbf4-2fb7-4fda-b476-5b883700fe15" };
  await assert.rejects(sendFederationTransfer({ ...sendOptions, fetchImpl: async () => response({ receipt: wrong, signature: signFederation("receipt", wrong, recipient.signer), replayed: false }) }), /RECEIPT_TRANSFER_MISMATCH/);
});
