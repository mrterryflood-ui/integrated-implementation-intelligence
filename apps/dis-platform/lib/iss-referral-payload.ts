/** Bounded application payloads shared by Panorama and ThriveUp. Subject identity
 * comes only from the verified envelope link. Reports never establish benefit. */
import type { ValidationResult } from "./iss-federation-contract";

export interface CareReferralPayload {
  schemaVersion: "iss.care-referral.v1";
  serviceProgramId: string;
  requestSummary: string;
  reviewBy: string;
  sourceRecord: { id: string; version: number; sha256: string };
}
export const REFERRAL_REPORT_STATUSES = ["submitted", "acknowledged", "accepted", "declined", "participant_confirmed", "resolved", "failed", "cancelled"] as const;
export interface ReferralStatusPayload {
  schemaVersion: "iss.referral-status.v1";
  referralId: string;
  status: typeof REFERRAL_REPORT_STATUSES[number];
  evidence: { recordId: string; sha256: string };
  observedAt: string;
  note: string;
}
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH = /^[a-f0-9]{64}$/;
function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype; }
function exact(value: Record<string, unknown>, fields: string[]) { return Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key)); }
function instant(value: unknown): value is string { return typeof value === "string" && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value; }
function text(value: unknown, max: number, empty = false): value is string { return typeof value === "string" && (empty || value.trim().length > 0) && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value); }
function invalid<T>(): ValidationResult<T> { return { ok: false, issues: [{ code: "APPLICATION_PAYLOAD_INVALID", path: "payload" }] }; }

export function validateCareReferralPayload(input: unknown, { nowMs }: { nowMs: number }): ValidationResult<CareReferralPayload> {
  if (!Number.isFinite(nowMs) || !object(input) || !exact(input, ["schemaVersion", "serviceProgramId", "requestSummary", "reviewBy", "sourceRecord"]) ||
      input.schemaVersion !== "iss.care-referral.v1" || typeof input.serviceProgramId !== "string" || !TOKEN.test(input.serviceProgramId) ||
      !text(input.requestSummary, 2000) || !instant(input.reviewBy) || Date.parse(input.reviewBy) <= nowMs || Date.parse(input.reviewBy) > nowMs + 30 * 86400000 ||
      !object(input.sourceRecord) || !exact(input.sourceRecord, ["id", "version", "sha256"]) ||
      typeof input.sourceRecord.id !== "string" || !UUID.test(input.sourceRecord.id) ||
      !Number.isSafeInteger(input.sourceRecord.version) || (input.sourceRecord.version as number) < 1 ||
      typeof input.sourceRecord.sha256 !== "string" || !HASH.test(input.sourceRecord.sha256)) return invalid();
  return { ok: true, value: input as unknown as CareReferralPayload };
}
export function validateReferralStatusPayload(input: unknown, { nowMs }: { nowMs: number }): ValidationResult<ReferralStatusPayload> {
  if (!Number.isFinite(nowMs) || !object(input) || !exact(input, ["schemaVersion", "referralId", "status", "evidence", "observedAt", "note"]) ||
      input.schemaVersion !== "iss.referral-status.v1" || typeof input.referralId !== "string" || !TOKEN.test(input.referralId) ||
      !REFERRAL_REPORT_STATUSES.includes(input.status as ReferralStatusPayload["status"]) || !instant(input.observedAt) || Date.parse(input.observedAt) > nowMs ||
      !text(input.note, 2000, true) || !object(input.evidence) || !exact(input.evidence, ["recordId", "sha256"]) ||
      typeof input.evidence.recordId !== "string" || !TOKEN.test(input.evidence.recordId) ||
      typeof input.evidence.sha256 !== "string" || !HASH.test(input.evidence.sha256)) return invalid();
  return { ok: true, value: input as unknown as ReferralStatusPayload };
}
