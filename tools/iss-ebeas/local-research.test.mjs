// Deliberately synthetic records test rejection/consistency, never product acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, validateEvidence, digest, canonical, scanRoots, inventoryValidationInputs } from './gate.mjs';
import { setupFixture, put, evidenceFixture } from './fixture.mjs';
import { LOCAL_INTERPRETATION, LOCAL_REQUIREMENT, EQUIVALENT_REQUIREMENT, LOCAL_CASES, COVERAGE_KINDS,
  LOCAL_REVIEW_PATH, EQUIVALENT_REVIEW_PATH } from './local-research.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const schema=JSON.parse(fs.readFileSync(path.join(here,'../../schemas/iss-manifest.schema.json'),'utf8'));
const revision='a'.repeat(40),ownerPath='docs/reviews/session-authorization.json';
const get=(r,id)=>r.checks.find(c=>c.id===id);
const ref=(root,p)=>({path:p,sha256:digest(fs.readFileSync(path.join(root,p)))});

function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'iss-local-research-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const m=setupFixture(root,schema);
  m.interpretationVersion=LOCAL_INTERPRETATION;
  m.platform.runtimeTargets=['LOCAL_RESEARCH_LOOPBACK'];m.platform.plannedRuntimeTargets=[];
  m.platform.localResearch={kind:'PUBLIC_SYNTHETIC_RESEARCH_LAB',listenerAddress:'127.0.0.1',transport:'HTTP_LOOPBACK_PLAINTEXT',
    dataSource:'PUBLIC_AND_SYNTHETIC_FIXTURES',operatorBoundary:'OS_USER_AND_PROCESS_ONLY',storage:'MEMORY_AND_OPERATOR_SELECTED_LOCAL_FILES',
    applicationAccounts:false,protectedPayloads:false,arbitraryUploads:false,remoteMultiUser:false,proxyOrTunnel:false,
    remoteServices:false,operationalTelemetry:false,hardwareCommands:false,authorityClaims:'SIMULATED_RESEARCH_FIXTURES_ONLY',
    entrypoints:['app.py','client/src/main.ts']};
  m.experienceTrack.performanceBudgets.offlineFirstReady=false;
  m.experienceTrack.ucdNarrative.emptyStateCopyAudited=false;
  for(const p of ['springPhysicsEnabled','optimisticUiEnabled','supportsDarkAndLight'])m.experienceTrack.higStandards[p]=false;
  m.assuranceTrack.cryptography={inTransit:'HTTP_LOOPBACK_PLAINTEXT',atRest:'LOCAL_OPERATOR_MANAGED_UNENCRYPTED_FILES',e2ePayloadEncryption:false,authMechanism:[]};
  m.assuranceTrack.auditAndSbom.immutableAuditLog=false;m.assuranceTrack.auditAndSbom.complianceFrameworks=[];
  m.assuranceTrack.storeCompliance.accountCreation=false;m.assuranceTrack.storeCompliance.pwaManifestPath=null;
  m.traceability.requirementsMapped=m.traceability.requirementsMapped.filter(id=>!['REQ-EBEAS-PWA','REQ-EBEAS-DELETION'].includes(id)).concat(LOCAL_REQUIREMENT,EQUIVALENT_REQUIREMENT);
  m.traceability.validationInputs=['tests','.github/workflows'];
  m.traceability.reviewedEquivalent={mode:'CANDIDATE_SPECIFIC_OWNER_AUTHORIZED',ownerAuthorizationPath:ownerPath,reviewPath:EQUIVALENT_REVIEW_PATH};
  put(root,'app.py','# Synthetic root entrypoint; not an implemented loopback listener.\n');
  put(root,'.github/workflows/iss-ebeas-release.yml','name: Synthetic fixture only\non: workflow_dispatch\njobs: {}\n');
  for(const f of ['gate.mjs','local-research.mjs','fixture.mjs','package.json','package-lock.json'])
    put(root,'tools/iss-ebeas/'+f,fs.readFileSync(path.join(here,f),'utf8'));
  const proposalPath='docs/reviews/retained-original-proposal.md';
  put(root,proposalPath,'# Synthetic original proposal only; no real authorization.\n');
  const owner={version:1,kind:'SESSION_OWNER_AUTHORIZATION',repository:m.platform.repository,owner:m.traceability.owner,
    recordedOn:'2026-12-08',recordedBy:'Synthetic recorder',basis:'SESSION_MESSAGES',
    statements:['Synthetic owner approves the procedure.','Synthetic owner authorizes execution after discussion.'],
    scope:{runtimeTarget:'LOCAL_RESEARCH_LOOPBACK',interpretationVersion:LOCAL_INTERPRETATION,procedure:'CANDIDATE_SPECIFIC_REVIEWED_EQUIVALENT',namedInstruments:['HoundDog','Bugbot']},
    approvedProposal:{repository:m.platform.repository,revision:'b'.repeat(40),path:proposalPath,retainedPath:proposalPath,
      sha256:ref(root,proposalPath).sha256,url:`https://github.com/${m.platform.repository}/blob/${'b'.repeat(40)}/${proposalPath}`},
    candidateReviewGranted:false,deploymentGranted:false,signature:'UNSIGNED_SESSION_RECORD'};
  put(root,ownerPath,owner);put(root,'iss-manifest.json',m);
  return {root,m,owner};
}
function consistentRecords(t) {
  const f=fixture(t),{root,m}=f,now=new Date();
  m.experienceTrack.ucdNarrative.emptyStateCopyAudited=true;
  for(const p of ['springPhysicsEnabled','optimisticUiEnabled','supportsDarkAndLight'])m.experienceTrack.higStandards[p]=true;
  m.assuranceTrack.auditAndSbom.immutableAuditLog=true;m.assuranceTrack.auditAndSbom.complianceFrameworks=['NIST_800_53'];
  const e=evidenceFixture(root,m,revision,now);
  m.assuranceTrack.applicability.reviewEvidencePath=LOCAL_REVIEW_PATH;
  put(root,'iss-manifest.json',m);
  e.sourceDigest=scanRoots(root,m.platform.sourceRoots).sourceDigest;
  e.validationDigest=inventoryValidationInputs(root,m).validationDigest;
  const sources=m.platform.localResearch.entrypoints.map(p=>ref(root,p));
  const observation=ref(root,'audit/synthetic-only.txt');
  const identity={repository:m.platform.repository,revision,sourceDigest:e.sourceDigest,validationDigest:e.validationDigest,
    boundaryDigest:digest(canonical(m.platform.localResearch)),reviewedAt:now.toISOString(),reviewedBy:'fixture-independent-reviewer',
    rationale:'Synthetic contract fixture only; this is not actual boundary or instrument evidence.'};
  const review={version:1,kind:'LOCAL_RESEARCH_APPLICABILITY_REVIEW',disposition:'APPLICABLE_PUBLIC_SYNTHETIC_LOOPBACK',
    ...identity,unresolvedScopeFindings:[],sources,
    cases:LOCAL_CASES.map(id=>({id,status:'PASSED',mode:'staging',executedCases:1,failedCases:0,skippedCases:0,artifacts:[observation]}))};
  const instruments=[...new Set(Object.values(COVERAGE_KINDS).flat())].map((kind,n)=>({
    id:'fixture-instrument-'+n,name:'Synthetic '+kind,version:'synthetic-contract-1',kind,
    runner:kind==='INDEPENDENT_CANDIDATE_REVIEW'?identity.reviewedBy:'fixture-runner',
    method:'Synthetic metadata for gate testing; no external service executed.',
    mode:['MANUAL_SOURCE_REVIEW','INDEPENDENT_CANDIDATE_REVIEW'].includes(kind)?'manual':['EXECUTED_BOUNDARY_TEST','REGRESSION_TEST'].includes(kind)?'staging':'static',
    sources,artifacts:[observation],limitations:['Synthetic fixture has no product or human acceptance validity.'],
  }));
  const eq={version:1,kind:'LOCAL_RESEARCH_REVIEWED_EQUIVALENT',decision:'COVERAGE_ACCEPTED_FOR_CANDIDATE',...identity,
    authorizationArtifact:ref(root,ownerPath),vendorStatus:['HoundDog','Bugbot'].map(name=>({name,execution:'NOT_RUN',result:'NOT_VERIFIED'})),
    sources,instruments,coverage:Object.entries(COVERAGE_KINDS).map(([id,kinds])=>({id,status:'REVIEWED_SUFFICIENT_FOR_CANDIDATE',
      instrumentIds:instruments.filter(i=>kinds.includes(i.kind)).map(i=>i.id),rationale:'Synthetic coverage metadata only; no actual instrument adequacy is established.'})),
    unresolvedFindings:[],limitations:['Synthetic fixtures cannot establish human identity or original observation truth.'],meaning:'REVIEW_RECORD_CONSISTENCY_ONLY'};
  function save() {
    put(root,LOCAL_REVIEW_PATH,review);put(root,EQUIVALENT_REVIEW_PATH,eq);
    e.checks['REQ-EBEAS-APPLICABILITY'].artifacts=[ref(root,LOCAL_REVIEW_PATH)];
    Object.assign(e.checks[LOCAL_REQUIREMENT],{mode:'staging',artifacts:[ref(root,LOCAL_REVIEW_PATH),observation]});
    Object.assign(e.checks[EQUIVALENT_REQUIREMENT],{mode:'manual',artifacts:[ref(root,EQUIVALENT_REVIEW_PATH),ref(root,ownerPath),observation]});
    put(root,m.traceability.evidencePath,e);
  }
  save();return {...f,now,e,review,eq,save};
}

