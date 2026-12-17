import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const revision='a'.repeat(40), bundle='b'.repeat(64);
const storage={schemaVersion:'dis.storage.canary.v1',synthetic:true,status:'PASS',commitSha:revision,failure:null,cleanup:{state:'REMOVED'},runId:'synthetic-test'};
const schema={schema:'dis-execution-schema-v1',schemaReady:true,privateCouncilQuotaReady:true,communityVoicesSchemaReady:true,contributionSchemaReady:true,familyCoverageSchemaReady:true,integrationAcceptanceSchemaReady:true,documentScanSchemaReady:true,coverageHandoffSchemaReady:true,marketplaceCapacitySchemaReady:true,navigationEpisodesSchemaReady:true,sha256:bundle,dataRewritten:false,providerActivated:false,migrations:[{name:'006_ecosystem_runs.sql'},{name:'007_public_inquiry_quota.sql'},{name:'008_federation_accountability.sql'},{name:'009_federation_retention.sql'},{name:'010_council_usage.sql'},{name:'011_community_voices.sql'},{name:'011_governed_contributions.sql'},{name:'012_family_coverage.sql'},{name:'013_integration_acceptance.sql'},{name:'014_contribution_documents.sql'},{name:'015_coverage_helper_contact.sql'},{name:'016_marketplace_capacity.sql'},{name:'017_navigation_episodes.sql'}]};
function fixture(storageProgram:string,schemaProgram:string,args:string[]=[],env:Record<string,string>={RAILWAY_GIT_COMMIT_SHA:revision},nearDeadline=false){
  const directory=mkdtempSync(join(tmpdir(),'dis-predeploy-'));
  try{
    mkdirSync(join(directory,'scripts'));mkdirSync(join(directory,'build'));
    copyFileSync('scripts/pre-deploy.mjs',join(directory,'scripts/pre-deploy.mjs'));
    const mark=(label:string)=>`import {appendFileSync} from 'node:fs';appendFileSync('calls.txt',${JSON.stringify(label)}+'\\n');\n`;
    writeFileSync(join(directory,'build/storage-canary.mjs'),mark('storage')+storageProgram);
    writeFileSync(join(directory,'build/execution-schema.mjs'),mark('schema')+schemaProgram);
    const clock=join(directory,'deadline-fixture.cjs');
    if(nearDeadline)writeFileSync(clock,"const start=Date.now();let reads=0;Date.now=()=>start+(reads++?264750:0);");
    const result=spawnSync(process.execPath,[join(directory,'scripts/pre-deploy.mjs'),...args],{encoding:'utf8',timeout:10000,env:{PATH:process.env.PATH,...env,NODE_ENV:'test',...(nearDeadline?{NODE_OPTIONS:'--require '+clock}:{})}});
    let calls='';try{calls=readFileSync(join(directory,'calls.txt'),'utf8')}catch{}
    return{...result,calls};
  }finally{rmSync(directory,{recursive:true,force:true})}
}
const output=(value:unknown)=>'console.log('+JSON.stringify(JSON.stringify(value))+');';

test('actual single-command entry executes both child checks in order and passes verify as a distinct argument',()=>{
  const result=fixture(output(storage),`if(process.argv.length!==3||process.argv[2]!=='verify')process.exit(9);`+output(schema));
  assert.equal(result.status,0,result.stderr);assert.equal(result.calls,'storage\nschema\n');
  const receipts=result.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(receipts.length,3);assert.equal(receipts[2].status,'PASS');assert.equal(receipts[2].sourceRevision,revision);assert.equal(receipts[2].executionSchemaSha256,bundle);
});
test('zero exit without a real receipt, storage failure, or wrong source identity cannot reach schema verification',()=>{
  for(const program of ['', 'process.exit(8);', output({...storage,status:'FAIL'}), output({...storage,commitSha:'c'.repeat(40)}), output({...storage,cleanup:{state:'PENDING'}})]){
    const result=fixture(program,output(schema));assert.equal(result.status,1);assert.equal(result.calls,'storage\n');assert.doesNotMatch(result.stdout,/dis-predeploy-v1/);
  }
});
test('schema failure, a silent plan, mutation or malformed receipt cannot produce release success',()=>{
  for(const program of ['process.exit(8);','',output({schema:'dis-execution-schema-plan-v1',executed:false}),output({...schema,schemaReady:false}),output({...schema,navigationEpisodesSchemaReady:false}),output({...schema,dataRewritten:true}),output({...schema,migrations:[]}),output({...schema,migrations:schema.migrations.slice(0,3)}),output({...schema,migrations:schema.migrations.slice(0,4)}),output({...schema,communityVoicesSchemaReady:false}),output({...schema,privateCouncilQuotaReady:false}),output({...schema,privateCouncilQuotaReady:undefined}),output({...schema,contributionSchemaReady:false}),output({...schema,familyCoverageSchemaReady:undefined}),output({...schema,migrations:schema.migrations.slice(0,5)}),output({...schema,migrations:schema.migrations.slice(0,7)}),output({...schema,integrationAcceptanceSchemaReady:false}),output({...schema,documentScanSchemaReady:undefined}),output({...schema,coverageHandoffSchemaReady:false}),output({...schema,marketplaceCapacitySchemaReady:false})]){
    const result=fixture(output(storage),program);assert.equal(result.status,1);assert.equal(result.calls,'storage\nschema\n');assert.equal(JSON.parse(result.stderr).status,'FAIL');
  }
});
test('shell suffixes and missing release identity fail before either child runs',()=>{
  for(const result of [fixture(output(storage),output(schema),['&&','ignored']),fixture(output(storage),output(schema),[],{})]){
    assert.equal(result.status,1);assert.equal(result.calls,'');assert.equal(JSON.parse(result.stderr).credentialValuesReturned,false);
  }
});
test('a rejected actual schema child reports only its bounded failure code, never private driver details',()=>{
  const result=fixture(output(storage),`console.error(JSON.stringify({code:'APPROVED_EXISTING_POSTGRES_REQUIRED',message:'private-driver-detail',connection:'secret-value'}));process.exit(1);`);
  assert.equal(result.status,1);assert.equal(result.calls,'storage\nschema\n');
  const receipt=JSON.parse(result.stderr);assert.equal(receipt.check,'execution-schema-read-only');assert.equal(receipt.checkCode,'APPROVED_EXISTING_POSTGRES_REQUIRED');
  assert.doesNotMatch(result.stderr+result.stdout,/secret-value|private-driver-detail/);
});
test('the actual deadline force-stops a child that handles SIGTERM, without running the next check',()=>{
  const result=fixture("process.on('SIGTERM',()=>appendFileSync('calls.txt','ignored-sigterm\\n'));setTimeout(()=>process.exit(0),700);setInterval(()=>{},50);",output(schema),[],{RAILWAY_GIT_COMMIT_SHA:revision},true);
  assert.equal(result.status,1);assert.equal(result.calls,'storage\n');
  assert.equal(JSON.parse(result.stderr).checkCode,'PREDEPLOY_DEADLINE');
});
