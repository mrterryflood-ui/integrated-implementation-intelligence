// Additive record-consistency controls, not vendor execution or authenticated approval.
// The existing gate supplies its bounded readers, identity normalization and hashes.
export const LOCAL_INTERPRETATION='1.1.0-evidence.5-local-research-loopback';
export const LOCAL_REQUIREMENT='REQ-EBEAS-LOCAL-RESEARCH-BOUNDARY';
export const EQUIVALENT_REQUIREMENT='REQ-EBEAS-REVIEWED-EQUIVALENT';
export const LOCAL_REVIEW_PATH='audit/local-research-applicability.json';
export const EQUIVALENT_REVIEW_PATH='audit/local-research-reviewed-equivalent.json';
export const isLocalResearch=m=>m?.platform?.runtimeTargets?.includes('LOCAL_RESEARCH_LOOPBACK')===true;
export const LOCAL_CASES=[
  'LOOPBACK_BIND_AND_REMOTE_DENIAL','HOST_ORIGIN_ABUSE_DENIAL',
  'REQUEST_ROUTE_TYPE_SIZE_AND_FINITE_LIMITS','FIXED_FIXTURES_AND_NO_UPLOADS',
  'IDENTITY_AND_DATA_CLAIM_HONESTY','NO_HARDWARE_OR_OPERATIONAL_INGESTION',
  'EXPORT_BYTE_INTEGRITY','STORAGE_LOG_AND_DEPENDENCY_DATAFLOW','FAILURE_AND_OFFLINE_HONESTY',
];
export const COVERAGE_KINDS={
  PRIVACY_DATAFLOW_AND_RETENTION:['MANUAL_SOURCE_REVIEW'],
  SECRET_AND_CREDENTIAL_EXPOSURE:['SECRET_SCANNER'],
  LANGUAGE_AND_DEPENDENCY_SECURITY:['STATIC_ANALYZER','MANUAL_SOURCE_REVIEW'],
  REQUEST_AND_PROCESS_BOUNDARIES:['EXECUTED_BOUNDARY_TEST'],
  EXACT_CANDIDATE_INDEPENDENT_REVIEW:['INDEPENDENT_CANDIDATE_REVIEW'],
  FINDING_REMEDIATION_AND_REGRESSION:['REGRESSION_TEST'],
};
const HASH=/^[a-f0-9]{64}$/, SHA=/^[a-f0-9]{40}$/;
const VENDORS=['HoundDog','Bugbot'];
const INSTRUMENT_KINDS=[...new Set(Object.values(COVERAGE_KINDS).flat())];

function exactKeys(value,keys,h,code) {
  h.insist(value && typeof value==='object' && !Array.isArray(value) &&
    Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k)),code);
}
function uniqueList(value,min,max,h,code,key=v=>v) {
  h.insist(Array.isArray(value) && value.length>=min && value.length<=max &&
    new Set(value.map(key)).size===value.length,code);
}
function references(root,refs,h,code) {
  uniqueList(refs,1,200,h,code,a=>a?.path);
  for(const a of refs) {exactKeys(a,['path','sha256'],h,code);h.artifact(root,a);}
}
function boundArtifacts(root,refs,check,h,code) {
  references(root,refs,h,code);
  h.insist(refs.every(a=>check?.artifacts?.some(b=>b.path===a.path && b.sha256===a.sha256)),code);
}

