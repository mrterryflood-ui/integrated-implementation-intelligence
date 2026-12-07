import assert from "node:assert/strict";
import test from "node:test";
import { createHash, generateKeyPairSync, sign, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  ISS_FEDERATION_VERSION, MAX_TRANSFER_PAYLOAD_BYTES, MAX_TRANSFER_TTL_MS,
  authorizeTransferEnvelope, validateTransferEnvelope, validateTransferReceipt,
  assertReceiptMatchesTransfer, assertReceiptTransition, canonicalJson, canonicalSigningBytes,
  validateConsentCheckRequest, validateConsentCheckResult, assertConsentCheckMatchesTransfer,
  type TransferEnvelope, type TransferAuthorizationContext, type TransferReceipt, type ConsentCheckRequest,
} from "../lib/iss-federation-contract";

const nowMs = Date.parse("2026-12-07T12:00:00.000Z");
const iso = (offset = 0) => new Date(nowMs + offset).toISOString();
const digest = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex");
const payload = { synthetic: true, action: "review participant-requested referral", source: "synthetic-fixture" };
function envelope(): TransferEnvelope {
  return {
    schemaVersion: ISS_FEDERATION_VERSION,
    transferId: "447d1e23-9d4d-4dd4-998d-20ee4411ce31",
    correlationId: "a3449db5-54ab-4ea0-8764-81cbd6d78eba",
    idempotencyKey: "synthetic-transfer-001",
    senderAppId: "panorama", senderTenantId: "synthetic-community-a",
    recipientAppId: "thriveup", recipientTenantId: "synthetic-community-b",
    subjectLinkId: "synthetic-verified-link-001", purpose: "care_coordination",
    dataCategories: ["referral"],
    consent: { grantId: "synthetic-consent-001", revision: 2, expiresAt: iso(3600000) },
    issuedAt: iso(), expiresAt: iso(120000), payloadSha256: digest(payload),
    sourceRevision: "a".repeat(40),
    provenance: { evidenceClass: "SYNTHETIC", sourceRecordIds: ["synthetic-source-001"], capturedAt: iso(-1000) },
  };
}
function context(e = envelope()): TransferAuthorizationContext {
  const scope = { senderAppId: e.senderAppId, senderTenantId: e.senderTenantId, recipientAppId: e.recipientAppId, recipientTenantId: e.recipientTenantId, subjectLinkId: e.subjectLinkId };
  return {
    nowMs, environment: "REHEARSAL", authenticatedPeer: { appId: e.senderAppId, tenantId: e.senderTenantId, keyId: "synthetic-peer-key", signatureVerified: true, enabled: true },
    recipientAppId: e.recipientAppId, recipientTenantId: e.recipientTenantId,
    grant: { ...scope, ...e.consent, status: "ACTIVE", purpose: e.purpose, dataCategories: [...e.dataCategories] },
    subjectLink: { ...scope, status: "VERIFIED", recipientSubjectRef: "synthetic-target-account", expiresAt: iso(3600000) },
    payloadSha256: digest(payload), payloadByteLength: Buffer.byteLength(canonicalJson(payload)),
  };
}
function receipt(status: TransferReceipt["status"] = "RECEIVED"): TransferReceipt {
  const e = envelope();
  const kinds = { RECEIVED: "DELIVERY", ACCEPTED: "RESPONSIBILITY", APPLIED: "APPLICATION", OUTCOME_REPORTED: "OUTCOME_REPORT", OUTCOME_VERIFIED: "QUALIFIED_OUTCOME_REVIEW", REJECTED: "REJECTION", REVOKED: "REVOCATION" } as const;
  return {
    schemaVersion: ISS_FEDERATION_VERSION, receiptId: "9f0b6d51-cf4f-462a-9bba-608ddbd943ee",
    transferId: e.transferId, correlationId: e.correlationId,
    senderAppId: e.senderAppId, senderTenantId: e.senderTenantId,
    recipientAppId: e.recipientAppId, recipientTenantId: e.recipientTenantId,
    subjectLinkId: e.subjectLinkId, payloadSha256: e.payloadSha256,
    grantId: e.consent.grantId, grantRevision: e.consent.revision,
    issuerAppId: e.recipientAppId, issuerTenantId: e.recipientTenantId,
    actorRef: "synthetic-receiver", status, issuedAt: iso(), previousReceiptSha256: null,
    evidence: { kind: kinds[status], recordId: "synthetic-evidence", sha256: "b".repeat(64), observedAt: iso() },
  };
}

test("explicit consent permits scoped synthetic cross-organization rehearsal", () => {
  const e = envelope();
  assert.notEqual(e.senderTenantId, e.recipientTenantId);
  assert.equal(validateTransferEnvelope(e, { nowMs }).ok, true);
  assert.equal(authorizeTransferEnvelope(e, context()).ok, true);
});

