/** Actual organization preview/execute routes, RLS and Council engine with
 * synthetic identity/retrieval/model receipts. No live provider is exercised. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,digest} from '../lib/organizations/service';
import {buildRosettaInquiryTransfer,type Inquiry} from '../lib/rosetta-public-inquiry';
import {buildPanoramaInquirySnapshot,type PanoramaInquirySnapshot} from '../lib/panorama-inquiry-transfer';
import {convene} from '../lib/council-engine';
import {councilModelFixture,syntheticReceipt,syntheticPlan} from './helpers/council-runtime-fixture';
import {approvedModel} from '../lib/approved-inference';
import {knowledgeProviderStatus,type KnowledgeProviderCatalog,type KnowledgeProvider,type KnowledgeProviderStatus} from '../lib/organizations/knowledge-provider';
import {validateKnowledgeAnswer,type KnowledgePassage,type KnowledgeAnswer} from '../lib/organizations/knowledge-passages';

const origin='https://synthetic-inquiry.test';
const source={id:'S1',title:'Synthetic source fixture',url:'https://example.org/synthetic-inquiry',doi:null,year:2025,abstract:'A qualitative description of local coordination. No causal benefit or instrument validity is established.'};
const answer='Inspect the original evidence with the owner. Record competing explanations and decide what to observe next; an effect has not been established [S1].';
const inquiry=():Inquiry=>({
 speaker:'Synthetic investigator',audience:'Synthetic local team',discipline:'Service coordination',question:'How should the team investigate competing explanations for the synthetic referral gap?',purpose:'Agree an accountable next observation without inferring an effect.',depth:'Research',terrain:'SYNTHETIC_CONTEXT_CANARY: several handoffs',atmosphere:'A changing local workload',activeIngredient:'A proposed coordination process',withoutIngredient:'The previous process',route:'Compare explanations before selecting a change',detour:'Investigate a different service boundary',recipientWords:'I understand that the outcome is unknown',delivererWords:'Review the original evidence first',mechanism:'A coordination hypothesis',transferReason:'A similar handoff may exist',transferLimit:'Different staffing may change the mechanism',
 observations:[
  {id:'design',name:'Designed referral process',reading:'SYNTHETIC_SELECTED_READING: a documented handoff',source:'SYNTHETIC_SOURCE_NAME: local process document',detects:'Documented expectations',misses:'Actual completion',scope:'One synthetic service',kind:'Designed',enabled:true},
  {id:'operation',name:'Operational completion count',reading:'No completed referral observed in this fictional example',source:'Synthetic count register',detects:'Recorded completion',misses:'Care outside this register',scope:'One synthetic period',kind:'Operational',enabled:true},
  {id:'excluded',name:'Deselected experience instrument',reading:'SYNTHETIC_EXCLUDED_ORIGINAL_ONLY',source:'SYNTHETIC_EXCLUDED_SOURCE_ONLY',detects:'Unselected experience',misses:'Unselected limit',scope:'Not selected',kind:'Experienced',enabled:false},
 ],
 strata:[{id:'zero',name:'Observed zero',observed:'0',eligible:'12',source:'Synthetic register',finding:'A recorded zero is not missing data'},{id:'unknown',name:'Unknown group',observed:'',eligible:'',source:'Not measured',finding:'The denominator remains unknown'}],
 gates:{Feasible:'unassessed',Reasonable:'unassessed',Acceptable:'unassessed',Sustainable:'unassessed',Implementable:'unassessed'},
});
type Fixture=typeof globalThis&{__inquiryCouncil?:{
 actor:string|null;as:<T>(actor:string,work:(q:Queryable)=>Promise<T>)=>Promise<T>;
 engine:typeof convene;research:()=>Promise<{sources:typeof source[];status:string}>;
 infer:(system:string,prompt:string,model:string)=>Promise<ReturnType<typeof syntheticReceipt>>;
 askCatalog:()=>Promise<{catalog:KnowledgeProviderCatalog;providers:KnowledgeProviderStatus[]}>;
 ask:(provider:KnowledgeProvider,transfer:string,passages:KnowledgePassage[])=>Promise<KnowledgeAnswer>;
}};
const fixture=globalThis as Fixture;

test('retained inquiry summaries enter only the exact consented Council preview and retain current-source guards',async t=>{
 mkdirSync('test-results',{recursive:true});const directory=mkdtempSync(join(process.cwd(),'test-results/inquiry-projection-'));
 const db=new PGlite(),originalFetch=globalThis.fetch;
 const keys=[...Object.keys(councilModelFixture),'NODE_ENV','VERCEL_ENV','DIS_HOST_PRODUCTION','DIS_DATABASE_URL','DIS_PUBLIC_ORIGIN','DIS_AI_TRANSPORT','OPENROUTER_API_KEY','NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY','CLERK_SECRET_KEY','DIS_ORG_ASK_ENABLED','DIS_ORG_ASK_OPENAI_MODEL','DIS_ORG_ASK_GEMINI_MODEL','DIS_ORG_ASK_TRANSPORT'];
 const saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 let network=0,research=0,inference=0,afterResearch:(()=>Promise<void>)|undefined,afterAsk:(()=>Promise<void>)|undefined;
 const prompts:string[]=[],askTransfers:string[]=[];let queue=Promise.resolve();
 async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{
  const job=queue.then(async()=>{
   await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
   try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const value=await work(db as Queryable);await db.exec('COMMIT');return value;}
   catch(error){await db.exec('ROLLBACK');throw error;}
  });queue=job.then(()=>{},()=>{});return job;
 }
 const act=(actor:string,input:any)=>as(actor,q=>actOnOrganization(q,actor,input));
 const reset=()=>{research=0;inference=0;prompts.length=0;askTransfers.length=0;afterResearch=undefined;afterAsk=undefined;};
 try{
  for(const key of keys)delete process.env[key];
  Object.assign(process.env,councilModelFixture,{NODE_ENV:'test',DIS_DATABASE_URL:'synthetic-pglite-only',DIS_PUBLIC_ORIGIN:origin,DIS_AI_TRANSPORT:'openrouter',OPENROUTER_API_KEY:'synthetic-token-only',DIS_ORG_ASK_ENABLED:'true',DIS_ORG_ASK_OPENAI_MODEL:'openai/synthetic:free'});
  globalThis.fetch=async()=>{network++;throw Error('Real network is forbidden in this synthetic test.');};
  fixture.__inquiryCouncil={actor:'alice',as,engine:convene,
   research:async()=>{research++;await afterResearch?.();return{sources:[source],status:'ABSTRACT_AND_METADATA'};},
   infer:async(system,prompt,model)=>{inference++;prompts.push(prompt);return syntheticReceipt(model,system.includes('Return ONLY a JSON object')?syntheticPlan:answer);},
   askCatalog:async()=>{
    const configuration=approvedModel({...process.env,AI_GATEWAY_MODEL:process.env.DIS_ORG_ASK_OPENAI_MODEL});assert.ok(configuration);
    const catalog:KnowledgeProviderCatalog={gpt:{ok:true,configuration,contextLength:131072,catalogSha256:'a'.repeat(64),checkedAt:Date.now()}};
    return{catalog,providers:[knowledgeProviderStatus('gpt',process.env,catalog),knowledgeProviderStatus('gemini',process.env,catalog)]};
   },
   ask:async(_provider,transfer,passages)=>{
    askTransfers.push(transfer);await afterAsk?.();
    return validateKnowledgeAnswer({claims:[{text:'The selected plan proposes an investigation.',citations:[{id:passages[0].id,quote:passages[0].text.slice(0,300)}]}],questions:[],unknowns:[]},passages);
   },
  };
  const output=join(directory,'route.cjs');
  await build({stdin:{contents:"export * as council from './app/api/organizations/council/route'; export * as ask from './app/api/organizations/ask/route';",resolveDir:process.cwd(),loader:'ts'},outfile:output,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'explicit-synthetic-identity-storage-and-provider',setup(builder){
    builder.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'identity',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/organizations\/database$/},()=>({path:'database',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/integrated-research$/},()=>({path:'research',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/council-engine$/},()=>({path:'engine',namespace:'synthetic'}));
    builder.onResolve({filter:/\/lib\/organizations\/knowledge-provider$/},()=>({path:'ask-provider',namespace:'synthetic'}));
    builder.onLoad({filter:/.*/,namespace:'synthetic'},args=>({loader:'js',contents:args.path==='identity'
     ?'export async function auth(){return {userId:globalThis.__inquiryCouncil.actor}}'
     :args.path==='database'?'export function inOrganizationTransaction(actor,work){return globalThis.__inquiryCouncil.as(actor,work)}'
     :args.path==='research'?'export function integratedCouncilResearch(){return globalThis.__inquiryCouncil.research()}'
     :args.path==='ask-provider'?'export function observedKnowledgeProviders(){return globalThis.__inquiryCouncil.askCatalog()}; export function askKnowledgeProvider(...args){return globalThis.__inquiryCouncil.ask(...args)}'
     :'export function convene(...args){return globalThis.__inquiryCouncil.engine(...args)}; export function infer(...args){return globalThis.__inquiryCouncil.infer(...args)}'
    }));
   }
  }]});
  const api=createRequire(import.meta.url)(output) as Record<'council'|'ask',{POST:(req:Request)=>Promise<Response>}>;
  await db.waitReady;await db.exec('CREATE ROLE dis_app_safe NOLOGIN NOSUPERUSER NOBYPASSRLS;');
  await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/010_council_usage.sql','utf8'));
  const org:any=await act('alice',{action:'create',name:'Synthetic retained-inquiry review',displayName:'Alice'});
  const other:any=await act('outside',{action:'create',name:'Synthetic separate tenant',displayName:'Outside'});
  for(const subject of ['bob','viewer']){await act(subject,{action:'request-membership',organizationId:org.id,displayName:subject,note:'Synthetic request'});await act('alice',{action:'admit-member',organizationId:org.id,subject,role:subject==='viewer'?'viewer':'contributor'});}
  const call=async(input:unknown,actor:string|null='alice',route:'council'|'ask'='council')=>{
   fixture.__inquiryCouncil!.actor=actor;
   const response=await api[route].POST(new Request(origin+'/api/organizations/'+route,{method:'POST',headers:{host:new URL(origin).host,origin,'content-type':'application/json'},body:JSON.stringify(input)}));
   return{status:response.status,body:await response.json()};
  };
  async function proposal(q=inquiry(),corrupt?:(snapshot:PanoramaInquirySnapshot)=>Promise<unknown>|unknown){
   const bundle=await buildRosettaInquiryTransfer(q),imported:any=await act('bob',{action:'import-panorama-inquiry',organizationId:org.id,requestId:randomUUID(),confirmedPublicAggregate:true,bundle});
   const report=structuredClone(imported.body.report);report.sections.recommendation='Review source limitations and agree the next observation before selecting a change.';
   const draft:any=await act('bob',{action:'save-draft',organizationId:org.id,id:imported.id,version:imported.version,report});
   let shared:any;
   if(corrupt){
    // Privileged synthetic fixture insertion models an invalid stored attachment;
    // production imports/sharing remain fully validated and immutable.
    const body={report:draft.body.report,panoramaInquiry:await corrupt(structuredClone(draft.body.panoramaInquiry)),contributors:['bob'],sourceIds:[]};
    shared=(await db.query("INSERT INTO dis_organization_records(id,organization_id,owner_subject,last_editor,kind,title,body,digest,visibility) VALUES($1,$2,'bob','bob','submission',$3,$4::jsonb,$5,'organization') RETURNING *",[randomUUID(),org.id,'Synthetic stored-source fixture',JSON.stringify(body),digest(body)])).rows[0];
   }else shared=await act('bob',{action:'submit',organizationId:org.id,id:draft.id,version:draft.version,confirmedInquirySharing:true,confirmedInquirySha256:draft.body.panoramaInquiry.custody.bundleSha256});
   const target:any=await act('alice',{action:'reconcile',organizationId:org.id,selected:[{id:shared.id,version:shared.version}],title:'Synthetic inquiry proposal'});
   for(const row of [shared,target])for(const subject of new Set<string>([row.owner_subject,...(row.body.contributors||[])]))await act(subject,{action:'consent',organizationId:org.id,id:row.id,version:row.version,allowed:true});
   return{bundle,draft,source:shared,target};
  }
  const preview=(f:any,actor:string|null='alice')=>call({action:'prepare',organizationId:org.id,targetId:f.target.id,version:f.target.version,section:'all'},actor);
  const execute=(p:any,patch:Record<string,unknown>={},actor:string|null='alice')=>call({action:'execute',organizationId:org.id,id:p.id,transferHash:p.transferHash,externalConsent:true,...patch},actor);
  const usage=async()=>Number((await db.query<{n:number}>('SELECT COALESCE(sum(calls),0)::int AS n FROM dis_council_usage')).rows[0].n);
  const jobCount=async()=>Number((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_organization_review_jobs')).rows[0].n);

  await t.test('preview contains selected readings, sources, counts and limitations; originals and excluded readings remain retained',async()=>{
   reset();const f=await proposal(),response=await preview(f);assert.equal(response.status,200,JSON.stringify(response.body));
   const p=response.body.preview,payload=JSON.parse(p.transfer),projection=payload.retainedInquiryProjections[0];
   assert.equal(payload.retainedInquiryProjections.length,1);assert.equal(projection.sourceRecord.id,f.source.id);assert.equal(projection.sourceRecord.version,f.source.version);assert.equal(projection.sourceRecord.digest,f.source.digest);
   assert.equal(projection.bundleSha256,f.source.body.panoramaInquiry.custody.bundleSha256);assert.equal(projection.origin.verification,'USER_REPORTED_NOT_AUTHENTICATED');
   assert.equal(projection.coverage.projectedSummaryCount,f.bundle.records.length);assert.equal(projection.coverage.omittedSummaryCount,0);assert.equal(projection.coverage.originalPayloadsTransferred,false);assert.equal(projection.coverage.originalPayloadsOmitted,f.bundle.records.length);
   assert.match(projection.status,/UNVERIFIED/);assert.match(projection.notice,/duplicate origins and source references are not independent corroboration/);
   for(const marker of ['SYNTHETIC_CONTEXT_CANARY','SYNTHETIC_SELECTED_READING','SYNTHETIC_SOURCE_NAME','Could miss: Actual completion','Observed numerator: 0','Eligible denominator: 12','Observed numerator: Not supplied','Eligible denominator: Not supplied','EXCLUDED FROM CURRENT ANALYSIS'])assert.ok(p.transfer.includes(marker),marker);
   assert.doesNotMatch(p.transfer,/SYNTHETIC_EXCLUDED_ORIGINAL_ONLY|SYNTHETIC_EXCLUDED_SOURCE_ONLY|"payloadJson"|"actorReported"/);
   assert.ok(JSON.stringify(f.source.body.panoramaInquiry).includes('SYNTHETIC_EXCLUDED_ORIGINAL_ONLY'));
   assert.deepEqual(payload.retainedEvidence,[],'imported summaries are not promoted into retrieved primary evidence');
   assert.equal(research,0);assert.equal(inference,0);
   const executed=await execute(p);assert.equal(executed.status,200,JSON.stringify(executed.body));assert.equal(executed.body.receipt.body.result.state,'PRELIMINARY_DELIBERATION');
   assert.equal(research,1);assert.equal(inference,5);assert.ok(prompts.every(prompt=>prompt.includes(p.transfer)),'all five synthetic model stages receive the exact preview');
   assert.ok(prompts.every(prompt=>!prompt.includes('SYNTHETIC_EXCLUDED_ORIGINAL_ONLY')));
   assert.equal(executed.body.receipt.body.approvalGranted,false);
  });

  await t.test('missing consent, wrong preview hash, identity and tenant failures dispatch nothing',async()=>{
   reset();const f=await proposal(),prepared=(await preview(f)).body.preview,before=await usage();
   assert.equal((await execute(prepared,{externalConsent:false})).status,403);
   assert.equal((await execute(prepared,{transferHash:'0'.repeat(64)})).status,403);
   assert.equal((await execute(prepared,{},null)).status,401);
   assert.equal((await execute(prepared,{},'viewer')).status,403);
   assert.equal((await execute(prepared,{organizationId:other.id})).status,404);
   await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:false});
   assert.equal((await execute(prepared)).status,403);
   const current=await preview(f);assert.equal(current.status,200);assert.ok(current.body.preview.missingConsents.some((item:any)=>item.recordId===f.source.id));
   assert.equal(await usage(),before);assert.equal(research,0);assert.equal(inference,0);
  });

  await t.test('withdrawal after preview blocks execution through the existing current-source traversal',async()=>{
   reset();const f=await proposal(),p=(await preview(f)).body.preview,before=await usage();
   await act('bob',{action:'withdraw',organizationId:org.id,id:f.source.id,version:f.source.version});
   assert.equal((await execute(p)).status,404);assert.equal(await usage(),before);assert.equal(research,0);assert.equal(inference,0);
  });

  await t.test('malformed snapshots, altered summaries or originals and valid foreign custody fail before a job or provider call',async()=>{
   const corruptions=[
    (_snapshot:PanoramaInquirySnapshot)=>({invalid:true}),
    (snapshot:PanoramaInquirySnapshot)=>{snapshot.bundle.records[0].summary+=' ALTERED_WITHOUT_NEW_FINGERPRINT';return snapshot;},
    (snapshot:PanoramaInquirySnapshot)=>{snapshot.bundle.records[0].payloadJson+=' ';return snapshot;},
    (snapshot:PanoramaInquirySnapshot)=>buildPanoramaInquirySnapshot(snapshot.bundle,{requestId:randomUUID(),organizationId:other.id,receivedBy:'bob'}),
   ];
   for(const corrupt of corruptions){
    reset();const f=await proposal(inquiry(),corrupt),before=await jobCount(),quota=await usage(),response=await preview(f);
    assert.equal(response.status,409,JSON.stringify(response.body));assert.equal(await jobCount(),before);assert.equal(await usage(),quota);assert.equal(research,0);assert.equal(inference,0);
   }
  });

  await t.test('Council rejects a complete projection over 36KB while Ask retains its separate consent-bound passage workflow',async()=>{
   reset();const q=inquiry();q.terrain='SYNTHETIC_INQUIRY_SUMMARY_ONLY';q.observations=Array.from({length:8},(_,i)=>({...q.observations[0],id:'large-'+i,name:'Synthetic long instrument '+i,reading:'é'.repeat(4000)}));
   const f=await proposal(q),before=await jobCount(),quota=await usage(),response=await preview(f);
   assert.equal(response.status,413);assert.match(response.body.error,/no content was silently truncated/);assert.equal(await jobCount(),before);assert.equal(await usage(),quota);assert.equal(research,0);assert.equal(inference,0);
   const prepareAsk=()=>call({action:'prepare',organizationId:org.id,targetId:f.target.id,version:f.target.version,question:'What referral gap should be investigated?',provider:'gpt'},'alice','ask');
   const executeAsk=(p:any)=>call({action:'execute',organizationId:org.id,id:p.id,transferHash:p.transferHash,externalConsent:true},'alice','ask');
   const prepared=await prepareAsk();assert.equal(prepared.status,200,JSON.stringify(prepared.body));
   const p=prepared.body.preview;assert.equal(p.canExecute,true);assert.ok(Buffer.byteLength(p.transfer)<40000);assert.equal(p.retrieval.layer,'PASSAGES');
   assert.doesNotMatch(p.transfer,/retainedInquiryProjections|SYNTHETIC_INQUIRY_SUMMARY_ONLY|"payloadJson"|"actorReported"|é{20}/);
   const completed=await executeAsk(p);assert.equal(completed.status,200,JSON.stringify(completed.body));assert.equal(completed.body.receipt.body.result.state,'DRAFT_WITH_CITATIONS');
   assert.equal(askTransfers.length,1);assert.equal(askTransfers[0],p.transfer);assert.equal(completed.body.receipt.body.stale,false);
   const second=(await prepareAsk()).body.preview;
   await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:false});
   const priorUsage=await usage();assert.equal((await executeAsk(second)).status,403);assert.equal(askTransfers.length,1);assert.equal(await usage(),priorUsage);
   await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:true});
   const third=(await prepareAsk()).body.preview;
   afterAsk=async()=>{await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:false});};
   const withheld=await executeAsk(third);assert.equal(withheld.status,200,JSON.stringify(withheld.body));assert.equal(withheld.body.receipt.body.result.state,'FAILED');
   assert.equal(withheld.body.receipt.body.stale,true);assert.deepEqual(withheld.body.receipt.body.sourceManifest,[]);assert.deepEqual(withheld.body.receipt.body.retrieval.passages,[]);
   assert.deepEqual(withheld.body.receipt.body.result.claims,[]);assert.equal(research,0);assert.equal(inference,0);
  });

  await t.test('private-record patterns in a selected summary receive the actual engine screen before any outbound call',async()=>{
   reset();const q=inquiry();q.observations[0].reading='MRN: SYNTHETIC123';
   const f=await proposal(q),p=(await preview(f)).body.preview,response=await execute(p);
   assert.equal(response.status,200);assert.equal(response.body.receipt.body.result.state,'PRIVATE_RECORD_INPUT_BLOCKED');
   assert.equal(research,0);assert.equal(inference,0);assert.equal(response.body.approvalGranted,false);
  });

  await t.test('consent revoked after retrieval prevents the next model wave and withholds all returned content',async()=>{
   reset();const f=await proposal(),p=(await preview(f)).body.preview;
   afterResearch=async()=>{await act('bob',{action:'consent',organizationId:org.id,id:f.source.id,version:f.source.version,allowed:false});};
   const response=await execute(p);assert.equal(response.status,200,JSON.stringify(response.body));
   assert.equal(research,1);assert.equal(inference,0);assert.equal(response.body.receipt.body.result.state,'WITHHELD');
   assert.equal(response.body.receipt.body.request,null);assert.deepEqual(response.body.receipt.body.sourceManifest,[]);
   assert.doesNotMatch(JSON.stringify(response.body),/SYNTHETIC_CONTEXT_CANARY|SYNTHETIC_SELECTED_READING|SYNTHETIC_EXCLUDED_ORIGINAL_ONLY/);
  });
  assert.equal(network,0,'only synthetic retrieval and provider adapters were used');
 }finally{
  globalThis.fetch=originalFetch;for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;
  delete fixture.__inquiryCouncil;await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
