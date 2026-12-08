import {randomUUID} from 'node:crypto';
import type {Queryable} from './database';
import {originalForOwner} from './storage';
import {OrganizationError, uuid} from './service';
import {isRailwayObjectPath} from './object-store';
import {DOCUMENT_SCAN_MAX_BYTES} from './document-scan';

export type ContributionDocument = {uploadId: string; filename: string; bytes: number; mediaType: string; sha256: string};
export async function contributionDocumentSource(db:Queryable,org:string,document:ContributionDocument){
 const row=(await db.query('SELECT source_url,snapshot FROM dis_document_drive_sources WHERE organization_id=$1 AND upload_id=$2',[org,document.uploadId])).rows[0];
 if(!row)return null;
 if(row.snapshot.sha256!==document.sha256||row.snapshot.bytes!==document.bytes)throw new OrganizationError('Drive provenance and archived bytes do not match. The document stays on hold.',409);
 return {url:row.source_url,status:'captured' as const,snapshot:row.snapshot};
}
export async function attachContributionDocument(db: Queryable, org: string, actor: string, id: unknown): Promise<ContributionDocument> {
  const row = await originalForOwner(db, org, uuid(id), actor);
  if (row.status !== 'ARCHIVED' || !isRailwayObjectPath(row.pathname) || !/^[a-f0-9]{64}$/.test(row.sha256 || '') || Number(row.actual_bytes) < 1 || Number(row.actual_bytes) > DOCUMENT_SCAN_MAX_BYTES) throw new OrganizationError('Choose a complete private Railway original of 1 byte to 20 MiB. Larger archived files remain available to their owner.', 409);
  if (!['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/markdown','text/csv','application/json'].includes(row.media_type)) throw new OrganizationError('This file type is outside bounded document review.', 400);
  return {uploadId: row.id, filename: row.filename, bytes: Number(row.actual_bytes), mediaType: row.media_type, sha256: row.sha256};
}
export async function requestDocumentScan(db: Queryable, org: string, actor: string, document: ContributionDocument) {
  const current = await attachContributionDocument(db, org, actor, document.uploadId);
  if ((Object.keys(current) as Array<keyof ContributionDocument>).some(key => current[key] !== document[key])) throw new OrganizationError('The private original changed. Attach its current exact version again.', 409);
  const pending = (await db.query("SELECT id,state,created_at FROM dis_document_scan_requests WHERE organization_id=$1 AND upload_id=$2 AND state IN ('pending','running')", [org, document.uploadId])).rows[0];
  if (pending) return pending;
  return (await db.query('INSERT INTO dis_document_scan_requests(id,organization_id,upload_id,owner_subject,sha256,bytes) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,state,created_at', [randomUUID(),org,document.uploadId,actor,document.sha256,document.bytes])).rows[0];
}
export async function contributionDocumentStatus(db: Queryable, org: string, owner: string, document?: ContributionDocument) {
  if (!document) return null;
  const available = (await db.query('SELECT dis_document_is_current($1,$2::jsonb,$3) AS available', [org, JSON.stringify(document), owner])).rows[0]?.available === true;
  const receipt = (await db.query('SELECT id,verdict,engine,signature_version,signature_updated_at,scanned_at,expires_at,failure_code FROM dis_document_scan_receipts WHERE organization_id=$1 AND upload_id=$2 ORDER BY created_at DESC,id DESC LIMIT 1', [org,document.uploadId])).rows[0] || null;
  const request = (await db.query('SELECT id,state,created_at FROM dis_document_scan_requests WHERE organization_id=$1 AND upload_id=$2 ORDER BY created_at DESC,id DESC LIMIT 1',[org,document.uploadId])).rows[0] || null;
  return {available, receipt, request, notice: available ? 'The exact file has a current clean scanner result. This is a bounded malware check, not scientific, accessibility or document-content approval.' : 'Shared review and download are on hold until the exact original has a current clean scan. A queued request is not a completed scan.'};
}
export async function requireContributionDocument(db: Queryable, org: string, owner: string, document?: ContributionDocument) {
  if (document && !(await contributionDocumentStatus(db,org,owner,document))?.available) throw new OrganizationError('The exact document needs a current clean scanner receipt. Refresh its scan status before sharing, approving or downloading.', 409);
}
