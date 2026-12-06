import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import JSZip from 'jszip';
import {ECOSYSTEM_CAPABILITIES} from '../lib/ecosystem/catalog';
import {parseEngagement} from '../lib/ecosystem/contracts';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {FINLIT_CURRICULUM_SERVICE,FINLIT_MANIFEST_SERVICE,projectFinlitCurriculum,projectFinlitManifest,readFinlitCurriculum,readFinlitManifest} from '../lib/ecosystem/finlit-public-curriculum-adapter';
import {runPublicAdapter} from '../lib/ecosystem/public-adapters';
import {executeEngagement,engagementCoverage} from '../lib/ecosystem/orchestrator';
import {buildEngagementPackage} from '../lib/ecosystem/deliverables';
import {exportDocx} from '../lib/consultation-export';
import {dispatch} from '../app/api/mcp/dispatch';

const time='2026-12-06T12:00:00.000Z';
const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
const input=parseEngagement({problem:'Review financial literacy curriculum for school learning.',domains:['education'],audience:'Fictitious planning group',geography:{kind:'county',stateFips:'48',countyFips:'48453',label:'Fictitious county'},externalConsent:true});
const cap=(id:string)=>ECOSYSTEM_CAPABILITIES.find(c=>c.id===id)!;
const curriculum=cap(FINLIT_CURRICULUM_SERVICE.capabilityId),metadata=cap(FINLIT_MANIFEST_SERVICE.capabilityId);
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const budget=(fetcher:typeof fetch)=>new NetworkBudget(4,30000,262144,fetcher);
const module=(n=1)=>({_id:'synthetic-module-'+n,_creationTime:Date.parse('2026-01-01T00:00:00.000Z'),topicId:'synthetic_topic_'+n,level:'middle',title:'Fictitious learning module '+n,description:'Wholly invented curriculum description for a contract test.',estimatedMinutes:20,lessonCount:4,quizCount:1,order:n,isSeeded:true,videoIds:['public-video-placeholder'],keyConcepts:['Fictitious concept']});
const catalog=(n=1)=>({status:'success',value:Array.from({length:n},(_,i)=>module(i+1))});
const document=(n=1)=>({id:'node:synthetic-'+n,title:'Fictitious curated concept '+n,source_url:null,publisher:'FinLitSpark knowledge graph (internal, curated)',retrieved_at:'2026-01-01T00:00:00.000Z',content_sha256:hash('Wholly invented source '+n),tier:'INTERNAL'});
function manifest(n=1,truncated=false){const documents=Array.from({length:n},(_,i)=>document(i+1));return{platform:'finlitspark',schema:'iss-knowledge-manifest/1',corpus_version:hash(documents.map(d=>d.id+':'+d.content_sha256).join('\n')),generated_at:time,truncated,documents};}
const readers=[[curriculum,readFinlitCurriculum,catalog],[metadata,readFinlitManifest,manifest]] as const;

test('narrow public education bindings preserve the broader unresolved learning capability',()=>{
 for(const service of[FINLIT_CURRICULUM_SERVICE,FINLIT_MANIFEST_SERVICE]){
  const c=cap(service.capabilityId);assert.equal(c.transport,'PUBLIC_JSON');assert.equal(c.technicalState,'BOUND_READ_CONTRACT');assert.equal(c.dataClass,'PUBLIC');assert.equal(c.scope,service.scope);
 }
 assert.equal(cap('learning-and-workforce-intelligence').transport,'NOT_BOUND');
});

test('each reader enforces consent and the exact public scope before any egress',async()=>{
 const network=budget(async()=>{throw Error('Unexpected egress');});
 for(const[c,read]of readers){
  assert.equal((await read(c,{...input,externalConsent:false},network)).state,'CONSENT_REQUIRED');
  for(const change of[{endpoint:'https://different.example/api'},{platformId:'records'},{id:'unreviewed'},{transport:'INTERNAL_SERVICE' as const},{scope:'private-progress:read'},{dataClass:'PROTECTED_CLIENT' as const}])
   await assert.rejects(()=>read({...c,...change},input,network),/exact reviewed/);
 }
 assert.equal(network.requests,0);
});

