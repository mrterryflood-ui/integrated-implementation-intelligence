import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {ECOSYSTEM_CAPABILITIES} from '../lib/ecosystem/catalog';
import {parseEngagement,type EngagementInput} from '../lib/ecosystem/contracts';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {CIVIC_CONTEXT_SERVICE,civicSignedHeaders,readCivicContext} from '../lib/ecosystem/civic-context-adapter';
import {FUNDING_PUBLIC_SERVICE,readFundingPublicOpportunities} from '../lib/ecosystem/funding-opportunities-adapter';
import {engagementCoverage,executeEngagement} from '../lib/ecosystem/orchestrator';

const now=Date.parse('2026-12-06T12:00:00Z');
const county={type:'county',countyFips:'48453',state:'TX',userApproved:true} as const;
const context={kind:'AUTHENTICATED_AGGREGATE',subjectId:'synthetic-dis-user'} as const;
const input=parseEngagement({problem:'Assess community civic and funding options.',audience:'Public planning group',domains:['civic','funding'],geography:{kind:'county',countyFips:'48453',stateFips:'48'},externalConsent:true});
const civic=ECOSYSTEM_CAPABILITIES.find(c=>c.id===CIVIC_CONTEXT_SERVICE.capabilityId)!;
const funding=ECOSYSTEM_CAPABILITIES.find(c=>c.id===FUNDING_PUBLIC_SERVICE.capabilityId)!;
const civicEnv={DIS_CIVIC_CONTEXT_ENABLED:'true',DIS_CIVIC_CONTEXT_PARTNER_ID:'dis_authenticated_platform',DIS_CIVIC_CONTEXT_KEY_ID:'cshx_0123456789abcdef',DIS_CIVIC_CONTEXT_TOKEN:'synthetic-civic-test-token-'.repeat(2),DIS_CIVIC_PARTNER_ORIGIN:'https://dis.example.test'};
const fundingEnv={DIS_FUNDING_PUBLIC_READ_ENABLED:'true',DIS_FUNDING_PUBLIC_PROJECTION_APPROVAL:FUNDING_PUBLIC_SERVICE.approvalVersion,DIS_FUNDING_NODE_INTEGRATION_ID:'syntheticintegration0123456789',DIS_FUNDING_NODE_SECRET:'c'.repeat(64)};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
const budget=(fetcher:typeof fetch)=>new NetworkBudget(6,30000,262144,fetcher);
function envelope(){return{
 contractVersion:'1.0',traceId:'cf9f9fa1-b391-4a64-a565-b5ddae8f3b09',generatedAt:new Date(now).toISOString(),status:'partial',requestedGeography:county,resolvedGeography:county,resolution:{method:'exact_county_fips',substituted:false},
 facts:[{id:'turnout.synthetic',category:'civic_participation',label:'Synthetic county turnout',value:57,unit:'percent',geography:{type:'county',countyFips:'48453',state:'TX'},freshness:'unknown',provenance:[{publisher:'Synthetic county source',sourceUrl:'https://county.example/elections',retrievedAt:'2026-11-01T00:00:00Z',sourcePublishedAt:null,vintage:null,measuredOrEstimated:'computed'}]}],unavailable:[{category:'vintage',reason:'Source vintage is not available.'}],navigation:[],privacy:{containsPersonalData:false,containsHealthAssessment:false,identityShared:false},
};}
function opportunity(){return{publicNoticeId:'SYNTHETIC-NOTICE-1',title:'Synthetic public opportunity',funder:'Synthetic agency',source:'grants_gov',sourceLabel:'Synthetic Grants.gov record',officialNoticeUrl:'https://www.grants.gov/opportunity/synthetic-1',closingDate:'2027-01-10T23:59:00Z',amountMin:null,amountMax:100000,opportunityType:'grant',evidenceStatus:'verified',capturedAtIso:'2026-12-01T00:00:00Z',lastVerifiedAtIso:null};}
function fundingPage(){return{ok:true,items:[opportunity()],continueCursor:'opaque-server-cursor',isDone:false};}