/** A retained session statement is not a cryptographic identity or final-head review. */
export function validateLocalAuthorization(root,manifest,h) {
  if(!isLocalResearch(manifest)) return null;
  const config=manifest.traceability.reviewedEquivalent;
  const record=h.readJson(root,config.ownerAuthorizationPath);
  exactKeys(record,['version','kind','repository','owner','recordedOn','recordedBy','basis',
    'statements','scope','approvedProposal','candidateReviewGranted','deploymentGranted','signature'],h,'LOCAL_AUTHORIZATION_SHAPE');
  h.insist(record.version===1 && record.kind==='SESSION_OWNER_AUTHORIZATION' &&
    record.repository===manifest.platform.repository && h.principal(record.owner)===h.principal(manifest.traceability.owner) &&
    h.principal(record.owner) && h.principal(record.recordedBy),'LOCAL_AUTHORIZATION_SCOPE');
  h.insist(typeof record.recordedOn==='string' && /^\d{4}-\d{2}-\d{2}$/.test(record.recordedOn) &&
    Number.isFinite(Date.parse(record.recordedOn)) && new Date(record.recordedOn).toISOString().slice(0,10)===record.recordedOn,
    'LOCAL_AUTHORIZATION_RECORD_DATE');
  h.insist(record.basis==='SESSION_MESSAGES' && record.signature==='UNSIGNED_SESSION_RECORD' &&
    record.candidateReviewGranted===false && record.deploymentGranted===false,'LOCAL_AUTHORIZATION_NOT_FINAL_APPROVAL');
  uniqueList(record.statements,2,10,h,'LOCAL_AUTHORIZATION_STATEMENTS');
  h.insist(record.statements.every(s=>h.text(s,3)),'LOCAL_AUTHORIZATION_STATEMENTS');
  exactKeys(record.scope,['runtimeTarget','interpretationVersion','procedure','namedInstruments'],h,'LOCAL_AUTHORIZATION_SCOPE');
  h.insist(record.scope.runtimeTarget==='LOCAL_RESEARCH_LOOPBACK' && record.scope.interpretationVersion===LOCAL_INTERPRETATION &&
    record.scope.procedure==='CANDIDATE_SPECIFIC_REVIEWED_EQUIVALENT' &&
    JSON.stringify(record.scope.namedInstruments)===JSON.stringify(VENDORS),'LOCAL_AUTHORIZATION_SCOPE');
  const p=record.approvedProposal;
  exactKeys(p,['repository','revision','path','retainedPath','sha256','url'],h,'LOCAL_APPROVED_PROPOSAL_REQUIRED');
  h.insist(p.repository===record.repository && SHA.test(p.revision??'') && HASH.test(p.sha256??''),
    'LOCAL_APPROVED_PROPOSAL_REQUIRED');
  h.safePath(root,p.path,{exists:false});
  h.insist(p.url===`https://github.com/${p.repository}/blob/${p.revision}/${p.path}`,'LOCAL_APPROVED_PROPOSAL_URL');
  h.artifact(root,{path:p.retainedPath,sha256:p.sha256});
  h.insist(config.ownerAuthorizationPath!==p.retainedPath,'LOCAL_AUTHORIZATION_SELF_REFERENCE');
  return {record,inputs:[config.ownerAuthorizationPath,p.retainedPath],
    meaning:'Session-record consistency only; not identity authentication, signature, final-candidate review or deployment authority.'};
}

export function validateLocalControls(manifest,h) {
  if(!isLocalResearch(manifest)) return;
  const x=manifest.experienceTrack,a=manifest.assuranceTrack;
  h.insist(x.ucdNarrative.emptyStateCopyAudited===true && x.higStandards.springPhysicsEnabled===true &&
    x.higStandards.optimisticUiEnabled===true && x.higStandards.supportsDarkAndLight===true &&
    a.auditAndSbom.immutableAuditLog===true,'LOCAL_IMPLEMENTATION_CONTROLS_UNRESOLVED');
  h.insist(Array.isArray(a.auditAndSbom.complianceFrameworks) && a.auditAndSbom.complianceFrameworks.length>0,
    'LOCAL_FRAMEWORK_APPLICABILITY_UNRESOLVED');
}

function candidateIdentity(review,evidence,manifest,revision,now,h,prefix) {
  h.insist(review.repository===manifest.platform.repository && review.revision===revision &&
    HASH.test(review.sourceDigest??'') && review.sourceDigest===evidence.sourceDigest &&
    HASH.test(review.validationDigest??'') && review.validationDigest===evidence.validationDigest,`${prefix}_CANDIDATE_MISMATCH`);
  h.insist(review.boundaryDigest===h.digest(h.canonical(manifest.platform.localResearch)),`${prefix}_BOUNDARY_MISMATCH`);
  h.checkTime(review.reviewedAt,now);
  h.insist(h.principal(review.reviewedBy) && h.principal(review.reviewedBy)!==h.principal(evidence.builder),
    `${prefix}_INDEPENDENT_REVIEW_REQUIRED`);
  h.insist(h.text(review.rationale,20),`${prefix}_RATIONALE_REQUIRED`);
}
function reviewedSources(root,sources,boundary,h) {
  references(root,sources,h,'LOCAL_REVIEW_SOURCES_REQUIRED');
  h.insist(boundary.entrypoints.every(p=>sources.some(a=>a.path===p)),'LOCAL_ENTRYPOINT_NOT_REVIEWED');
}
function reviewArtifact(root,path,check,h,code) {
  const ref=check?.artifacts?.find(a=>a.path===path);
  h.insist(ref,code);h.artifact(root,ref);
}

