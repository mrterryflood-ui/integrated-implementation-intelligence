import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization} from '../lib/organizations/service';
import {actOnIntegrationAcceptance,integrationAcceptanceWorkspace,integrationBinding,integrationStatus} from '../lib/integrations/acceptance';
import {INTEGRATION_CHECKS,type IntegrationProvider} from '../lib/integrations/acceptance-contract';
import type {MarketplaceInput,MarketplaceResult} from '../lib/coverage/marketplace-contract';
import type {DriveSnapshot} from '../lib/integrations/google-drive';

const env={RAILWAY_ENVIRONMENT_ID:'synthetic-environment',RAILWAY_DEPLOYMENT_ID:'synthetic-deployment',RAILWAY_GIT_COMMIT_SHA:'a'.repeat(40),CMS_MARKETPLACE_API_KEY:'synthetic-cms-key-never-live',DIS_PUBLIC_ORIGIN:'https://synthetic.example.org',DIS_GOOGLE_DRIVE_ORGANIZATION_ID:'',DIS_GOOGLE_DRIVE_FOLDER_ID:'synthetic_folder_001',DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL:'synthetic@fixture.gserviceaccount.com',DIS_GOOGLE_DRIVE_PRIVATE_KEY:'synthetic-key-never-live'};
const cmsFixture={state:'TX',year:2027,zipcode:'78701'};
const capture:DriveSnapshot={fileId:'synthetic_file_001',name:'Do not retain this private fixture name',mimeType:'text/plain',version:'9',modifiedTime:'2026-12-01T00:00:00Z',capturedAt:new Date().toISOString(),sha256:'c'.repeat(64),bytes:24,representation:'original_bytes',representationMime:'text/plain',coverage:'Synthetic test representation',text:'DO NOT RETAIN BODY HERE'};
const checks=(p:IntegrationProvider)=>INTEGRATION_CHECKS[p].map(([id])=>({id,result:'passed',executedAt:new Date(Date.now()-60000).toISOString()}));
function acceptance(observationId:string,p:IntegrationProvider='cms_marketplace'){return {action:'accept',provider:p,requestId:randomUUID(),observationId,evidenceReference:'docs/assurance/synthetic-connection-evidence.json',evidenceSha256:'b'.repeat(64),checks:checks(p),expiresAt:new Date(Date.now()+7*86400000).toISOString(),ownerAttestation:true};}
const cmsResult=async(input:MarketplaceInput):Promise<MarketplaceResult>=>input.action==='counties'?{kind:'counties',counties:[{fips:'48453',name:'Travis',state:'TX',zipcode:'78701'}],year:2027,source:'https://synthetic.example.org',retrievedAt:new Date().toISOString()}:{kind:'plans',plans:[{id:'12345TX0010001',name:'Synthetic plan',issuer:'Synthetic issuer',state:'TX',year:2027,metal:null,type:null,monthlyPremium:null,monthlyWithEstimatedCredit:null,deductibles:[],outOfPocketLimits:[],links:{benefits:null,brochure:null,network:null,formulary:null},isIneligible:null}],total:1,offset:0,nextOffset:null,year:2027,county:{fips:'48453',name:'Travis',state:'TX',zipcode:'78701'},effectiveDate:'2027-01-01',financialHelpRequested:false,eligibilityEstimates:null,eligibilityNotice:null,source:'https://synthetic.example.org',retrievedAt:new Date().toISOString(),displayLimit:30};

test('acceptance bindings never expose secrets and require exact deployed identity',()=>{
 const org=randomUUID(),bound=integrationBinding('cms_marketplace',org,env);
 assert.equal(bound.configured,true);assert.equal(bound.binding?.sourceRevision,env.RAILWAY_GIT_COMMIT_SHA);
 assert.ok(!JSON.stringify(bound).includes(env.CMS_MARKETPLACE_API_KEY));
 assert.notEqual(integrationBinding('cms_marketplace',org,{...env,CMS_MARKETPLACE_API_KEY:'rotated-key'}).binding?.configurationSha256,bound.binding?.configurationSha256);
 assert.equal(integrationBinding('cms_marketplace',org,{...env,RAILWAY_GIT_COMMIT_SHA:'short'}).binding,null);
 assert.equal(integrationBinding('google_drive',org,env).configured,false);
 assert.equal(integrationBinding('google_drive',org,{...env,DIS_GOOGLE_DRIVE_ORGANIZATION_ID:org}).configured,true);
});