test('actual adapter dispatch sends only the fixed public query or GET and retains exact response hashes',async()=>{
 for(const[c,,factory]of readers){
  const body=factory();let requests=0;
  const network=budget(async(raw,init)=>{
   requests++;assert.equal(String(raw),c.endpoint);assert.equal(init?.redirect,'error');assert.equal(init?.credentials,'omit');assert.equal(init?.cache,'no-store');
   assert.ok(!JSON.stringify(init).includes(input.problem));assert.ok(!JSON.stringify(init).includes(input.audience));assert.ok(!JSON.stringify(init).includes('48453'));
   const headers=new Headers(init?.headers);
   if(c.id===curriculum.id){assert.equal(init?.method,'POST');assert.equal(init?.body,JSON.stringify({name:'curriculum:listModules',args:{}}));assert.deepEqual([...headers.keys()],['accept','content-type']);}
   else{assert.equal(init?.method,'GET');assert.equal(init?.body,undefined);assert.deepEqual([...headers.keys()],['accept']);}
   return json(body);
  });
  const receipt=await runPublicAdapter(c,input,network);
  assert.equal(receipt.state,'RETURNED');assert.equal(requests,1);assert.equal(receipt.requestCount,1);assert.equal(receipt.responseSha256,hash(JSON.stringify(body)));
  assert.equal(receipt.privateDataTransferred,false);assert.equal(receipt.claimVerification,'NOT_PERFORMED');
  assert.ok(receipt.items.every(i=>i.data.receiverDeploymentVerified===false&&i.data.independentScientificEvidence===false&&i.data.learningEffectivenessEstablished===false));
 }
});

test('curriculum preserves complete descriptions and zero counts without converting estimates into outcomes',()=>{
 const value=catalog(2);value.value[0].estimatedMinutes=0;value.value[0].lessonCount=0;value.value[0].quizCount=0;
 value.value[1].description='Original description '+ 'x'.repeat(10001)+' FINLIT-FINAL-MARKER';
 const items=projectFinlitCurriculum(value,time);assert.equal(items.length,2);assert.equal(items[1].data.description,value.value[1].description);assert.match(items[1].summary,/FINLIT-FINAL-MARKER/);
 assert.equal(items[0].data.estimatedMinutes,0);assert.equal(items[0].data.quizCount,0);assert.equal(items[0].data.sourceUpdatedAt,null);
 assert.match(items[0].summary,/not observed learner time, completion or scores/);
 assert.ok(!JSON.stringify(items).includes('public-video-placeholder'));assert.ok(!JSON.stringify(items).includes('Fictitious concept'));
});

test('the actual empty public contracts remain empty source results and never imply learner inactivity',async()=>{
 for(const[c,read,factory]of readers){
  const receipt=await read(c,input,budget(async()=>json(factory(0))));assert.equal(receipt.state,'EMPTY_SOURCE_RESULT');assert.equal(receipt.items.length,0);assert.match(receipt.reason,/unknown/);assert.equal(receipt.requestCount,1);
 }
 const emptyTruncated=await readFinlitManifest(metadata,input,budget(async()=>json(manifest(0,true))));
 assert.equal(emptyTruncated.state,'EMPTY_SOURCE_RESULT');assert.match(emptyTruncated.reason,/truncation; the omitted document count is unknown/);
});

test('curriculum rejects schema drift, duplicates, unsafe values, private content and oversized or reordered catalogs',()=>{
 const changes:Array<(v:any)=>void>=[
  v=>{v.status='error';},v=>{v.progress=[];},v=>{v.value[0].studentId='private';},v=>{v.value.push({...v.value[0]});},
  v=>{v.value[0].level='adult';},v=>{v.value[0].estimatedMinutes='20';},v=>{v.value[0].quizCount=2;},v=>{v.value[0].lessonCount=-1;},
  v=>{v.value[0].description='MRN: wholly-fictitious-123';},v=>{v.value[0].title='Bearer '+ 'x'.repeat(40);},v=>{v.value[0].description='x'.repeat(16001);},
  v=>{v.value[0]._creationTime=Date.parse('2099-01-01T00:00:00Z');},v=>{v.value[0]._id='https://private.example';},v=>{v.value[0].isSeeded='true';},
  v=>{v.value[0].videoIds=['MRN: wholly-fictitious-123'];},v=>{v.value[0].keyConcepts=Array(101).fill('x');},v=>{v.value[1].order=0;},
 ];
 for(const change of changes){const value=catalog(2);change(value);assert.throws(()=>projectFinlitCurriculum(value,time));}
 assert.throws(()=>projectFinlitCurriculum(catalog(251),time),/no partial catalog/);
});

