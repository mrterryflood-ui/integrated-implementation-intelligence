import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import JSZip from 'jszip';
import {ECOSYSTEM_CAPABILITIES,PLATFORM_CATALOG} from '../lib/ecosystem/catalog';
import {parseEngagement,type Capability,type Geography} from '../lib/ecosystem/contracts';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {CHILDCORE_DIRECTORY_SERVICE as SERVICE,projectChildcoreDirectory,readChildcoreDirectory} from '../lib/ecosystem/childcore-public-directory-adapter';
import {runPublicAdapter} from '../lib/ecosystem/public-adapters';
import {executeEngagement} from '../lib/ecosystem/orchestrator';
import {createContinuation,advanceContinuation,continuationResult} from '../lib/ecosystem/continuation';
import {buildEngagementPackage} from '../lib/ecosystem/deliverables';
import {exportDocx} from '../lib/consultation-export';
import {dispatch} from '../app/api/mcp/dispatch';

const input=parseEngagement({problem:'Assess public childcare provider directory leads for a community planning discussion.',audience:'Synthetic local planning group',domains:['education'],geography:{kind:'county',stateFips:'48',countyFips:'48453'},externalConsent:true});
const cap=ECOSYSTEM_CAPABILITIES.find(c=>c.id===SERVICE.capabilityId)!;
const time='2026-12-06T22:37:05.032Z';
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
const budget=(fetcher:typeof fetch)=>new NetworkBudget(1,30000,262144,fetcher);
function provider(id=1){return{_id:'syntheticProvider'+id,name:'Synthetic public childcare lead '+id,providerType:'childcare',address:'EXCLUDED-STREET-ADDRESS',city:'Synthetic city',state:'TX',zipCode:'78701',
 agesServed:'Ages 3 to 5, source-reported',fundingSources:['Synthetic program'],qualityRating:'Unverified source label',acceptsSubsidy:false,languagesServed:['English'],source:'Synthetic public directory source',
 phone:'EXCLUDED-PHONE',lat:31.123456,lng:-97.123456,capacity:42,currentEnrollment:2,capacityInfant:3,capacityToddler:4,capacityPreschool:5,
 scheduleEarliestDropoff:'EXCLUDED-EARLY',scheduleLatestPickup:'EXCLUDED-LATE',scheduleWeekends:true};}
const page=(records:unknown[]= [provider()])=>({status:'success',value:records});

