import {createHash,randomUUID} from 'node:crypto';
import type {Queryable} from './database';
import {railwayObjectStore} from './object-store';
import {boundedOriginalBytes} from './storage';
import {scanDocumentBytes,DocumentScanError,type DocumentScanResult} from './document-scan';

/** Run only through a separately provisioned dis_document_scanner login.
 * A browser/app request can queue a file, but cannot supply or record a verdict. */
export async function processDocumentScan(db: Queryable, options: {store?: Pick<typeof railwayObjectStore,'get'>; scan?: typeof scanDocumentBytes} = {}) {
  const store = options.store || railwayObjectStore, scan = options.scan || scanDocumentBytes;
  await db.query('BEGIN');
  let request: any;
  try {
    const role = (await db.query("SELECT pg_has_role(current_user,'dis_document_scanner','MEMBER') AS scanner,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")).rows[0];
    if (!role?.scanner || role.rolsuper || role.rolbypassrls) throw new DocumentScanError('SCANNER_ROLE_REQUIRED','Use the separately scoped scanner login, not the application or migration owner.');
    await db.query("UPDATE dis_document_scan_requests SET state='failed',finished_at=now() WHERE state='running' AND claimed_at<now()-interval '5 minutes'");
    request = (await db.query("SELECT * FROM dis_document_scan_requests WHERE state='pending' ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1")).rows[0];
    if (!request) {await db.query('COMMIT');return {state:'idle' as const};}
    await db.query("UPDATE dis_document_scan_requests SET state='running',claimed_at=clock_timestamp() WHERE id=$1",[request.id]);
    await db.query('COMMIT');
  } catch(error) {await db.query('ROLLBACK');throw error;}
  let result: DocumentScanResult | null = null, failureCode = '';
  try {
    const row = (await db.query('SELECT id,organization_id,owner_subject,pathname,media_type,actual_bytes,sha256,status FROM dis_organization_uploads WHERE id=$1 AND organization_id=$2',[request.upload_id,request.organization_id])).rows[0];
    if (!row || row.status!=='ARCHIVED' || row.sha256!==request.sha256 || Number(row.actual_bytes)!==Number(request.bytes) || row.owner_subject!==request.owner_subject) throw new DocumentScanError('DOCUMENT_CHANGED','The requested exact original is no longer available.');
    const original = await store.get(row.pathname,{size:Number(row.actual_bytes),contentType:row.media_type,sha256:row.sha256});
    const verified = await boundedOriginalBytes(original.stream,Number(row.actual_bytes));
    if (verified.sha256 !== request.sha256) throw new DocumentScanError('DOCUMENT_CHANGED','The stored source fingerprint changed.');
    result = await scan(verified.bytes);
    if(result.sha256!==request.sha256||result.bytes!==Number(request.bytes))throw new DocumentScanError('SCAN_BINDING_INVALID','The scanner result does not match the requested complete bytes.');
  } catch(error) {failureCode = error instanceof DocumentScanError ? error.code : 'SCAN_UNAVAILABLE';result=null;}
  const at = new Date().toISOString();
  await db.query('BEGIN');
  try {
    const bound = (await db.query('SELECT u.id FROM dis_organization_uploads u JOIN dis_document_scan_requests r ON r.upload_id=u.id AND r.organization_id=u.organization_id WHERE r.id=$1 AND r.state=$2 AND u.status=$3 AND u.sha256=r.sha256 AND u.actual_bytes=r.bytes FOR UPDATE OF r',[request.id,'running','ARCHIVED'])).rows[0];
    if (!bound) {await db.query("UPDATE dis_document_scan_requests SET state='failed',finished_at=now() WHERE id=$1",[request.id]);await db.query('COMMIT');return {state:'failed' as const,requestId:request.id,code:'DOCUMENT_CHANGED'};}
    const id=randomUUID();
    await db.query('INSERT INTO dis_document_scan_receipts(id,request_id,organization_id,upload_id,owner_subject,sha256,bytes,verdict,engine,signature_version,signature_updated_at,scanned_at,expires_at,response_sha256,failure_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',[
      id,request.id,request.organization_id,request.upload_id,request.owner_subject,request.sha256,Number(request.bytes),result?.verdict||'UNAVAILABLE',result?.engine||'Unavailable',result?.signatureVersion||'',result?.signatureUpdatedAt||null,result?.scannedAt||at,result?.expiresAt||at,result?.responseSha256||createHash('sha256').update(failureCode).digest('hex'),failureCode]);
    await db.query("UPDATE dis_document_scan_requests SET state=$1,finished_at=now() WHERE id=$2",[result?'completed':'failed',request.id]);
    await db.query('COMMIT');
    return {state:result?'completed' as const:'failed' as const,requestId:request.id,receiptId:id,verdict:result?.verdict||'UNAVAILABLE',code:failureCode||undefined};
  } catch(error) {await db.query('ROLLBACK');throw error;}
}
