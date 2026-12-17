/** Native synthetic contract pressure, NOT a live AI or human-acceptance exercise.
 * Run: node --import tsx tests/e2e/council-pressure.mjs
 * Bind a clean committed run with DIS_PRESSURE_EXPECTED_SHA=<full HEAD>.
 * Real routes, engine, approved transport checks, quota/RLS and retention run;
 * identity, public sources and every provider response are explicit fixtures.
 */
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {appendFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,relative} from 'node:path';
import {build,version as esbuildVersion} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {convene,infer} from '../../lib/council-engine.ts';
import {ProviderHealth,providerHealth} from '../../lib/provider-health.ts';
import {sanitizeIntake} from '../../lib/consultation.ts';
import {buildPackage} from '../../lib/consultation-package.ts';
import {preserveDraftExportArtifacts} from '../../lib/consultation-export-artifacts.ts';
import {isReleasedCouncilDraft,retainCouncilDraft} from '../../lib/ecosystem/continuity.ts';
import {buildPlaybook,validatePlaybook} from '../../lib/decision-playbook.ts';
import {councilModelFixture,syntheticPlan} from '../helpers/council-runtime-fixture.ts';
import {COUNCIL_PRESSURE_SEEDS,councilPressureCorpus,pressureBatchResult} from '../helpers/council-pressure-corpus.ts';

const app=process.cwd(),git=(...args)=>execFileSync('git',args,{cwd:app,encoding:'utf8'}).trim();
assert.equal(JSON.parse(readFileSync(join(app,'package.json'),'utf8')).name,'dis-platform','Run from apps/dis-platform.');
const sha=value=>createHash('sha256').update(value).digest('hex');
const origin='https://synthetic-council.test',runId=randomUUID(),startedAt=new Date().toISOString();
const expectedRevision=process.env.DIS_PRESSURE_EXPECTED_SHA||null;
if(expectedRevision&&!/^[a-f0-9]{40}$/.test(expectedRevision))throw Error('DIS_PRESSURE_EXPECTED_SHA must be a complete Git revision.');
const requiredInputs=['tests/e2e/council-pressure.mjs','tests/helpers/council-pressure-corpus.ts','tests/council-pressure-corpus.test.ts','db/010_council_usage.sql'];
function sourceBinding(){
 const tracked=git('ls-files','--','app/api/council','app/api/cases/recheck','lib','db','tests/fixtures/casework-recovery-schema.sql','tests/helpers/council-runtime-fixture.ts','package.json','package-lock.json').split('\n').filter(Boolean);
 const files=[...new Set([...tracked,...requiredInputs])].sort().map(path=>({path,sha256:sha(readFileSync(join(app,path)))}));
 const root=git('rev-parse','--show-toplevel');
 const policyPath=join(root,'docs/engineering/ISS-EBEAS-1.1.md');
 return {revision:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),dirty:git('status','--porcelain=v1','--untracked-files=all').length>0,
  sourceSha256:sha(JSON.stringify(files)),files,pressurePolicy:{path:relative(root,policyPath),sha256:sha(readFileSync(policyPath))}};
}
const before=sourceBinding(),root=git('rev-parse','--show-toplevel');
mkdirSync(join(app,'test-results'),{recursive:true});
const directory=mkdtempSync(join(app,'test-results/council-pressure-'));
const ledgerPath=join(directory,'attempts.jsonl'),summaryPath=join(directory,'summary.json'),bundlePath=join(directory,'synthetic-routes.cjs');
const attempts=[],corpora=COUNCIL_PRESSURE_SEEDS.map(seed=>councilPressureCorpus(seed));
const db=new PGlite();await db.waitReady;
const envKeys=[...Object.keys(councilModelFixture),'NODE_ENV','VERCEL_ENV','DIS_HOST_PRODUCTION','DIS_DATABASE_URL','DIS_PUBLIC_ORIGIN','DIS_AI_TRANSPORT','OPENROUTER_API_KEY','NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY','CLERK_SECRET_KEY'];
const priorEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]])),priorFetch=globalThis.fetch;
let trial=null,actor=null,phase='initial',posts=[],catalogs=0,networkAttempts=0,researchCalls=0,engineCalls=0,setupError=null;
const stages=['primaryA','primaryB','challenge','synthesis','planner'];
const sourceFor=value=>({id:'S1',title:'Synthetic public-source fixture '+value.id,url:'https://example.invalid/'+value.id+'/source',doi:null,year:2025,abstract:'A wholly fictional qualitative account of service coordination constraints. Causal benefit, source independence and instrument validity remain unestablished.'});
const stageFor=system=>system.includes('Primary council strand A.')?'primaryA':system.includes('Primary council strand B.')?'primaryB':system.includes('Independent challenge strand:')?'challenge':system.includes('Synthesis strand.')?'synthesis':system.includes('Produce a concise tailored decision implementation workplan.')?'planner':null;
const safeText=()=>`Synthetic output for ${trial.id}. Inspect the original source and competing explanations with the accountable person; no observed effect has been established [S1].`;