test("synthetic care data fail closed in default and explicit live environments", () => {
  const e = envelope(), c = context(e);
  for (const environment of [undefined, "LIVE"] as const) {
    const result = authorizeTransferEnvelope(e, { ...c, environment });
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.issues.some(issue => issue.code === "SYNTHETIC_NONRESEARCH_REQUIRES_REHEARSAL"));
  }
  assert.equal(authorizeTransferEnvelope(e, { ...c, environment: "unknown" as never }).ok, false);
  // Rehearsal is trusted server context, never an envelope-supplied bypass.
  assert.equal(validateTransferEnvelope({ ...e, environment: "REHEARSAL" }, { nowMs }).ok, false);
  e.purpose = "research"; e.dataCategories = ["research_evidence"];
  assert.equal(authorizeTransferEnvelope(e, { ...context(e), environment: "LIVE" }).ok, true);
});

test("APPLY after transport expiry requires retained admission and still-current consent", () => {
  const e = envelope();
  const retainedTransfer = { envelopeSha256: digest(e), payloadSha256: e.payloadSha256, grantRevision: e.consent.revision,
    receiptId: "9f0b6d51-cf4f-462a-9bba-608ddbd943ee", admittedAt: iso(), signatureVerified: true as const };
  const later = { ...context(e), nowMs: nowMs + 600000 };
  assert.equal(authorizeTransferEnvelope(e, later).ok, false);
  const apply = { ...later, phase: "APPLY" as const, envelopeSha256: digest(e), retainedTransfer };
  assert.equal(authorizeTransferEnvelope(e, apply).ok, true);
  assert.equal(authorizeTransferEnvelope(e, { ...apply, retainedTransfer: undefined }).ok, false);
  assert.equal(authorizeTransferEnvelope(e, { ...apply, retainedTransfer: { ...retainedTransfer, envelopeSha256: "b".repeat(64) } }).ok, false);
  assert.equal(authorizeTransferEnvelope(e, { ...apply, grant: { ...apply.grant!, status: "REVOKED" } }).ok, false);
  assert.equal(authorizeTransferEnvelope(e, { ...apply, nowMs: nowMs + 3600001 }).ok, false);
});

test("published structural schema and synthetic interoperability fixture retain contract parity", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/iss-federation-transfer-v1.json", import.meta.url), "utf8"));
  const schema = JSON.parse(readFileSync(new URL("../schemas/iss-federation-v1.schema.json", import.meta.url), "utf8"));
  assert.equal(fixture.fixtureClassification, "SYNTHETIC_NOT_CLINICAL_EVIDENCE");
  assert.equal(validateTransferEnvelope(fixture.envelope, { nowMs: Date.parse(fixture.now) }).ok, true);
  assert.equal(fixture.envelope.payloadSha256, digest(fixture.payload));
  assert.deepEqual(Object.keys(schema.$defs.transferEnvelope.properties).sort(), Object.keys(envelope()).sort());
  assert.deepEqual(Object.keys(schema.$defs.transferReceipt.properties).sort(), Object.keys(receipt()).sort());
  assert.equal(schema.$defs.transferEnvelope.additionalProperties, false);
  assert.equal(schema.$defs.transferReceipt.additionalProperties, false);
  assert.equal(schema.$defs.transferEnvelope.properties.schemaVersion.const, ISS_FEDERATION_VERSION);
});

test("strict shape rejects unknown or omitted fields and ambiguous categories", () => {
  for (const key of Object.keys(envelope())) {
    const e = { ...envelope() } as Record<string, unknown>; delete e[key];
    assert.equal(validateTransferEnvelope(e, { nowMs }).ok, false, key);
  }
  assert.equal(validateTransferEnvelope({ ...envelope(), patient_facing_ok: true }, { nowMs }).ok, false);
  for (const categories of [[], ["referral", "referral"], ["all"], "referral"]) {
    assert.equal(validateTransferEnvelope({ ...envelope(), dataCategories: categories }, { nowMs }).ok, false);
  }
  assert.equal(validateTransferEnvelope({ ...envelope(), consent: { ...envelope().consent, role: "admin" } }, { nowMs }).ok, false);
});

test("invalid, expired, future and overly long windows fail closed", () => {
  for (const dates of [
    { expiresAt: iso() }, { issuedAt: iso(60000), expiresAt: iso(120000) },
    { expiresAt: iso(MAX_TRANSFER_TTL_MS + 1) }, { issuedAt: "2026-02-30T12:00:00.000Z" },
    { issuedAt: "2026-12-07T12:00:00+00:00" }, { expiresAt: "invalid" },
  ]) assert.equal(validateTransferEnvelope({ ...envelope(), ...dates }, { nowMs }).ok, false);
  assert.equal(validateTransferEnvelope(envelope(), { nowMs: NaN }).ok, false);
});

