/** Deliberate operator action. No web endpoint or application self-bootstrap.
 * Identity/authority evidence must be verified by the operator beforehand. */
import {createHash} from 'node:crypto';
import {openSync,fstatSync,readSync,closeSync,constants} from 'node:fs';
import {basename,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {approvedDatabaseUrl} from '../lib/database-policy';
import {CONTRIBUTION_OWNER_SETUP} from '../lib/contributions-owner-setup';
import type {Queryable} from '../lib/organizations/database';
import {executionSchemaBundle,verifyExecutionSchema} from './execution-schema';
export type OwnerAuthorityRequest={schema:'dis-contribution-owner-request-v1';sourceRevision:string;organizationId:string;subjectId:string;authorityReference:string;verifiedBy:string;verifiedAt:string;expiresAt:string|null};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
function insist(value:unknown,code:string):asserts value{if(!value)throw Error(code);}
export function ownerAuthorityRequest(raw:unknown,now=Date.now()):OwnerAuthorityRequest{
 insist(raw&&typeof raw==='object'&&!Array.isArray(raw),'OWNER_REQUEST_INVALID');const r=raw as Record<string,unknown>;
 const fields=['schema','sourceRevision','organizationId','subjectId','authorityReference','verifiedBy','verifiedAt','expiresAt'];
 insist(Object.keys(r).length===fields.length&&Object.keys(r).every(k=>fields.includes(k)),'OWNER_REQUEST_FIELDS_INVALID');
 insist(r.schema==='dis-contribution-owner-request-v1'&&typeof r.sourceRevision==='string'&&/^[a-f0-9]{40}$/.test(r.sourceRevision),'OWNER_SOURCE_REVISION_REQUIRED');
 insist(typeof r.organizationId==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(r.organizationId),'OWNER_ORGANIZATION_REQUIRED');
 for(const field of ['subjectId','verifiedBy'])insist(typeof r[field]==='string'&&/^[A-Za-z0-9:_@.-]{3,200}$/.test(r[field] as string),'OWNER_VERIFIED_IDENTITY_REQUIRED');
 insist(typeof r.authorityReference==='string'&&/^[A-Za-z0-9][A-Za-z0-9:/_.# -]{11,1999}$/.test(r.authorityReference)&&!r.authorityReference.includes('..'),'OWNER_AUTHORITY_REFERENCE_REQUIRED');
 const iso=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===(value.includes('.')?value:value.replace('Z','.000Z'));
 insist(iso(r.verifiedAt)&&Date.parse(r.verifiedAt as string)<=now,'OWNER_VERIFICATION_TIME_INVALID');
 insist(r.expiresAt===null||iso(r.expiresAt)&&Date.parse(r.expiresAt as string)>now,'OWNER_AUTHORITY_EXPIRED');
 return{schema:r.schema,sourceRevision:r.sourceRevision,organizationId:r.organizationId,subjectId:r.subjectId as string,authorityReference:r.authorityReference,verifiedBy:r.verifiedBy as string,verifiedAt:r.verifiedAt as string,expiresAt:r.expiresAt as string|null};
}
export function ownerAuthorityPlan(request:OwnerAuthorityRequest){return{schema:'dis-contribution-owner-plan-v1',requestSha256:hash(JSON.stringify(request)),sourceRevision:request.sourceRevision,organizationId:request.organizationId,subjectSha256:hash(request.subjectId),evidenceReferenceSha256:hash(request.authorityReference),executed:false,identityEvidenceAuthenticatedByThisTool:false};}
const isoValue=(value:any)=>value===null?null:new Date(value).toISOString();
function matches(row:any,r:OwnerAuthorityRequest){return row?.organization_id===r.organizationId&&row.subject_id===r.subjectId&&row.authority_reference===r.authorityReference&&row.verified_by===r.verifiedBy&&isoValue(row.verified_at)===new Date(r.verifiedAt).toISOString()&&isoValue(row.expires_at)===isoValue(r.expiresAt)&&row.revoked_at===null;}
export async function executeOwnerAuthority(db:Queryable,raw:unknown,expectedDigest:string,mode:'apply'|'verify'){
 const request=ownerAuthorityRequest(raw),plan=ownerAuthorityPlan(request);
 insist(expectedDigest===plan.requestSha256,'REVIEWED_OWNER_REQUEST_DIGEST_REQUIRED');
 insist(mode==='apply'||mode==='verify','OWNER_MODE_INVALID');
 await db.query(mode==='verify'?'BEGIN READ ONLY':'BEGIN');
 try{
  await db.query("SET LOCAL lock_timeout='5000ms';SET LOCAL statement_timeout='15000ms'");
  const principal=(await db.query("SELECT current_user AS principal,has_table_privilege(current_user,'dis_contribution_roots','INSERT') AS can_provision")).rows[0];
  insist(principal?.principal!=='dis_app_safe'&&principal?.can_provision,'OWNER_OPERATOR_AUTHORITY_REQUIRED');
  if(mode==='apply')await db.query("SELECT pg_advisory_xact_lock(hashtext('dis-contribution-root:'||$1))",[request.organizationId]);
  const member=(await db.query('SELECT active,role FROM dis_organization_members WHERE organization_id=$1 AND subject_id=$2'+(mode==='apply'?' FOR UPDATE':''),[request.organizationId,request.subjectId])).rows[0];
  insist(member?.active&&member.role!=='viewer','OWNER_ACTIVE_MEMBERSHIP_REQUIRED');
  let row=(await db.query('SELECT * FROM dis_contribution_roots WHERE organization_id=$1'+(mode==='apply'?' FOR UPDATE':''),[request.organizationId])).rows[0],applied=false;
  if(row)insist(matches(row,request),'OWNER_ROOT_CONFLICT_REQUIRES_REVIEW');
  else{
   insist(mode==='apply','OWNER_ROOT_NOT_PROVISIONED');
   const inserted=await db.query(CONTRIBUTION_OWNER_SETUP.provisionSql,[request.organizationId,request.subjectId,request.authorityReference,request.verifiedBy,request.verifiedAt,request.expiresAt]);
   insist(inserted.rows.length===1,'OWNER_ROOT_WRITE_NOT_CONFIRMED');
   row=(await db.query('SELECT * FROM dis_contribution_roots WHERE organization_id=$1',[request.organizationId])).rows[0];
   insist(matches(row,request),'OWNER_ROOT_READBACK_MISMATCH');applied=true;
  }
  await db.query('COMMIT');
  return{schema:'dis-contribution-owner-receipt-v1',requestSha256:plan.requestSha256,sourceRevision:request.sourceRevision,organizationId:request.organizationId,rootId:row.id,subjectSha256:plan.subjectSha256,applied,readbackMatched:true,identityEvidenceAuthenticatedByThisTool:false,credentialValuesReturned:false};
 }catch(error){await db.query('ROLLBACK').catch(()=>{});throw error;}
}
/** Read the exact opened private regular file, never a path reopened after validation. */
export function readOwnerAuthorityRequest(file:string){
 const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const info=fstatSync(fd);insist(info.isFile()&&info.size>0&&info.size<=8192&&(info.mode&0o077)===0,'PRIVATE_OWNER_REQUEST_FILE_REQUIRED');
  const buffer=Buffer.alloc(8193);let used=0;while(used<buffer.length){const n=readSync(fd,buffer,used,buffer.length-used,null);if(!n)break;used+=n;}
  const final=fstatSync(fd);insist(used===info.size&&used<=8192&&final.size===info.size&&final.mtimeMs===info.mtimeMs&&final.ctimeMs===info.ctimeMs,'PRIVATE_OWNER_REQUEST_FILE_CHANGED');
  return ownerAuthorityRequest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,used))));
 }finally{closeSync(fd);}
}
async function main(){
 insist(process.argv.length<=3,'OWNER_ARGUMENTS_INVALID');const mode=process.argv[2]??'plan';insist(['plan','apply','verify'].includes(mode),'OWNER_MODE_INVALID');
 const file=process.env.DIS_OWNER_AUTHORITY_REQUEST;insist(file,'OWNER_REQUEST_FILE_REQUIRED');
 const request=readOwnerAuthorityRequest(file);if(mode==='plan'){console.log(JSON.stringify(ownerAuthorityPlan(request)));return;}
 const expected=process.env.DIS_OWNER_AUTHORITY_SHA256;insist(expected===ownerAuthorityPlan(request).requestSha256,'REVIEWED_OWNER_REQUEST_DIGEST_REQUIRED');
 insist(process.env.DIS_EXECUTION_SOURCE_SHA===request.sourceRevision,'OWNER_SOURCE_BINDING_REQUIRED');
 const connectionString=approvedDatabaseUrl(process.env.DIS_MIGRATION_DATABASE_URL);const client=new Client({connectionString,connectionTimeoutMillis:8000});
 try{await client.connect();await client.query('BEGIN READ ONLY');try{await verifyExecutionSchema(client,executionSchemaBundle());await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}
  console.log(JSON.stringify(await executeOwnerAuthority(client,request,expected!,mode as 'apply'|'verify')));
 }finally{await client.end().catch(()=>{});}
}
if(process.argv[1]&&/^contribution-owner\.(?:ts|mjs)$/.test(basename(process.argv[1]))&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{const code=error?.code||error?.message;console.error(JSON.stringify({schema:'dis-contribution-owner-receipt-v1',code:/^[A-Z0-9_]{1,100}$/.test(code||'')?code:'OWNER_OPERATION_FAILED',credentialValuesReturned:false}));process.exitCode=1;});