export function validateLocalEvidence(root,evidence,manifest,revision,now,h) {
  if(!isLocalResearch(manifest)) return;
  const boundary=manifest.platform.localResearch;
  h.insist(manifest.assuranceTrack.applicability.reviewEvidencePath===LOCAL_REVIEW_PATH,'LOCAL_APPLICABILITY_REVIEW_REQUIRED');
  const review=h.readJson(root,LOCAL_REVIEW_PATH),check=evidence.checks[LOCAL_REQUIREMENT];
  exactKeys(review,['version','kind','disposition','repository','revision','sourceDigest','validationDigest',
    'boundaryDigest','reviewedAt','reviewedBy','rationale','unresolvedScopeFindings','sources','cases'],h,'LOCAL_REVIEW_SHAPE');
  h.insist(review.version===1 && review.kind==='LOCAL_RESEARCH_APPLICABILITY_REVIEW' &&
    review.disposition==='APPLICABLE_PUBLIC_SYNTHETIC_LOOPBACK','LOCAL_APPLICABILITY_REVIEW_REQUIRED');
  candidateIdentity(review,evidence,manifest,revision,now,h,'LOCAL_REVIEW');
  h.insist(Array.isArray(review.unresolvedScopeFindings) && review.unresolvedScopeFindings.length===0,'LOCAL_SCOPE_REVIEW_INCOMPLETE');
  reviewedSources(root,review.sources,boundary,h);
  h.insist(['staging','live'].includes(check?.mode),'LOCAL_EXECUTED_SCOPE_EVIDENCE_REQUIRED');
  reviewArtifact(root,LOCAL_REVIEW_PATH,check,h,'LOCAL_REVIEW_NOT_BOUND');
  uniqueList(review.cases,LOCAL_CASES.length,LOCAL_CASES.length,h,'LOCAL_SCOPE_CASES_REQUIRED',c=>c?.id);
  h.insist(LOCAL_CASES.every(id=>review.cases.some(c=>c.id===id)),'LOCAL_SCOPE_CASES_REQUIRED');
  for(const c of review.cases) {
    exactKeys(c,['id','status','mode','executedCases','failedCases','skippedCases','artifacts'],h,'LOCAL_SCOPE_CASE_SHAPE');
    h.insist(c.status==='PASSED' && ['staging','live'].includes(c.mode) && Number.isInteger(c.executedCases) &&
      c.executedCases>0 && c.failedCases===0 && c.skippedCases===0,'LOCAL_SCOPE_CASE_NOT_PASSED');
    boundArtifacts(root,c.artifacts,check,h,'LOCAL_CASE_ARTIFACT_NOT_BOUND');
  }
  validateEquivalent(root,evidence,manifest,revision,now,h);
}