test('ChildCORE is a narrow public directory; existing readers and adult financial-tool identity remain intact',()=>{
 assert.equal(cap.transport,'PUBLIC_JSON');assert.equal(cap.technicalState,'BOUND_READ_CONTRACT');assert.equal(cap.requiresGeography,false);assert.equal(cap.dataClass,'PUBLIC');
 for(const id of['census-community-baseline','veteran-public-resource-directory','mental-health-public-resource-directory','community-firearm-count-comparison','location-hazard-intelligence','continuity-and-emergency-intelligence'])assert.equal(ECOSYSTEM_CAPABILITIES.find(c=>c.id===id)!.transport,'PUBLIC_JSON');
 assert.equal(ECOSYSTEM_CAPABILITIES.find(c=>c.id==='learning-and-workforce-intelligence')!.transport,'NOT_BOUND');
 const education=PLATFORM_CATALOG.find(p=>p.id==='education')!;
 assert.ok(education.repositories.includes('mrterryflood-ui/tradespark-pro'));assert.match(education.name,/TradeSpark Pro/);assert.doesNotMatch(education.name,/workforce/);
 assert.match(education.contribution,/adult self-directed financial software/);assert.match(education.contribution,/shared account authority are not established/);
});
test('exact binding and renewed consent are checked before any directory egress',async()=>{
 let calls=0;const network=budget(async()=>{calls++;throw Error('No egress expected')});
 assert.equal((await readChildcoreDirectory(cap,{...input,externalConsent:false},network)).state,'CONSENT_REQUIRED');
 const changes:Partial<Capability>[]=[{id:'agent-invocation-assurance'},{platformId:'records'},{transport:'INTERNAL_SERVICE'},{endpoint:SERVICE.endpoint+'?path=private'},{endpoint:'https://unreviewed.example/api/query'}];
 for(const changed of changes)await assert.rejects(()=>readChildcoreDirectory({...cap,...changed},input,network),/exact reviewed/);
 assert.equal(calls,0);assert.equal(network.requests,0);
});
test('actual dispatcher sends one fixed anonymous query with no question, geography, cookies or credentials',async()=>{
 const body=page();let calls=0;
 const receipt=await runPublicAdapter(cap,input,budget(async(raw,init)=>{
  calls++;assert.equal(String(raw),SERVICE.endpoint);assert.equal(init?.method,'POST');assert.equal(init?.credentials,'omit');assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store');
  assert.deepEqual([...new Headers(init?.headers).entries()],[['accept','application/json'],['content-type','application/json']]);
  assert.deepEqual(JSON.parse(String(init?.body)),{path:'public:browseProviders',args:{limit:100},format:'json'});
  assert.ok(!JSON.stringify(init).includes(input.problem));assert.ok(!JSON.stringify(init).includes('48453'));
  return json(body);
 }));
 assert.equal(calls,1);assert.equal(receipt.state,'RETURNED');assert.equal(receipt.requestCount,1);assert.equal(receipt.httpStatus,200);
 assert.equal(receipt.responseSha256,createHash('sha256').update(JSON.stringify(body)).digest('hex'));assert.equal(receipt.privateDataTransferred,false);assert.equal(receipt.claimVerification,'NOT_PERFORMED');
});
test('all geographic input kinds remain explicitly unfiltered with identical public request bodies',async()=>{
 const geographies:Geography[]=[{kind:'unspecified'},{kind:'postal-code',zcta:'78701'},{kind:'zcta',zcta:'78701'},{kind:'county',countyFips:'48453',stateFips:'48'},{kind:'city',stateFips:'48',placeFips:'05000'},{kind:'point',latitude:30,longitude:-97}];
 const requests:string[]=[];
 for(const geography of geographies){const receipt=await readChildcoreDirectory(cap,{...input,geography},budget(async(_raw,init)=>{requests.push(String(init?.body));return json(page())}));assert.equal(receipt.items[0].data.geographicMatchPerformed,false);assert.match(receipt.items[0].geography,/not a match to the requested city, county, postal ZIP, Census ZCTA/);}
 assert.equal(new Set(requests).size,1);
});
test('allowlisted projection excludes contact, precise location, enrollment, capacity and schedules',()=>{
 const item=projectChildcoreDirectory(page(),time)[0];
 assert.equal(item.data.resourceId,'syntheticProvider1');assert.equal(item.data.sourceAcceptsSubsidy,false);assert.equal(item.data.sourceQualityRating,'Unverified source label');assert.equal(item.data.sourcePostalCode,'78701');
 assert.equal(item.data.sourceTotal,null);assert.equal(item.data.additionalRecordsNotRetrieved,null);assert.equal(item.data.sourceUpdatedAt,null);assert.equal(item.data.sourceVerifiedAt,null);
 assert.equal(item.data.receiverDeploymentVerified,false);assert.equal(item.data.availabilityVerified,false);assert.equal(item.data.eligibilityVerified,false);
 const serialized=JSON.stringify(item);
 for(const marker of['EXCLUDED-STREET-ADDRESS','EXCLUDED-PHONE','EXCLUDED-EARLY','EXCLUDED-LATE','31.123456','-97.123456'])assert.ok(!serialized.includes(marker));
 assert.match(item.summary,/not been independently verified/);
 const optional:any=provider();for(const key of['qualityRating','acceptsSubsidy','languagesServed','source'])delete optional[key];
 const sparse=projectChildcoreDirectory(page([optional]))[0];assert.equal(sparse.data.sourceQualityRating,null);assert.equal(sparse.data.sourceAcceptsSubsidy,null);assert.equal(sparse.data.languagesServed,null);assert.equal(sparse.data.sourceLabel,null);
});
test('all 100 admitted records and complete source labels are retained with unknown additional coverage',async()=>{
 const rows=Array.from({length:100},(_,i)=>provider(i+1));rows[99].source='Original public source label '+ 'x'.repeat(3000)+' CHILDCORE-FULL-SOURCE-END';
 const receipt=await readChildcoreDirectory(cap,input,budget(async()=>json(page(rows))));assert.equal(receipt.items.length,100);
 assert.equal(receipt.items[99].data.sourceLabel,rows[99].source);assert.ok(receipt.items[99].summary.includes(rows[99].source));
 assert.equal(receipt.items[99].data.projectionTruncated,false);assert.equal(receipt.items[99].data.requestLimit,100);assert.equal(receipt.items[99].data.sourceScanLimit,500);
 assert.equal(new Set(receipt.items.map(item=>item.url)).size,1);assert.match(receipt.reason,/total and additional records are unknown/);assert.ok(receipt.limitations.some(l=>l.includes('500 rows before public filtering')));
});
test('verified empty envelope is empty source evidence, never zero local need or service availability',async()=>{
 for(const body of[page([]),{...page([]),logLines:[]}]){const receipt=await readChildcoreDirectory(cap,input,budget(async()=>json(body)));assert.equal(receipt.state,'EMPTY_SOURCE_RESULT');assert.equal(receipt.items.length,0);assert.match(receipt.reason,/local service availability and total directory coverage remain unknown/);}
});
test('source errors, logs, duplicate rows, unsupported fields and overflow fail closed without partial evidence',()=>{
 const changes=[(p:any)=>{p.status='error';p.errorMessage='DO-NOT-ECHO-PRIVATE';},(p:any)=>{p.logLines=['DO-NOT-ECHO-PRIVATE'];},(p:any)=>{p.logLines=null;},(p:any)=>{p.privateRows=[];},(p:any)=>{p.value={};},(p:any)=>{p.value.push(p.value[0]);},(p:any)=>{p.value[0].children=[{name:'private'}];},(p:any)=>{p.value[0].name='x'.repeat(301);},(p:any)=>{p.value[0].source='x'.repeat(4001);},(p:any)=>{p.value[0].acceptsSubsidy='false';},(p:any)=>{p.value[0]._id='../private';},(p:any)=>{delete p.value[0].fundingSources;}];
 for(const change of changes){const body:any=page();change(body);assert.throws(()=>projectChildcoreDirectory(body),error=>{assert.ok(error instanceof Error);assert.ok(!error.message.includes('DO-NOT-ECHO'));return true;});}
 assert.throws(()=>projectChildcoreDirectory(page(Array.from({length:101},(_,i)=>provider(i+1)))),/no partial list/);
});
test('private identifiers, credentials and credential-bearing source URLs are withheld',()=>{
 for(const source of['MRN: synthetic-private-123','Child ID: synthetic-private-123','Family ID: synthetic-private-123','Student DOB: 2016-01-01','Bearer '+ 'x'.repeat(40),'https://user:password@example.org/info','https://example.org/info?%61pi_key=secret','https://example.org/#access_token=secret','https://example.org/#route?password=secret'])assert.throws(()=>projectChildcoreDirectory(page([{...provider(),source}])),/withheld/);
 assert.equal(projectChildcoreDirectory(page([{...provider(),source:'https://example.org/provider#public-details'}])).length,1);
});
test('transport rejects auth failures, redirects, non-JSON content and exhausted request/byte budgets',async()=>{
 for(const status of[401,403,429,503])await assert.rejects(()=>readChildcoreDirectory(cap,input,budget(async()=>json({error:'DO-NOT-ECHO-PRIVATE'},status))),/HTTP/);
 await assert.rejects(()=>readChildcoreDirectory(cap,input,budget(async()=>new Response('<html>sign in</html>',{headers:{'content-type':'text/html'}}))),/not JSON/);
 await assert.rejects(()=>readChildcoreDirectory(cap,input,new NetworkBudget(0,30000,262144,async()=>json(page()))),/exhausted/);
 await assert.rejects(()=>readChildcoreDirectory(cap,input,new NetworkBudget(1,30000,20,async()=>json(page()))),/size budget/);
 const redirected=json(page());Object.defineProperty(redirected,'redirected',{value:true});await assert.rejects(()=>readChildcoreDirectory(cap,input,budget(async()=>redirected)),/unexpected origin/);
});
test('actual orchestrator and MCP planner register the narrow directory without exposing private context',async()=>{
 const result=await executeEngagement(input,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'PRIVATE-IDENTITY-MARKER'},{env:{DIS_BUSINESS_MCP_RESOURCE_TOKEN:'PRIVATE-CREDENTIAL-MARKER'},fetcher:async(raw,init)=>{
  assert.ok(!JSON.stringify(init).includes('PRIVATE-IDENTITY-MARKER'));assert.ok(!JSON.stringify(init).includes('PRIVATE-CREDENTIAL-MARKER'));
  return String(raw)===SERVICE.endpoint?json(page()):json({error:'Synthetic other source unavailable'},503);
 }});
 assert.equal(result.receipts.find(r=>r.capabilityId===cap.id)?.state,'RETURNED');assert.equal(result.outcomeState,'NOT_MEASURED');
 const previous=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Public MCP only plans')};
 try{const rpc:any=await dispatch({jsonrpc:'2.0',id:'childcore-plan',method:'tools/call',params:{name:'dis_ecosystem_plan',arguments:{problem:input.problem,geography:input.geography}}});const plan=JSON.parse(rpc.result.content[0].text);assert.equal(plan.state,'PLAN_ONLY');assert.ok(plan.selected.some((c:any)=>c.id===cap.id));assert.equal(calls,0);}finally{globalThis.fetch=previous;}
});
test('actual continuation and original package/Word export retain the complete public contribution',async()=>{
 const resource={...provider(),source:'Original source '+ 'z'.repeat(3000)+' CHILDCORE-CONTINUATION-FINAL'};
 let run=createContinuation(input);
 while(run.pending.length)run=await advanceContinuation(run,{kind:'PUBLIC_ONLY'},{fetcher:async(raw)=>String(raw)===SERVICE.endpoint?json(page([resource])):json({error:'Synthetic unavailable source'},503)});
 const retained=structuredClone(run),result=continuationResult(retained),receipt=result.receipts.find(r=>r.capabilityId===cap.id)!;
 assert.equal(receipt.items[0].data.sourceLabel,resource.source);const pkg=buildEngagementPackage(result);assert.ok(pkg.documents.some(d=>d.body.includes(resource.source)));
 const archive=await JSZip.loadAsync(await exportDocx(pkg));assert.match(await archive.file('word/document.xml')!.async('string'),/CHILDCORE-CONTINUATION-FINAL/);
});