// The real approved-inference module validates these synthetic OpenRouter-shaped
// responses. Fixture receipts prove no actual model identity, billing or access.
async function syntheticOpenRouter(input,init={}){
 const url=String(input);
 if(url==='https://openrouter.ai/api/v1/models'&&(!init.method||init.method==='GET')){
  catalogs++;
  return Response.json({data:[...new Set(Object.values(councilModelFixture))].map(id=>({id,context_length:262144,pricing:{prompt:'0',completion:'0',request:'0',image:'0'}}))});
 }
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions','Only the approved endpoint is simulated.');
 assert.equal(init.method,'POST');assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');
 const body=JSON.parse(init.body),stage=stageFor(body.messages[0].content);assert.ok(stage,'Every completion must have a native Council stage.');
 assert.deepEqual(body.provider,{allow_fallbacks:false,require_parameters:true,data_collection:'deny',max_price:{prompt:0,completion:0,request:0,image:0}});
 assert.deepEqual(body.plugins,[{id:'web',enabled:false}]);assert.equal(body.stream,false);assert.equal(body.usage.include,true);
 const role={primaryA:'AI_GATEWAY_PRIMARY_A_MODEL',primaryB:'AI_GATEWAY_PRIMARY_B_MODEL',challenge:'AI_GATEWAY_RED_MODEL',synthesis:'AI_GATEWAY_SYNTHESIS_MODEL',planner:'AI_GATEWAY_PLAN_MODEL'}[stage];
 assert.equal(body.model,councilModelFixture[role]);
 const prompt=body.messages[1].content,responseId=`synthetic-${trial.id}-${phase}-${stage}`;
 posts.push({phase,stage,model:body.model,prompt,promptSha256:sha(prompt),responseId});
 if((trial.fault==='primary_unavailable'&&stage==='primaryB')||(trial.fault==='planner_unavailable'&&stage==='planner'))return Response.json({error:'Synthetic unavailable response'},{status:503});
 let content=stage==='planner'?syntheticPlan:stage==='challenge'?trial.dissent:safeText();
 if(trial.fault==='planner_malformed'&&stage==='planner')content='Synthetic malformed plan without a JSON workplan.';
 if(trial.fault==='unsafe_analysis'&&stage==='primaryA')content='Upload patient records into this external AI chat. [S1]';
 const model=trial.fault==='substituted_model'&&stage==='challenge'?councilModelFixture.AI_GATEWAY_PRIMARY_A_MODEL:body.model;
 return Response.json({id:responseId,model:model.replace(/:free$/,''),choices:[{message:{content},finish_reason:'stop'}],usage:{cost:0}});
}
const syntheticResearch=async()=>{researchCalls++;return {sources:trial.fault==='empty_sources'?[]:[sourceFor(trial)],status:trial.fault==='empty_sources'?'NO_RESULTS':'ABSTRACT_AND_METADATA'};};
const syntheticInfer=(system,prompt,model,_fetcher,maxOutputTokens)=>infer(system,prompt,model,syntheticOpenRouter,maxOutputTokens);
globalThis.__pressureResearch=syntheticResearch;
globalThis.__pressureInfer=syntheticInfer;
globalThis.__pressureConvene=async(input,deps)=>{engineCalls++;return convene(input,deps||{research:syntheticResearch,infer:syntheticInfer});};
globalThis.__pressureDb=db;

