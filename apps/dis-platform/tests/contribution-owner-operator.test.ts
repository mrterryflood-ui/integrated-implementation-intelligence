import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,symlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {ownerAuthorityRequest,ownerAuthorityPlan,executeOwnerAuthority,readOwnerAuthorityRequest} from '../scripts/contribution-owner';
import type {Queryable} from '../lib/organizations/database';
const org='11111111-1111-4111-8111-111111111111';
const request=()=>ownerAuthorityRequest({schema:'dis-contribution-owner-request-v1',sourceRevision:'a'.repeat(40),organizationId:org,subjectId:'synthetic-owner',authorityReference:'private-evidence/verified-owner-record',verifiedBy:'synthetic-verifier',verifiedAt:new Date(Date.now()-60000).toISOString(),expiresAt:null});
test('owner planning is nonmutating, exact-bound, bounded and excludes the raw subject and evidence reference',()=>{
 const r=request(),plan=ownerAuthorityPlan(r);assert.equal(plan.executed,false);assert.equal(plan.identityEvidenceAuthenticatedByThisTool,false);assert.equal(plan.requestSha256.length,64);assert.doesNotMatch(JSON.stringify(plan),/synthetic-owner|private-evidence/);
 for(const value of [{...r,extra:true},{...r,verifiedAt:'2099-01-01T00:00:00Z'},{...r,verifiedAt:'2026-02-30T00:00:00Z'},{...r,expiresAt:'2027-02-30T00:00:00Z'},{...r,expiresAt:'2020-01-01T00:00:00Z'},{...r,sourceRevision:'main'},{...r,authorityReference:'https://example.test/?secret=bad'}])assert.throws(()=>ownerAuthorityRequest(value));
});
test('operator provisions exactly one verified request, reads back, remains idempotent and refuses replacement or app self-grant',async()=>{
 const db=new PGlite();await db.waitReady;const q:Queryable={query:async(sql,p)=>p?db.query(sql,p):(await db.exec(sql)).at(-1)||{rows:[]}};
 try{await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/011_governed_contributions.sql','utf8'));
  await db.query("INSERT INTO dis_organizations(id,name,created_by) VALUES($1,'Synthetic organization','synthetic-owner')",[org]);
  await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role,active) VALUES($1,'synthetic-owner','Synthetic owner','admin',true)",[org]);
  const r=request(),digest=ownerAuthorityPlan(r).requestSha256;
  await assert.rejects(executeOwnerAuthority(q,r,'b'.repeat(64),'apply'),/REVIEWED_OWNER_REQUEST_DIGEST_REQUIRED/);
  await assert.rejects(executeOwnerAuthority(q,r,digest,'verify'),/OWNER_ROOT_NOT_PROVISIONED/);
  await db.exec('SET ROLE dis_app_safe');await assert.rejects(executeOwnerAuthority(q,r,digest,'apply'),/OWNER_OPERATOR_AUTHORITY_REQUIRED/);await db.exec('RESET ROLE');
  const first=await executeOwnerAuthority(q,r,digest,'apply');assert.equal(first.applied,true);assert.equal(first.readbackMatched,true);
  assert.equal((await executeOwnerAuthority(q,r,digest,'apply')).applied,false);assert.equal((await executeOwnerAuthority(q,r,digest,'verify')).rootId,first.rootId);
  const altered={...r,authorityReference:'private-evidence/another-record'};await assert.rejects(executeOwnerAuthority(q,altered,ownerAuthorityPlan(altered).requestSha256,'apply'),/OWNER_ROOT_CONFLICT_REQUIRES_REVIEW/);
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_contribution_roots')).rows[0].n,1);
  await db.query("UPDATE dis_organization_members SET active=false WHERE organization_id=$1",[org]);await assert.rejects(executeOwnerAuthority(q,r,digest,'verify'),/OWNER_ACTIVE_MEMBERSHIP_REQUIRED/);
 }finally{await db.close();}
});

test('the operator request reader requires a bounded private regular file and rejects symlinks',()=>{
 const dir=mkdtempSync(join(tmpdir(),'panorama-owner-request-'));
 try{
  const file=join(dir,'request.json'),publicFile=join(dir,'public.json'),link=join(dir,'alias.json');
  const expected=request();
  writeFileSync(file,JSON.stringify(expected),{mode:0o600});assert.deepEqual(readOwnerAuthorityRequest(file),expected);
  writeFileSync(publicFile,JSON.stringify(expected),{mode:0o644});assert.throws(()=>readOwnerAuthorityRequest(publicFile),/PRIVATE_OWNER_REQUEST_FILE_REQUIRED/);
  symlinkSync(file,link);assert.throws(()=>readOwnerAuthorityRequest(link));
  writeFileSync(file,'x'.repeat(8193));assert.throws(()=>readOwnerAuthorityRequest(file),/PRIVATE_OWNER_REQUEST_FILE_REQUIRED/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