test('truthful incomplete local declaration passes build only; owner approval does not grant evidence or release',async t=>{
  const {root,m}=fixture(t);const r=await evaluate({root,stage:'build',env:{}});
  assert.equal(r.status,'PASS',JSON.stringify(r.checks));assert.equal(r.releaseReadiness,'NOT_EVALUATED');
  assert.equal(r.signature,'UNSIGNED_LOCAL_RECEIPT');
  assert.throws(()=>validateEvidence(root,{},m,revision),/LOCAL_IMPLEMENTATION_CONTROLS_UNRESOLVED/);
  const blocked=await evaluate({root,stage:'release',env:{GITHUB_SHA:revision}});
  for(const id of ['G7-EXECUTED-EVIDENCE','G8-IRON-ACCEPTANCE','G9-SIGNED-PROVENANCE'])assert.equal(get(blocked,id).status,'FAILED');
});
for(const [name,mutate] of [
  ...['0.0.0.0','::','::1','localhost','192.168.1.10'].map(x=>['listener '+x,m=>m.platform.localResearch.listenerAddress=x]),
  ...['applicationAccounts','protectedPayloads','arbitraryUploads','remoteMultiUser','proxyOrTunnel','remoteServices','operationalTelemetry','hardwareCommands'].map(k=>[k,m=>m.platform.localResearch[k]=true]),
  ...['PII','PHI_HIPAA','CUI','ITAR'].map(x=>['data '+x,m=>m.assuranceTrack.dataClassification.push(x)]),
  ...['WEB_STATIC','WEB_PWA','WEB_AUTHENTICATED_SPA','IOS_APP_STORE','ANDROID_PLAY_STORE','TAURI_DESKTOP','EDGE_DDIL'].map(x=>['mixed '+x,m=>m.platform.runtimeTargets.push(x)]),
  ['old interpretation',m=>m.interpretationVersion='1.1.0-evidence.3-validation'],
  ['wrong risk tier',m=>m.platform.tier='TIER_3_DEFENSE_DDIL'],
  ['TLS claim',m=>m.assuranceTrack.cryptography.inTransit='TLS_1_3'],
  ['encrypted local files claim',m=>m.assuranceTrack.cryptography.atRest='AES_256_GCM'],
  ['application auth claim',m=>m.assuranceTrack.cryptography.authMechanism=['OIDC_PKCE']],
  ['payload E2EE claim',m=>m.assuranceTrack.cryptography.e2ePayloadEncryption=true],
  ['actual command authority',m=>m.platform.localResearch.authorityClaims='OPERATIONAL'],
  ['missing entrypoints',m=>m.platform.localResearch.entrypoints=[]],
  ['missing inventory',m=>delete m.traceability.validationInputs],
  ['missing equivalent procedure',m=>delete m.traceability.reviewedEquivalent],
  ['arbitrary review output',m=>m.traceability.reviewedEquivalent.reviewPath='docs/review.json'],
  ['missing boundary requirement',m=>m.traceability.requirementsMapped=m.traceability.requirementsMapped.filter(x=>x!==LOCAL_REQUIREMENT)],
  ['missing equivalent requirement',m=>m.traceability.requirementsMapped=m.traceability.requirementsMapped.filter(x=>x!==EQUIVALENT_REQUIREMENT)],
  ['extra static boundary',m=>m.platform.staticDelivery={}],
  ['extra SPA boundary',m=>m.platform.authenticatedSpa={}],
])test('local schema rejects '+name,async t=>{const {root,m}=fixture(t);mutate(m);put(root,'iss-manifest.json',m);assert.equal(get(await evaluate({root,stage:'build',env:{}}),'G1-MANIFEST').status,'FAILED');});