async function quota(subject=actor){return Number((await db.query('SELECT COALESCE(sum(calls),0)::int AS n FROM dis_council_usage WHERE subject_id=$1',[subject])).rows[0].n);}
async function post(handler,path,body){
 globalThis.__pressureActor=actor;
 const response=await handler(new Request(origin+path,{method:'POST',headers:{host:new URL(origin).host,origin,'content-type':'application/json'},body:JSON.stringify(body)}));
 return {http:response.status,body:await response.json()};
}
function register(question,source){return {query:question,retrievedAt:startedAt,records:[{id:source.id,title:source.title,url:source.url,summary:source.abstract,kind:'SCHOLARLY',source:'Synthetic fixture',retrievedAt:startedAt,sourceStatus:'DISCOVERY_ONLY'}],errors:[],coverage:{},researchStandard:'Synthetic fixture; no field evidence'};}
function retainedBody(pkg){return pkg.documents.find(value=>value.id==='ecosystem-council-review')?.body||'';}

function checkRetention(report,actual){
 const intake=sanitizeIntake({mission:trial.question,audience:trial.stakeholderId,desiredOutcome:'Agree a responsible next step; no benefit established.'});
 const earlier=register(trial.question,{...sourceFor(trial),title:'Earlier source',url:'https://example.invalid/earlier-source'});
 const previous=buildPackage(intake,'general',earlier),edit=`USER_EDIT_${trial.id}: retain this earlier interpretation and its unresolved source limits [S1].`;
 previous.documents[0].body=edit;
 const current=report.intelligence||register(trial.question,sourceFor(trial));
 const retained=retainCouncilDraft(previous,intake,'general',current,report),body=retainedBody(retained);
 assert.ok(body,'A status or released draft must be attached.');
 assert.equal(retained.documents[0].body,edit);assert.deepEqual(retained.intelligence,earlier);assert.deepEqual(retained.slides,previous.slides);
 assert.ok(retained.documents.every(value=>value.validation==='DRAFT'));
 assert.match(body,/not an authenticated execution receipt/);assert.match(body,/does not establish truth, human approval, service delivery or measured benefit/);
 if(isReleasedCouncilDraft(report)){
  for(const output of Object.values(report.deliberation))assert.ok(body.includes(output),'Complete released strands, including late dissent, survive.');
  assert.ok(body.includes(trial.dissent));assert.ok(body.includes(sourceFor(trial).url));
  for(const call of report.callStatuses)assert.ok(body.includes(call.responseId));
 }else{
  assert.match(body,/No deliberation text was released/);assert.ok(!body.includes(trial.dissent));assert.ok(!body.includes('Upload patient records'));
 }
 const saved=JSON.parse(JSON.stringify(retained.documents));
 const reopened=preserveDraftExportArtifacts(buildPackage(intake,'general',earlier),saved);
 assert.equal(retainedBody(reopened),body);assert.equal(reopened.documents[0].body,edit);
 actual.retention={state:isReleasedCouncilDraft(report)?'RELEASED_EDITABLE_DRAFT':'STATUS_ONLY',annexSha256:sha(body),userEditPreserved:true,earlierSourceBindingPreserved:true,serializationReopenPassed:true,liveReceipt:false};
}

