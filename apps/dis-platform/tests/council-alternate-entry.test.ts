/** Actual route handlers and RLS storage with synthetic identity and inference.
 * No live sign-in, provider, clinical outcome or deployed acceptance is proved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {convene} from '../lib/council-engine';
import {councilModelFixture,syntheticReceipt,syntheticPlan} from './helpers/council-runtime-fixture';

type Fixture=typeof globalThis&{
 __alternateActor?:string|null;
 __alternateDb?:PGlite;
 __alternateCounts?:{identity:number;database:number;engine:number;research:number;inference:number;network:number};
 __alternateConvene?:(input:Parameters<typeof convene>[0])=>ReturnType<typeof convene>;
};
const fixture=globalThis as Fixture;
const origin='https://synthetic-council.test',owner='synthetic-council-owner',other='synthetic-other-owner';
const text='Inspect the original evidence with the owner. Record competing explanations and decide what to observe next; an effect has not been established [S1].';
const source={id:'S1',title:'Synthetic source fixture',url:'https://example.org/synthetic-source',doi:null,year:2025,abstract:'A qualitative account of local service constraints. Causal benefit and instrument validity remain unestablished.'};

test('alternate Council entry points preserve consent, quota, model identity and saved revision boundaries',async t=>{
 mkdirSync('test-results',{recursive:true});
 const directory=mkdtempSync(join(process.cwd(),'test-results/alternate-council-'));
 const output=join(directory,'routes.cjs'),db=new PGlite();await db.waitReady;
 const envKeys=[...Object.keys(councilModelFixture),'NODE_ENV','VERCEL_ENV','DIS_HOST_PRODUCTION','DIS_DATABASE_URL','DIS_PUBLIC_ORIGIN','DIS_AI_TRANSPORT','OPENROUTER_API_KEY','NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY','CLERK_SECRET_KEY'];
 const previousEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]])),previousFetch=globalThis.fetch;
 try{
  for(const key of envKeys)delete process.env[key];
  Object.assign(process.env,councilModelFixture,{NODE_ENV:'test',DIS_DATABASE_URL:'synthetic-pglite-only',DIS_PUBLIC_ORIGIN:origin,DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-router-token-only'});
  fixture.__alternateDb=db;fixture.__alternateCounts={identity:0,database:0,engine:0,research:0,inference:0,network:0};
  globalThis.fetch=async()=>{fixture.__alternateCounts!.network++;throw Error('Real network is forbidden in this synthetic test.');};
  await build({stdin:{contents:"export * as recheck from './app/api/cases/recheck/route'; export * as health from './app/api/council/health/route';",resolveDir:process.cwd(),loader:'ts'},outfile:output,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'explicit-synthetic-identity-storage-and-inference',setup(builder){
    builder.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'identity',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/postgres$/},()=>({path:'database',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/council-engine$/},()=>({path:'engine',namespace:'synthetic'}));
    builder.onLoad({filter:/.*/,namespace:'synthetic'},args=>({loader:'js',contents:args.path==='identity'
     ?'export async function auth(){globalThis.__alternateCounts.identity++;return {userId:globalThis.__alternateActor}}'
     :args.path==='engine'
     ?'export async function convene(input){globalThis.__alternateCounts.engine++;return globalThis.__alternateConvene(input)}'
     :`export function postgres(){
       globalThis.__alternateCounts.database++;
       const sql=(strings,...values)=>({text:strings.reduce((text,part,i)=>text+part+(i<values.length?'$'+(i+1):''),''),values});
       sql.transaction=async statements=>{const db=globalThis.__alternateDb;await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
        try{const rows=[];for(const statement of statements)rows.push((await db.query(statement.text,statement.values)).rows);await db.exec('COMMIT');return rows;}
        catch(error){await db.exec('ROLLBACK');throw error;}};return sql;
      }`
    }));
   }
  }]});
  const api=createRequire(import.meta.url)(output) as {recheck:{POST:(request:Request)=>Promise<Response>};health:{GET:()=>Promise<Response>}};
  await db.exec(readFileSync('tests/fixtures/casework-recovery-schema.sql','utf8'));
  await db.exec(readFileSync('db/010_council_usage.sql','utf8'));
  await db.query('INSERT INTO dis_subjects VALUES($1),($2)',[owner,other]);
  const workspace=String((await db.query<{id:string}>('INSERT INTO dis_workspaces(owner_subject,title) VALUES($1,$2) RETURNING id',[owner,'Synthetic recheck boundary'])).rows[0].id);
  const createCase=async(patch:{question?:string;playbook?:unknown}={})=>{
   const question=patch.question||'How should a local team investigate synthetic service coordination barriers?';
   const playbook=patch.playbook||{tasks:[{title:'Inspect competing explanations',done:false,evidence:'Synthetic observation: task evidence remains unverified.'}],metrics:[{label:'Observed access',observed:'Not yet measured',verified:false}],progressNotes:Array.from({length:9},(_,i)=>'Synthetic saved note '+(i+1))};
   return (await db.query<{id:string;version:number;report:any}>('INSERT INTO dis_casework(workspace_id,owner_subject,title,question,report,playbook) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb) RETURNING id,version,report',[workspace,owner,'Synthetic case only',question,JSON.stringify({state:'PRIOR_SYNTHETIC_REPORT',marker:'PRESERVE_PRIOR_REPORT'}),JSON.stringify(playbook)])).rows[0];
  };
  const payload=(item:{id:string;version:number})=>({id:item.id,version:item.version,externalTransferConsent:{allowed:true,caseId:item.id,caseVersion:item.version}});
  const call=async(body:unknown,actor:string|null=owner,requestOrigin:string|null=origin)=>{
   fixture.__alternateActor=actor;
   const response=await api.recheck.POST(new Request(origin+'/api/cases/recheck',{method:'POST',headers:{host:new URL(origin).host,'content-type':'application/json',...(requestOrigin?{origin:requestOrigin}:{})},body:JSON.stringify(body)}));
   const responseText=await response.text();
   return {status:response.status,body:JSON.parse(responseText),responseText};
  };
  const resetCounts=()=>{fixture.__alternateCounts={identity:0,database:0,engine:0,research:0,inference:0,network:0};};
  const noDispatch=()=>{assert.equal(fixture.__alternateCounts!.engine,0);assert.equal(fixture.__alternateCounts!.research,0);assert.equal(fixture.__alternateCounts!.inference,0);assert.equal(fixture.__alternateCounts!.network,0);};
  const quota=async()=>Number((await db.query<{n:number}>('SELECT COALESCE(sum(calls),0)::int AS n FROM dis_council_usage')).rows[0].n);
  const snapshot=async(id:string)=>(await db.query<{version:number;report:any}>('SELECT version,report FROM dis_casework WHERE id=$1',[id])).rows[0];
  let captured:Parameters<typeof convene>[0]|undefined,plannerFails=false,wrongModel=false;
  const inferencePayloads:string[]=[];
  fixture.__alternateConvene=async input=>{
   captured=input;let stage=0;
   return convene(input,{research:async()=>{fixture.__alternateCounts!.research++;return {sources:[source],status:'ABSTRACT_AND_METADATA'};},infer:async(_system,_prompt,model)=>{
    inferencePayloads.push(_prompt);
    fixture.__alternateCounts!.inference++;stage++;
    if(plannerFails&&stage===5)return {ok:false,text:'',error:'Synthetic planner failed'};
    return syntheticReceipt(wrongModel&&stage===3?'fixture/model-a:free':model,stage===5?syntheticPlan:text);
   }});
  };
  const item=await createCase();

  await t.test('preview health reads configuration without identity, database, source discovery or model calls',async()=>{
   resetCounts();process.env.VERCEL_ENV='preview';
   const response=await api.health.GET(),value=await response.json();
   assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
   assert.equal(value.state,'CONFIGURATION_ONLY');assert.equal(value.runtime.multiModelConfigured,true);assert.equal(value.availability,'NOT_CHECKED');
   assert.equal(value.release,undefined);assert.equal(value.callStatuses,undefined);
   for(const secret of [process.env.OPENROUTER_API_KEY!,...Object.values(councilModelFixture)])assert.ok(!JSON.stringify(value).includes(secret));
   assert.deepEqual(fixture.__alternateCounts,{identity:0,database:0,engine:0,research:0,inference:0,network:0});
   process.env.VERCEL_ENV='production';assert.equal((await api.health.GET()).status,404);delete process.env.VERCEL_ENV;
  });

  await t.test('unreleased identity, missing identity and foreign or absent origins cannot dispatch',async()=>{
   resetCounts();process.env.DIS_HOST_PRODUCTION='true';assert.equal((await call(payload(item))).status,503);delete process.env.DIS_HOST_PRODUCTION;
   assert.equal(fixture.__alternateCounts!.identity,0);
   for(const requestOrigin of [null,'https://foreign.test'])assert.equal((await call(payload(item),owner,requestOrigin)).status,403);
   assert.equal(fixture.__alternateCounts!.identity,0);
   assert.equal((await call(payload(item),null)).status,401);assert.equal(fixture.__alternateCounts!.database,0);noDispatch();
  });

  await t.test('permission must name the exact saved id and version and cannot carry replacement evidence',async()=>{
   resetCounts();
   for(const consent of [undefined,{allowed:false,caseId:item.id,caseVersion:1},{allowed:'true',caseId:item.id,caseVersion:1},{allowed:true,caseId:'00000000-0000-0000-0000-000000000000',caseVersion:1},{allowed:true,caseId:item.id,caseVersion:2}]){
    const response=await call({...payload(item),externalTransferConsent:consent});assert.equal(response.status,400);assert.equal(response.body.state,'CONSENT_REQUIRED');
   }
   assert.equal((await call({...payload(item),providedEvidence:[source]})).status,400);
   assert.equal(fixture.__alternateCounts!.database,0);assert.equal(await quota(),0);noDispatch();
  });

  await t.test('same-model configuration rejects before quota or saved-content retrieval',async()=>{
   resetCounts();process.env.AI_GATEWAY_RED_MODEL=councilModelFixture.AI_GATEWAY_PRIMARY_A_MODEL;
   const response=await call(payload(item));Object.assign(process.env,councilModelFixture);
   assert.equal(response.status,503);assert.equal(response.body.state,'COUNCIL_CONFIGURATION_REQUIRED');
   assert.equal(fixture.__alternateCounts!.database,0);assert.equal(await quota(),0);noDispatch();
  });

  await t.test('RLS owner isolation and exact saved-version retrieval precede quota and disclosure',async()=>{
   resetCounts();assert.equal((await call(payload(item),other)).status,409);
   assert.equal((await call(payload({...item,version:2}))).status,409);
   assert.equal(await quota(),0);noDispatch();
  });

  await t.test('private content beyond the former truncation point is blocked before quota and external calls',async()=>{
   resetCounts();const privateCase=await createCase({playbook:{tasks:[{title:'Synthetic private-record rejection control',done:false,evidence:'Synthetic filler. '.repeat(40)+' MRN: 12345678'}],metrics:[],progressNotes:[]}});
   const before=await snapshot(privateCase.id),response=await call(payload(privateCase));
   assert.equal(response.status,400);assert.equal(response.body.state,'PRIVATE_RECORD_INPUT_BLOCKED');
   assert.deepEqual(await snapshot(privateCase.id),before);assert.equal(await quota(),0);noDispatch();
  });

  await t.test('oversized complete progress is rejected without clipping late observations',async()=>{
   resetCounts();const large=await createCase({playbook:{tasks:[],metrics:[],progressNotes:['Synthetic context '.repeat(700)+'LATE_OBSERVATION']}});
   const before=await snapshot(large.id),response=await call(payload(large));
   assert.equal(response.status,413);assert.equal(response.body.state,'INPUT_TOO_LARGE');
   assert.deepEqual(await snapshot(large.id),before);assert.equal(await quota(),0);noDispatch();
  });

  await t.test('the shared investigation limit blocks repeated rechecks before any model or discovery call',async()=>{
   resetCounts();await db.query('INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES($1,CURRENT_DATE,20)',[owner]);
   const response=await call(payload(item));assert.equal(response.status,429);assert.equal(await quota(),20);noDispatch();
   await db.exec('DELETE FROM dis_council_usage');
  });

  await t.test('authorized saved revision executes all five actual engine stages with synthetic receipts and archives atomically',async()=>{
   resetCounts();const response=await call(payload(item));assert.equal(response.status,200,JSON.stringify(response.body));
   assert.equal(fixture.__alternateCounts!.engine,1);assert.equal(fixture.__alternateCounts!.research,1);assert.equal(fixture.__alternateCounts!.inference,5);assert.equal(fixture.__alternateCounts!.network,0);
   assert.match(captured!.prompt,/Synthetic saved note 1/);assert.match(captured!.prompt,/Synthetic saved note 9/);
   assert.equal(await quota(),1);assert.equal(response.body.case.version,2);assert.equal(response.body.historyRecorded,true);
   assert.equal(response.body.case.report.state,'PRELIMINARY_DELIBERATION');assert.equal(response.body.case.report.release.state,'DRAFT_REVIEW_REQUIRED');
   assert.equal(response.body.case.report.modelProvenance.multiModelVerified,true);assert.equal(response.body.case.report.modelProvenance.independentSystemsVerified,false);
   assert.deepEqual(response.body.case.report.callStatuses.map((row:any)=>row.stage),['primaryA','primaryB','challenge','synthesis','planner']);
   const archived=(await db.query<{payload:any}>("SELECT payload FROM dis_case_events WHERE case_id=$1 AND event_type='REASSESSMENT'",[item.id])).rows;
   assert.equal(archived.length,1);assert.equal(archived[0].payload.previousReport.marker,'PRESERVE_PRIOR_REPORT');
   const beforeCalls=fixture.__alternateCounts!.inference;
   assert.equal((await call(payload(item))).status,409,'a consent for revision 1 cannot recheck revision 2');assert.equal(fixture.__alternateCounts!.inference,beforeCalls);assert.equal(await quota(),1);
  });

  await t.test('saved measurement definitions and provenance reach every synthetic inference stage without turning missingness into zero',async()=>{
   resetCounts();inferencePayloads.length=0;
   const task={id:'synthetic-task',phase:'evidence',title:'Review referral completion',why:'A handoff does not establish completed care',success:'The responsible reviewer documents source limitations and acceptance criteria',owner:'Synthetic accountable reviewer',due:'2026-12-14',done:true,evidence:'Synthetic progress note; completion is user reported only',review:'Check acceptance at the next recorded review',sourceGapId:'synthetic-gap'};
   const metric={id:'synthetic-delay',label:'Time from referral to completed appointment',baseline:'22',target:'Agreed by the responsible team',observed:'17',unit:'days',verified:true,source:'https://example.org/synthetic-referral-method',observedAt:'2026-12-06'};
   const missing={id:'synthetic-unknown',label:'Follow-up outcome not yet observed',target:'To be agreed',observed:'',verified:false};
   const zero={id:'synthetic-zero',label:'Observed completed referrals',baseline:'Not measured',target:'To be agreed',observed:'0',unit:'completed referrals',verified:false,source:'Synthetic count fixture',observedAt:'2026-12-06'};
   const measured=await createCase({playbook:{tasks:[task],metrics:[metric,missing,zero],progressNotes:['Synthetic progress only; no actual clinical outcome.']}});
   const response=await call(payload(measured));assert.equal(response.status,200,JSON.stringify(response.body));
   assert.equal(inferencePayloads.length,5);assert.equal(fixture.__alternateCounts!.network,0);
   const encoded=captured!.prompt.split('Latest user-reported progress and observations (UNVERIFIED):\n')[1].split('\n\nReassess course of action')[0];
   const received=JSON.parse(encoded);
   assert.equal(received.status,'USER_REPORTED_UNVERIFIED');assert.equal(received.independentlyVerified,false);
   assert.match(received.interpretation,/Null, absent and blank values mean not supplied, not zero or no effect/);
   assert.match(received.interpretation,/verified flag records only the user's source-review attestation/);
   assert.match(received.interpretation,/done flag records user-reported task completion, not acceptance or effectiveness/);
   assert.deepEqual(received.tasks,[task]);assert.deepEqual(received.metrics[0],metric);
   assert.deepEqual(received.metrics[1],{...missing,baseline:null,unit:null,source:null,observedAt:null});
   assert.equal(received.metrics[1].observed,'');assert.equal(received.metrics[2].observed,'0','an actually recorded zero remains distinct from missing input');
   for(const prompt of inferencePayloads)assert.ok(prompt.includes(encoded),'complete definitions, provenance and uncertainty must reach each actual engine stage');
  });

  await t.test('recheck preserves native JSONB research values in the new report, archive and HTTP response',async()=>{
   const researchJson='{"sourceIndicators":[{"id":"synthetic-precision","value":9007199254740993}],"exactLarge":900719925474099312345,"nested":{"zero":0,"unknown":null},"text":"Keep evidence whitespace   and escaped quote: \\""}';
   const parsed=JSON.parse(researchJson);
   assert.notEqual(JSON.stringify(parsed),researchJson,'the ordinary parsed-object path changes at least one original numeric token');
   for(const wrapped of [false,true]){
    resetCounts();const researchCase=await createCase();
    await db.query("UPDATE dis_casework SET report=CASE WHEN $3::boolean THEN jsonb_build_object('state','SYNTHETIC_PRIOR_COUNCIL','retainedResearch',$2::jsonb) ELSE $2::jsonb END WHERE id=$1",[researchCase.id,researchJson,wrapped]);
    const before=(await db.query<{body:string}>('SELECT report::text AS body FROM dis_casework WHERE id=$1',[researchCase.id])).rows[0].body;
    const response=await call(payload(researchCase));assert.equal(response.status,200,JSON.stringify(response.body));
    const retained=(await db.query<{equal:boolean;exact_large:string;exact_indicator:string}>("SELECT report->'retainedResearch'=$2::jsonb AS equal,report->'retainedResearch'->>'exactLarge' AS exact_large,report->'retainedResearch'->'sourceIndicators'->0->>'value' AS exact_indicator FROM dis_casework WHERE id=$1",[researchCase.id,researchJson])).rows[0];
    assert.equal(retained.equal,true,'new assessment must retain the same JSONB research values');
    assert.equal(retained.exact_large,'900719925474099312345');assert.equal(retained.exact_indicator,'9007199254740993');
    assert.match(response.responseText,/900719925474099312345/);assert.match(response.responseText,/9007199254740993/);
    const archive=(await db.query<{body:string}>("SELECT (payload->'previousReport')::text AS body FROM dis_case_events WHERE case_id=$1 AND event_type='REASSESSMENT'",[researchCase.id])).rows;
    assert.equal(archive.length,1);assert.equal(archive[0].body,before);
    assert.equal(response.body.case.report.independentOutcomeVerified,false);assert.equal(response.body.case.report.interventionAuthorized,false);
   }
  });

  await t.test('newly retained measurement source fields receive the same private-content screening before quota',async()=>{
   resetCounts();const beforeQuota=await quota();
   const sensitive=await createCase({playbook:{tasks:[],metrics:[{id:'synthetic-screening',label:'Synthetic measure',baseline:'Not measured',target:'To be agreed',observed:'',unit:'Unknown',verified:false,source:'MRN: 12345678',observedAt:''}],progressNotes:[]}});
   const before=await snapshot(sensitive.id),response=await call(payload(sensitive));
   assert.equal(response.status,400);assert.equal(response.body.state,'PRIVATE_RECORD_INPUT_BLOCKED');
   assert.deepEqual(await snapshot(sensitive.id),before);assert.equal(await quota(),beforeQuota);noDispatch();
  });

  await t.test('a failed planner or substituted model cannot replace an existing assessment',async()=>{
   for(const failure of ['planner','identity']){
    resetCounts();const partial=await createCase(),before=await snapshot(partial.id);
    plannerFails=failure==='planner';wrongModel=failure==='identity';
    const response=await call(payload(partial));plannerFails=false;wrongModel=false;
    assert.equal(response.status,503);assert.equal(response.body.state,failure==='planner'?'INCOMPLETE':'MODEL_RECEIPT_INVALID');
    assert.deepEqual(await snapshot(partial.id),before);
    assert.equal((await db.query('SELECT * FROM dis_case_events WHERE case_id=$1',[partial.id])).rows.length,0);
    assert.equal(fixture.__alternateCounts!.network,0);
   }
  });
 }finally{
  globalThis.fetch=previousFetch;
  for(const[key,value]of Object.entries(previousEnv))if(value===undefined)delete process.env[key];else process.env[key]=value;
  delete fixture.__alternateActor;delete fixture.__alternateDb;delete fixture.__alternateCounts;delete fixture.__alternateConvene;
  await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
