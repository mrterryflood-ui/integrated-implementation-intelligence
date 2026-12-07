/**
 * Shared ISS transfer contract. Authentication, active consent lookup, signing,
 * persistence and replay protection remain server responsibilities. A valid
 * document is not authorization; a signed receipt is not a clinical outcome.
 * This module has no network, identity-provider or storage side effects.
 */
export const ISS_FEDERATION_VERSION = "iss-federation/1" as const;
export const MAX_TRANSFER_PAYLOAD_BYTES = 256 * 1024;
export const MAX_TRANSFER_TTL_MS = 5 * 60 * 1000;
export const CLOCK_SKEW_MS = 30 * 1000;
export const DATA_CATEGORIES = ["clinical_records", "clinical_summary", "care_plan", "referral", "referral_status", "social_needs", "service_outcome", "research_evidence"] as const;
export const TRANSFER_PURPOSES = ["care_coordination", "patient_record_transfer", "patient_requested_access", "research"] as const;
export const RECEIPT_STATUSES = ["RECEIVED", "ACCEPTED", "APPLIED", "OUTCOME_REPORTED", "OUTCOME_VERIFIED", "REJECTED", "REVOKED"] as const;
export type DataCategory = typeof DATA_CATEGORIES[number];
export type TransferPurpose = typeof TRANSFER_PURPOSES[number];
export type ReceiptStatus = typeof RECEIPT_STATUSES[number];
export type ContractIssue = { code: string; path: string };
export type ValidationResult<T> = { ok: true; value: T } | { ok: false; issues: ContractIssue[] };

export interface TransferScope {
  senderAppId: string;
  senderTenantId: string;
  recipientAppId: string;
  recipientTenantId: string;
  subjectLinkId: string;
}
export interface TransferEnvelope extends TransferScope {
  schemaVersion: typeof ISS_FEDERATION_VERSION;
  transferId: string;
  correlationId: string;
  idempotencyKey: string;
  purpose: TransferPurpose;
  dataCategories: DataCategory[];
  consent: { grantId: string; revision: number; expiresAt: string };
  issuedAt: string;
  expiresAt: string;
  payloadSha256: string;
  sourceRevision: string;
  provenance: { evidenceClass: "OBSERVED" | "SOURCE_REPORTED" | "SYNTHETIC" | "RESEARCH"; sourceRecordIds: string[]; capturedAt: string };
}
export interface ActiveConsentGrant extends TransferScope {
  grantId: string;
  revision: number;
  status: "ACTIVE" | "REVOKED" | "EXPIRED";
  purpose: TransferPurpose;
  dataCategories: DataCategory[];
  expiresAt: string;
}
export interface VerifiedSubjectLink extends TransferScope {
  status: "VERIFIED" | "REVOKED";
  recipientSubjectRef: string;
  expiresAt: string;
}
/** Construct only from verified server state, never from an inbound request. */
export interface TransferAuthorizationContext {
  nowMs: number;
  /** Server-owned deployment classification. Inbound content cannot opt into rehearsal. */
  environment?: "LIVE" | "REHEARSAL";
  phase?: "ADMISSION" | "APPLY";
  envelopeSha256?: string;
  retainedTransfer?: RetainedTransferProof;
  authenticatedPeer: { appId: string; tenantId: string; keyId: string; signatureVerified: boolean; enabled: boolean };
  recipientAppId: string;
  recipientTenantId: string;
  grant: ActiveConsentGrant | null;
  subjectLink: VerifiedSubjectLink | null;
  payloadSha256: string;
  payloadByteLength: number;
}
/** Server-retained, signature-verified admission evidence. Never use a client
 * supplied object as this proof. APPLY rechecks current consent independently. */