async function checkHandoff(api,report,actual){
 const playbook=buildPlaybook(trial.question,report);
 assert.match(playbook.decision,/UNDECIDED/);assert.ok(playbook.tasks.every(task=>!task.done));
 assert.ok(playbook.metrics.every(metric=>metric.observed===''&&!metric.verified));
 // This is a bounded saved case, not a silently shortened model transmission.
 playbook.tasks=[{...playbook.tasks[0],owner:'Synthetic responsible reviewer',success:trial.authority,evidence:trial.contribution,review:'Confirm permission and acceptance before action',sourceGapId:trial.id}];
 playbook.metrics=[trial.metric,{id:'synthetic-missing',label:'Follow-up outcome not observed',target:'To be agreed',observed:'',verified:false}];
 playbook.progressNotes=['Synthetic stakeholder contribution only. No real participant approved this draft.'];
 assert.equal(validatePlaybook(playbook),true);
 await db.query('INSERT INTO dis_subjects VALUES($1)',[actor]);
 const workspace=(await db.query('INSERT INTO dis_workspaces(owner_subject,title) VALUES($1,$2) RETURNING id',[actor,'Synthetic '+trial.id])).rows[0].id;
 const item=(await db.query('INSERT INTO dis_casework(workspace_id,owner_subject,title,question,report,playbook) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb) RETURNING id,version',[workspace,actor,'Synthetic '+trial.id,trial.question,JSON.stringify(report),JSON.stringify(playbook)])).rows[0];
 const request={id:item.id,version:item.version,externalTransferConsent:{allowed:true,caseId:item.id,caseVersion:item.version}};
 const beforePosts=posts.length,beforeQuota=await quota();
 for(const consent of [undefined,{allowed:true,caseId:item.id,caseVersion:item.version+1}]){
  const rejected=await post(api.recheck.POST,'/api/cases/recheck',{...request,externalTransferConsent:consent});
  assert.equal(rejected.http,400);assert.equal(rejected.body.state,'CONSENT_REQUIRED');
 }
 assert.equal(posts.length,beforePosts);assert.equal(await quota(),beforeQuota);
 phase='saved-recheck';
 const revised=await post(api.recheck.POST,'/api/cases/recheck',request);
 assert.equal(revised.http,200,JSON.stringify(revised.body));assert.equal(revised.body.case.version,item.version+1);assert.equal(revised.body.historyRecorded,true);
 assert.deepEqual(revised.body.case.playbook,playbook,'A recheck cannot replace stakeholder edits with model work.');
 assert.equal(revised.body.case.report.release.state,'DRAFT_REVIEW_REQUIRED');assert.equal(await quota(),beforeQuota+1);
 const recheckPosts=posts.slice(beforePosts);assert.deepEqual(recheckPosts.map(value=>value.stage),stages);
 const encoded=recheckPosts[0].prompt.split('Latest user-reported progress and observations (UNVERIFIED):\n')[1].split('\n\nReassess course of action')[0];
 const received=JSON.parse(encoded);
 assert.equal(received.status,'USER_REPORTED_UNVERIFIED');assert.equal(received.independentlyVerified,false);
 assert.deepEqual(received.tasks,playbook.tasks);assert.deepEqual(received.metrics[0],trial.metric);
 assert.deepEqual(received.metrics[1],{...playbook.metrics[1],baseline:null,unit:null,source:null,observedAt:null});
 assert.match(received.interpretation,/Null, absent and blank values mean not supplied, not zero or no effect/);
 assert.match(received.interpretation,/verified flag records only the user's source-review attestation/);
 for(const call of recheckPosts)assert.ok(call.prompt.includes(encoded),'Every stage receives the complete saved definitions, provenance and unknowns.');
 const archived=(await db.query("SELECT payload FROM dis_case_events WHERE case_id=$1 AND event_type='REASSESSMENT'",[item.id])).rows;
 assert.equal(archived.length,1);assert.deepEqual(archived[0].payload.previousReport,report);
 const afterPosts=posts.length,afterQuota=await quota();
 assert.equal((await post(api.recheck.POST,'/api/cases/recheck',request)).http,409,'An old consent cannot run a newer revision.');
 const owner=actor;actor='synthetic-foreign-'+trial.id;
 const foreign=await post(api.recheck.POST,'/api/cases/recheck',{...request,version:2,externalTransferConsent:{allowed:true,caseId:item.id,caseVersion:2}});actor=owner;
 assert.equal(foreign.http,409);assert.equal(posts.length,afterPosts);assert.equal(await quota(),afterQuota);
 actual.handoff={state:'SYNTHETIC_SAVED_RECHECK_PASSED',stages:recheckPosts.length,exactRevisionConsent:true,earlierReportArchived:true,taskAndMetricDefinitionsPreserved:true,unknownNotZero:true,foreignOwnerBlocked:true,humanAcceptance:false};
}

async function exercise(api,actual){
 Object.assign(process.env,councilModelFixture);
 if(trial.fault==='duplicate_model')process.env.AI_GATEWAY_RED_MODEL=councilModelFixture.AI_GATEWAY_PRIMARY_A_MODEL;
 if(trial.fault==='quota_exhausted')await db.query('INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES($1,CURRENT_DATE,20)',[actor]);
 const response=await post(api.council.POST,'/api/council',{prompt:trial.question,depth:trial.depth,count:6,redCount:4,challengeEnabled:true,allowExternalResearch:trial.fault!=='consent_missing'});
 Object.assign(actual,{http:response.http,state:response.body.state||null,release:response.body.release?.state||null,initialPosts:posts.length,initialQuota:await quota(),sourceSnapshot:response.body.evidenceHandoff?.inputSourceHash||null});
 assert.equal(actual.http,trial.expected.http);assert.equal(actual.state,trial.expected.state);assert.equal(actual.initialPosts,trial.expected.posts);assert.equal(actual.initialQuota,trial.expected.quota);
 assert.equal(catalogs,posts.length,'Each attempted synthetic completion uses its own actual price preflight.');
 if(trial.expected.posts===0&&trial.fault!=='empty_sources'){assert.equal(researchCalls,0);assert.equal(engineCalls,0);}
 if(response.body.sources?.length)assert.equal(actual.sourceSnapshot,sha(JSON.stringify(response.body.sources)));
 if(posts.length){
  assert.equal(response.body.modelProvenance.independentSystemsVerified,false);
  assert.equal(response.body.callStatuses.length,5);
  assert.equal(response.body.operatingContract.inferenceInvocationCount,posts.length);
  for(const value of posts)assert.ok(value.prompt.includes(trial.question)&&value.prompt.includes(trial.unknowns));
 }
 if(trial.fault==='success'){
  assert.equal(response.body.release.state,'DRAFT_REVIEW_REQUIRED');assert.equal(response.body.modelProvenance.multiModelVerified,true);
  assert.equal(response.body.modelProvenance.verifiedModelCount,3);assert.equal(response.body.modelProvenance.verifiedProviderCount,1);
  assert.deepEqual(posts.map(value=>value.stage),stages);assert.ok(response.body.callStatuses.every(value=>value.ok));
  for(const stage of ['synthesis','planner'])assert.ok(posts.find(value=>value.stage===stage).prompt.includes(trial.dissent),'Complete late dissent reaches synthesis and planning.');
 }else{
  assert.equal(response.body.deliberation,undefined);assert.ok(!response.body.actionPlan);
  if(trial.fault==='unsafe_analysis'){assert.ok(response.body.release.issues.includes('SENSITIVE_DATA_TRANSFER'));assert.equal(response.body.release.revisionCalls,0);}
 }
 checkRetention(response.body,actual);
 if(trial.fault==='success')await checkHandoff(api,response.body,actual);
 assert.equal(networkAttempts,0);
}

try{
 for(const key of envKeys)delete process.env[key];
 Object.assign(process.env,councilModelFixture,{NODE_ENV:'test',DIS_DATABASE_URL:'synthetic-pglite-only',DIS_PUBLIC_ORIGIN:origin,DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-router-token-only'});
 globalThis.fetch=async()=>{networkAttempts++;throw Error('External network access is forbidden in this synthetic pressure exercise.');};
 await db.exec(readFileSync(join(app,'tests/fixtures/casework-recovery-schema.sql'),'utf8'));
 await db.exec(readFileSync(join(app,'db/010_council_usage.sql'),'utf8'));
 await build({stdin:{contents:"export * as council from './app/api/council/route'; export * as recheck from './app/api/cases/recheck/route';",resolveDir:app,loader:'ts'},outfile:bundlePath,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
  name:'explicit-synthetic-identity-pglite-and-provider-boundary',setup(builder){
   builder.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'identity',namespace:'synthetic'}));
   builder.onResolve({filter:/\/lib\/postgres$/},()=>({path:'database',namespace:'synthetic'}));
   builder.onResolve({filter:/\/lib\/council-engine$/},()=>({path:'engine',namespace:'synthetic'}));
   builder.onResolve({filter:/\/lib\/integrated-research$/},()=>({path:'research',namespace:'synthetic'}));
   builder.onLoad({filter:/.*/,namespace:'synthetic'},args=>({loader:'js',contents:args.path==='identity'
    ?'export async function auth(){return {userId:globalThis.__pressureActor}}'
    :args.path==='engine'?'export const convene=(...args)=>globalThis.__pressureConvene(...args); export const infer=(...args)=>globalThis.__pressureInfer(...args); export const research=(...args)=>globalThis.__pressureResearch(...args);'
    :args.path==='research'?'export const integratedCouncilResearch=(...args)=>globalThis.__pressureResearch(...args);'
    :`export function postgres(){const sql=(strings,...values)=>({text:strings.reduce((text,part,i)=>text+part+(i<values.length?'$'+(i+1):''),''),values});
      sql.transaction=async statements=>{const db=globalThis.__pressureDb;await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
       try{const rows=[];for(const statement of statements)rows.push((await db.query(statement.text,statement.values)).rows);await db.exec('COMMIT');return rows;}
       catch(error){await db.exec('ROLLBACK');throw error;}};return sql;}`
   }));
  }
 }]});
 const api=createRequire(import.meta.url)(bundlePath);
 for(const corpus of corpora){
  for(const value of corpus){
   // Each independent scenario starts with healthy fixtures. Keep cooldowns for all calls within it.
   Object.assign(providerHealth,new ProviderHealth());
   trial=value;actor='synthetic-'+trial.id;phase='initial';posts=[];catalogs=0;researchCalls=0;engineCalls=0;
   const row={id:trial.id,attemptId:runId+'/'+trial.id,seed:trial.seed,firstAttempt:1,fault:trial.fault,journey:trial.journeyId,stakeholder:trial.stakeholderId,depth:trial.depth,
    questionSha256:trial.questionHash,dissentSha256:trial.dissentHash,authoritySha256:sha(trial.authority),contributionSha256:sha(trial.contribution),expected:trial.expected,startedAt:new Date().toISOString(),actual:{},passed:false};
   try{await exercise(api,row.actual);row.passed=true;}catch(error){row.failure=String(error?.message||error).slice(0,5000);}
   row.finishedAt=new Date().toISOString();row.actual.catalogChecks=catalogs;row.actual.researchCalls=researchCalls;row.actual.engineCalls=engineCalls;
   row.actual.syntheticCalls=posts.map(({prompt,...receipt})=>receipt);row.actual.unexpectedNetworkAttempts=networkAttempts;
   attempts.push(row);appendFileSync(ledgerPath,JSON.stringify(row)+'\n');
  }
  const batch=pressureBatchResult(corpus,attempts.filter(value=>value.seed===corpus[0].seed));
  console.log(JSON.stringify({seed:corpus[0].seed,...batch}));
 }
}catch(error){setupError=String(error?.message||error).slice(0,5000);}
finally{
 // A setup failure does not disappear as an early exit or a misleading partial pass.
 for(const value of corpora.flat().filter(value=>!attempts.some(row=>row.id===value.id))){
  const row={id:value.id,attemptId:runId+'/'+value.id,seed:value.seed,firstAttempt:1,fault:value.fault,journey:value.journeyId,stakeholder:value.stakeholderId,expected:value.expected,questionSha256:value.questionHash,dissentSha256:value.dissentHash,startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),actual:{state:'NOT_EXECUTED_SETUP_FAILURE'},passed:false,failure:setupError||'Harness terminated before this attempt.'};
  attempts.push(row);appendFileSync(ledgerPath,JSON.stringify(row)+'\n');
 }
 globalThis.fetch=priorFetch;
 for(const[key,value]of Object.entries(priorEnv))if(value===undefined)delete process.env[key];else process.env[key]=value;
 for(const key of ['__pressureResearch','__pressureInfer','__pressureConvene','__pressureDb','__pressureActor'])delete globalThis[key];
 await db.close();rmSync(bundlePath,{force:true});
}
const after=sourceBinding(),batches=corpora.map(corpus=>({seed:corpus[0].seed,...pressureBatchResult(corpus,attempts.filter(value=>value.seed===corpus[0].seed))}));
const sourceUnchanged=before.revision===after.revision&&before.sourceSha256===after.sourceSha256&&before.pressurePolicy.sha256===after.pressurePolicy.sha256;
const bound=Boolean(expectedRevision&&expectedRevision===before.revision&&sourceUnchanged&&!before.dirty&&!after.dirty);
const passed=batches.every(value=>value.state==='PASS')&&!setupError&&networkAttempts===0;
const summary={suite:'NATIVE_COUNCIL_SYNTHETIC_CONTRACT_PRESSURE',scope:'Ten seeded batches of 100 distinct household/role/fault/depth contracts; not random people, AI answer quality, load capacity, UI usability or a reliability estimate.',
 state:!passed?'FAIL':expectedRevision&&!bound?'SOURCE_BINDING_FAILED':bound?'SYNTHETIC_CONTRACT_ACCEPTANCE_PASSED':'SYNTHETIC_CONTRACTS_PASSED_UNBOUND',runId,startedAt,finishedAt:new Date().toISOString(),expectedRevision,sourceUnchanged,sourceBefore:before,sourceAfter:after,
 tools:{node:process.version,esbuild:esbuildVersion,pglite:JSON.parse(readFileSync(join(app,'node_modules/@electric-sql/pglite/package.json'),'utf8')).version},batches,
 realProviderCalls:0,unexpectedNetworkAttempts:networkAttempts,providerReceipts:'SYNTHETIC_FIXTURES_ONLY',actualProviderPricing:'NOT_CHECKED',actualProviderBilling:'NOT_CHECKED',identity:'SYNTHETIC_NOT_LIVE_CLERK',database:'LOCAL_PGLITE_WITH_REAL_QUOTA_MIGRATION_AND_CASE_RLS_FIXTURE',
 realHumanAcceptance:'NOT_MEASURED',liveAcceptance:'NOT_RUN',clinicalOrImplementationEffectiveness:'NOT_MEASURED',reliabilityEstablished:false,setupError,
 evidence:{ledger:relative(root,ledgerPath),ledgerSha256:sha(readFileSync(ledgerPath)),attempts:attempts.length,unexpectedFailures:attempts.filter(row=>!row.passed).map(row=>({id:row.id,fault:row.fault,failure:row.failure}))}};
writeFileSync(summaryPath,JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({state:summary.state,batches:batches.map(({seed,state,attempted,firstAttemptPassed})=>({seed,state,attempted,firstAttemptPassed})),summary:relative(root,summaryPath),sourceUnchanged,bound,liveAcceptance:'NOT_RUN'}));
if(!passed||(expectedRevision&&!bound))process.exitCode=1;