test('all public titles and descriptions reject credential URLs, plain credential assignments and normalized lookalikes',()=>{
 const sensitive=[
  'See https://user:secret@example.org/resource',
  'See https://example.org/?api_key=secret-value',
  'See https://example.org/#api_key=secret-value',
  'See https://example.org/#route?password=secret-value',
  'See https://example.org/#%74oken=secret-value',
  'api_key=secret-value','password: secret-value','token=secret-value',
  'ａｐｉ＿ｋｅｙ＝secret-value','ｈｔｔｐｓ：／／example.org／＃ｔｏｋｅｎ＝secret-value',
  'Ｓｔｕｄｅｎｔ ＩＤ： fictitious-private-123','ＭＲＮ： fictitious-private-123',
 ];
 for(const text of sensitive){
  for(const field of['title','description'] as const){const value=catalog();value.value[0][field]=text;assert.throws(()=>projectFinlitCurriculum(value,time),/withheld/);}
  const value=manifest();value.documents[0].title=text;assert.throws(()=>projectFinlitManifest(value,time),/withheld/);
 }
 const safe=catalog();safe.value[0].description='Ordinary public guide https://example.org/guide#eligibility';
 assert.equal(projectFinlitCurriculum(safe,time)[0].data.description,safe.value[0].description);
});

test('manifest retains source dates, missing external citations, lineage, per-document hashes and truncation',()=>{
 const source=manifest(2,true),result=projectFinlitManifest(source,time);
 assert.equal(result.items.length,2);assert.equal(result.sourceTruncated,true);assert.equal(result.corpusVersion,source.corpus_version);
 assert.deepEqual(result.items[0].data.sharedLineageIds,['finlitspark:first-party-curated']);assert.equal(result.items[0].data.source_url,null);
 assert.equal(result.items[0].data.sourceReportedRetrievedAt,source.documents[0].retrieved_at);assert.notEqual(result.items[0].retrievedAt,source.documents[0].retrieved_at);
 assert.equal(result.items[0].data.documentContentDigestVerified,false);assert.equal(result.items[0].data.corpusMetadataDigestMatched,true);assert.equal(result.items[0].data.sourceOmittedRecordCount,null);
 assert.match(result.items[0].summary,/not been checked against document content/);assert.match(result.items[0].summary,/omitted document count is unknown/);
});

test('manifest rejects false provenance, private/non-lesson entries, invalid times, ambiguous identities and changed corpus hashes',()=>{
 const changes:Array<(v:any)=>void>=[
  v=>{v.platform='other';},v=>{v.schema='iss-knowledge-manifest/2';},v=>{v.truncated='false';},v=>{v.userNotes=[];},v=>{v.corpus_version='a'.repeat(64);},
  v=>{v.documents[0].source_url='https://science.example/study';},v=>{v.documents[0].tier='EXTERNAL';},v=>{v.documents[0].publisher='An independent scientific source';},
  v=>{v.documents[0].id='chunk:private-note:synthetic';},v=>{v.documents[0].answer='private';},v=>{v.documents[0].title='MRN: wholly-fictitious-123';},
  v=>{v.documents[0].content_sha256='missing';},v=>{v.documents[0].retrieved_at='2026-02-31T00:00:00Z';},v=>{v.generated_at='2099-01-01T00:00:00Z';},
  v=>{v.documents.push(v.documents[0]);v.corpus_version=hash(v.documents.map((d:any)=>d.id+':'+d.content_sha256).join('\n'));},
 ];
 for(const change of changes){const value=manifest();change(value);assert.throws(()=>projectFinlitManifest(value,time));}
 assert.throws(()=>projectFinlitManifest(manifest(5001),time),/capacity/);
 const lesson:any=manifest();lesson.documents[0].id='chunk:lesson:synthetic';lesson.documents[0].publisher='FinLitSpark curriculum (internal)';lesson.corpus_version=hash(lesson.documents[0].id+':'+lesson.documents[0].content_sha256);
 assert.equal(projectFinlitManifest(lesson,time).items.length,1);
});