test("current server grant and verified subject link are mandatory", () => {
  const cases: Array<(c: TransferAuthorizationContext) => void> = [
    c => { c.grant = null; }, c => { c.grant!.status = "REVOKED"; },
    c => { c.grant!.revision++; }, c => { c.grant!.purpose = "research"; },
    c => { c.grant!.dataCategories = ["clinical_records"]; }, c => { c.grant!.recipientTenantId = "other"; },
    c => { c.grant!.expiresAt = iso(-1); }, c => { c.subjectLink = null; },
    c => { c.subjectLink!.status = "REVOKED"; }, c => { c.subjectLink!.recipientSubjectRef = ""; },
    c => { c.subjectLink!.expiresAt = iso(-1); }, c => { c.subjectLink!.subjectLinkId = "other-link"; },
  ];
  for (const mutate of cases) { const c = context(); mutate(c); assert.equal(authorizeTransferEnvelope(envelope(), c).ok, false); }
});

test("verified signature identity, target and content binding cannot be substituted", () => {
  const cases: Array<(c: TransferAuthorizationContext) => void> = [
    c => { c.authenticatedPeer.signatureVerified = false; }, c => { c.authenticatedPeer.enabled = false; },
    c => { c.authenticatedPeer.appId = "wrong-app"; }, c => { c.authenticatedPeer.tenantId = "wrong-tenant"; },
    c => { c.authenticatedPeer.keyId = ""; }, c => { c.recipientAppId = "wrong-app"; },
    c => { c.recipientTenantId = "wrong-tenant"; }, c => { c.payloadSha256 = "c".repeat(64); },
    c => { c.payloadByteLength = MAX_TRANSFER_PAYLOAD_BYTES + 1; }, c => { c.payloadByteLength = -1; },
  ];
  for (const mutate of cases) { const c = context(); mutate(c); assert.equal(authorizeTransferEnvelope(envelope(), c).ok, false); }
});

test("research classification cannot be reinterpreted as a care directive", () => {
  const e = envelope(); e.provenance.evidenceClass = "RESEARCH";
  assert.equal(authorizeTransferEnvelope(e, context(e)).ok, false);
  e.purpose = "research"; e.dataCategories = ["research_evidence"];
  assert.equal(authorizeTransferEnvelope(e, context(e)).ok, true);
});

test("canonical signatures bind purpose, identity, grant and payload digest", () => {
  const e = envelope();
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const signature = sign(null, canonicalSigningBytes("transfer", e), privateKey);
  assert.equal(verify(null, canonicalSigningBytes("transfer", e), publicKey, signature), true);
  for (const edit of [ { recipientTenantId: "different" }, { payloadSha256: "d".repeat(64) }, { purpose: "research" }, { consent: { ...e.consent, revision: 3 } } ]) {
    assert.equal(verify(null, canonicalSigningBytes("transfer", { ...e, ...edit } as TransferEnvelope), publicKey, signature), false);
  }
  assert.equal(verify(null, canonicalSigningBytes("receipt", e), publicKey, signature), false);
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
});

test("canonical profile rejects unsafe, non-JSON and oversized values", () => {
  for (const value of [undefined, NaN, Infinity, new Date(), new Map(), { a: undefined }, JSON.parse('{"__proto__":{"admin":true}}')]) assert.throws(() => canonicalJson(value));
  assert.throws(() => canonicalJson("x".repeat(MAX_TRANSFER_PAYLOAD_BYTES)));
  let deep: unknown = {}; for (let i = 0; i < 25; i++) deep = { nested: deep };
  assert.throws(() => canonicalJson(deep));
});

test("receipt binds original transfer and receiving organization", () => {
  const r = receipt();
  assert.equal(validateTransferReceipt(r, { nowMs }).ok, true);
  assert.doesNotThrow(() => assertReceiptMatchesTransfer(r, envelope()));
  assert.throws(() => assertReceiptMatchesTransfer({ ...r, grantRevision: 99 }, envelope()));
  assert.throws(() => assertReceiptMatchesTransfer({ ...r, issuerAppId: "unregistered-peer" }, envelope()));
  assert.equal(validateTransferReceipt({ ...r, status: "OUTCOME_VERIFIED" }, { nowMs }).ok, false);
  const revoked = receipt("REVOKED"); revoked.issuerAppId = revoked.senderAppId; revoked.issuerTenantId = revoked.senderTenantId;
  assert.doesNotThrow(() => assertReceiptMatchesTransfer(revoked, envelope()));
});

