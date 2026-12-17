/** Synthetic source fixtures. No live source, model, credential or quota calls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {publicSourcePlan,admitPublicSources,retrievePublicSources,scholarlyCandidates,type PublicSourceCandidate} from '../lib/public-inquiry-sources';
import {publicTransitGuidance} from '../lib/public-inquiry';
import {searchGrantOpportunities} from '../lib/consultation-research';
import {VETERAN_RESOURCE_SERVICE} from '../lib/ecosystem/public-resource-adapters';

const candidate=(patch:Partial<PublicSourceCandidate>={}):PublicSourceCandidate=>({id:'upstream-id',title:'Dental equipment study',url:'https://doi.org/10.0000/synthetic',passages:['Dental equipment service quality requires further population-specific study.'],kind:'SCHOLARLY_ABSTRACT',population:null,geography:null,referencePeriod:null,outcome:null,retrievedAt:null,...patch});

test('source planning never infers geography, federal jurisdiction or a Medicaid provider match',()=>{
 for(const question of ['What grants can pay for dental equipment for a nonprofit in Georgia?','Which grants are available in Kenya?','Which clinics accept Medicaid in Harris County?','Find local dental clinics.','What laws apply to a nonprofit in Canada?']){
  const plan=publicSourcePlan(question);assert.equal(plan.route,'BLOCKED',question);assert.notEqual(plan.audit.scopeStatus,'DISCOVERY_ONLY');
  assert.deepEqual(plan.audit.searchedScopes,[]);assert.equal(plan.audit.requestedScope.geography,null);assert.match(plan.notice!,/No source search or model request was made/);
 }
 const explicit=publicSourcePlan('Find U.S. federal grants for dental equipment.');
 assert.equal(explicit.route,'GRANTS_GOV');assert.equal(explicit.audit.requestedScope.jurisdiction,'US_FEDERAL_EXPLICIT');
 assert.equal(publicSourcePlan('Search Grants.gov for dental equipment.').route,'GRANTS_GOV');
 assert.equal(publicSourcePlan('Search Federal Register notices about dental equipment.').route,'FEDERAL_REGISTER');
 assert.equal(publicSourcePlan('Find U.S. federal and state grants for dental equipment.').route,'BLOCKED');
 assert.equal(publicSourcePlan('Browse unfiltered public veteran resources.').route,'DIRECTORY');
 assert.equal(publicSourcePlan('Browse public mental-health resources.').route,'DIRECTORY');
 assert.equal(publicSourcePlan('Find veteran resources in Georgia.').route,'BLOCKED');
});

test('source admission records exclusion reasons and retains only the exact displayed passage',()=>{
 const question='What does research show about dental equipment?';
 const long='Dental equipment '+('bounded excerpt content '.repeat(200))+' final findings need review.';
 const records=[candidate({passages:[long]}),candidate(),candidate({url:'http://example.test/unsafe'}),candidate({url:'https://example.test/unrelated',title:'Mountain astronomy',passages:['Stars and orbital mechanics.']}),candidate({url:'https://example.test/empty',passages:[]})];
 const found=admitPublicSources(question,records,'Quick',publicSourcePlan(question).audit);
 assert.equal(found.sources.length,1);assert.equal(found.candidates[0].passages[0],found.sources[0].abstract);
 assert.equal(found.sources[0].abstract.length,1400);assert.equal(found.sources[0].abstractTruncated,true);
 assert.deepEqual(found.sourceAudit.candidates.map(row=>row.decision),['ADMITTED','EXCLUDED','EXCLUDED','EXCLUDED','EXCLUDED']);
 for(const [index,reason] of [[1,'DUPLICATE_SOURCE'],[2,'INVALID_PUBLIC_SOURCE_URL'],[3,'NO_TOPIC_OVERLAP'],[4,'NO_RETRIEVED_PASSAGE']] as const)assert.ok(found.sourceAudit.candidates[index].reasons.includes(reason));
 assert.ok(found.sourceAudit.candidates[0].reasons.includes('LEXICAL_OVERLAP_NOT_SEMANTIC_VERIFICATION'));
 assert.equal(scholarlyCandidates([{id:'S1',title:'Test',url:'https://example.test',abstract:'Retrieved passage.',year:2024}])[0].geography,null);
 const falselyOfficial=admitPublicSources(question,[candidate({kind:'OFFICIAL_FUNDING_RECORD'})],'Standard',publicSourcePlan(question).audit);
 assert.equal(falselyOfficial.sources.length,0);assert.ok(falselyOfficial.sourceAudit.candidates[0].reasons.includes('SOURCE_AUTHORITY_MISMATCH'));
});

test('public Grants.gov extraction preserves the existing bounded request and unverified record semantics',async()=>{
 const seen:unknown[]=[];
 const fetcher=(async(url,init)=>{assert.equal(String(url),'https://api.grants.gov/v1/api/search2');seen.push(JSON.parse(String(init?.body)));return Response.json({errorcode:0,data:{oppHits:[{id:123,title:'Dental equipment funding',agencyName:'Synthetic agency',number:'SYN-1',oppStatus:'forecasted',closeDate:'unconfirmed source date'}]}});}) as typeof fetch;
 const records=await searchGrantOpportunities('dental equipment',fetcher,new Date('2026-12-08T00:00:00Z'));
 assert.deepEqual(seen,[{keyword:'dental equipment',rows:10,oppStatuses:'posted|forecasted',startRecordNum:0}]);
 assert.equal(records[0].url,'https://www.grants.gov/search-results-detail/123');assert.equal(records[0].opportunityStatus,'forecasted');
 assert.equal(records[0].eligibilityStatus,'UNVERIFIED');assert.match(records[0].summary,/Forecasted opportunity/);
});

test('official funding uses one index and at most two synopsis reads, retains exclusions and makes no fit claim',async()=>{
 const question='Find U.S. federal grants for dental equipment.',calls:string[]=[];
 const fetcher=(async(url,init)=>{
  calls.push(String(url));assert.equal(new URL(String(url)).origin,'https://api.grants.gov');
  if(String(url).endsWith('/search2'))return Response.json({errorcode:0,data:{oppHits:[
   {id:101,title:'Dental equipment funding one',agencyName:'Synthetic agency',oppStatus:'posted'},
   {id:102,title:'Dental equipment funding two',agencyName:'Synthetic agency',oppStatus:'forecasted'},
   {id:103,title:'Dental equipment funding three',agencyName:'Synthetic agency',oppStatus:'posted'},
   {id:104,title:'Space instrumentation',agencyName:'Synthetic agency',oppStatus:'posted'},
   {id:105,title:'Dental equipment expired',agencyName:'Synthetic agency',oppStatus:'closed'},
   {title:'Dental equipment without a notice ID',agencyName:'Synthetic agency',oppStatus:'posted'},
  ]}});
  assert.equal(String(url),'https://api.grants.gov/v1/api/fetchOpportunity');assert.ok([101,102].includes(JSON.parse(String(init?.body)).opportunityId));
  return Response.json({errorcode:0,data:{synopsis:{synopsisDesc:'Dental equipment capacity is the source-reported program purpose.',applicantTypes:[{description:'Source-listed nonprofit class'}],responseDateDesc:'Read the complete official instructions.'}}});
 }) as typeof fetch;
 const result=await retrievePublicSources(question,publicSourcePlan(question),'Standard',fetcher);
 assert.equal(calls.length,3);assert.equal(result.sources.length,3);assert.equal(result.candidates[0].population,'Source-listed nonprofit class');
 assert.equal(result.candidates[0].geography,null);assert.equal(result.candidates[0].referencePeriod,null);
 assert.ok(result.sourceAudit.candidates[3].reasons.includes('NO_TOPIC_OVERLAP'));assert.ok(result.sourceAudit.candidates[4].reasons.includes('NOT_POSTED_OR_FORECAST_RECORD'));
 assert.equal(result.sourceAudit.candidates[5].decision,'EXCLUDED');assert.ok(result.sourceAudit.candidates[5].reasons.includes('NO_NOTICE_IDENTIFIER'));
 assert.match(result.sourceAudit.limitations.join(' '),/Applicant eligibility, current openness, allowable costs/);
 for(const source of result.candidates)assert.deepEqual(source.passages,[result.sources.find(row=>row.id===source.id)!.abstract]);
});

test('Federal Register uses only its existing notice index, not unrelated federal adapters',async()=>{
 let calls=0;
 const question='Search Federal Register notices about dental equipment.';
 const result=await retrievePublicSources(question,publicSourcePlan(question),'Standard',(async url=>{
  calls++;const target=new URL(String(url));assert.equal(target.origin,'https://www.federalregister.gov');assert.equal(target.searchParams.get('per_page'),'6');
  return Response.json({results:[{document_number:'synthetic',title:'Dental equipment proposed rule',type:'Proposed Rule',abstract:'Dental equipment reporting is proposed for public comment.',publication_date:'2026-01-02',html_url:'https://www.federalregister.gov/documents/synthetic'}]});
 }) as typeof fetch);
 assert.equal(calls,1);assert.equal(result.sources.length,1);assert.equal(result.candidates[0].kind,'OFFICIAL_RULE_NOTICE');
 assert.match(result.sourceAudit.limitations.join(' '),/Effective dates, current governing text and applicability are not determined/);
});

test('explicit public directory browse uses a fixed credential-free request and never claims local capacity',async()=>{
 let calls=0;
 const question='Browse unfiltered public veteran resources.';
 const result=await retrievePublicSources(question,publicSourcePlan(question),'Quick',(async(url,init)=>{
  calls++;assert.equal(String(url),VETERAN_RESOURCE_SERVICE.endpoint);assert.equal(init?.credentials,'omit');assert.equal(init?.body,undefined);assert.equal(new Headers(init?.headers).get('authorization'),null);
  return Response.json([{id:1,title:'Synthetic transition resource',description:'A directory-reported resource lead requiring provider confirmation.',category:'Education',url:'https://example.test/transition',isFeatured:false},{id:2,title:'Synthetic second resource',description:'A second directory lead from the same source.',category:'Education',url:'https://example.test/second',isFeatured:null}]);
 }) as typeof fetch);
 assert.equal(calls,1);assert.equal(result.sources.length,2);assert.equal(new Set(result.sources.map(source=>source.url)).size,1);
 assert.equal(result.sourceAudit.searchedScopes[0].query,'Fixed unfiltered public browse; question not transferred');
 assert.match(result.sourceAudit.limitations.join(' '),/not a nearby-provider search/);
 assert.ok(result.sourceAudit.candidates.every(source=>source.reasons.includes('BOUNDED_DIRECTORY_LEAD_NOT_LOCAL_MATCH')));
});

test('official upstream failure is unavailable, never an invented zero-opportunity or service claim',async()=>{
 const question='Find U.S. federal grants for dental equipment.';
 const result=await retrievePublicSources(question,publicSourcePlan(question),'Standard',(async()=>{throw Error('Synthetic failure');}) as typeof fetch);
 assert.equal(result.retrieval,'UNAVAILABLE');assert.equal(result.sources.length,0);assert.equal(result.sourceAudit.searchedScopes[0].status,'UNAVAILABLE');
 assert.equal(result.providerErrors[0],'The selected public source did not return an admissible response.');
});

test('new public official reads enforce exact origins, no redirects, omitted credentials and bounded schema/size',async()=>{
 const question='Search Federal Register notices about dental equipment.';
 for(const kind of ['missing-results','malformed-row','redirected','oversized','wrong-content-type'] as const){
  let calls=0;
  const result=await retrievePublicSources(question,publicSourcePlan(question),'Standard',(async(url,init)=>{
   calls++;assert.equal(new URL(String(url)).origin,'https://www.federalregister.gov');assert.equal(init?.redirect,'error');assert.equal(init?.credentials,'omit');assert.equal(new Headers(init?.headers).get('authorization'),null);
   if(kind==='missing-results')return Response.json({});
   if(kind==='malformed-row')return Response.json({results:[{}]});
   if(kind==='oversized')return new Response('x'.repeat(262145),{headers:{'Content-Type':'application/json'}});
   if(kind==='wrong-content-type')return new Response('{"results":[]}',{headers:{'Content-Type':'text/html'}});
   const response=Response.json({results:[]});Object.defineProperty(response,'redirected',{value:true});return response;
  }) as typeof fetch);
  assert.equal(calls,1,kind);assert.equal(result.retrieval,'UNAVAILABLE',kind);assert.equal(result.sources.length,0);assert.equal(result.sourceAudit.searchedScopes[0].status,'UNAVAILABLE');
 }
 const empty=await retrievePublicSources(question,publicSourcePlan(question),'Standard',(async()=>Response.json({results:[]})) as typeof fetch);
 assert.equal(empty.retrieval,'NO_RESULTS');assert.equal(empty.sourceAudit.searchedScopes[0].status,'NO_RESULTS');
});

test('transportation navigation bypasses scholarly search while research remains available',()=>{
 for(const question of [
  'Synthetic acceptance test: What are two practical public transportation navigation options for a fictional Austin resident who needs to get to work? Distinguish guidance from confirmed availability.',
  'What are my transportation options in Austin?',
  'I need a ride to work tomorrow.',
  'How can I get to work by bus?',
  'Find nearby transportation services.',
 ]){
  const plan=publicSourcePlan(question);
  assert.equal(plan.audit.intent,'SERVICE_DISCOVERY',question);
  assert.equal(plan.route,'BLOCKED',question);
  assert.deepEqual(plan.audit.searchedScopes,[]);
 }
 for(const question of ['What does research say about transportation options for night workers?', 'Review studies of public transit options and employment.', 'What is public transportation?', 'Evaluate transportation options in a research pilot.']){
  assert.equal(publicSourcePlan(question).route,'SCHOLARLY',question);
 }
});

test('public transit guidance respects explicit geographic scope without claiming a provider match',()=>{
 assert.equal(publicTransitGuidance('What are my transportation options in Austin, TX?'),'AUSTIN_TEXAS');
 assert.equal(publicTransitGuidance('Show transit options in Austin Texas.'),'AUSTIN_TEXAS');
 for(const question of ['What are my transportation options in Austin?','What are my transit options in Austin, Minnesota?','I need a ride to work tomorrow.','What are the bus options in Boston, MA?'])assert.equal(publicTransitGuidance(question),'LOCAL_UNCONFIRMED',question);
 assert.equal(publicTransitGuidance('Review studies of public transit options and employment.'),null);
});