for(const [name,mutate] of [
  ['plaintext',m=>m.assuranceTrack.cryptography.inTransit='HTTP_LOOPBACK_PLAINTEXT'],
  ['local unencrypted files',m=>m.assuranceTrack.cryptography.atRest='LOCAL_OPERATOR_MANAGED_UNENCRYPTED_FILES'],
  ['local declaration',m=>m.platform.localResearch={}],
  ['local equivalence procedure',m=>m.traceability.reviewedEquivalent={mode:'CANDIDATE_SPECIFIC_OWNER_AUTHORIZED',ownerAuthorizationPath:ownerPath,reviewPath:EQUIVALENT_REVIEW_PATH}],
])test('legacy profile cannot borrow '+name,async t=>{
  const {root}=fixture(t),m=setupFixture(root,schema);mutate(m);put(root,'iss-manifest.json',m);
  assert.equal(get(await evaluate({root,stage:'build',env:{}}),'G1-MANIFEST').status,'FAILED');
});
for(const file of ['app.py',ownerPath,'docs/reviews/retained-original-proposal.md','tests/e2e/fixture.test.mjs','schemas/iss-manifest.schema.json','tools/iss-ebeas/local-research.mjs'])
  test('local validation inventory binds '+file,t=>{
    const {root,m}=fixture(t),before=inventoryValidationInputs(root,m).validationDigest;
    if(file===ownerPath){const r=JSON.parse(fs.readFileSync(path.join(root,file)));r.recordedBy='A different synthetic recorder';put(root,file,r);}
    else fs.appendFileSync(path.join(root,file),'\n');
    if(file==='docs/reviews/retained-original-proposal.md')assert.throws(()=>inventoryValidationInputs(root,m),/ARTIFACT_HASH_MISMATCH/);
    else assert.notEqual(inventoryValidationInputs(root,m).validationDigest,before);
  });