test('each reader keeps HTTP denial, malformed JSON, non-JSON, redirects and shared budgets explicit',async()=>{
 for(const[c,read,factory]of readers){
  for(const status of[401,403,429,503]){const b=budget(async()=>json({error:'Synthetic rejection'},status));await assert.rejects(()=>read(c,input,b),/HTTP/);assert.equal(b.requests,1);}
  await assert.rejects(()=>read(c,input,budget(async()=>new Response('<html>sign in</html>',{headers:{'content-type':'text/html'}}))),/not JSON/);
  await assert.rejects(()=>read(c,input,budget(async()=>new Response('{broken',{headers:{'content-type':'application/json'}}))),/not valid JSON/);
  await assert.rejects(()=>read(c,input,new NetworkBudget(0,30000,262144,async()=>json(factory()))),/exhausted/);
  await assert.rejects(()=>read(c,input,new NetworkBudget(1,30000,20,async()=>json(factory()))),/size budget/);
  const moved=json(factory());Object.defineProperty(moved,'redirected',{value:true});await assert.rejects(()=>read(c,input,budget(async()=>moved)),/unexpected origin/);
 }
});

test('actual orchestrator uses both fixed public reads without credentials and reports unresolved broader learning scope',async()=>{
 const result=await executeEngagement(input,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'DO-NOT-SEND-SUBJECT'},
  {env:{DIS_BUSINESS_MCP_RESOURCE_TOKEN:'DO-NOT-SEND-TOKEN'},fetcher:async(raw,init)=>{
   assert.ok(!JSON.stringify(init).includes('DO-NOT-SEND'));const url=String(raw);
   if(url===curriculum.endpoint)return json(catalog());if(url===metadata.endpoint)return json(manifest());return json({error:'Synthetic unrelated source unavailable'},503);
  }});
 for(const c of[curriculum,metadata])assert.equal(result.receipts.find(r=>r.capabilityId===c.id)?.state,'RETURNED');
 assert.equal(result.items.filter(i=>i.id.startsWith('finlit-')).length,2);assert.equal(result.outcomeState,'NOT_MEASURED');
 assert.ok(engagementCoverage(result).some(r=>r.capabilityId==='learning-and-workforce-intelligence'&&['DEFERRED_NOT_RUN','NOT_CONNECTED'].includes(r.state)));
});

test('public MCP planning exposes both bounded education options and performs no read',async()=>{
 const prior=globalThis.fetch;let n=0;globalThis.fetch=async()=>{n++;throw Error('Unexpected planning egress');};
 try{const rpc:any=await dispatch({jsonrpc:'2.0',id:'finlit-plan',method:'tools/call',params:{name:'dis_ecosystem_plan',arguments:{problem:input.problem,geography:input.geography}}});
  const plan=JSON.parse(rpc.result.content[0].text);assert.equal(plan.state,'PLAN_ONLY');assert.equal(plan.networkRequests,0);assert.equal(n,0);
  for(const c of[curriculum,metadata])assert.ok(plan.selected.some((s:any)=>s.id===c.id));
 }finally{globalThis.fetch=prior;}
});

test('full admitted curriculum descriptions reach the real package and Word export',async()=>{
 const value=catalog();value.value[0].description='Original public catalog '+ 'q'.repeat(10001)+' FINLIT-EXPORT-FINAL-MARKER';
 const result=await executeEngagement(input,{kind:'PUBLIC_ONLY'},{fetcher:async raw=>String(raw)===curriculum.endpoint?json(value):json({error:'Synthetic unavailable source'},503)});
 const pkg=buildEngagementPackage(result);assert.ok(pkg.documents.some(d=>d.body.includes(value.value[0].description)));
 const archive=await JSZip.loadAsync(await exportDocx(pkg));assert.match(await archive.file('word/document.xml')!.async('string'),/FINLIT-EXPORT-FINAL-MARKER/);
});