function validateEquivalent(root,evidence,manifest,revision,now,h) {
  const {record:authorization}=validateLocalAuthorization(root,manifest,h);
  const config=manifest.traceability.reviewedEquivalent;
  const r=h.readJson(root,config.reviewPath),check=evidence.checks[EQUIVALENT_REQUIREMENT];
  exactKeys(r,['version','kind','decision','repository','revision','sourceDigest','validationDigest','boundaryDigest',
    'reviewedAt','reviewedBy','rationale','authorizationArtifact','vendorStatus','sources','instruments','coverage',
    'unresolvedFindings','limitations','meaning'],h,'EQUIVALENT_REVIEW_SHAPE');
  h.insist(r.version===1 && r.kind==='LOCAL_RESEARCH_REVIEWED_EQUIVALENT' &&
    r.decision==='COVERAGE_ACCEPTED_FOR_CANDIDATE' && r.meaning==='REVIEW_RECORD_CONSISTENCY_ONLY','EQUIVALENT_REVIEW_REQUIRED');
  candidateIdentity(r,evidence,manifest,revision,now,h,'EQUIVALENT_REVIEW');
  h.insist(r.authorizationArtifact?.path===config.ownerAuthorizationPath && authorization.repository===r.repository,
    'EQUIVALENT_OWNER_RECORD_NOT_BOUND');
  boundArtifacts(root,[r.authorizationArtifact],check,h,'EQUIVALENT_OWNER_RECORD_NOT_BOUND');
  reviewArtifact(root,config.reviewPath,check,h,'EQUIVALENT_REVIEW_NOT_BOUND');
  h.insist(check?.mode==='manual','EQUIVALENT_INDEPENDENT_REVIEW_MODE');
  h.insist(Array.isArray(r.unresolvedFindings) && r.unresolvedFindings.length===0,'EQUIVALENT_UNRESOLVED_FINDINGS');
  uniqueList(r.limitations,1,20,h,'EQUIVALENT_LIMITATIONS_REQUIRED');
  h.insist(r.limitations.every(s=>h.text(s,20)),'EQUIVALENT_LIMITATIONS_REQUIRED');
  uniqueList(r.vendorStatus,2,2,h,'EQUIVALENT_VENDOR_STATUS',x=>x?.name);
  for(const vendor of r.vendorStatus) {
    exactKeys(vendor,['name','execution','result'],h,'EQUIVALENT_VENDOR_STATUS');
    h.insist(VENDORS.includes(vendor.name) && vendor.execution==='NOT_RUN' && vendor.result==='NOT_VERIFIED',
      'EQUIVALENT_VENDOR_STATUS');
  }
  reviewedSources(root,r.sources,manifest.platform.localResearch,h);
  uniqueList(r.instruments,6,30,h,'EQUIVALENT_INSTRUMENTS_REQUIRED',i=>i?.id);
  for(const i of r.instruments) {
    exactKeys(i,['id','name','version','kind','runner','method','mode','sources','artifacts','limitations'],h,'EQUIVALENT_INSTRUMENT_SHAPE');
    h.insist(h.text(i.id) && h.text(i.name) && h.text(i.version) && INSTRUMENT_KINDS.includes(i.kind) &&
      h.principal(i.runner) && h.text(i.method,20) && ['static','manual','staging','live'].includes(i.mode),
      'EQUIVALENT_INSTRUMENT_REQUIRED');
    if(i.kind==='MANUAL_SOURCE_REVIEW' || i.kind==='INDEPENDENT_CANDIDATE_REVIEW')
      h.insist(i.mode==='manual','EQUIVALENT_INSTRUMENT_MODE');
    if(['EXECUTED_BOUNDARY_TEST','REGRESSION_TEST'].includes(i.kind))
      h.insist(['staging','live'].includes(i.mode),'EQUIVALENT_INSTRUMENT_MODE');
    if(i.kind==='INDEPENDENT_CANDIDATE_REVIEW') h.insist(h.principal(i.runner)===h.principal(r.reviewedBy),
      'EQUIVALENT_CANDIDATE_REVIEWER_MISMATCH');
    uniqueList(i.limitations,1,20,h,'EQUIVALENT_INSTRUMENT_LIMITS');
    h.insist(i.limitations.every(s=>h.text(s,20)),'EQUIVALENT_INSTRUMENT_LIMITS');
    references(root,i.sources,h,'EQUIVALENT_INSTRUMENT_SOURCES');
    h.insist(i.sources.every(s=>r.sources.some(p=>p.path===s.path && p.sha256===s.sha256)),
      'EQUIVALENT_INSTRUMENT_SOURCE_NOT_REVIEWED');
    boundArtifacts(root,i.artifacts,check,h,'EQUIVALENT_INSTRUMENT_ARTIFACT_NOT_BOUND');
  }
  const ids=Object.keys(COVERAGE_KINDS);
  uniqueList(r.coverage,ids.length,ids.length,h,'EQUIVALENT_COVERAGE_REQUIRED',c=>c?.id);
  h.insist(ids.every(id=>r.coverage.some(c=>c.id===id)),'EQUIVALENT_COVERAGE_REQUIRED');
  for(const c of r.coverage) {
    exactKeys(c,['id','status','instrumentIds','rationale'],h,'EQUIVALENT_COVERAGE_SHAPE');
    h.insist(c.status==='REVIEWED_SUFFICIENT_FOR_CANDIDATE' && h.text(c.rationale,20),'EQUIVALENT_COVERAGE_UNRESOLVED');
    uniqueList(c.instrumentIds,1,30,h,'EQUIVALENT_COVERAGE_INSTRUMENT_REQUIRED');
    const instruments=c.instrumentIds.map(id=>r.instruments.find(i=>i.id===id));
    h.insist(instruments.every(Boolean) && COVERAGE_KINDS[c.id].every(kind=>instruments.some(i=>i.kind===kind)),
      'EQUIVALENT_COVERAGE_INSTRUMENT_REQUIRED');
    if(['PRIVACY_DATAFLOW_AND_RETENTION','LANGUAGE_AND_DEPENDENCY_SECURITY','EXACT_CANDIDATE_INDEPENDENT_REVIEW'].includes(c.id))
      h.insist(manifest.platform.localResearch.entrypoints.every(p=>instruments.some(i=>i.sources.some(s=>s.path===p))),
        'EQUIVALENT_COVERAGE_ENTRYPOINT_REQUIRED');
  }
}