export interface RetainedTransferProof {
  envelopeSha256: string; payloadSha256: string; grantRevision: number;
  receiptId: string; admittedAt: string; signatureVerified: true;
}
export interface TransferReceipt extends TransferScope {
  schemaVersion: typeof ISS_FEDERATION_VERSION;
  receiptId: string;
  transferId: string;
  correlationId: string;
  payloadSha256: string;
  grantId: string;
  grantRevision: number;
  issuerAppId: string;
  issuerTenantId: string;
  actorRef: string;
  status: ReceiptStatus;
  issuedAt: string;
  previousReceiptSha256: string | null;
  evidence: { kind: "DELIVERY" | "RESPONSIBILITY" | "APPLICATION" | "OUTCOME_REPORT" | "QUALIFIED_OUTCOME_REVIEW" | "REJECTION" | "REVOCATION"; recordId: string; sha256: string; observedAt: string };
}
export interface ConsentCheckRequest extends TransferScope {
  schemaVersion: typeof ISS_FEDERATION_VERSION;
  phase: "ADMISSION" | "APPLY";
  transferId: string;
  envelopeSha256: string;
  grantId: string;
  revision: number;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}
export interface ConsentCheckResult {
  schemaVersion: typeof ISS_FEDERATION_VERSION;
  active: boolean;
  currentRevision: number | null;
  evaluatedAt: string;
  expiresAt: string;
  requestDigest: string;
  grant?: ActiveConsentGrant;
}