test("receipt progression preserves acceptance, application and reported outcome distinctions", () => {
  let previous: TransferReceipt | null = null;
  for (const status of ["RECEIVED", "ACCEPTED", "APPLIED", "OUTCOME_REPORTED"] as const) {
    const next = receipt(status); const hash = previous ? digest(previous) : null;
    next.previousReceiptSha256 = hash;
    assert.doesNotThrow(() => assertReceiptTransition(previous, next, { previousReceiptSha256: hash }));
    previous = next;
  }
  assert.throws(() => assertReceiptTransition(null, receipt("APPLIED"), { previousReceiptSha256: null }));
  assert.throws(() => assertReceiptTransition(receipt(), receipt("OUTCOME_REPORTED"), { previousReceiptSha256: digest(receipt()) }));
});

test("outcome verification requires separately bound authority and verifier", () => {
  const prev = receipt("OUTCOME_REPORTED"), next = receipt("OUTCOME_VERIFIED");
  next.actorRef = "synthetic-independent-qualified-verifier";
  const hash = digest(prev); next.previousReceiptSha256 = hash;
  assert.throws(() => assertReceiptTransition(prev, next, { previousReceiptSha256: hash }));
  const evidence = { recordId: next.evidence.recordId, sha256: next.evidence.sha256, verifierRef: next.actorRef, authorityVerified: true };
  assert.doesNotThrow(() => assertReceiptTransition(prev, next, { previousReceiptSha256: hash, verifiedOutcomeEvidence: evidence }));
  assert.throws(() => assertReceiptTransition(prev, next, { previousReceiptSha256: hash, verifiedOutcomeEvidence: { ...evidence, authorityVerified: false } }));
  assert.throws(() => assertReceiptTransition(prev, next, { previousReceiptSha256: hash, verifiedOutcomeEvidence: { ...evidence, sha256: "c".repeat(64) } }));
  next.actorRef = prev.actorRef;
  assert.throws(() => assertReceiptTransition(prev, next, { previousReceiptSha256: hash, verifiedOutcomeEvidence: { ...evidence, verifierRef: prev.actorRef } }));
});

test("1000 synthetic scope mutations cannot cross an ungranted app, tenant or subject boundary", () => {
  const keys = ["senderAppId", "senderTenantId", "recipientAppId", "recipientTenantId", "subjectLinkId"] as const;
  for (let i = 0; i < 1000; i++) {
    const e = envelope(), c = context(e), key = keys[i % keys.length];
    e[key] = `ungranted-${i}`;
    assert.equal(authorizeTransferEnvelope(e, c).ok, false, `scope mutation ${i}: ${key}`);
  }
});

test("custodian consent check binds recipient, transfer, grant and a short single-use nonce", () => {
  const e = envelope();
  const request: ConsentCheckRequest = {
    schemaVersion: ISS_FEDERATION_VERSION, phase: "ADMISSION", transferId: e.transferId, envelopeSha256: digest(e),
    senderAppId: e.senderAppId, senderTenantId: e.senderTenantId,
    recipientAppId: e.recipientAppId, recipientTenantId: e.recipientTenantId,
    subjectLinkId: e.subjectLinkId, grantId: e.consent.grantId, revision: e.consent.revision,
    nonce: "a".repeat(64), issuedAt: iso(), expiresAt: iso(60000),
  };
  assert.equal(validateConsentCheckRequest(request, { nowMs }).ok, true);
  assert.doesNotThrow(() => assertConsentCheckMatchesTransfer(request, e, digest(e)));
  assert.throws(() => assertConsentCheckMatchesTransfer({ ...request, recipientTenantId: "wrong" }, e, digest(e)));
  assert.equal(validateConsentCheckRequest({ ...request, expiresAt: iso(60001) }, { nowMs }).ok, false);
  assert.equal(validateConsentCheckRequest({ ...request, nonce: "predictable" }, { nowMs }).ok, false);
  const result = { schemaVersion: ISS_FEDERATION_VERSION, active: true, currentRevision: 2, evaluatedAt: iso(), expiresAt: iso(30000), requestDigest: digest(request), grant: context(e).grant! };
  const options = { nowMs, request, requestDigest: digest(request) };
  assert.equal(validateConsentCheckResult(result, options).ok, true);
  assert.equal(validateConsentCheckResult({ ...result, requestDigest: "b".repeat(64) }, options).ok, false);
  assert.equal(validateConsentCheckResult({ ...result, expiresAt: iso(30001) }, options).ok, false);
  assert.equal(validateConsentCheckResult({ ...result, grant: { ...result.grant, status: "REVOKED" } }, options).ok, false);
  assert.equal(validateConsentCheckResult({ ...result, active: false }, options).ok, false);
  const denied = { schemaVersion: ISS_FEDERATION_VERSION, active: false, currentRevision: null, evaluatedAt: iso(), expiresAt: iso(30000), requestDigest: digest(request) };
  assert.equal(validateConsentCheckResult(denied, options).ok, true);
  assert.equal(validateConsentCheckResult(denied, { ...options, nowMs: nowMs + 30000 }).ok, false);
});