test('Civic exact receiver signature agrees with independent canonical fixture and varies nonce',()=>{
 const body={requestedCategories:['civic_participation'],geography:county,contractVersion:'1.0'};
 const headers=civicSignedHeaders(body,{keyId:civicEnv.DIS_CIVIC_CONTEXT_KEY_ID,token:civicEnv.DIS_CIVIC_CONTEXT_TOKEN,origin:civicEnv.DIS_CIVIC_PARTNER_ORIGIN},now,'cf9f9fa1-b391-4a64-a565-b5ddae8f3b09');
 const exact='{"contractVersion":"1.0","geography":{"countyFips":"48453","state":"TX","type":"county","userApproved":true},"requestedCategories":["civic_participation"]}';
 const canonical=['2026-12-06T12:00:00.000Z','cf9f9fa1-b391-4a64-a565-b5ddae8f3b09','https://dis.example.test','POST','/api/partner-exchange/v1/civic-context',createHash('sha256').update(exact).digest('hex')].join('\n');
 assert.equal(headers['X-Civic-Signature'],createHmac('sha256',civicEnv.DIS_CIVIC_CONTEXT_TOKEN).update(canonical).digest('hex'));
 assert.equal(headers.Origin,headers['X-Civic-Partner-Origin']);
 assert.notEqual(civicSignedHeaders(body,{keyId:'x',token:'x',origin:'https://dis.example.test'},now)['X-Civic-Nonce'],civicSignedHeaders(body,{keyId:'x',token:'x',origin:'https://dis.example.test'},now)['X-Civic-Nonce']);
});
test('Civic missing enrollment, invalid dedicated identity and unapproved origin fail before egress',async()=>{
 const noFetch=budget(async()=>{throw Error('Unexpected egress');});
 for(const env of [{},{...civicEnv,DIS_CIVIC_CONTEXT_ENABLED:'false'},{...civicEnv,DIS_CIVIC_CONTEXT_PARTNER_ID:'thriveup'},{...civicEnv,DIS_CIVIC_CONTEXT_KEY_ID:''},{...civicEnv,DIS_CIVIC_CONTEXT_TOKEN:''},{...civicEnv,DIS_CIVIC_PARTNER_ORIGIN:'https://dis.example.test/path'}])assert.equal((await readCivicContext(civic,input,noFetch,context,{env,now})).state,'NOT_CONNECTED');
 assert.equal(noFetch.requests,0);
});
test('Civic anonymous access or missing consent never reads provider configuration',async()=>{
 const env=new Proxy({}, {get(){throw Error('Configuration read before permission');}}),network=budget(async()=>{throw Error('Unexpected egress');});
 assert.equal((await readCivicContext(civic,input,network,{kind:'PUBLIC_ONLY'},{env,now})).state,'AUTHENTICATION_REQUIRED');
 assert.equal((await readCivicContext(civic,{...input,externalConsent:false},network,context,{env,now})).state,'CONSENT_REQUIRED');
 assert.equal(network.requests,0);
});
test('Civic never substitutes a city, ZCTA, point or unsupported county geography',async()=>{
 const network=budget(async()=>{throw Error('Unexpected egress');});
 for(const geography of [{kind:'city',stateFips:'48',countyFips:'48453',label:'Manor'},{kind:'zcta',zcta:'78653'},{kind:'point',latitude:30,longitude:-97},{kind:'county',countyFips:'99001'}] as EngagementInput['geography'][])assert.equal((await readCivicContext(civic,{...input,geography},network,context,{env:civicEnv,now})).state,'NEEDS_CONTEXT');
 assert.equal(network.requests,0);
});
test('Civic signed read sends only typed public context and preserves missing vintage and scope',async()=>{
 let call=0;const network=budget(async(raw,init)=>{call++;assert.equal(String(raw),CIVIC_CONTEXT_SERVICE.endpoint);assert.equal(init?.redirect,'error');assert.equal(init?.cache,'no-store');const body=JSON.parse(String(init?.body));assert.deepEqual(body,{contractVersion:'1.0',geography:county,requestedCategories:['civic_participation']});assert.ok(!String(init?.body).includes(context.subjectId));assert.ok(!String(init?.body).includes(input.problem));const h=new Headers(init?.headers);assert.equal(h.get('authorization'),'Bearer '+civicEnv.DIS_CIVIC_CONTEXT_TOKEN);assert.equal(h.get('origin'),'https://dis.example.test');return json(envelope());});
 const r=await readCivicContext(civic,input,network,context,{env:civicEnv,now});assert.equal(call,1);assert.equal(r.state,'RETURNED');assert.equal(r.items[0].referencePeriod,null);assert.equal(r.items[0].data.marginOfError,null);assert.match(r.items[0].geography,/County 48453/);assert.equal(r.items[0].data.receiverDeploymentVerified,false);assert.ok(!JSON.stringify(r).includes(civicEnv.DIS_CIVIC_CONTEXT_TOKEN));
});
test('Civic wrong geography, extra private fields, false privacy, duplicate facts and future provenance are rejected',async()=>{
 const cases=[(e:any)=>{e.requestedGeography={...county,countyFips:'48491'};},(e:any)=>{e.resolution.substituted=true;},(e:any)=>{e.privacy.identityShared=true;},(e:any)=>{e.facts[0].tenantId='private';},(e:any)=>{e.facts[0].geography.countyFips='48491';},(e:any)=>{e.facts.push(e.facts[0]);},(e:any)=>{e.facts[0].provenance[0].retrievedAt='2027-01-01T00:00:00Z';},(e:any)=>{e.facts[0].provenance[0].sourceUrl='https://source.example/data?token=secret';}];
 for(const mutate of cases){const e=envelope();mutate(e);await assert.rejects(()=>readCivicContext(civic,input,budget(async()=>json(e)),context,{env:civicEnv,now}));}
});
test('Civic ZIP response keeps ZCTA and state evidence explicitly separate',async()=>{
 const request={type:'zip',zip:'78653',userApproved:true};const e:any=envelope();e.requestedGeography=request;e.resolvedGeography=request;e.resolution.method='exact_zip_cache';e.facts[0].category='demographics';e.facts[0].geography={type:'zcta',zcta:'78653'};const g:EngagementInput={...input,geography:{kind:'postal-code',zcta:'78653'}};
 const r=await readCivicContext(civic,g,budget(async()=>json(e)),context,{env:civicEnv,now});assert.match(r.items[0].geography,/Census ZCTA.*not the postal boundary/);
 e.facts[0].geography={type:'zcta',zcta:'12345'};await assert.rejects(()=>readCivicContext(civic,g,budget(async()=>json(e)),context,{env:civicEnv,now}),/geographic relationship/);
});
test('Civic denial, replay, throttling and unavailable status produce no admitted evidence or retry',async()=>{
 for(const [status,state]of[[401,'AUTHENTICATION_REQUIRED'],[403,'SCOPE_DENIED'],[409,'UPSTREAM_ERROR'],[429,'UPSTREAM_ERROR'],[503,'UPSTREAM_ERROR']] as const){const network=budget(async()=>json({error:'Synthetic rejection'},status));const r=await readCivicContext(civic,input,network,context,{env:civicEnv,now});assert.equal(r.state,state);assert.equal(r.items.length,0);assert.equal(network.requests,1);}
});
test('Funding missing configuration, wrong approval revision, anonymous access and missing consent produce zero egress',async()=>{
 const network=budget(async()=>{throw Error('Unexpected egress');});
 for(const env of [{},{...fundingEnv,DIS_FUNDING_PUBLIC_PROJECTION_APPROVAL:'old'},{...fundingEnv,DIS_FUNDING_PUBLIC_READ_ENABLED:'false'},{...fundingEnv,DIS_FUNDING_NODE_SECRET:''}])assert.equal((await readFundingPublicOpportunities(funding,input,network,context,{env,now})).state,'NOT_CONNECTED');
 assert.equal((await readFundingPublicOpportunities(funding,input,network,{kind:'PUBLIC_ONLY'},{env:fundingEnv,now})).state,'AUTHENTICATION_REQUIRED');
 assert.equal((await readFundingPublicOpportunities(funding,{...input,externalConsent:false},network,context,{env:fundingEnv,now})).state,'CONSENT_REQUIRED');assert.equal(network.requests,0);
});
test('Funding active PWA signature matches receiver and sends no user, tenant, problem or private profile',async()=>{
 const network=budget(async(raw,init)=>{assert.equal(String(raw),FUNDING_PUBLIC_SERVICE.endpoint);assert.equal(init?.redirect,'error');const rawBody=String(init?.body);assert.deepEqual(JSON.parse(rawBody),{limit:20,cursor:null});const h=new Headers(init?.headers);assert.equal(h.get('x-integration-id'),fundingEnv.DIS_FUNDING_NODE_INTEGRATION_ID);assert.equal(h.get('x-timestamp'),String(now));assert.equal(h.get('x-signature'),createHmac('sha256',fundingEnv.DIS_FUNDING_NODE_SECRET).update(String(now)+'.'+rawBody).digest('hex'));assert.equal(h.has('authorization'),false);return json(fundingPage());});
 const r=await readFundingPublicOpportunities(funding,input,network,context,{env:fundingEnv,now});assert.equal(r.state,'RETURNED');assert.equal(r.items.length,1);assert.equal(r.items[0].data.eligibilityVerified,false);assert.equal(r.items[0].data.organizationReadinessAssessed,false);assert.equal(r.items[0].data.currency,null);assert.ok(r.limitations.some(l=>/first 20-record page/.test(l)));assert.ok(!JSON.stringify(r).includes('opaque-server-cursor'));assert.ok(!JSON.stringify(r).includes(fundingEnv.DIS_FUNDING_NODE_SECRET));
});
test('Funding projection rejects tenant/private extras, unreviewed evidence, invalid pagination and malformed source provenance',async()=>{
 const cases=[(p:any)=>{p.items[0].scoreRationale='private';},(p:any)=>{p.items[0].entityId='private';},(p:any)=>{p.items[0].evidenceStatus='needs_review';},(p:any)=>{p.items[0].amountMin=200001;},(p:any)=>{p.continueCursor=null;},(p:any)=>{p.items=Array.from({length:21},()=>opportunity());},(p:any)=>{p.items[0].capturedAtIso='invalid';},(p:any)=>{p.items[0].officialNoticeUrl='https://source.example/notice?api_key=private';}];
 for(const mutate of cases){const p=fundingPage();mutate(p);await assert.rejects(()=>readFundingPublicOpportunities(funding,input,budget(async()=>json(p)),context,{env:fundingEnv,now}));}
});
test('Funding expired, absent-source and repeated notices are explicitly withheld; absence is not zero eligibility',async()=>{
 const page:any=fundingPage();page.items=[opportunity(),opportunity(),{...opportunity(),officialNoticeUrl:null},{...opportunity(),closingDate:'2026-01-01T00:00:00Z'}];page.isDone=true;
 const r=await readFundingPublicOpportunities(funding,input,budget(async()=>json(page)),context,{env:fundingEnv,now});assert.equal(r.items.length,1);assert.ok(r.limitations.some(l=>/^3 records were withheld/.test(l)));
 page.items=[{...opportunity(),closingDate:null}];const undated=await readFundingPublicOpportunities(funding,input,budget(async()=>json(page)),context,{env:fundingEnv,now});assert.match(undated.items[0].summary,/rolling status and eligibility require/);
});
test('Funding denial, disablement and upstream failure never become successful empty returns',async()=>{
 for(const [status,state]of[[401,'AUTHENTICATION_REQUIRED'],[403,'SCOPE_DENIED'],[429,'UPSTREAM_ERROR'],[503,'UPSTREAM_ERROR']] as const){const network=budget(async()=>json({ok:false},status));const r=await readFundingPublicOpportunities(funding,input,network,context,{env:fundingEnv,now});assert.equal(r.state,state);assert.equal(r.items.length,0);assert.equal(network.requests,1);}
 const r=await readFundingPublicOpportunities(funding,input,budget(async()=>json({ok:true,items:[],continueCursor:null,isDone:true})),context,{env:fundingEnv,now});assert.equal(r.state,'EMPTY_SOURCE_RESULT');
});
test('Actual orchestration dispatches reviewed callers and retains the unresolved broader funding capability',async()=>{
 const calls:string[]=[];
 const r=await executeEngagement(input,context,{env:{...civicEnv,...fundingEnv},fetcher:async(raw)=>{const url=String(raw);calls.push(url);if(url===CIVIC_CONTEXT_SERVICE.endpoint)return json({...envelope(),generatedAt:new Date().toISOString()});if(url===FUNDING_PUBLIC_SERVICE.endpoint)return json(fundingPage());return json({error:'Synthetic other service'},503);}});
 assert.ok(calls.includes(CIVIC_CONTEXT_SERVICE.endpoint));assert.ok(calls.includes(FUNDING_PUBLIC_SERVICE.endpoint));assert.ok(r.receipts.some(x=>x.capabilityId===civic.id&&x.state==='RETURNED'));assert.ok(r.receipts.some(x=>x.capabilityId===funding.id&&x.state==='RETURNED'));assert.ok(engagementCoverage(r).some(x=>x.capabilityId==='funding-qualified-intelligence'&&['NOT_CONNECTED','DEFERRED_NOT_RUN'].includes(x.state)));
 assert.ok(ECOSYSTEM_CAPABILITIES.find(c=>c.id==='funding-qualified-intelligence')?.transport==='NOT_BOUND');
});
