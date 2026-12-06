import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import JSZip from 'jszip';
import {ECOSYSTEM_CAPABILITIES,PLATFORM_CATALOG} from '../lib/ecosystem/catalog';
import {parseEngagement,type Capability} from '../lib/ecosystem/contracts';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {projectVeteranResources,projectMentalHealthResources,readVeteranResources,readMentalHealthResources,VETERAN_RESOURCE_SERVICE,MENTAL_HEALTH_RESOURCE_SERVICE} from '../lib/ecosystem/public-resource-adapters';
import {projectCommunityScorecard,readCommunityScorecard,COMMUNITY_SCORECARD_SERVICE} from '../lib/ecosystem/public-scorecard-adapter';
import {executeEngagement,engagementCoverage} from '../lib/ecosystem/orchestrator';
import {runPublicAdapter} from '../lib/ecosystem/public-adapters';
import {buildEngagementPackage} from '../lib/ecosystem/deliverables';
import {exportDocx} from '../lib/consultation-export';
import {dispatch} from '../app/api/mcp/dispatch';

const time='2026-12-06T12:00:00.000Z';
const input=parseEngagement({problem:'Assess veteran transition, mental health resources and community violence evidence.',domains:['veterans','health','safety'],audience:'Synthetic public planning group',geography:{kind:'county',stateFips:'48',countyFips:'48453',label:'Synthetic county'},externalConsent:true});
const cap=(id:string)=>ECOSYSTEM_CAPABILITIES.find(c=>c.id===id)!;
const veteran=cap(VETERAN_RESOURCE_SERVICE.capabilityId),health=cap(MENTAL_HEALTH_RESOURCE_SERVICE.capabilityId),safety=cap(COMMUNITY_SCORECARD_SERVICE.capabilityId);
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
const budget=(fetcher:typeof fetch)=>new NetworkBudget(4,30000,262144,fetcher);
const vet=(id=1)=>({id,title:'Synthetic transition resource '+id,description:'An entirely fictitious resource for a contract test.',category:'Transition',url:'https://public-resource.example/transition/'+id,isFeatured:false});
function provider(id=1){return{id,name:'Synthetic mental-health provider '+id,organizationType:'community',serviceTypes:['counseling'],address:'Synthetic private-looking operator field',city:'Synthetic city',state:'TX',zip:null,county:null,phone:'555-0100',website:'https://public-resource.example/mental-health/'+id,virtualAvailable:false,ageGroupsServed:['adults'],populationsServed:[],veteranRelevant:false,neurodiversityRelevant:false,sudRelevant:false,crisisRelevant:false,familySupportRelevant:false,description:'Wholly fictitious provider directory test record.',acceptsInsurance:null,slidingScale:false,languages:['English'],ruralFriendly:false,latitude:0,longitude:0,sourceConfidence:'medium',isActive:true,lastVerifiedAt:null,verificationStatus:'unverified',verificationNotes:'MRN: synthetic-private-123 DO NOT FORWARD',createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-12-01T00:00:00.000Z',distanceMiles:null};}
const healthPage=(count=1,total=count)=>({total,resources:Array.from({length:count},(_,i)=>provider(i+1)),searchExpanded:false,expansionNote:null});
const stateNames='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
function scorecard(available=true){
 const missing=(state:string)=>({state,ourCount:null,officialCount:null,ratio:null,latestOfficialYear:null,lastOfficialMonth:null,overlappingYears:[],status:'no official data yet'});
 const states:any[]=stateNames.map(missing);
 if(available)states[stateNames.indexOf('TX')]={state:'TX',ourCount:0,officialCount:10,ratio:0,latestOfficialYear:2024,lastOfficialMonth:null,overlappingYears:[2024],status:'available'};
 return{generatedAt:time,sourceUrl:'https://data.cdc.gov/d/fpsi-y8tj',granularity:'calendar-year',note:'Official firearm deaths include suicides. The register excludes suicides. This ratio is not a measure of reporting completeness.',states,national:available?{...states[stateNames.indexOf('TX')],state:'US'}:missing('US')};
}

test('narrow directory and aggregate bindings preserve the broader unresolved capabilities and correct VAtool identity',()=>{
 for(const c of[veteran,health,safety]){assert.equal(c.transport,'PUBLIC_JSON');assert.equal(c.technicalState,'BOUND_READ_CONTRACT');}
 for(const id of['health-service-intelligence','records-continuity-methods','benefits-program-intelligence','veteran-resource-intelligence','community-prevention-evidence'])assert.equal(cap(id).transport,'NOT_BOUND');
 assert.ok(!PLATFORM_CATALOG.find(p=>p.id==='veterans')!.repositories.some(r=>String(r)==='mrterryflood-ui/VAtool'));
 assert.ok(PLATFORM_CATALOG.find(p=>p.id==='evaluation')!.repositories.includes('mrterryflood-ui/VAtool'));
});
test('all three public readers require consent and their exact source-controlled binding before egress',async()=>{
 let n=0;const network=budget(async()=>{n++;throw Error('Unexpected egress')});
 for(const [c,read]of[[veteran,readVeteranResources],[health,readMentalHealthResources],[safety,readCommunityScorecard]] as const){
  assert.equal((await read(c,{...input,externalConsent:false},network)).state,'CONSENT_REQUIRED');
  for(const changed of[{...c,endpoint:'https://unreviewed.example/api'},{...c,platformId:'records'},{...c,transport:'INTERNAL_SERVICE' as const}])await assert.rejects(()=>read(changed,input,network),/reviewed/);
 }
 assert.equal(n,0);assert.equal(network.requests,0);
});
test('actual public adapter dispatch sends only fixed public GETs and preserves response hashes',async()=>{
 for(const [c,body]of[[veteran,[vet()]],[health,healthPage()],[safety,scorecard()]] as const){
  let calls=0;const network=budget(async(raw,init)=>{
   calls++;const u=new URL(String(raw));assert.equal(u.origin,new URL(c.endpoint!).origin);assert.equal(init?.method,'GET');assert.equal(init?.body,undefined);assert.equal(init?.credentials,'omit');assert.equal(init?.redirect,'error');
   assert.deepEqual([...new Headers(init?.headers).keys()],['accept']);
   assert.ok(!String(raw).includes('Synthetic'));assert.ok(!String(raw).includes(input.problem));
   if(c.id===health.id)assert.deepEqual([...u.searchParams], [['limit','20'],['offset','0'],['state','TX']]);else assert.equal(u.search,'');
   return json(body);
  });
  const receipt=await runPublicAdapter(c,input,network);assert.equal(calls,1);assert.equal(receipt.state,'RETURNED');assert.equal(receipt.privateDataTransferred,false);assert.equal(receipt.claimVerification,'NOT_PERFORMED');
  assert.equal(receipt.responseSha256,createHash('sha256').update(JSON.stringify(body)).digest('hex'));
  assert.ok(receipt.items.every(i=>i.status==='SOURCE_REPORTED_NOT_CLAIM_VERIFIED'&&i.data.receiverDeploymentVerified===false));
 }
});
test('veteran directory retains every admitted field and final record without claiming independent sources',()=>{
 const data=Array.from({length:161},(_,i)=>vet(i+1));data[160].description='Final full record marker '+ 'x'.repeat(10001)+' END-OF-ORIGINAL';
 const items=projectVeteranResources(data,time);assert.equal(items.length,161);assert.equal(items[160].data.description,data[160].description);assert.ok(items[160].summary.endsWith('have not been verified.'));assert.ok(items[160].summary.includes('END-OF-ORIGINAL'));
 assert.equal(new Set(items.map(i=>i.url)).size,1);assert.equal(items[0].data.sourceVerifiedAt,null);assert.equal(items[0].data.sourceUpdatedAt,null);assert.equal(items[0].data.sourceFeatured,false);
});
test('directory rejection is explicit for unknown/private fields, duplicate identities, oversize text, private text and unsafe links',()=>{
 const cases=[(v:any)=>v.push(v[0]),(v:any)=>{v[0].tenantId='private';},(v:any)=>{v[0].description='MRN: synthetic-private-123';},(v:any)=>{v[0].description='x'.repeat(16001);},(v:any)=>{v[0].id=0;},(v:any)=>{v[0].isFeatured='true';}];
 for(const change of cases){const data=[vet()];change(data);assert.throws(()=>projectVeteranResources(data));}
 for(const url of['javascript:alert(1)','http://example.org','https://user:password@example.org','https://example.org?api_key=secret','https://example.org#access_token=secret','https://example.org#route?password=secret'])assert.throws(()=>projectVeteranResources([{...vet(),url}]));
 assert.equal(projectVeteranResources([{...vet(),url:'https://example.org/resource#eligibility'}]).length,1);
 assert.throws(()=>projectVeteranResources(Array.from({length:1001},(_,i)=>vet(i+1))),/complete.*capacity/);
});
test('mental-health projection excludes operator notes and precise contact fields while retaining public descriptions and verification limits',()=>{
 const data=healthPage();data.resources[0].description='Original public description '+ 'q'.repeat(10000)+' LAST-DESCRIPTION-MARKER';
 const result=projectMentalHealthResources(data,'TX',time);assert.equal(result.items.length,1);const item=result.items[0];
 assert.equal(item.data.description,data.resources[0].description);assert.ok(item.summary.includes('LAST-DESCRIPTION-MARKER'));
 assert.equal(item.data.sourceVerifiedAt,null);assert.equal(item.data.acceptsInsurance,null);assert.equal(item.data.slidingScale,false);
 assert.equal(item.data.listingIndependentlyVerified,false);assert.match(item.geography,/not verified city, county, ZCTA/);
 for(const value of['synthetic-private-123','Synthetic private-looking operator field','555-0100'])assert.ok(!JSON.stringify(result).includes(value));
});
test('mental-health first-page completeness is explicit and never fabricates a national empty finding',async()=>{
 const page=healthPage(20,26),r=await readMentalHealthResources(health,input,budget(async()=>json(page)));
 assert.equal(r.items.length,20);assert.match(r.reason,/20 of 26.*6 additional/);assert.equal(r.items[19].data.additionalRecordsNotRetrieved,6);
 const empty=await readMentalHealthResources(health,input,budget(async()=>json(healthPage(0))));assert.equal(empty.state,'EMPTY_SOURCE_RESULT');assert.equal(empty.items.length,0);assert.match(empty.reason,/remain unknown/);
});
test('unsupported state codes are context failures with zero network requests',async()=>{
 const network=budget(async()=>{throw Error('Unexpected egress')});
 const result=await readMentalHealthResources(health,{...input,geography:{kind:'unspecified',stateFips:'72'}},network);
 assert.equal(result.state,'NEEDS_CONTEXT');assert.equal(network.requests,0);
});
test('mental-health drift, geographic substitution, expanded search and invalid freshness fail closed',()=>{
 const changes=[(p:any)=>{p.resources[0].state='CA';},(p:any)=>{p.resources[0].privateNotes='private';},(p:any)=>{p.searchExpanded=true;p.expansionNote='Expanded scope';},(p:any)=>{p.total=2;},(p:any)=>{p.resources[0].distanceMiles=3;},(p:any)=>{p.resources[0].isActive=false;},(p:any)=>{p.resources[0].updatedAt='2026-02-31T00:00:00Z';},(p:any)=>{p.resources[0].lastVerifiedAt='2027-01-01T00:00:00Z';},(p:any)=>{p.resources[0].website='https://example.org#token=secret';}];
 for(const change of changes){const page=healthPage();change(page);assert.throws(()=>projectMentalHealthResources(page,'TX',time));}
 assert.throws(()=>projectMentalHealthResources(healthPage(21),'TX',time));
});
test('scorecard preserves missing-versus-zero and definition/period limitations with all state records retained',()=>{
 const result=projectCommunityScorecard(scorecard(),time);assert.equal(result.items.length,1);const item=result.items[0],states=item.data.states as any[];
 assert.equal(states.length,51);assert.equal(states.find(r=>r.state==='TX').ourCount,0);assert.equal(states.find(r=>r.state==='TX').ratio,0);assert.equal(states.find(r=>r.state==='AL').ourCount,null);
 assert.match(item.summary,/not reporting completeness/);assert.match(item.summary,/not a separate national feed/);assert.match(item.summary,/own available calendar-year sets/);
 assert.equal(item.data.preventionEffectEstablished,false);assert.equal(item.data.sourceObservationUpdatedAt,null);
 assert.equal(projectCommunityScorecard(scorecard(false),time).items.length,0);
});
test('scorecard zero denominator is explicit and unsafe aggregate arithmetic or unsupported fields are rejected',()=>{
 const zero:any=scorecard();for(const r of[zero.states.find((r:any)=>r.state==='TX'),zero.national]){r.officialCount=0;r.ourCount=4;r.ratio=null;}
 assert.match(projectCommunityScorecard(zero,time).items[0].summary,/undefined \(zero denominator\)/);
 const changes=[(p:any)=>{p.states[0].state='TX';},(p:any)=>{p.states[0].ourCount=0;},(p:any)=>{p.national.ourCount=999;},(p:any)=>{p.national.ratio=2;},(p:any)=>{p.states[0].victimName='private';},(p:any)=>{p.note='MRN: synthetic-private-123';},(p:any)=>{p.note='Bearer '+ 'x'.repeat(40);},(p:any)=>{p.granularity='monthly';},(p:any)=>{p.generatedAt='invalid';},(p:any)=>{p.states.pop();},(p:any)=>{p.national.overlappingYears=[2023,2024];}];
 for(const change of changes){const page=scorecard();change(page);assert.throws(()=>projectCommunityScorecard(page,time));}
});
test('all three readers keep denials, non-JSON responses, request budgets and byte budgets explicit',async()=>{
 for(const [c,read]of[[veteran,readVeteranResources],[health,readMentalHealthResources],[safety,readCommunityScorecard]] as const){
  for(const status of[401,403,429,503]){const b=budget(async()=>json({error:'Synthetic rejection'},status));await assert.rejects(()=>read(c,input,b),/HTTP/);assert.equal(b.requests,1);}
  await assert.rejects(()=>read(c,input,budget(async()=>new Response('<html>sign in</html>',{headers:{'content-type':'text/html'}}))),/not JSON/);
  await assert.rejects(()=>read(c,input,new NetworkBudget(0,30000,262144,async()=>json({}))),/exhausted/);
  await assert.rejects(()=>read(c,input,new NetworkBudget(1,30000,20,async()=>json({unexpected:'x'.repeat(40)}))),/size budget/);
 }
});
test('actual orchestrator selects the narrow public capabilities and records unresolved broader service families',async()=>{
 const calls:string[]=[];const result=await executeEngagement(input,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'SYNTHETIC-PRIVATE-IDENTITY'},{env:{DIS_BUSINESS_MCP_RESOURCE_TOKEN:'NEVER-FORWARD'},fetcher:async(raw,init)=>{
  const url=String(raw);calls.push(url);assert.ok(!JSON.stringify(init).includes('SYNTHETIC-PRIVATE-IDENTITY'));assert.ok(!JSON.stringify(init).includes('NEVER-FORWARD'));
  if(url===veteran.endpoint)return json([vet()]);if(url.startsWith(health.endpoint!))return json(healthPage());if(url===safety.endpoint)return json(scorecard());return json({error:'Synthetic unrelated source unavailable'},503);
 }});
 for(const c of[veteran,health,safety])assert.equal(result.receipts.find(r=>r.capabilityId===c.id)?.state,'RETURNED');
 const coverage=engagementCoverage(result);for(const id of['health-service-intelligence','veteran-resource-intelligence','community-prevention-evidence'])assert.ok(coverage.some(r=>r.capabilityId===id&&['DEFERRED_NOT_RUN','NOT_CONNECTED'].includes(r.state)));
 assert.equal(result.networkRequests,calls.length);assert.equal(result.outcomeState,'NOT_MEASURED');
 assert.equal(result.items.filter(i=>i.id.startsWith('veteran-directory')).length,1);
});
test('the actual public MCP planner exposes useful narrow choices while remaining read only',async()=>{
 const prior=globalThis.fetch;let n=0;globalThis.fetch=async()=>{n++;throw Error('No execution through public planning')};
 try{const rpc:any=await dispatch({jsonrpc:'2.0',id:'directory-plan',method:'tools/call',params:{name:'dis_ecosystem_plan',arguments:{problem:input.problem,geography:input.geography}}});const result=JSON.parse(rpc.result.content[0].text);assert.equal(result.state,'PLAN_ONLY');assert.equal(result.networkRequests,0);assert.ok(result.selected.some((r:any)=>r.id===veteran.id));assert.ok(result.selected.some((r:any)=>r.id===health.id));assert.ok(result.selected.some((r:any)=>r.id===safety.id));assert.equal(n,0);}finally{globalThis.fetch=prior}
});
test('source descriptions and their final marker survive the real package and Word export path',async()=>{
 const source={...vet(),description:'Complete directory original '+ 'a'.repeat(10001)+' RESOURCE-FINAL-MARKER'};
 const result=await executeEngagement(input,{kind:'PUBLIC_ONLY'},{fetcher:async(raw)=>String(raw)===veteran.endpoint?json([source]):json({error:'Synthetic unavailable source'},503)});
 const receipt=result.receipts.find(r=>r.capabilityId===veteran.id)!;assert.equal(receipt.items[0].data.description,source.description);
 const pkg=buildEngagementPackage(result);assert.ok(pkg.documents.some(d=>d.body.includes(source.description)));
 const archive=await JSZip.loadAsync(await exportDocx(pkg));assert.match(await archive.file('word/document.xml')!.async('string'),/RESOURCE-FINAL-MARKER/);
});