const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const APP = /^[a-z][a-z0-9-]{1,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH = /^[a-f0-9]{64}$/;
const REVISION = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const scopeKeys = ["senderAppId", "senderTenantId", "recipientAppId", "recipientTenantId", "subjectLinkId"] as const;
const evidenceKinds: Record<ReceiptStatus, TransferReceipt["evidence"]["kind"]> = { RECEIVED: "DELIVERY", ACCEPTED: "RESPONSIBILITY", APPLIED: "APPLICATION", OUTCOME_REPORTED: "OUTCOME_REPORT", OUTCOME_VERIFIED: "QUALIFIED_OUTCOME_REVIEW", REJECTED: "REJECTION", REVOKED: "REVOCATION" };
const transitions: Record<ReceiptStatus, readonly ReceiptStatus[]> = {
  RECEIVED: ["ACCEPTED", "REJECTED", "REVOKED"], ACCEPTED: ["APPLIED", "REJECTED", "REVOKED"],
  APPLIED: ["OUTCOME_REPORTED", "REVOKED"], OUTCOME_REPORTED: ["OUTCOME_VERIFIED", "REVOKED"],
  OUTCOME_VERIFIED: ["REVOKED"], REJECTED: [], REVOKED: [],
};
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const matches = (v: unknown, pattern: RegExp) => typeof v === "string" && pattern.test(v);
const dateMs = (v: unknown) => typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v ? Date.parse(v) : NaN;
function fields(v: Record<string, unknown>, keys: readonly string[], path: string, issues: ContractIssue[]) {
  for (const key of keys) if (!Object.hasOwn(v, key)) issues.push({ code: "MISSING_FIELD", path: path + key });
  for (const key of Object.keys(v)) if (!keys.includes(key)) issues.push({ code: "UNKNOWN_FIELD", path: path + key });
}
function scope(v: Record<string, unknown>, issues: ContractIssue[]) {
  for (const key of scopeKeys) if (!matches(v[key], key.endsWith("AppId") ? APP : TOKEN)) issues.push({ code: "INVALID_SCOPE", path: key });
}
function categoryList(v: unknown): v is DataCategory[] {
  return Array.isArray(v) && v.length > 0 && v.length <= DATA_CATEGORIES.length && new Set(v).size === v.length && v.every(x => DATA_CATEGORIES.includes(x));
}

export function validateTransferEnvelope(input: unknown, options: { nowMs: number }): ValidationResult<TransferEnvelope> {
  const issues: ContractIssue[] = [];
  if (!record(input)) return { ok: false, issues: [{ code: "INVALID_OBJECT", path: "" }] };
  fields(input, ["schemaVersion", ...scopeKeys, "transferId", "correlationId", "idempotencyKey", "purpose", "dataCategories", "consent", "issuedAt", "expiresAt", "payloadSha256", "sourceRevision", "provenance"], "", issues);
  scope(input, issues);
  if (input.schemaVersion !== ISS_FEDERATION_VERSION) issues.push({ code: "UNSUPPORTED_VERSION", path: "schemaVersion" });
  for (const key of ["transferId", "correlationId"]) if (!matches(input[key], UUID)) issues.push({ code: "INVALID_ID", path: key });
  if (!matches(input.idempotencyKey, TOKEN) || String(input.idempotencyKey).length < 16) issues.push({ code: "INVALID_IDEMPOTENCY_KEY", path: "idempotencyKey" });
  if (!TRANSFER_PURPOSES.includes(input.purpose as TransferPurpose)) issues.push({ code: "INVALID_PURPOSE", path: "purpose" });
  if (!categoryList(input.dataCategories)) issues.push({ code: "INVALID_CATEGORIES", path: "dataCategories" });
  if (!matches(input.payloadSha256, HASH)) issues.push({ code: "INVALID_DIGEST", path: "payloadSha256" });
  if (!matches(input.sourceRevision, REVISION)) issues.push({ code: "INVALID_REVISION", path: "sourceRevision" });
  const issued = dateMs(input.issuedAt), expiry = dateMs(input.expiresAt);
  if (!Number.isFinite(options.nowMs) || !Number.isFinite(issued) || !Number.isFinite(expiry) || issued > options.nowMs + CLOCK_SKEW_MS || expiry <= options.nowMs || expiry <= issued || expiry - issued > MAX_TRANSFER_TTL_MS) issues.push({ code: "INVALID_TRANSFER_WINDOW", path: "expiresAt" });
  if (!record(input.consent)) issues.push({ code: "INVALID_CONSENT", path: "consent" });
  else {
    fields(input.consent, ["grantId", "revision", "expiresAt"], "consent.", issues);
    if (!matches(input.consent.grantId, TOKEN) || !Number.isSafeInteger(input.consent.revision) || Number(input.consent.revision) < 1 || !Number.isFinite(dateMs(input.consent.expiresAt)) || dateMs(input.consent.expiresAt) < expiry) issues.push({ code: "INVALID_CONSENT", path: "consent" });
  }
  if (!record(input.provenance)) issues.push({ code: "INVALID_PROVENANCE", path: "provenance" });
  else {
    fields(input.provenance, ["evidenceClass", "sourceRecordIds", "capturedAt"], "provenance.", issues);
    if (!["OBSERVED", "SOURCE_REPORTED", "SYNTHETIC", "RESEARCH"].includes(String(input.provenance.evidenceClass)) || !Array.isArray(input.provenance.sourceRecordIds) || input.provenance.sourceRecordIds.length < 1 || input.provenance.sourceRecordIds.length > 50 || new Set(input.provenance.sourceRecordIds).size !== input.provenance.sourceRecordIds.length || !input.provenance.sourceRecordIds.every(x => matches(x, TOKEN)) || !Number.isFinite(dateMs(input.provenance.capturedAt)) || dateMs(input.provenance.capturedAt) > issued + CLOCK_SKEW_MS) issues.push({ code: "INVALID_PROVENANCE", path: "provenance" });
  }
  return issues.length ? { ok: false, issues } : { ok: true, value: input as unknown as TransferEnvelope };
}

export function authorizeTransferEnvelope(envelope: TransferEnvelope, context: TransferAuthorizationContext): ValidationResult<TransferEnvelope> {
  if (context.environment !== undefined && context.environment !== "LIVE" && context.environment !== "REHEARSAL") return { ok: false, issues: [{ code: "INVALID_ENVIRONMENT", path: "environment" }] };
  if (context.phase !== undefined && context.phase !== "ADMISSION" && context.phase !== "APPLY") return { ok: false, issues: [{ code: "INVALID_PHASE", path: "phase" }] };
  if (context.phase === "APPLY") {
    try { assertRetainedTransfer(envelope, context.retainedTransfer, context.envelopeSha256 ?? "", context.nowMs); }
    catch { return { ok: false, issues: [{ code: "RETAINED_ADMISSION_REQUIRED", path: "retainedTransfer" }] }; }
  }
  const structural = validateTransferEnvelope(envelope, { nowMs: context.phase === "APPLY" ? dateMs(envelope.issuedAt) : context.nowMs });
  if (!structural.ok) return structural;
  const issues: ContractIssue[] = [];
  const deny = (code: string, path: string) => issues.push({ code, path });
  const peer = context.authenticatedPeer;
  if (!peer || !peer.enabled || !peer.signatureVerified || !matches(peer.keyId, TOKEN) || peer.appId !== envelope.senderAppId || peer.tenantId !== envelope.senderTenantId) deny("UNVERIFIED_SENDER", "senderAppId");
  if (context.recipientAppId !== envelope.recipientAppId || context.recipientTenantId !== envelope.recipientTenantId) deny("WRONG_RECIPIENT", "recipientAppId");
  if (context.payloadSha256 !== envelope.payloadSha256 || !Number.isSafeInteger(context.payloadByteLength) || context.payloadByteLength < 1 || context.payloadByteLength > MAX_TRANSFER_PAYLOAD_BYTES) deny("PAYLOAD_MISMATCH", "payloadSha256");
  const grant = context.grant;
  if (!grant || grant.status !== "ACTIVE" || grant.grantId !== envelope.consent.grantId || grant.revision !== envelope.consent.revision || grant.expiresAt !== envelope.consent.expiresAt || !Number.isFinite(dateMs(grant.expiresAt)) || dateMs(grant.expiresAt) <= context.nowMs || grant.purpose !== envelope.purpose || !categoryList(grant.dataCategories) || envelope.dataCategories.some(c => !grant.dataCategories.includes(c)) || scopeKeys.some(k => grant[k] !== envelope[k])) deny("CONSENT_NOT_CURRENT_OR_OUT_OF_SCOPE", "consent");
  const link = context.subjectLink;
  if (!link || link.status !== "VERIFIED" || !matches(link.recipientSubjectRef, TOKEN) || !Number.isFinite(dateMs(link.expiresAt)) || dateMs(link.expiresAt) <= context.nowMs || scopeKeys.some(k => link[k] !== envelope[k])) deny("SUBJECT_LINK_NOT_VERIFIED", "subjectLinkId");
  // Exploratory biological evidence cannot become a clinical instruction merely
  // by crossing applications or being serialized as a FHIR resource.
  if (envelope.provenance.evidenceClass === "RESEARCH" && envelope.purpose !== "research") deny("RESEARCH_USE_REQUIRES_RESEARCH_PURPOSE", "purpose");
  if (envelope.provenance.evidenceClass === "SYNTHETIC" && envelope.purpose !== "research" && context.environment !== "REHEARSAL") deny("SYNTHETIC_NONRESEARCH_REQUIRES_REHEARSAL", "provenance.evidenceClass");
  return issues.length ? { ok: false, issues } : { ok: true, value: envelope };
}

export function assertRetainedTransfer(envelope: TransferEnvelope, proof: RetainedTransferProof | undefined, envelopeSha256: string, nowMs: number): void {
  if (!Number.isFinite(nowMs) || !proof || proof.signatureVerified !== true || !matches(envelopeSha256, HASH) ||
      proof.envelopeSha256 !== envelopeSha256 || proof.payloadSha256 !== envelope.payloadSha256 || proof.grantRevision !== envelope.consent.revision ||
      !matches(proof.receiptId, UUID) || !Number.isFinite(dateMs(proof.admittedAt)) || dateMs(proof.admittedAt) > nowMs ||
      dateMs(proof.admittedAt) < dateMs(envelope.issuedAt) - CLOCK_SKEW_MS || dateMs(proof.admittedAt) >= dateMs(envelope.expiresAt)) throw new Error("RETAINED_ADMISSION_REQUIRED");
}

export function validateTransferReceipt(input: unknown, options: { nowMs: number }): ValidationResult<TransferReceipt> {
  const issues: ContractIssue[] = [];
  if (!record(input)) return { ok: false, issues: [{ code: "INVALID_OBJECT", path: "" }] };
  fields(input, ["schemaVersion", ...scopeKeys, "receiptId", "transferId", "correlationId", "payloadSha256", "grantId", "grantRevision", "issuerAppId", "issuerTenantId", "actorRef", "status", "issuedAt", "previousReceiptSha256", "evidence"], "", issues);
  scope(input, issues);
  if (input.schemaVersion !== ISS_FEDERATION_VERSION) issues.push({ code: "UNSUPPORTED_VERSION", path: "schemaVersion" });
  for (const key of ["receiptId", "transferId", "correlationId"]) if (!matches(input[key], UUID)) issues.push({ code: "INVALID_ID", path: key });
  for (const key of ["grantId", "issuerTenantId", "actorRef"]) if (!matches(input[key], TOKEN)) issues.push({ code: "INVALID_ID", path: key });
  if (!matches(input.issuerAppId, APP) || !Number.isSafeInteger(input.grantRevision) || Number(input.grantRevision) < 1 || !matches(input.payloadSha256, HASH) || (input.previousReceiptSha256 !== null && !matches(input.previousReceiptSha256, HASH))) issues.push({ code: "INVALID_BINDING", path: "" });
  if (!RECEIPT_STATUSES.includes(input.status as ReceiptStatus)) issues.push({ code: "INVALID_STATUS", path: "status" });
  const issued = dateMs(input.issuedAt);
  if (!Number.isFinite(options.nowMs) || !Number.isFinite(issued) || issued > options.nowMs + CLOCK_SKEW_MS) issues.push({ code: "INVALID_RECEIPT_TIME", path: "issuedAt" });
  if (!record(input.evidence)) issues.push({ code: "INVALID_EVIDENCE", path: "evidence" });
  else {
    fields(input.evidence, ["kind", "recordId", "sha256", "observedAt"], "evidence.", issues);
    if (input.evidence.kind !== evidenceKinds[input.status as ReceiptStatus] || !matches(input.evidence.recordId, TOKEN) || !matches(input.evidence.sha256, HASH) || !Number.isFinite(dateMs(input.evidence.observedAt)) || dateMs(input.evidence.observedAt) > issued + CLOCK_SKEW_MS) issues.push({ code: "INVALID_EVIDENCE", path: "evidence" });
  }
  return issues.length ? { ok: false, issues } : { ok: true, value: input as unknown as TransferReceipt };
}

export function assertReceiptMatchesTransfer(receipt: TransferReceipt, transfer: TransferEnvelope): void {
  if (scopeKeys.some(k => receipt[k] !== transfer[k]) || receipt.transferId !== transfer.transferId || receipt.correlationId !== transfer.correlationId || receipt.payloadSha256 !== transfer.payloadSha256 || receipt.grantId !== transfer.consent.grantId || receipt.grantRevision !== transfer.consent.revision || dateMs(receipt.issuedAt) < dateMs(transfer.issuedAt) - CLOCK_SKEW_MS) throw new Error("RECEIPT_TRANSFER_MISMATCH");
  const isRecipient = receipt.issuerAppId === transfer.recipientAppId && receipt.issuerTenantId === transfer.recipientTenantId;
  const isSenderRevocation = receipt.status === "REVOKED" && receipt.issuerAppId === transfer.senderAppId && receipt.issuerTenantId === transfer.senderTenantId;
  if (!isRecipient && !isSenderRevocation) throw new Error("WRONG_RECEIPT_ISSUER");
}

/** The evidence object must be looked up and authorized by the receiving server. */
export function assertReceiptTransition(previous: TransferReceipt | null, next: TransferReceipt, context: {
  previousReceiptSha256: string | null;
  verifiedOutcomeEvidence?: { recordId: string; sha256: string; verifierRef: string; authorityVerified: boolean };
}): void {
  if (next.previousReceiptSha256 !== context.previousReceiptSha256 || (previous === null) !== (context.previousReceiptSha256 === null)) throw new Error("RECEIPT_CHAIN_MISMATCH");
  if (previous) {
    if (scopeKeys.some(k => previous[k] !== next[k]) || previous.transferId !== next.transferId || previous.payloadSha256 !== next.payloadSha256 || previous.correlationId !== next.correlationId || previous.grantId !== next.grantId || previous.grantRevision !== next.grantRevision || dateMs(next.issuedAt) < dateMs(previous.issuedAt) || !transitions[previous.status]?.includes(next.status)) throw new Error("INVALID_RECEIPT_TRANSITION");
  } else if (!["RECEIVED", "REJECTED", "REVOKED"].includes(next.status)) throw new Error("INVALID_INITIAL_RECEIPT");
  if (next.status === "OUTCOME_VERIFIED") {
    const evidence = context.verifiedOutcomeEvidence;
    if (!evidence?.authorityVerified || evidence.recordId !== next.evidence.recordId || evidence.sha256 !== next.evidence.sha256 || evidence.verifierRef !== next.actorRef || evidence.verifierRef === previous?.actorRef) throw new Error("QUALIFIED_OUTCOME_EVIDENCE_REQUIRED");
  }
}

/** The custodian must authenticate the exact recipient and atomically consume nonce. */
export function validateConsentCheckRequest(input: unknown, options: { nowMs: number }): ValidationResult<ConsentCheckRequest> {
  const issues: ContractIssue[] = [];
  if (!record(input)) return { ok: false, issues: [{ code: "INVALID_OBJECT", path: "" }] };
  fields(input, ["schemaVersion", "phase", ...scopeKeys, "transferId", "envelopeSha256", "grantId", "revision", "nonce", "issuedAt", "expiresAt"], "", issues);
  scope(input, issues);
  if (input.schemaVersion !== ISS_FEDERATION_VERSION || !["ADMISSION", "APPLY"].includes(String(input.phase)) || !matches(input.transferId, UUID) || !matches(input.envelopeSha256, HASH) || !matches(input.grantId, TOKEN) || !Number.isSafeInteger(input.revision) || Number(input.revision) < 1 || !matches(input.nonce, /^[a-f0-9]{64}$/)) issues.push({ code: "INVALID_CONSENT_CHECK_BINDING", path: "" });
  const issued = dateMs(input.issuedAt), expires = dateMs(input.expiresAt);
  if (!Number.isFinite(options.nowMs) || !Number.isFinite(issued) || !Number.isFinite(expires) || issued > options.nowMs + CLOCK_SKEW_MS || expires <= options.nowMs || expires <= issued || expires - issued > 60000) issues.push({ code: "INVALID_CONSENT_CHECK_WINDOW", path: "expiresAt" });
  return issues.length ? { ok: false, issues } : { ok: true, value: input as unknown as ConsentCheckRequest };
}
export function assertConsentCheckMatchesTransfer(request: ConsentCheckRequest, transfer: TransferEnvelope, envelopeSha256: string): void {
  if (scopeKeys.some(k => request[k] !== transfer[k]) || request.transferId !== transfer.transferId || request.grantId !== transfer.consent.grantId || request.revision !== transfer.consent.revision || request.envelopeSha256 !== envelopeSha256 ||
      dateMs(request.expiresAt) > dateMs(request.phase === "ADMISSION" ? transfer.expiresAt : transfer.consent.expiresAt)) throw new Error("CONSENT_CHECK_TRANSFER_MISMATCH");
}
/** Verify the custodian's signature before calling; never cache an allow for later APPLY. */
export function validateConsentCheckResult(input: unknown, options: { nowMs: number; request: ConsentCheckRequest; requestDigest: string }): ValidationResult<ConsentCheckResult> {
  const issues: ContractIssue[] = [];
  if (!record(input)) return { ok: false, issues: [{ code: "INVALID_OBJECT", path: "" }] };
  fields(input, input.active === true ? ["schemaVersion", "active", "currentRevision", "evaluatedAt", "expiresAt", "requestDigest", "grant"] : ["schemaVersion", "active", "currentRevision", "evaluatedAt", "expiresAt", "requestDigest"], "", issues);
  if (input.schemaVersion !== ISS_FEDERATION_VERSION || typeof input.active !== "boolean" || !matches(input.requestDigest, HASH) || input.requestDigest !== options.requestDigest) issues.push({ code: "INVALID_CONSENT_RESULT_BINDING", path: "requestDigest" });
  const evaluated = dateMs(input.evaluatedAt), expires = dateMs(input.expiresAt);
  if (!Number.isFinite(options.nowMs) || !Number.isFinite(evaluated) || !Number.isFinite(expires) || evaluated > options.nowMs + CLOCK_SKEW_MS || expires <= options.nowMs || expires <= evaluated || expires - evaluated > 30000 || expires > dateMs(options.request.expiresAt) || evaluated < dateMs(options.request.issuedAt) - CLOCK_SKEW_MS) issues.push({ code: "INVALID_CONSENT_RESULT_WINDOW", path: "expiresAt" });
  if (input.active === true) {
    const g = input.grant;
    if (!record(g)) issues.push({ code: "ACTIVE_GRANT_REQUIRED", path: "grant" });
    else {
      fields(g, [...scopeKeys, "grantId", "revision", "status", "purpose", "dataCategories", "expiresAt"], "grant.", issues);
      if (scopeKeys.some(k => g[k] !== options.request[k]) || g.status !== "ACTIVE" || g.grantId !== options.request.grantId || g.revision !== options.request.revision || input.currentRevision !== g.revision || !TRANSFER_PURPOSES.includes(g.purpose as TransferPurpose) || !categoryList(g.dataCategories) || !Number.isFinite(dateMs(g.expiresAt)) || dateMs(g.expiresAt) <= options.nowMs) issues.push({ code: "GRANT_NOT_CURRENT_OR_OUT_OF_SCOPE", path: "grant" });
    }
  } else if (input.currentRevision !== null || Object.hasOwn(input, "grant")) issues.push({ code: "DENIED_RESULT_MUST_NOT_DISCLOSE_GRANT", path: "grant" });
  return issues.length ? { ok: false, issues } : { ok: true, value: input as unknown as ConsentCheckResult };
}

/** Canonical JSON profile used identically by each consumer; excludes signatures. */
export function canonicalJson(value: unknown): string {
  let nodes = 0;
  function visit(v: unknown, depth: number): unknown {
    if (++nodes > 20000 || depth > 20) throw new Error("CANONICAL_INPUT_TOO_COMPLEX");
    if (v === null || typeof v === "boolean" || typeof v === "string") return v;
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (Array.isArray(v)) return v.map(item => visit(item, depth + 1));
    if (!record(v)) throw new Error("UNSUPPORTED_CANONICAL_VALUE");
    const out = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(v).sort()) {
      if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error("UNSAFE_CANONICAL_KEY");
      out[key] = visit(v[key], depth + 1);
    }
    return out;
  }
  const text = JSON.stringify(visit(value, 0));
  if (new TextEncoder().encode(text).byteLength > MAX_TRANSFER_PAYLOAD_BYTES) throw new Error("CANONICAL_INPUT_TOO_LARGE");
  return text;
}
export function canonicalSigningBytes(kind: "transfer" | "receipt" | "consent-check" | "consent-result", value: unknown): Uint8Array {
  return new TextEncoder().encode(`ISS-FEDERATION-${kind.toUpperCase()}-V1\n${canonicalJson(value)}`);
}