test('integration acceptance SQL/service: actual server observations, scoped owner attestation and restart recovery',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'panorama-acceptance-'));let db=new PGlite(directory);await db.waitReady;
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');for(const name of ['003_organization_workflow.sql','011_governed_contributions.sql','013_integration_acceptance.sql'])await db.exec(readFileSync('db/'+name,'utf8'));
 t.after(async()=>{await db.close();rmSync(directory,{recursive:true,force:true});});
 async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{return db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE dis_app_safe');await tx.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(tx as Queryable);});}
 const org:any=await as('admin',q=>actOnOrganization(q,'admin',{action:'create',name:'Synthetic operating organization',displayName:'Technical administrator'}));
 const other:any=await as('outsider',q=>actOnOrganization(q,'outsider',{action:'create',name:'Synthetic isolated organization',displayName:'Other owner'}));
 for(const [subject,role] of [['owner','contributor'],['member','contributor'],['viewer','viewer']])await db.query('INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,$2,$2,$3)',[org.id,subject,role]);
 const root:any=(await db.query("INSERT INTO dis_contribution_roots(organization_id,subject_id,authority_reference,verified_by,verified_at) VALUES($1,'owner','SYNTHETIC OWNER — no real identity provisioned','fixture-operator',now()) RETURNING *",[org.id])).rows[0];
 const configured={...env,DIS_GOOGLE_DRIVE_ORGANIZATION_ID:org.id};
 let calls=0;const transmitted:MarketplaceInput[]=[];
 const options={env:configured,marketplace:async(input:MarketplaceInput)=>{calls++;transmitted.push(input);return cmsResult(input);},capture:async()=>capture};
 const act=(actor:string,input:any,extra:any={})=>as(actor,q=>actOnIntegrationAcceptance(q,actor,{organizationId:org.id,...input},{...options,...extra}));
 const workspace=(actor='owner',extra:any={})=>as(actor,q=>integrationAcceptanceWorkspace(q,actor,org.id,{...options,...extra}));
 const probe=(p:IntegrationProvider='cms_marketplace',extra:any={})=>({action:'probe',provider:p,requestId:randomUUID(),sanitizedFixture:true,fixture:p==='cms_marketplace'?cmsFixture:{sourceUrl:'https://drive.google.com/file/d/synthetic_file_001/view'},...extra});
 await t.test('technical administrator, ordinary member, viewer and other tenant cannot check or attest',async()=>{
  for(const actor of ['admin','member','viewer','outsider'])await assert.rejects(act(actor,probe()),/verified owner|Read-only|not available/);
  assert.equal((await workspace('admin')).canRecord,false);assert.deepEqual((await workspace('member')).statuses,[]);
  assert.equal((await as('admin',q=>q.query('SELECT * FROM dis_integration_observations'))).rows.length,0);
  await assert.rejects(as('outsider',q=>integrationAcceptanceWorkspace(q,'outsider',org.id,options)),/not available/);
  assert.equal(calls,0);
 });
 await t.test('configuration alone has no observed or accepted status; strict scope and consent reject before transport',async()=>{
  const initial=await workspace();assert.equal(initial.statuses[0].state,'NOT_OBSERVED');assert.equal(initial.statuses[0].liveVerified,false);
  await assert.rejects(act('owner',probe('cms_marketplace',{sanitizedFixture:false})),/synthetic fixture/);
  await assert.rejects(act('owner',{...probe(),environmentId:'forged'}),/supported connection fields/);
  await assert.rejects(act('owner',probe('cms_marketplace',{fixture:{...cmsFixture,age:68}})),/supported connection fields/);
  await assert.rejects(act('owner',probe(),{env:{...configured,CMS_MARKETPLACE_API_KEY:''}}),/Configure/);
  await assert.rejects(act('owner',probe(),{env:{...configured,RAILWAY_GIT_COMMIT_SHA:''}}),/exact environment/);
  assert.equal(calls,0);
 });
 const firstInput=probe();let first:any=await act('owner',firstInput);
 await t.test('synthetic positive exchange retains counts and binding, not plan content, family fields or keys',async()=>{
  assert.equal(calls,2);assert.equal(first.observation.state,'observed_success');
  assert.deepEqual(first.observation.result,{kind:'server_exchange',data:'synthetic_fixture',code:'SUCCESS',countyCount:1,planCount:1,year:2027});
  const wire=JSON.stringify(first);for(const forbidden of ['Synthetic plan','78701','age',configured.CMS_MARKETPLACE_API_KEY])assert.ok(!wire.includes(forbidden));
  assert.deepEqual((transmitted[1] as any).people,[{age:40,usesTobacco:false}]);assert.equal((transmitted[1] as any).financialHelp,null);
  const current=(await workspace()).statuses[0];assert.equal(current.state,'REVIEW_REQUIRED');assert.equal(current.liveVerified,false);
 });
 await t.test('same probe retry is idempotent; changed input under reused request cannot call provider again',async()=>{
  const retry:any=await act('owner',firstInput);assert.equal(retry.observation.id,first.observation.id);assert.equal(retry.alreadyRecorded,true);assert.equal(calls,2);
  await assert.rejects(act('owner',{...firstInput,fixture:{...cmsFixture,zipcode:'78702'}}),/different inputs/);assert.equal(calls,2);
 });
 await t.test('missing, duplicated, skipped, failed, future and stale cases cannot become acceptance',async()=>{
  const base=acceptance(first.observation.id);
  for(const input of [{...base,ownerAttestation:false},{...base,checks:base.checks.slice(1)},{...base,checks:[...base.checks.slice(1),base.checks[1]]},{...base,checks:base.checks.map((c,i)=>i?c:{...c,result:'not_run'})},{...base,checks:base.checks.map((c,i)=>i?c:{...c,result:'failed'})},{...base,checks:base.checks.map(c=>({...c,executedAt:new Date(Date.now()+60000).toISOString()}))},{...base,checks:base.checks.map(c=>({...c,executedAt:new Date(Date.now()-2*86400000).toISOString()}))}])await assert.rejects(act('owner',input),/confirm|required case|recent passed/);
  assert.equal((await workspace()).statuses[0].liveVerified,false);
 });
 await t.test('credential-bearing links, extra fields, long expiry and unrelated observation are rejected',async()=>{
  const base=acceptance(first.observation.id);
  for(const input of [{...base,evidenceReference:'https://example.org?key=secret'},{...base,evidenceReference:'docs/assurance/../../secret'},{...base,evidenceSha256:'invalid'},{...base,expiresAt:new Date(Date.now()+31*86400000).toISOString()},{...base,sourceRevision:'forged'},{...base,observationId:randomUUID()}])await assert.rejects(act('owner',input));
 });
 const acceptedInput=acceptance(first.observation.id);let accepted:any=await act('owner',acceptedInput);
 await t.test('completed acceptance distinguishes observed exchange from owner evidence; exact retry persists once',async()=>{
  const current=(await workspace()).statuses[0];assert.equal(current.state,'RECORDED_ACCEPTANCE');assert.equal(current.liveVerified,true);assert.equal(current.review?.evidence_kind,'owner_attestation');assert.match(current.notice,/owner attestation, not independent certification/);
  const retry:any=await act('owner',acceptedInput);assert.equal(retry.review.id,accepted.review.id);assert.equal(retry.alreadyRecorded,true);
  await assert.rejects(act('owner',{...acceptedInput,evidenceSha256:'d'.repeat(64)}),/different evidence/);
 });
 await t.test('SQL denies cross-tenant read, direct forgery, changing/deleting evidence and root selfgrant',async()=>{
  assert.equal((await as('outsider',q=>q.query('SELECT * FROM dis_integration_acceptances WHERE organization_id=$1',[org.id]))).rows.length,0);
  await assert.rejects(as('owner',q=>q.query('UPDATE dis_integration_observations SET state=$1 WHERE id=$2',['observed_failure',first.observation.id])));
  await assert.rejects(as('owner',q=>q.query('DELETE FROM dis_integration_acceptances WHERE id=$1',[accepted.review.id])));
  await assert.rejects(as('admin',q=>q.query('INSERT INTO dis_integration_acceptances(id,organization_id,observation_id,provider,reviewer_subject,root_id,evidence_reference,evidence_sha256,checks,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)',[randomUUID(),org.id,first.observation.id,'cms_marketplace','admin',root.id,acceptedInput.evidenceReference,acceptedInput.evidenceSha256,JSON.stringify(acceptedInput.checks),acceptedInput.expiresAt])));
  await assert.rejects(as('owner',q=>q.query("INSERT INTO dis_integration_acceptances SELECT $1,organization_id,observation_id,provider,reviewer_subject,root_id,evidence_kind,evidence_reference,evidence_sha256,'[]'::jsonb,now(),expires_at FROM dis_integration_acceptances WHERE id=$2",[randomUUID(),accepted.review.id])));
  await assert.rejects(as('owner',q=>q.query("UPDATE dis_contribution_roots SET expires_at=now()+interval '1 year' WHERE id=$1",[root.id])));
 });
 await t.test('environment, deployment, source, key and origin changes invalidate current acceptance',async()=>{
  for(const delta of [{RAILWAY_ENVIRONMENT_ID:'other-environment'},{RAILWAY_DEPLOYMENT_ID:'other-deployment'},{RAILWAY_GIT_COMMIT_SHA:'f'.repeat(40)},{CMS_MARKETPLACE_API_KEY:'rotated-key'},{DIS_PUBLIC_ORIGIN:'https://changed.example.org'}]){
   const status=(await workspace('owner',{env:{...configured,...delta}})).statuses[0];assert.equal(status.state,'STALE');assert.equal(status.liveVerified,false);
  }
  assert.equal((await workspace('owner',{now:()=>new Date(Date.now()+8*86400000)})).statuses[0].state,'STALE');
 });
 await t.test('process/database restart preserves immutable exact evidence and accepted state',async()=>{
  await db.close();db=new PGlite(directory);await db.waitReady;
  const current=(await workspace()).statuses[0];assert.equal(current.liveVerified,true);assert.equal(current.observation?.id,first.observation.id);assert.equal(current.review?.id,accepted.review.id);
 });
 await t.test('owner can withdraw acceptance even if credentials are removed; history survives and retry is stable',async()=>{
  const hold={action:'revoke',provider:'cms_marketplace',requestId:randomUUID(),acceptanceId:accepted.review.id,reason:'operator_hold'};
  const result:any=await as('owner',async q=>{
   const begun=(await q.query('SELECT now() AS at')).rows[0].at;await new Promise(resolve=>setTimeout(resolve,10));
   const result=await actOnIntegrationAcceptance(q,'owner',{organizationId:org.id,...hold},{...options,env:{...configured,CMS_MARKETPLACE_API_KEY:''}});
   const revoked=(await q.query('SELECT revoked_at FROM dis_integration_revocations WHERE acceptance_id=$1',[accepted.review.id])).rows[0].revoked_at;
   assert.ok(new Date(revoked).getTime()>new Date(begun).getTime(),'withdrawal uses actual mutation time, not an earlier transaction start');return result;
  });const retry:any=await act('owner',hold);assert.equal(result.id,retry.id);
  const current=(await workspace()).statuses[0];assert.equal(current.state,'REVOKED');assert.equal(current.liveVerified,false);assert.ok(current.review?.revoked_at);
 });
 await t.test('revoked exact retry returns a hold, and a new request cannot reuse pre-withdrawal evidence',async()=>{
  await assert.rejects(act('owner',acceptedInput),/acceptance was revoked/);
  await assert.rejects(act('owner',{...acceptedInput,requestId:randomUUID()}),/fresh controlled exchange after/);
  await assert.rejects(as('owner',q=>q.query('INSERT INTO dis_integration_acceptances(id,organization_id,observation_id,provider,reviewer_subject,root_id,evidence_reference,evidence_sha256,checks,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)',[randomUUID(),org.id,first.observation.id,'cms_marketplace','owner',root.id,acceptedInput.evidenceReference,acceptedInput.evidenceSha256,JSON.stringify(acceptedInput.checks),acceptedInput.expiresAt])),/fresh controlled exchange after/);
  const current=(await workspace()).statuses[0];assert.equal(current.state,'REVOKED');assert.equal(current.liveVerified,false);assert.ok(current.review?.revoked_at);
 });
 await t.test('a fresh controlled success after withdrawal permits a separately recorded current acceptance',async()=>{
  const fresh:any=await act('owner',probe());assert.notEqual(fresh.observation.id,first.observation.id);
  const renewed:any=await act('owner',acceptance(fresh.observation.id));assert.notEqual(renewed.review.id,accepted.review.id);
  const current=(await workspace()).statuses[0];assert.equal(current.state,'RECORDED_ACCEPTANCE');assert.equal(current.liveVerified,true);assert.equal(current.review?.id,renewed.review.id);
  const retained=(await as('owner',q=>q.query('SELECT revoked_at FROM dis_integration_revocations WHERE acceptance_id=$1',[accepted.review.id]))).rows[0];assert.ok(retained.revoked_at);
 });
 await t.test('a new failed actual transport attempt invalidates old acceptance and cannot be reviewed as success',async()=>{
  const failed:any=await act('owner',probe(),{marketplace:async()=>{throw {code:'KEY_REJECTED',message:'private error and key should never be retained'};}});
  assert.equal(failed.observation.state,'observed_failure');assert.equal(failed.observation.result.code,'KEY_REJECTED');assert.ok(!JSON.stringify(failed).includes('private error'));
  const current=(await workspace()).statuses[0];assert.equal(current.state,'EXCHANGE_FAILED');assert.equal(current.liveVerified,false);
  await assert.rejects(act('owner',acceptance(failed.observation.id)),/latest successful/);
  await assert.rejects(act('owner',acceptance(first.observation.id)),/latest successful/);
 });
 let drive:any;
 await t.test('Drive records only complete representation metrics and fingerprint; source contents/name/link are absent',async()=>{
  drive=await act('owner',probe('google_drive'));assert.equal(drive.observation.state,'observed_success');assert.equal(drive.observation.result.contentSha256,capture.sha256);
  const body=JSON.stringify(drive);for(const forbidden of [capture.text!,capture.name,capture.fileId,configured.DIS_GOOGLE_DRIVE_PRIVATE_KEY,configured.DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL])assert.ok(!body.includes(forbidden));
  const result:any=await act('owner',acceptance(drive.observation.id,'google_drive'));assert.equal(result.review.provider,'google_drive');assert.equal((await workspace()).statuses[1].liveVerified,true);
  const status=(await workspace('owner',{env:{...configured,DIS_GOOGLE_DRIVE_FOLDER_ID:'different_folder_001'}})).statuses[1];assert.equal(status.state,'STALE');assert.equal(status.liveVerified,false);
 });
 await t.test('root expiry/revocation or membership revocation removes read/write authority immediately',async()=>{
  await db.query("UPDATE dis_contribution_roots SET expires_at=now()-interval '1 second' WHERE id=$1",[root.id]);assert.equal((await workspace()).canRecord,false);await assert.rejects(act('owner',probe()),/verified owner/);
  await db.query('UPDATE dis_contribution_roots SET expires_at=NULL,revoked_at=now() WHERE id=$1',[root.id]);assert.equal((await workspace()).canRecord,false);
  assert.equal((await as('owner',q=>q.query('SELECT * FROM dis_integration_observations WHERE organization_id=$1',[org.id]))).rows.length,0);
  await db.query('UPDATE dis_contribution_roots SET revoked_at=NULL WHERE id=$1',[root.id]);await db.query("UPDATE dis_organization_members SET active=false WHERE organization_id=$1 AND subject_id='owner'",[org.id]);await assert.rejects(workspace(),/not available/);
 });
 // Only synthetic PGlite rows and injected providers were used. No external exchange occurred.
});