for(const output of [LOCAL_REVIEW_PATH,EQUIVALENT_REVIEW_PATH,'audit'])test('local review outputs cannot enter their own validation inventory: '+output,t=>{
  const {root,m}=fixture(t);m.traceability.validationInputs.push(output);
  assert.throws(()=>inventoryValidationInputs(root,m),/SELF_REFERENTIAL_VALIDATION_INPUT/);
});
test('local review output changes do not silently change the input digest',t=>{
  const {root,m}=fixture(t),before=inventoryValidationInputs(root,m).validationDigest;
  put(root,LOCAL_REVIEW_PATH,{fixtureOnly:1});put(root,EQUIVALENT_REVIEW_PATH,{fixtureOnly:2});
  assert.equal(inventoryValidationInputs(root,m).validationDigest,before);
});
test('missing root launcher blocks both inventory and runtime artifact checks',async t=>{
  const {root}=fixture(t);fs.unlinkSync(path.join(root,'app.py'));
  const r=await evaluate({root,stage:'build',env:{}});
  for(const id of ['G4-VALIDATION-INPUTS','G5-RUNTIME-ARTIFACTS'])assert.equal(get(r,id).status,'FAILED');
});
for(const [name,mutate,error] of [
  ['different repository',r=>r.repository='other/repo','LOCAL_AUTHORIZATION_SCOPE'],
  ['different owner',r=>r.owner='Another owner','LOCAL_AUTHORIZATION_SCOPE'],
  ['invented signature',r=>r.signature='SIGNED','LOCAL_AUTHORIZATION_NOT_FINAL_APPROVAL'],
  ['final-head approval claim',r=>r.candidateReviewGranted=true,'LOCAL_AUTHORIZATION_NOT_FINAL_APPROVAL'],
  ['deployment claim',r=>r.deploymentGranted=true,'LOCAL_AUTHORIZATION_NOT_FINAL_APPROVAL'],
  ['extra timestamp',r=>r.approvedAt='2026-12-08T00:00:00Z','LOCAL_AUTHORIZATION_SHAPE'],
  ['impossible date',r=>r.recordedOn='2026-02-31','LOCAL_AUTHORIZATION_RECORD_DATE'],
  ['missing later statement',r=>r.statements.pop(),'LOCAL_AUTHORIZATION_STATEMENTS'],
  ['unbound original proposal',r=>r.approvedProposal.sha256='0'.repeat(64),'ARTIFACT_HASH_MISMATCH'],
  ['mutable proposal branch URL',r=>r.approvedProposal.url=r.approvedProposal.url.replace('b'.repeat(40),'main'),'LOCAL_APPROVED_PROPOSAL_URL'],
])test('session authorization rejects '+name,t=>{
  const {root,m,owner}=fixture(t);mutate(owner);put(root,ownerPath,owner);
  assert.throws(()=>inventoryValidationInputs(root,m),new RegExp(error));
});

