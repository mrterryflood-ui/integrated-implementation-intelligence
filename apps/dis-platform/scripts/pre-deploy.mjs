/** One executable entry for the existing storage and read-only schema checks.
 * Do not rely on a hosting command launcher interpreting shell operators. */
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const started=Date.now(), deadline=265000;
let currentCheck='configuration';
function insist(value,code){if(!value)throw Error(code)}
function failureCode(result){
  for(const raw of [result.stderr,result.stdout]){
    try{const value=JSON.parse(raw.trim()),code=value?.code??value?.failure?.code;
      if(typeof code==='string'&&/^[A-Z0-9_]{1,100}$/.test(code))return code;
    }catch{}
  }
  return result.error?.code==='ETIMEDOUT'?'PREDEPLOY_DEADLINE':'CHILD_CHECK_FAILED';
}
function check(file,args,validate){
  currentCheck=file==='build/storage-canary.mjs'?'storage':'execution-schema-read-only';
  const remaining=deadline-(Date.now()-started);
  insist(remaining>0,'PREDEPLOY_DEADLINE');
  const result=spawnSync(process.execPath,[file,...args],{
    cwd:root,encoding:'utf8',env:process.env,timeout:remaining,killSignal:'SIGKILL',maxBuffer:131072,
  });
  if(result.error||result.signal||result.status!==0)throw Object.assign(Error('PREDEPLOY_CHECK_FAILED'),{checkCode:failureCode(result)});
  let receipt;
  try{receipt=JSON.parse(result.stdout.trim())}catch{throw Error('PREDEPLOY_RECEIPT_MISSING')}
  insist(receipt&&typeof receipt==='object'&&!Array.isArray(receipt)&&validate(receipt),'PREDEPLOY_RECEIPT_INVALID');
  console.log(JSON.stringify(receipt));
  return receipt;
}
try{
  insist(process.argv.length===2,'PREDEPLOY_ARGUMENTS_INVALID');
  const revision=process.env.RAILWAY_GIT_COMMIT_SHA;
  insist(typeof revision==='string'&&/^[a-f0-9]{40}$/i.test(revision),'PREDEPLOY_RELEASE_IDENTITY_REQUIRED');
  const storage=check('build/storage-canary.mjs',[],r=>
    r.schemaVersion==='dis.storage.canary.v1'&&r.synthetic===true&&r.status==='PASS'&&
    r.commitSha===revision.toLowerCase()&&r.failure===null&&r.cleanup?.state==='REMOVED');
  const schema=check('build/execution-schema.mjs',['verify'],r=>
    r.schema==='dis-execution-schema-v1'&&r.schemaReady===true&&r.privateCouncilQuotaReady===true&&r.communityVoicesSchemaReady===true&&r.contributionSchemaReady===true&&r.familyCoverageSchemaReady===true&&r.integrationAcceptanceSchemaReady===true&&r.documentScanSchemaReady===true&&r.coverageHandoffSchemaReady===true&&r.marketplaceCapacitySchemaReady===true&&r.navigationEpisodesSchemaReady===true&&/^[a-f0-9]{64}$/.test(r.sha256)&&
    r.dataRewritten===false&&r.providerActivated===false&&Array.isArray(r.migrations)&&
    r.migrations.length===13&&['006_ecosystem_runs.sql','007_public_inquiry_quota.sql','008_federation_accountability.sql','009_federation_retention.sql','010_council_usage.sql','011_community_voices.sql','011_governed_contributions.sql','012_family_coverage.sql','013_integration_acceptance.sql','014_contribution_documents.sql','015_coverage_helper_contact.sql','016_marketplace_capacity.sql','017_navigation_episodes.sql'].every((name,index)=>r.migrations[index]?.name===name));
  console.log(JSON.stringify({schema:'dis-predeploy-v1',status:'PASS',sourceRevision:revision.toLowerCase(),
    storageRunId:storage.runId,executionSchemaSha256:schema.sha256,checks:['storage','execution-schema-read-only']}));
}catch(error){
  console.error(JSON.stringify({schema:'dis-predeploy-v1',status:'FAIL',
    check:currentCheck,code:/^[A-Z0-9_]{1,100}$/.test(error?.message||'')?error.message:'PREDEPLOY_FAILED',
    checkCode:error?.checkCode??null,credentialValuesReturned:false}));
  process.exitCode=1;
}
