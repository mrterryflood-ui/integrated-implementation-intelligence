import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import "./portable-release.test.mjs";
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { evaluate, writeReceipt, digest, canonical, safePath, validateEvidence, scanRoots } from './gate.mjs';
import { setupFixture, put, evidenceFixture } from './fixture.mjs';
// Keep the additive static-delivery contracts in every existing gate-test entrypoint.
import './static-delivery.test.mjs';
import './validation-inputs.test.mjs';
import './mirror-integrity.test.mjs';
import './ucd-implementation.test.mjs';
import './local-research.test.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const schema=JSON.parse(fs.readFileSync(path.join(here,'../../schemas/iss-manifest.schema.json'),'utf8'));
function fixture(t) {const root=fs.mkdtempSync(path.join(os.tmpdir(),'iss-ebeas-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return {root,m:setupFixture(root,schema)};}
const check=(r,id)=>r.checks.find(c=>c.id===id);
test('valid multi-root build passes configuration and never grants release/store acceptance',async t=>{
  const {root}=fixture(t);const r=await evaluate({root,stage:'build',env:{}});
  assert.equal(r.status,'PASS');assert.equal(r.releaseReadiness,'NOT_EVALUATED');assert.equal(r.signature,'UNSIGNED_LOCAL_RECEIPT');assert.equal(r.storeApproval,'NOT_ESTABLISHED');
  assert.equal(check(r,'G4-TRACEABILITY').detail.e2eExecutedByThisCheck,false);
  const {sha256Attestation,...payload}=r;assert.equal(sha256Attestation,digest(canonical(payload)));
});
for(const [name,mutate,gate] of [
  ['negative performance budget',m=>m.experienceTrack.performanceBudgets.firstContentfulPaintMs=-1,'G1-MANIFEST'],
  ['zero first value',m=>m.experienceTrack.ucdNarrative.timeToFirstValueSeconds=0,'G1-MANIFEST'],
  ['duplicate targets',m=>m.platform.runtimeTargets.push('WEB_PWA'),'G1-MANIFEST'],
  ['unknown declaration property',m=>m.certified=true,'G1-MANIFEST'],
  ['traversal output',m=>m.traceability.attestationOutputPath='../overwrite.ts','G1-MANIFEST'],
  ['non-HTTPS policy',m=>m.assuranceTrack.storeCompliance.privacyPolicyUrl='javascript:alert(1)','G1-MANIFEST'],
  ['missing source root',m=>m.platform.sourceRoots=['src'],'G3-SOURCE-SCOPE'],
  ['missing E2E path',m=>m.traceability.e2eSuitePath='does-not-exist','G4-TRACEABILITY'],
  ['wrong owner',m=>m.platform.repoOwner='someone-else','G1-MANIFEST'],
  ['active/planned collision',m=>m.platform.plannedRuntimeTargets.push('WEB_PWA'),'G1-MANIFEST'],
  ['defense enum alone cannot pass risk profile',m=>m.platform.tier='TIER_3_DEFENSE_DDIL','G2-RISK-PROFILE'],
  ['iOS missing privacy artifact',m=>{m.platform.runtimeTargets.push('IOS_APP_STORE');m.platform.plannedRuntimeTargets=['ANDROID_PLAY_STORE'];},'G5-RUNTIME-ARTIFACTS'],
]) test(name,async t=>{const {root,m}=fixture(t);mutate(m);put(root,'iss-manifest.json',m);const r=await evaluate({root,stage:'build',env:{}});assert.equal(check(r,gate).status,'FAILED');assert.equal(r.status,'FAIL');});
for(const name of ['iss-manifest.json','schemas/iss-manifest.schema.json']) {
  test(`missing ${name} emits safe failure receipt`,async t=>{const {root}=fixture(t);fs.unlinkSync(path.join(root,name));const r=await evaluate({root,stage:'build',env:{}});writeReceipt(root,r);assert.equal(read(root,'audit/attestation.json').status,'FAIL');});
  test(`malformed ${name} emits safe failure receipt`,async t=>{const {root}=fixture(t);put(root,name,'{broken');const r=await evaluate({root,stage:'build',env:{}});writeReceipt(root,r);assert.equal(read(root,'audit/attestation.json').status,'FAIL');});
}
function read(root,p){return JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));}
test('empty source root fails',async t=>{const {root}=fixture(t);fs.unlinkSync(path.join(root,'client/src/main.ts'));assert.equal(check(await evaluate({root,stage:'build',env:{}}),'G3-SOURCE-SCOPE').status,'FAILED');});
test('source symlink cannot escape scan',async t=>{const {root}=fixture(t);fs.symlinkSync('/etc/passwd',path.join(root,'client/src/linked.ts'));assert.equal(check(await evaluate({root,stage:'build',env:{}}),'G3-SOURCE-SCOPE').status,'FAILED');});
test('receipt directory symlink cannot overwrite outside root',async t=>{const {root}=fixture(t);const outside=fs.mkdtempSync(path.join(os.tmpdir(),'iss-outside-'));t.after(()=>fs.rmSync(outside,{recursive:true,force:true}));fs.symlinkSync(outside,path.join(root,'audit'));assert.throws(()=>writeReceipt(root,{}),/SYMLINK_PATH/);assert.deepEqual(fs.readdirSync(outside),[]);});
test('hardlinked source/output are rejected',t=>{const {root}=fixture(t);fs.linkSync(path.join(root,'client/src/main.ts'),path.join(root,'hardlink.ts'));assert.throws(()=>safePath(root,'hardlink.ts'),/HARDLINK_FILE/);});
test('literal bracket route filenames are scanned and every changed route remains source-bound',async t=>{
  const {root,m}=fixture(t);
  const routes=['client/src/pages/cohorts/[cohortId]/page.tsx','client/src/pages/trade/[gameId]/page.tsx',
    'client/src/pages/goals/[goalId]/page.tsx','client/src/pages/social/[userId]/page.tsx'];
  for(const route of routes) put(root,route,'// Synthetic route source only; no runtime code or records.\n');
  const result=await evaluate({root,stage:'build',env:{}});
  assert.equal(result.status,'PASS');assert.equal(result.releaseReadiness,'NOT_EVALUATED');
  let prior=check(result,'G3-SOURCE-SCOPE').detail.sourceDigest;
  for(const route of routes) {
    assert.equal(safePath(root,route,{file:true}),path.join(root,route));
    fs.appendFileSync(path.join(root,route),'// Changed route source.\n');
    const next=scanRoots(root,m.platform.sourceRoots).sourceDigest;
    assert.notEqual(next,prior);prior=next;
  }
  assert.throws(()=>safePath(root,'client/src/pages/cohorts/[missing]/page.tsx',{file:true}),/MISSING_PATH/,
    'Literal brackets must not expand into a matching glob');
});
test('bracket path support preserves traversal, shell-character, symbolic-link and hard-link rejection',t=>{
  const {root}=fixture(t);
  for(const unsafe of ['client/src/[id]/../../outside.ts','client/src/[id]/./page.ts','client/src/[id]//page.ts',
    '/tmp/[id]/page.ts','client/src/[id]/page*.ts','client/src/[id]/page?.ts','client/src/[id]/$(command).ts',
    'client/src/[id]/page;command.ts','client/src/[id]/page\\\\other.ts','client/src/[id]/page\u0000.ts'])
    assert.throws(()=>safePath(root,unsafe,{exists:false}),/UNSAFE_PATH/);
  fs.symlinkSync(path.join(root,'client/src/main.ts'),path.join(root,'client/src/[linked].ts'));
  assert.throws(()=>safePath(root,'client/src/[linked].ts'),/SYMLINK_PATH/);
  fs.linkSync(path.join(root,'client/src/main.ts'),path.join(root,'client/src/[hardlinked].ts'));
  assert.throws(()=>safePath(root,'client/src/[hardlinked].ts'),/HARDLINK_FILE/);
});
test('potential secret is redacted and review required, not proof of no secrets',async t=>{const {root}=fixture(t);const fake='sk-'+('X'.repeat(40));put(root,'client/src/main.ts',`const synthetic = '${fake}';`);const r=await evaluate({root,stage:'build',env:{}});assert.equal(check(r,'G3-SOURCE-SCOPE').detail.heuristicStatus,'REVIEW_REQUIRED');assert.ok(!JSON.stringify(r).includes(fake));});
test('component name does not excuse a permission call',async t=>{const {root}=fixture(t);put(root,'client/src/main.ts','// PermissionPrimerSheet\nnavigator.geolocation.getCurrentPosition(()=>{});');const r=await evaluate({root,stage:'build',env:{}});assert.ok(check(r,'G3-SOURCE-SCOPE').detail.findings.some(f=>f.code==='PERMISSION_JOURNEY_REVIEW'));});
test('source binding distinguishes original invalid UTF-8 bytes',t=>{const {root,m}=fixture(t);const p=path.join(root,'client/src/main.ts');fs.writeFileSync(p,Buffer.from([0x80]));const a=scanRoots(root,m.platform.sourceRoots).sourceDigest;fs.writeFileSync(p,Buffer.from([0x81]));assert.notEqual(scanRoots(root,m.platform.sourceRoots).sourceDigest,a);});
test('firmware and deployment-shell roots are scanned and changes are hash-bound',async t=>{
  const {root,m}=fixture(t);m.platform.sourceRoots=['firmware','scripts'];
  for(const extension of ['c','cc','cpp','cxx','h','hh','hpp']) put(root,`firmware/controller.${extension}`,'// Synthetic source-scope fixture only.\n');
  const sketch='firmware/atlas-beacon/atlas-beacon.ino';
  put(root,sketch,'void setup() {}\nvoid loop() {}\n');
  put(root,'scripts/release.sh','#!/bin/sh\n# Synthetic shell source; never executed.\n');
  put(root,'scripts/build.bash','#!/bin/bash\n# Synthetic shell source; never executed.\n');
  put(root,'firmware/not-source.bin','Synthetic binary artifact remains outside source-format matching.');
  put(root,'iss-manifest.json',m);
  const result=await evaluate({root,stage:'build',env:{}}), scope=check(result,'G3-SOURCE-SCOPE');
  assert.equal(scope.status,'PASSED');assert.equal(scope.detail.filesScanned,10);
  assert.equal(result.releaseReadiness,'NOT_EVALUATED');
  fs.appendFileSync(path.join(root,sketch),'// Changed firmware source.\n');
  const changedFirmware=scanRoots(root,m.platform.sourceRoots).sourceDigest;
  assert.notEqual(changedFirmware,scope.detail.sourceDigest,'Arduino source changes must change the source receipt');
  fs.appendFileSync(path.join(root,'scripts/release.sh'),'# Changed deployment source.\n');
  assert.notEqual(scanRoots(root,m.platform.sourceRoots).sourceDigest,changedFirmware,'Deployment shell changes must change the source receipt');
});
test('firmware and shell secret-pattern findings are actionable without exposing their values',async t=>{
  const {root,m}=fixture(t);m.platform.sourceRoots=['firmware','scripts'];
  const firmwareValue='sk-'+('X'.repeat(40)), shellValue='AKIA'+('Z'.repeat(16));
  put(root,'firmware/atlas-beacon/atlas-beacon.ino',`const char* synthetic_key = "${firmwareValue}";\n`);
  put(root,'scripts/release.bash',`# Synthetic fixture, not a real credential.\nSYNTHETIC_KEY='${shellValue}'\n`);
  put(root,'iss-manifest.json',m);
  const result=await evaluate({root,stage:'build',env:{}}), scope=check(result,'G3-SOURCE-SCOPE');
  assert.equal(scope.status,'PASSED');assert.equal(scope.detail.heuristicStatus,'REVIEW_REQUIRED');
  assert.deepEqual(scope.detail.findings,[
    {code:'POTENTIAL_SECRET_REVIEW',path:'firmware/atlas-beacon/atlas-beacon.ino'},
    {code:'POTENTIAL_SECRET_REVIEW',path:'scripts/release.bash'},
  ]);
  const serialized=JSON.stringify(result);
  assert.ok(!serialized.includes(firmwareValue));assert.ok(!serialized.includes(shellValue));
});
test('extra mapped application control cannot disappear',t=>{const {root,m}=fixture(t);const now=new Date();const e=evidenceFixture(root,m,'a'.repeat(40),now);m.traceability.requirementsMapped.push('REQ-APP-SPECIFIC');assert.throws(()=>validateEvidence(root,e,m,'a'.repeat(40),now.getTime()),/CHECK_NOT_PASSED:REQ-APP-SPECIFIC/);});
test('release defaults fail closed without signed executed evidence',async t=>{const {root}=fixture(t);const r=await evaluate({root,env:{}});assert.equal(r.stage,'release');assert.equal(r.status,'FAIL');assert.equal(r.releaseReadiness,'BLOCKED');assert.equal(check(r,'G9-SIGNED-PROVENANCE').status,'FAILED');});
test('provider SHA cannot make missing evidence pass',async t=>{const {root}=fixture(t);const r=await evaluate({root,stage:'release',env:{GITHUB_SHA:'a'.repeat(40)}});assert.equal(r.revision,'a'.repeat(40));assert.equal(r.status,'FAIL');});
test('unknown stage cannot downgrade release',async t=>{const {root}=fixture(t);assert.equal((await evaluate({root,stage:'skip',env:{}})).status,'FAIL');});
test('runner repository mismatch fails',async t=>{const {root}=fixture(t);assert.equal((await evaluate({root,stage:'build',env:{GITHUB_REPOSITORY:'wrong/repository'}})).status,'FAIL');});
for(const [name,mutate,error] of [
  ['stale revision',e=>e.revision='b'.repeat(40),'EVIDENCE_REVISION_MISMATCH'],
  ['future timestamp',e=>e.createdAt='2999-01-01T00:00:00Z','STALE_OR_FUTURE_EVIDENCE'],
  ['missing checklist row',e=>delete e.checks['REQ-EBEAS-E2E'],'CHECK_NOT_PASSED'],
  ['skipped required check',e=>e.checks['REQ-EBEAS-JOURNEY'].status='SKIPPED','CHECK_NOT_PASSED'],
  ['static browser claim',e=>e.checks['REQ-EBEAS-JOURNEY'].mode='static','EXECUTED_JOURNEY_REQUIRED'],
  ['mismatched artifact hash',e=>e.checks['REQ-EBEAS-JOURNEY'].artifacts[0].sha256='0'.repeat(64),'ARTIFACT_HASH_MISMATCH'],
  ['unresolved findings',e=>e.unresolvedFindings.push('known finding'),'UNRESOLVED_FINDINGS'],
  ['slow FCP',e=>e.measurements.fcpMs=1201,'PERFORMANCE_BUDGET'],
  ['zero INP samples',e=>e.measurements.inpSampleCount=0,'MEASUREMENT_CONTEXT_REQUIRED'],
  ['high CVEs',e=>e.security.highOpen=1,'SECURITY_FINDINGS'],
  ['synthetic testers',e=>e.userAcceptance.actualHumans=false,'ACTUAL_USER_TESTS_REQUIRED'],
  ['too few testers',e=>e.userAcceptance.personas[0].attempts.pop(),'THREE_UNASSISTED_USERS'],
  ['self approval',e=>e.approval.approvedBy=e.builder,'RELEASE_AUTHORITY_REQUIRED'],
  ['invisible identity bypass',e=>e.approval.approvedBy=e.builder+'\u200b','RELEASE_AUTHORITY_REQUIRED'],
  ['static durable E2E',e=>e.checks['REQ-EBEAS-E2E'].mode='static','EXECUTED_JOURNEY_REQUIRED'],
  ['zero executed cases',e=>e.checks['REQ-EBEAS-E2E'].executedCases=0,'EXECUTED_RESULTS_REQUIRED'],
  ['synthetic human mode',e=>e.checks['REQ-EBEAS-COLD-USERS'].mode='synthetic','ACTUAL_USER_EVIDENCE_MODE'],
  ['wrong tested persona',e=>e.userAcceptance.personas[0].persona='An invented unrelated persona','PRIMARY_PERSONA_NOT_TESTED'],
  ['slow human attempts',e=>{for(const a of e.userAcceptance.personas[0].attempts) {a.firstValueSeconds=900;a.fullOutcomeSeconds=3600;}},'THREE_UNASSISTED_USERS'],
  ['false first-value summary',e=>e.measurements.firstValueSeconds=10,'FIRST_VALUE_SUMMARY_MISMATCH'],
  ['duplicate human participant',e=>e.userAcceptance.personas[0].attempts[1].participantId='fixture-0','DUPLICATE_OR_INVALID_PARTICIPANT'],
]) test(`rejects ${name}`,t=>{const {root,m}=fixture(t);const now=new Date();const e=evidenceFixture(root,m,'a'.repeat(40),now);mutate(e);assert.throws(()=>validateEvidence(root,e,m,'a'.repeat(40),now.getTime()),new RegExp(error));});
test('consistent fabricated metadata still cannot pass actual IRON or signature gate',async t=>{
  const {root,m}=fixture(t);const now=new Date();const revision='a'.repeat(40);const e=evidenceFixture(root,m,revision,now);
  assert.ok(validateEvidence(root,e,m,revision,now.getTime()).length>20);
  put(root,'iss-manifest.json',m);e.sourceDigest=scanRoots(root,m.platform.sourceRoots).sourceDigest;put(root,'audit/ebeas-evidence.json',e);
  put(root,'audit/ebeas-evidence.sigstore.jsonl',{sha256Attestation:'b'.repeat(64),signed:true});
  const r=await evaluate({root,stage:'release',env:{GITHUB_SHA:revision},now});
  assert.equal(check(r,'G8-IRON-ACCEPTANCE').status,'FAILED');assert.equal(check(r,'G9-SIGNED-PROVENANCE').status,'FAILED');assert.equal(r.status,'FAIL');
});
test('CLI unknown arguments emit receipt and nonzero exit',t=>{const {root}=fixture(t);const r=spawnSync(process.execPath,[path.join(here,'gate.mjs'),'--pretend-pass'],{cwd:root,encoding:'utf8'});assert.equal(r.status,1);assert.equal(read(root,'audit/attestation.json').status,'FAIL');});


 // Authenticated-SPA synthetic contract regression. Not product acceptance.
 const SPA_V4='1.1.0-evidence.4-authenticated-spa', SPA_REQ='REQ-EBEAS-AUTHENTICATED-SPA';
 function spaFixture(t) {
   const {root,m}=fixture(t);
   m.interpretationVersion=SPA_V4;
   m.platform.runtimeTargets=['WEB_AUTHENTICATED_SPA'];m.platform.plannedRuntimeTargets=[];
   m.platform.authenticatedSpa={kind:'ONLINE_SERVER_AUTHENTICATED',sessionModel:'SERVER_SIDE_HTTPONLY_COOKIE',privateDataOffline:false,payloadModel:'AUTHORIZED_SERVER_READABLE',entrypoints:['client/src/main.ts','server/auth.ts']};
   m.platform.sourceRoots.push('server');
   m.assuranceTrack.dataClassification=['PUBLIC','PII'];
   m.assuranceTrack.cryptography.authMechanism=['EMAIL_CODE_AND_HTTPONLY_SESSION'];
   m.assuranceTrack.cryptography.e2ePayloadEncryption=false;
   m.experienceTrack.performanceBudgets.offlineFirstReady=false;
   m.experienceTrack.ucdNarrative.emptyStateCopyAudited=false;
   for(const k of ['springPhysicsEnabled','optimisticUiEnabled','supportsDarkAndLight'])m.experienceTrack.higStandards[k]=false;
   m.assuranceTrack.auditAndSbom.immutableAuditLog=false;
   m.assuranceTrack.auditAndSbom.complianceFrameworks=[];
   m.assuranceTrack.storeCompliance.accountDeletionEndpoint='/api/me';
   m.assuranceTrack.storeCompliance.pwaManifestPath=null;
   m.traceability.requirementsMapped=m.traceability.requirementsMapped.filter(id=>id!=='REQ-EBEAS-PWA').concat(SPA_REQ);
   m.traceability.validationInputs=['tests','.github/workflows'];
   put(root,'server/auth.ts','// Synthetic auth boundary fixture, not an implementation.\n');
   put(root,'.github/workflows/iss-ebeas-release.yml','name: Synthetic fixture\non: workflow_dispatch\njobs: {}\n');
   for(const f of ['gate.mjs','fixture.mjs','package.json','package-lock.json'])put(root,'tools/iss-ebeas/'+f,fs.readFileSync(path.join(here,f),'utf8'));
   put(root,'iss-manifest.json',m);return {root,m};
 }
 test('SPA honest incomplete declaration passes configuration only and cannot pass executed evidence',async t=>{
   const {root,m}=spaFixture(t);
   const r=await evaluate({root,stage:'build',env:{}});
   assert.equal(r.status,'PASS',JSON.stringify(r.checks));assert.equal(r.releaseReadiness,'NOT_EVALUATED');
   assert.throws(()=>validateEvidence(root,{},m,'a'.repeat(40)),/SPA_IMPLEMENTATION_CONTROLS_UNRESOLVED/);
   const blocked=await evaluate({root,stage:'release',env:{GITHUB_SHA:'a'.repeat(40)}});
   assert.equal(blocked.status,'FAIL');assert.equal(blocked.releaseReadiness,'BLOCKED');
 });
 for(const [name,mutate] of [
   ['old interpretation',m=>m.interpretationVersion='1.1.0-evidence.3-validation'],
   ['mixed PWA runtime',m=>m.platform.runtimeTargets.push('WEB_PWA')],
   ['anonymous auth',m=>m.assuranceTrack.cryptography.authMechanism=[]],
   ['wrong auth mechanism',m=>m.assuranceTrack.cryptography.authMechanism=['OIDC_PKCE']],
   ['offline private cache',m=>m.platform.authenticatedSpa.privateDataOffline=true],
   ['E2EE mislabel',m=>m.assuranceTrack.cryptography.e2ePayloadEncryption=true],
   ['no encryption at rest',m=>m.assuranceTrack.cryptography.atRest='NO_APPLICATION_STORAGE'],
   ['health classification',m=>m.assuranceTrack.dataClassification.push('PHI_HIPAA')],
   ['no scope declaration',m=>delete m.platform.authenticatedSpa],
   ['no mandatory scope requirement',m=>m.traceability.requirementsMapped=m.traceability.requirementsMapped.filter(id=>id!==SPA_REQ)],
   ['no validation inventory',m=>delete m.traceability.validationInputs],
 ])test('SPA rejects '+name,async t=>{
   const {root,m}=spaFixture(t);mutate(m);put(root,'iss-manifest.json',m);
   const r=await evaluate({root,stage:'build',env:{}});assert.equal(check(r,'G1-MANIFEST').status,'FAILED',JSON.stringify(r.checks));
 });
 test('legacy profile cannot use SPA incomplete control declarations',async t=>{
   const {root,m}=fixture(t);m.experienceTrack.higStandards.supportsDarkAndLight=false;put(root,'iss-manifest.json',m);
   const r=await evaluate({root,stage:'build',env:{}});assert.equal(check(r,'G1-MANIFEST').status,'FAILED');
 });
 test('SPA cannot admit a missing authentication entrypoint',async t=>{
   const {root,m}=spaFixture(t);m.platform.authenticatedSpa.entrypoints[1]='server/not-present.ts';put(root,'iss-manifest.json',m);
   const r=await evaluate({root,stage:'build',env:{}});assert.equal(r.status,'FAIL');assert.equal(check(r,'G5-RUNTIME-ARTIFACTS').status,'FAILED');
 });
 function spaEvidence(t) {
   const {root,m}=spaFixture(t);const now=new Date(),rev='a'.repeat(40);
   m.experienceTrack.ucdNarrative.emptyStateCopyAudited=true;
   for(const k of ['springPhysicsEnabled','optimisticUiEnabled','supportsDarkAndLight'])m.experienceTrack.higStandards[k]=true;
   m.assuranceTrack.auditAndSbom.immutableAuditLog=true;m.assuranceTrack.auditAndSbom.complianceFrameworks=['NIST_800_53'];
   const e=evidenceFixture(root,m,rev,now);
   m.assuranceTrack.applicability.reviewEvidencePath='audit/spa-review.json';
   put(root,'iss-manifest.json',m);e.sourceDigest=scanRoots(root,m.platform.sourceRoots).sourceDigest;
   e.validationDigest='b'.repeat(64); // Direct evidence consistency fixture only; evaluate checks real inventory separately.
   const ref={path:'audit/synthetic-only.txt',sha256:digest(fs.readFileSync(path.join(root,'audit/synthetic-only.txt')))};
   const review={version:1,kind:'AUTHENTICATED_SPA_APPLICABILITY_REVIEW',disposition:'APPLICABLE_ONLINE_SERVER_AUTHENTICATED',
     revision:rev,repository:m.platform.repository,sourceDigest:e.sourceDigest,validationDigest:e.validationDigest,
     boundaryDigest:digest(canonical(m.platform.authenticatedSpa)),reviewedAt:now.toISOString(),reviewedBy:'fixture-independent-reviewer',
     rationale:'Synthetic scope-review fixture only, no product evidence.',unresolvedScopeFindings:[],
     sources:m.platform.authenticatedSpa.entrypoints.map(p=>({path:p,sha256:digest(fs.readFileSync(path.join(root,p)))})),
     cases:['AUTHENTICATION_DENIAL','EMAIL_CODE_EXPIRY_REPLAY_RATE_LIMIT','SESSION_COOKIE_AND_CSRF','CROSS_MEMBER_DENIAL','LOGOUT_AND_REVOCATION','ONLINE_ONLY_OFFLINE_RECOVERY','NO_PRIVATE_CLIENT_CACHE','SERVER_STORAGE_CRYPTO','DELETE_AND_RETENTION'].map(id=>({id,status:'PASSED',mode:'staging',executedCases:1,failedCases:0,skippedCases:0,artifacts:[ref]}))};
   function save(){
     put(root,m.assuranceTrack.applicability.reviewEvidencePath,review);
     const a={path:m.assuranceTrack.applicability.reviewEvidencePath,sha256:digest(fs.readFileSync(path.join(root,m.assuranceTrack.applicability.reviewEvidencePath)))};
     e.checks['REQ-EBEAS-APPLICABILITY'].artifacts=[a];e.checks[SPA_REQ].artifacts=[a,ref];e.checks[SPA_REQ].mode='staging';
   }
   save();return {root,m,e,now,rev,review,save};
 }
 test('SPA complete synthetic scope metadata is consistent but is not release proof',t=>{
   const {root,m,e,now,rev}=spaEvidence(t);assert.ok(validateEvidence(root,e,m,rev,now.getTime()).includes(SPA_REQ));
 });
 for(const [name,mutate,error] of [
   ['self-review',x=>x.review.reviewedBy=x.e.builder,/SPA_INDEPENDENT_REVIEW_REQUIRED/],
   ['different source',x=>x.review.sourceDigest='c'.repeat(64),/SPA_REVIEW_SOURCE_MISMATCH/],
   ['different inventory',x=>x.review.validationDigest='c'.repeat(64),/SPA_REVIEW_SOURCE_MISMATCH/],
   ['missing case',x=>x.review.cases.pop(),/SPA_SCOPE_CASES_REQUIRED/],
   ['skipped case',x=>x.review.cases[0].skippedCases=1,/SPA_SCOPE_CASE_NOT_PASSED/],
   ['missing entrypoint review',x=>x.review.sources.pop(),/SPA_ENTRYPOINT_NOT_REVIEWED/],
   ['open finding',x=>x.review.unresolvedScopeFindings.push('unresolved'),/SPA_SCOPE_REVIEW_INCOMPLETE/]
 ])test('SPA evidence rejects '+name,t=>{const x=spaEvidence(t);mutate(x);x.save();assert.throws(()=>validateEvidence(x.root,x.e,x.m,x.rev,x.now.getTime()),error);});



test('the same authorized owner may be UCD reviewer and release approver; no additional human identity required', t=>{
 const {root,m}=fixture(t);const now=new Date(),rev='a'.repeat(40);
 const e=evidenceFixture(root,m,rev,now);
 // Synthetic role-mapping fixture only; this is not an authenticated owner receipt.
 e.implementationScience.reviewedBy=e.approval.approvedBy;
 assert.doesNotThrow(()=>validateEvidence(root,e,m,rev,now.getTime()));
 e.approval.revision='b'.repeat(40);
 assert.throws(()=>validateEvidence(root,e,m,rev,now.getTime()),/RELEASE_AUTHORITY_REQUIRED/);
});

// Owner-approved keyless alternative for G9. A stub stands in for cosign only to
// observe the pinned arguments; it is not evidence of cryptographic verification.
const RUNNER_EXTENSION_BYTES=Buffer.concat([Buffer.from('060a2b0601040183bf30010b040f0c0d','hex'),Buffer.from('github-hosted')]);
// Synthetic self-signed public certificate; valid syntax is not trusted origin.
// The stand-in below tests policy/argument behavior, never cryptographic trust.
const RUNNER_CLAIM=Buffer.from('MIIBejCCASygAwIBAgIUelIRSnDQcfSuRvDb9FjkW8H1GeYwBQYDK2VwMCMxITAfBgNVBAMMGElTUyBzeW50aGV0aWMgRzkgZml4dHVyZTAeFw0yNjEyMDYxMzQyMjlaFw0yNjEyMDcxMzQyMjlaMCMxITAfBgNVBAMMGElTUyBzeW50aGV0aWMgRzkgZml4dHVyZTAqMAUGAytlcAMhADkZkdClRTVNP2dbdU9repulu8wAg4ngwfMzTrimDJpCo3IwcDAdBgNVHQ4EFgQUxP8t33HDk19hsqMgOBtb/us6Pl4wHwYDVR0jBBgwFoAUxP8t33HDk19hsqMgOBtb/us6Pl4wDwYDVR0TAQH/BAUwAwEB/zAdBgorBgEEAYO/MAELBA8MDWdpdGh1Yi1ob3N0ZWQwBQYDK2VwA0EANaCMntzjYDbLsx15JEvQhF0xRzb2rkgNhEwLJQ2ujXSRk4no+BtmY2gZyZFWzdDlL6Lx/5oDzlPzOw2KKdZaAA==','base64');
// Synthetic public X.509 certificate: the runner-shaped bytes are INSIDE an
// unrelated extension (OID .99), not an actual Runner Environment extension.
const DECOY_RUNNER_CERT=Buffer.from('MIIBiTCCATugAwIBAgIUYNmy/R9TnFPgX7NdButpWfXEetswBQYDK2VwMCMxITAfBgNVBAMMGElTUyBzeW50aGV0aWMgRzkgZml4dHVyZTAeFw0yNjEyMDYxMzQyMjlaFw0yNjEyMDcxMzQyMjlaMCMxITAfBgNVBAMMGElTUyBzeW50aGV0aWMgRzkgZml4dHVyZTAqMAUGAytlcAMhANZEP+AD02PQc79t1OThnZfs9pggr4xXth7yzSz86zsao4GAMH4wHQYDVR0OBBYEFAs401Jxo2PQu3wkO+ki4Ukf1uZtMB8GA1UdIwQYMBaAFAs401Jxo2PQu3wkO+ki4Ukf1uZtMA8GA1UdEwEB/wQFMAMBAf8wKwYKKwYBBAGDvzABYwQdBgorBgEEAYO/MAELBA8MDWdpdGh1Yi1ob3N0ZWQwBQYDK2VwA0EAr0ERxJM2X455ABMJRfql9wIcsVgfvkPVT5nDQJ+QePydkY5FtOWDVkMhGlVkTwFoOZ29tc+HQL5Wy0JnoRn2AA==','base64');
const keylessBundle=(certificate,tlog=[{logIndex:'1'}])=>({mediaType:'application/vnd.dev.sigstore.bundle.v0.3+json',
  verificationMaterial:{certificate:{rawBytes:certificate.toString('base64')},tlogEntries:tlog},messageSignature:{signature:'AA=='}});
async function keyless(t,{bundle,cosign,verifier='SIGSTORE_KEYLESS_COSIGN',mutateOriginals=false}) {
  const {root,m}=fixture(t);const now=new Date();const revision='a'.repeat(40);const e=evidenceFixture(root,m,revision,now);
  m.traceability.provenanceVerifier=verifier;put(root,'iss-manifest.json',m);
  e.sourceDigest=scanRoots(root,m.platform.sourceRoots).sourceDigest;put(root,'audit/ebeas-evidence.json',e);
  put(root,'audit/ebeas-evidence.sigstore.jsonl',bundle);
  const originals=[path.join(root,'audit/ebeas-evidence.json'),path.join(root,'audit/ebeas-evidence.sigstore.jsonl')];
  const expectedHashes=originals.map(file=>digest(fs.readFileSync(file)));
  const bin=fs.mkdtempSync(path.join(os.tmpdir(),'iss-ebeas-bin-'));t.after(()=>fs.rmSync(bin,{recursive:true,force:true}));
  const log=path.join(bin,'args.json');
  if(cosign==='real') fs.symlinkSync(process.env.ISS_EBEAS_TEST_COSIGN,path.join(bin,'cosign'));
  else if(cosign) fs.writeFileSync(path.join(bin,'cosign'),
    `#!${process.execPath}\nconst fs=require('fs'),crypto=require('crypto'),a=process.argv.slice(2);if(a.includes('--help')){if(${mutateOriginals})for(const file of ${JSON.stringify(originals)})fs.writeFileSync(file,'{"changed":true}');process.exit(0);}const files=[a[1],a[a.indexOf('--bundle')+1]];fs.writeFileSync(${JSON.stringify(log)},JSON.stringify({args:a,hashes:files.map(file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')),files,modes:files.map(file=>fs.statSync(file).mode&0o777)}));process.exit(${cosign==='reject'?1:0});\n`,{mode:0o755});
  const saved=process.env.PATH;const git=path.dirname(spawnSync('sh',['-c','command -v git'],{encoding:'utf8'}).stdout.trim());
  process.env.PATH=[bin,git,path.dirname(process.execPath),'/usr/bin','/bin'].filter(d=>cosign||!fs.existsSync(path.join(d,'cosign'))).join(path.delimiter);
  try{const r=await evaluate({root,stage:'release',env:{GITHUB_SHA:revision},now});
    const seen=fs.existsSync(log)?JSON.parse(fs.readFileSync(log,'utf8')):null;
    return {g7:check(r,'G7-EXECUTED-EVIDENCE'),g9:check(r,'G9-SIGNED-PROVENANCE'),status:r.status,revision,m,args:seen?.args??null,seen,expectedHashes,originals};
  }finally{process.env.PATH=saved;}
}
const reason=g9=>JSON.stringify(g9.detail);
test('keyless G9 pins issuer, repository, workflow, branch and exact revision',async t=>{
  const {g9,args,revision,m}=await keyless(t,{bundle:keylessBundle(RUNNER_CLAIM),cosign:'accept'});
  assert.equal(g9.status,'PASSED');assert.equal(g9.detail.signature,'VERIFIED_BY_COSIGN_KEYLESS');
  const value=flag=>args[args.indexOf(flag)+1];
  assert.equal(args[0],'verify-blob');assert.ok(args.includes('--new-bundle-format'));
  assert.equal(value('--certificate-oidc-issuer'),'https://token.actions.githubusercontent.com');
  assert.equal(value('--certificate-github-workflow-repository'),m.platform.repository);
  assert.equal(value('--certificate-github-workflow-sha'),revision);
  const identity=new RegExp(value('--certificate-identity-regexp'));const signer='https://github.com/'+m.traceability.signerWorkflow;
  assert.ok(identity.test(signer+'@refs/heads/main'));assert.ok(identity.test(signer+'@refs/heads/master'));
  for(const other of [signer+'@refs/heads/feature',signer+'@refs/pull/1/merge',signer.replace('.github','xgithub')+'@refs/heads/main','x'+signer+'@refs/heads/main',signer+'@refs/heads/main/x'])
    assert.ok(!identity.test(other),other);
});
test('keyless G9 still fails the release when other gates fail',async t=>{const r=await keyless(t,{bundle:keylessBundle(RUNNER_CLAIM),cosign:'accept'});assert.equal(r.status,'FAIL');});
test('runner-shaped bytes inside another extension cannot satisfy the hosted-runner boundary',async t=>{
  assert.ok(DECOY_RUNNER_CERT.includes(RUNNER_EXTENSION_BYTES));
  const {g9}=await keyless(t,{bundle:keylessBundle(DECOY_RUNNER_CERT),cosign:'accept'});
  assert.equal(g9.status,'FAILED');assert.match(reason(g9),/SELF_HOSTED_OR_UNKNOWN_RUNNER/);
});
test('keyless verification uses the G7 evidence and bundle snapshots when original paths change',async t=>{
  const r=await keyless(t,{bundle:keylessBundle(RUNNER_CLAIM),cosign:'accept',mutateOriginals:true});
  assert.equal(r.g9.status,'PASSED');assert.deepEqual(r.seen.hashes,r.expectedHashes);
  assert.equal(r.g7.status,'PASSED');assert.equal(r.g7.detail.evidenceSha256,r.expectedHashes[0]);
  assert.notEqual(r.g7.detail.evidenceSha256,digest(fs.readFileSync(r.originals[0])));
  for(let i=0;i<2;i++){assert.notEqual(r.seen.files[i],r.originals[i]);assert.equal(r.seen.modes[i],0o400);assert.equal(fs.existsSync(r.seen.files[i]),false);}
});
for(const [name,options,error] of [
  ['verifier rejection',{bundle:keylessBundle(RUNNER_CLAIM),cosign:'reject'},'PROVENANCE_VERIFICATION_FAILED'],
  ['missing verifier',{bundle:keylessBundle(RUNNER_CLAIM)},'KEYLESS_VERIFIER_UNAVAILABLE'],
  ['self-hosted or unstated runner',{bundle:keylessBundle(Buffer.from(RUNNER_CLAIM.toString('latin1').replace('github-hosted','self-hosted!!'),'latin1')),cosign:'accept'},'SELF_HOSTED_OR_UNKNOWN_RUNNER'],
  ['no transparency log entry',{bundle:keylessBundle(RUNNER_CLAIM,[]),cosign:'accept'},'TRANSPARENCY_LOG_ENTRY_REQUIRED'],
  ['bundle without certificate',{bundle:{sha256Attestation:'b'.repeat(64),signed:true},cosign:'accept'},'INVALID_SIGSTORE_BUNDLE'],
  ['runner text without an X.509 certificate',{bundle:keylessBundle(RUNNER_EXTENSION_BYTES),cosign:'accept'},'INVALID_SIGSTORE_CERTIFICATE'],
  ['ambiguous certificate choices',{bundle:{...keylessBundle(RUNNER_CLAIM),verificationMaterial:{...keylessBundle(RUNNER_CLAIM).verificationMaterial,x509CertificateChain:{certificates:[{rawBytes:DECOY_RUNNER_CERT.toString('base64')}]}}},cosign:'accept'},'AMBIGUOUS_SIGSTORE_CERTIFICATE'],
]) test(`keyless G9 rejects ${name}`,async t=>{const {g9}=await keyless(t,options);assert.equal(g9.status,'FAILED');assert.match(reason(g9),new RegExp(error));});
test('actual cosign rejects a fabricated keyless bundle',{skip:!fs.existsSync(process.env.ISS_EBEAS_TEST_COSIGN??'')&&'set ISS_EBEAS_TEST_COSIGN to an installed cosign binary to run'},async t=>{
  const {g9}=await keyless(t,{bundle:keylessBundle(RUNNER_CLAIM),cosign:'real'});
  assert.equal(g9.status,'FAILED');assert.match(reason(g9),/PROVENANCE_VERIFICATION_FAILED/);
});
test('default verifier remains GitHub artifact attestation',async t=>{
  const {g9,args}=await keyless(t,{bundle:keylessBundle(RUNNER_CLAIM),cosign:'accept',verifier:'GITHUB_ARTIFACT_ATTESTATION'});
  assert.equal(g9.status,'FAILED');assert.equal(args,null);
});
test('an unknown verifier name is rejected by the manifest schema before any signature check',async t=>{
  const {root,m}=fixture(t);m.traceability.provenanceVerifier='LOCAL_DIGEST';put(root,'iss-manifest.json',m);
  const r=await evaluate({root,stage:'release',env:{GITHUB_SHA:'a'.repeat(40)}});
  assert.equal(check(r,'G1-MANIFEST').status,'FAILED');assert.equal(r.status,'FAIL');assert.equal(r.releaseReadiness,'BLOCKED');
});