test('complete synthetic local records pass consistency but cannot supply IRON or cryptographic release proof',async t=>{
  const {root,m,e,now}=consistentRecords(t);
  const required=validateEvidence(root,e,m,revision,now.getTime());
  for(const id of [LOCAL_REQUIREMENT,EQUIVALENT_REQUIREMENT,'REQ-EBEAS-COLD-USERS','REQ-EBEAS-CRYPTO','REQ-EBEAS-AUDIT'])assert.ok(required.includes(id));
  const r=await evaluate({root,stage:'release',env:{GITHUB_SHA:revision},now});
  assert.equal(get(r,'G7-EXECUTED-EVIDENCE').status,'PASSED',JSON.stringify(r.checks));
  for(const id of ['G8-IRON-ACCEPTANCE','G9-SIGNED-PROVENANCE'])assert.equal(get(r,id).status,'FAILED');
  assert.equal(r.status,'FAIL');assert.equal(r.releaseReadiness,'BLOCKED');
});
test('root launcher mutation invalidates already-produced candidate reviews',async t=>{
  const {root,now}=consistentRecords(t);fs.appendFileSync(path.join(root,'app.py'),'# changed\n');
  const r=await evaluate({root,stage:'evidence',env:{GITHUB_SHA:revision},now});
  assert.equal(get(r,'G7-EXECUTED-EVIDENCE').detail,'VALIDATION_DIGEST_MISMATCH');
});
for(const [name,mutate,error] of [
  ['wrong repository',r=>r.repository='other/repo','LOCAL_REVIEW_CANDIDATE_MISMATCH'],
  ['stale revision',r=>r.revision='b'.repeat(40),'LOCAL_REVIEW_CANDIDATE_MISMATCH'],
  ['changed source',r=>r.sourceDigest='0'.repeat(64),'LOCAL_REVIEW_CANDIDATE_MISMATCH'],
  ['changed validation',r=>r.validationDigest='0'.repeat(64),'LOCAL_REVIEW_CANDIDATE_MISMATCH'],
  ['changed boundary',r=>r.boundaryDigest='0'.repeat(64),'LOCAL_REVIEW_BOUNDARY_MISMATCH'],
  ['builder self-review',r=>r.reviewedBy='FIXTURE-BUILDER','LOCAL_REVIEW_INDEPENDENT_REVIEW_REQUIRED'],
  ['invisible identity',r=>r.reviewedBy='fixture-builder\u200b','LOCAL_REVIEW_INDEPENDENT_REVIEW_REQUIRED'],
  ['unresolved finding',r=>r.unresolvedScopeFindings.push('Scope unresolved'),'LOCAL_SCOPE_REVIEW_INCOMPLETE'],
  ['root entrypoint omission',r=>r.sources=r.sources.filter(s=>s.path!=='app.py'),'LOCAL_ENTRYPOINT_NOT_REVIEWED'],
  ['missing case',r=>r.cases.pop(),'LOCAL_SCOPE_CASES_REQUIRED'],
  ['duplicate case',r=>r.cases[1]=r.cases[0],'LOCAL_SCOPE_CASES_REQUIRED'],
  ['unknown case status',r=>r.cases[0].status='UNKNOWN','LOCAL_SCOPE_CASE_NOT_PASSED'],
  ['static-only case',r=>r.cases[0].mode='static','LOCAL_SCOPE_CASE_NOT_PASSED'],
  ['no execution',r=>r.cases[0].executedCases=0,'LOCAL_SCOPE_CASE_NOT_PASSED'],
  ['skipped case',r=>r.cases[0].skippedCases=1,'LOCAL_SCOPE_CASE_NOT_PASSED'],
  ['failed case',r=>r.cases[0].failedCases=1,'LOCAL_SCOPE_CASE_NOT_PASSED'],
  ['tampered source bytes',r=>r.sources[0].sha256='0'.repeat(64),'ARTIFACT_HASH_MISMATCH'],
  ['tampered observation',r=>r.cases[0].artifacts[0].sha256='0'.repeat(64),'ARTIFACT_HASH_MISMATCH'],
])test('local applicability evidence rejects '+name,t=>{
  const f=consistentRecords(t);mutate(f.review);f.save();
  assert.throws(()=>validateEvidence(f.root,f.e,f.m,revision,f.now.getTime()),new RegExp(error));
});
for(const [name,mutate,error] of [
  ['wrong repository',r=>r.repository='other/repo','EQUIVALENT_REVIEW_CANDIDATE_MISMATCH'],
  ['stale candidate',r=>r.revision='b'.repeat(40),'EQUIVALENT_REVIEW_CANDIDATE_MISMATCH'],
  ['different source',r=>r.sourceDigest='0'.repeat(64),'EQUIVALENT_REVIEW_CANDIDATE_MISMATCH'],
  ['different validation',r=>r.validationDigest='0'.repeat(64),'EQUIVALENT_REVIEW_CANDIDATE_MISMATCH'],
  ['different boundary',r=>r.boundaryDigest='0'.repeat(64),'EQUIVALENT_REVIEW_BOUNDARY_MISMATCH'],
  ['self-review',r=>r.reviewedBy='fixture-builder','EQUIVALENT_REVIEW_INDEPENDENT_REVIEW_REQUIRED'],
  ['future review',r=>r.reviewedAt='2999-01-01T00:00:00Z','STALE_OR_FUTURE_EVIDENCE'],
  ['empty review',r=>r.rationale='','EQUIVALENT_REVIEW_RATIONALE_REQUIRED'],
  ['shortcut equivalence flag',r=>r.equivalent=true,'EQUIVALENT_REVIEW_SHAPE'],
  ['claimed HoundDog execution',r=>r.vendorStatus[0].execution='PASSED','EQUIVALENT_VENDOR_STATUS'],
  ['claimed Bugbot result',r=>r.vendorStatus[1].result='VERIFIED','EQUIVALENT_VENDOR_STATUS'],
  ['missing vendor status',r=>r.vendorStatus.pop(),'EQUIVALENT_VENDOR_STATUS'],
  ['missing instrument',r=>r.instruments.pop(),'EQUIVALENT_INSTRUMENTS_REQUIRED'],
  ['unknown instrument kind',r=>r.instruments[0].kind='TRUST_ME','EQUIVALENT_INSTRUMENT_REQUIRED'],
  ['missing version',r=>r.instruments[0].version='','EQUIVALENT_INSTRUMENT_REQUIRED'],
  ['missing instrument limitation',r=>r.instruments[0].limitations=[],'EQUIVALENT_INSTRUMENT_LIMITS'],
  ['missing overall limitation',r=>r.limitations=[],'EQUIVALENT_LIMITATIONS_REQUIRED'],
  ['static regression claim',r=>r.instruments.find(i=>i.kind==='REGRESSION_TEST').mode='static','EQUIVALENT_INSTRUMENT_MODE'],
  ['unrelated candidate reviewer',r=>r.instruments.find(i=>i.kind==='INDEPENDENT_CANDIDATE_REVIEW').runner='someone-else','EQUIVALENT_CANDIDATE_REVIEWER_MISMATCH'],
  ['missing coverage',r=>r.coverage.pop(),'EQUIVALENT_COVERAGE_REQUIRED'],
  ['duplicate coverage',r=>r.coverage[1]=r.coverage[0],'EQUIVALENT_COVERAGE_REQUIRED'],
  ['unresolved coverage',r=>r.coverage[0].status='NOT_VERIFIED','EQUIVALENT_COVERAGE_UNRESOLVED'],
  ['invented instrument ID',r=>r.coverage[0].instrumentIds=['missing'],'EQUIVALENT_COVERAGE_INSTRUMENT_REQUIRED'],
  ['root omission in review coverage',r=>r.instruments.find(i=>i.kind==='INDEPENDENT_CANDIDATE_REVIEW').sources=r.sources.filter(s=>s.path!=='app.py'),'EQUIVALENT_COVERAGE_ENTRYPOINT_REQUIRED'],
  ['unresolved finding',r=>r.unresolvedFindings.push('IR-OPEN'),'EQUIVALENT_UNRESOLVED_FINDINGS'],
  ['wrong owner artifact',r=>r.authorizationArtifact.path='audit/synthetic-only.txt','EQUIVALENT_OWNER_RECORD_NOT_BOUND'],
  ['tampered owner artifact',r=>r.authorizationArtifact.sha256='0'.repeat(64),'ARTIFACT_HASH_MISMATCH'],
])test('reviewed-equivalent evidence rejects '+name,t=>{
  const f=consistentRecords(t);mutate(f.eq);f.save();
  assert.throws(()=>validateEvidence(f.root,f.e,f.m,revision,f.now.getTime()),new RegExp(error));
});
for(const [name,mutate,error] of [
  ['no actual users',f=>f.e.userAcceptance.actualHumans=false,'ACTUAL_USER_TESTS_REQUIRED'],
  ['open high vulnerability',f=>f.e.security.highOpen=1,'SECURITY_FINDINGS'],
  ['unimplemented immutable audit',f=>f.m.assuranceTrack.auditAndSbom.immutableAuditLog=false,'LOCAL_IMPLEMENTATION_CONTROLS_UNRESOLVED'],
  ['unresolved framework',f=>f.m.assuranceTrack.auditAndSbom.complianceFrameworks=[],'LOCAL_FRAMEWORK_APPLICABILITY_UNRESOLVED'],
  ['self-approval',f=>f.e.approval.approvedBy=f.e.builder,'RELEASE_AUTHORITY_REQUIRED'],
])test('local profile preserves substantive rejection: '+name,t=>{
  const f=consistentRecords(t);mutate(f);f.save();
  assert.throws(()=>validateEvidence(f.root,f.e,f.m,revision,f.now.getTime()),new RegExp(error));
});
