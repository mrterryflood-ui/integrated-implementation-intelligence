/** Registered public route + real SQL/RLS; synthetic identity and provider responses.
 * These tests prove source behavior, not production configuration or real model answers. */
import {PAID_SPEND_BUCKET} from '../lib/paid-public-routes';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {publicCaller} from '../lib/public-inquiry-quota';
import type {Queryable} from '../lib/organizations/database';
import {PUBLIC_CLAIM_CHECK_LABEL} from '../lib/public-inquiry-claim-audit';

test('registered public inference separates callers, preserves depth and refuses unsafe/repeated dispatch',async t=>{
 const env:Record<string,string|undefined>={WRAPAROUND_OPENROUTER_API_KEY:undefined,DIS_TINYSEARCH_ENABLED:undefined,TINYFISH_API_KEY:undefined,DIS_PILOT_OPENAI_KEY:undefined,DIS_PILOT_START_UTC:undefined,NODE_ENV:'test',DIS_HOST_PRODUCTION:undefined,VERCEL_ENV:undefined,DIS_PUBLIC_ORIGIN:undefined,DIS_AI_TRANSPORT:'openrouter',AI_GATEWAY_PRIMARY_B_MODEL:'fixture/alternative:free',AI_GATEWAY_PRIMARY_A_MODEL:'fixture/alternative:free',AI_GATEWAY_RED_MODEL:'fixture/other:free',AI_GATEWAY_MODEL:'openai/synthetic:free',OPENROUTER_API_KEY:'synthetic-provider-key-not-real',DIS_PUBLIC_QUOTA_SECRET:'s'.repeat(43),DIS_PUBLIC_ANONYMOUS_DAILY_LIMIT:'2',DIS_PUBLIC_GLOBAL_DAILY_LIMIT:'200',DIS_PUBLIC_GLOBAL_OUTPUT_TOKEN_LIMIT:'256000',DIS_PUBLIC_PEER_DAILY_LIMIT:'1',DIS_PUBLIC_RESEARCH_TOKEN:undefined,DIS_PUBLIC_RESEARCH_PROVIDERS:undefined,CLERK_SECRET_KEY:undefined,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:undefined};
 const saved=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
 const globals=globalThis as any;let db=new PGlite();await db.waitReady;
 mkdirSync('test-results',{recursive:true});const directory=mkdtempSync(join(process.cwd(),'test-results/public-route-'));
 let mode='answer',gets=0,posts=0,catalogs=0,officialReads=0,peerPosts=0,authCalls=0,lastOutputLimit=0,inTransaction=false,settleFailure=false;
 const as=<T>(actor:string,work:(query:Queryable)=>Promise<T>)=>db.transaction(async q=>{
  inTransaction=true;
  try{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);if(settleFailure&&posts>0)throw Error('synthetic ledger unavailable after dispatch');return await work(q as Queryable);}finally{inTransaction=false;}
 });
 const newCookie=()=>publicCaller(new Request('https://synthetic-dis.test'),env.DIS_PUBLIC_QUOTA_SECRET!).cookie!.split(';')[0];
 const post=(patch:Record<string,unknown>={},cookie=newCookie(),origin='https://synthetic-dis.test')=>api.POST(new Request('https://synthetic-dis.test/api/public-inquiry',{method:'POST',headers:{origin,host:'synthetic-dis.test','content-type':'application/json',cookie},body:JSON.stringify({prompt:'Which synthetic implementation strategies support community education outcomes?',depth:'Standard',requestId:randomUUID(),allowExternalResearch:true,...patch})}));
 const afterCooldown=()=>{globals.__publicRouteFixture.healthTime+=901000};
 let providerFallback=false;
 let api:{POST:(request:Request)=>Promise<Response>};
 try{
  for(const[key,value]of Object.entries(env))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/007_public_inquiry_quota.sql','utf8'));
  globals.__publicRouteFixture={healthTime:0,transaction:as,auth:()=>{authCalls++;return {userId:null};}};
  const bundle=join(directory,'route.cjs');
  await build({entryPoints:['app/api/public-inquiry/route.ts'],outfile:bundle,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'public-route-identity-and-sql',setup(builder){
    // Advance transport cooldowns independently of cookie expiry and quota windows.
    builder.onLoad({filter:/provider-health\.ts$/},args=>({loader:'ts',contents:readFileSync(args.path,'utf8').replace('new ProviderHealth();','new ProviderHealth(()=>globalThis.__publicRouteFixture.healthTime);')}));
    builder.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'identity',namespace:'public-fixture'}));
    builder.onResolve({filter:/organizations\/database$/},()=>({path:'database',namespace:'public-fixture'}));
    builder.onLoad({filter:/.*/,namespace:'public-fixture'},args=>({loader:'js',contents:args.path==='identity'?'export async function auth(){return globalThis.__publicRouteFixture.auth()}':'export const inOrganizationTransaction=(actor,work)=>globalThis.__publicRouteFixture.transaction(actor,work);'}));
   },
  }]});api=createRequire(import.meta.url)(bundle);
  globalThis.fetch=(async(url,init)=>{
   assert.equal(inTransaction,false,'No provider network under a quota SQL transaction');
   const target=new URL(String(url));
   if(target.origin==='https://api.openalex.org'){
    gets++;const marker=encodeURIComponent(target.searchParams.get('search')||'query');
    if(mode==='unrelated')return Response.json({results:[{id:'https://openalex.org/Wunrelated',title:'Unrelated mountain astronomy',publication_year:2025,abstract_inverted_index:{Stars:[0],follow:[1],orbital:[2],mechanics:[3]}}]});
    return Response.json({results:Array.from({length:6},(_,i)=>({id:'https://openalex.org/W'+marker+i,title:'SYNTHETIC research lead '+i,publication_year:2025,abstract_inverted_index:{Synthetic:[0],community:[1],education:[2],evidence:[3],requires:[4],local:[5],verification:[6]}}))});
   }
   if(target.origin==='https://api.grants.gov'){
    officialReads++;
    if(target.pathname==='/v1/api/search2')return Response.json({errorcode:0,data:{oppHits:[{id:123,title:'Dental equipment source record',agencyName:'Synthetic agency',oppStatus:'posted'}]}});
    assert.equal(target.pathname,'/v1/api/fetchOpportunity');return Response.json({errorcode:0,data:{synopsis:{synopsisDesc:'Dental equipment capacity is a synthetic program purpose, not applicant eligibility.',applicantTypes:[{description:'Source-listed organization class'}]}}});
   }
   if(target.origin==='https://www.bettersciencelab.com'){
    peerPosts++;assert.equal(target.pathname,'/api/v1/connect/public-literature-review');const wire=JSON.parse(String(init?.body));
    assert.equal(wire.version,'dis-public-literature/v1');assert.equal(wire.question,'Which synthetic implementation strategies support community education outcomes?');
    assert.ok(wire.sources.every((source:any)=>source.url.startsWith('https://openalex.org/')));
    return Response.json({version:wire.version,requestId:wire.requestId,state:'REVIEW_DRAFT',provider:'Anthropic',model:'claude-synthetic',responseId:'synthetic-peer',framingReceived:true,answer:'Unsupported decisive claim must disappear. A preliminary interpretation still requires independent source review [S1].'});
   }
   assert.equal(target.origin,'https://openrouter.ai');
   if(target.pathname==='/api/v1/models'){
    catalogs++;return Response.json({data:[{id:env.AI_GATEWAY_RED_MODEL,context_length:131072,pricing:{prompt:"0",completion:"0"}},{id:env.AI_GATEWAY_PRIMARY_B_MODEL,context_length:131072,pricing:{prompt:mode==="paid"?"1":"0",completion:"0"}},{id:env.AI_GATEWAY_MODEL,context_length:131072,pricing:{prompt:mode==='paid'?'0.01':'0',completion:'0'}}]});
   }
   assert.equal(target.pathname,'/api/v1/chat/completions');posts++;
   const body=JSON.parse(String(init?.body));lastOutputLimit=body.max_tokens;
   assert.equal(body.model,mode==="other"?env.AI_GATEWAY_RED_MODEL:["alternate","missing"].includes(mode)?env.AI_GATEWAY_PRIMARY_B_MODEL:env.AI_GATEWAY_MODEL);assert.equal(body.provider.allow_fallbacks,providerFallback);assert.equal(body.provider.max_price.prompt,0);assert.equal(body.provider.data_collection,'deny');
   if(mode==='missing')return Response.json({error:'no eligible endpoints'},{status:404});
   if(mode==='reject')return Response.json({error:'synthetic refusal'},{status:429});
   if(mode==='disconnect')throw Error('synthetic uncertain dispatch');
   assert.match(body.messages[0].content,/ask whether you understood/);assert.match(body.messages[0].content,/ask permission before any connection/);assert.match(body.messages[0].content,/Return only one JSON object/);assert.match(body.messages[1].content,/Original public question:/);
   const passage=String(body.messages[1].content).match(/\[(S\d+)\][^\n]*\n([^\n]+)/)!;
   const blocks=[{kind:'answer',text:'A preliminary fixture conclusion needs local verification.',citations:[{sourceId:mode==='bad-citation'?'S999':passage[1],quote:mode==='unsupported-claim'?'A fabricated decisive passage not present in the source.':passage[2]}]}];
   if(mode==='uncited-addition')blocks.push({kind:'answer',text:'Unsupported decisive claim must disappear.',citations:[]});
   return Response.json({id:'synthetic-response-'+posts,model:['alternate','other'].includes(mode)?body.model:'openai/synthetic',usage:mode==='unknown-cost'?{}:{cost:0},choices:[{finish_reason:mode==='partial'?'length':'stop',message:{content:mode==='plain-answer'?'A plain old-format answer with a known source [S1].':JSON.stringify({blocks})}}]});
  }) as typeof fetch;
  await t.test('origin, identifier, request ID and consent failures happen before scholarly or provider egress',async()=>{
   for(const [patch,status] of [[{allowExternalResearch:false},403],[{prompt:'Patient MRN: A219303 treatment question'},400],[{requestId:'invalid'},400],[{depth:'Quick',prompt:'a'.repeat(1001)},400]] as Array<[Record<string,unknown>,number]>)assert.equal((await post(patch)).status,status);
   assert.equal((await post({},newCookie(),'https://foreign.test')).status,403);assert.equal(gets+posts+catalogs,0);assert.equal(authCalls,0);
  });
  await t.test('resident help stays local even when external search is available',async()=>{
   const before=gets+posts+catalogs;
   for(const prompt of ['No puedo respirar','I have chest pain and need housing','Mi esposo me pega']){
    const response=await post({prompt,allowExternalResearch:true});
    assert.equal((await response.json()).state,'SAFETY_FIRST');
   }
   for(const prompt of ['My SNAP was denied. Can I appeal?','They cut off my Medicaid. How do I challenge it?']){
    const body=await (await post({prompt,allowExternalResearch:true})).json();
    assert.equal(body.state,'REVIEWED_GENERAL_GUIDANCE');
    assert.ok(body.guidance.sources.length);
   }
   assert.equal(gets+posts+catalogs,before);
  });
  await t.test('HUD denial returns official contacts without sending the question to research',async()=>{
   const before=gets+posts+catalogs;
   const prompt='I applied for HUD assisted housing and feel like I was discriminated against and didn’t get it. What can I do?';
   const body=await (await post({prompt,allowExternalResearch:false})).json();
   assert.equal(body.state,'REVIEWED_GENERAL_GUIDANCE');
   assert.equal(body.guidance.sources[0].url,"https://www.hud.gov/reporthousingdiscrimination");
   assert.equal(gets+posts+catalogs,before);
  });
  await t.test('general grant-process question receives reviewed official guidance without external consent or egress',async()=>{
   const before=gets+posts+catalogs;
   const prompt='How could a small organization find, win, and sustainably deliver more competitive grant opportunities?';
   const response=await post({prompt,allowExternalResearch:false}),body=await response.json();
   assert.equal(response.status,200);assert.equal(body.state,'REVIEWED_GENERAL_GUIDANCE');
   assert.equal(body.guidance.sources.length,4);assert.equal(body.guidance.steps.length,4);
   assert.match(body.guidance.limits,/No current grant opportunities were searched or verified/);
   assert.equal(body.deliberation,undefined);assert.equal(body.modelProvenance.models.length,0);
   assert.equal(gets+posts+catalogs,before);
   const specific=await post({prompt:'Which grants are currently open in Texas?',allowExternalResearch:false});
   assert.equal(specific.status,422);assert.equal((await specific.json()).code,'AUTHORITATIVE_SOURCE_REQUIRED');
   assert.equal(gets+posts+catalogs,before);
   const registration=await (await post({prompt:'How does my nonprofit register for a federal grant?',allowExternalResearch:false})).json();
   assert.equal(registration.state,'REVIEWED_GENERAL_GUIDANCE');assert.match(registration.guidance.scope,/registration procedure only/);assert.equal(gets+posts+catalogs,before);
  });
  await t.test('official-source decisions return a precise non-answer before identity, scholarly egress or quota work',async()=>{
   const before={gets,posts,catalogs,authCalls};
   const beforeReservations=(await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows;
   for(const prompt of ['How can a Canadian nonprofit find grants?','Is our nonprofit eligible for this grant?','Where can I find a dental clinic near me?','What laws apply to a nonprofit in Kenya?','What grants can pay for dental equipment for a nonprofit in Georgia?','Which clinics accept Medicaid in Harris County?']){
    const response=await post({prompt}),body=await response.json();
    assert.equal(response.status,422);assert.equal(body.state,'AUTHORITATIVE_SOURCE_REQUIRED');
    assert.match(body.notice,/No source search or model request was made/);assert.ok(Array.isArray(body.primary));assert.ok(Array.isArray(body.red));assert.ok(Array.isArray(body.stages));assert.equal(typeof body.assurance,'string');assert.deepEqual(body.sourceAudit.searchedScopes,[]);
    assert.equal(body.deliberation,undefined);assert.equal(body.quota,undefined);
   }
   assert.deepEqual({gets,posts,catalogs,authCalls},before);
   assert.deepEqual((await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows,beforeReservations);
  });
  await t.test('two browsers receive independent allowances and retries do not invoke twice',async()=>{
   const firstCookie=newCookie(),secondCookie=newCookie(),requestId=randomUUID();
   const first=await post({requestId},firstCookie),answer=await first.json();assert.equal(answer.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(answer.cost.reportedUsd,0);assert.equal(answer.quota.callerRemainingAtReservation,1);
   assert.equal(answer.capacity.evidenceScope,'RETRIEVED_ABSTRACTS_ONLY');assert.equal(answer.citations.checked,PUBLIC_CLAIM_CHECK_LABEL);assert.equal(answer.citations.claimSupport,'NOT_INDEPENDENTLY_VERIFIED');
   assert.equal(answer.deliberation.primaryA,answer.claimAudit.renderedAnswer);assert.equal(answer.deliberation.synthesis,answer.claimAudit.renderedAnswer);assert.match(answer.deliberation.synthesis,/Unverified interpretation/);
   assert.equal((await (await post({},secondCookie)).json()).state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');
   const before=posts,replay=await post({requestId},firstCookie);assert.equal(replay.status,409);assert.equal((await replay.json()).state,'REQUEST_ALREADY_RECORDED');assert.equal(posts,before);
   assert.equal((await post({},firstCookie)).status,200);const exhausted=await post({},firstCookie);assert.equal(exhausted.status,429);assert.equal((await exhausted.json()).state,'PUBLIC_CALLER_DAILY_LIMIT');
  });
  await t.test('a closed production identity gate leaves anonymous public inquiry usable without a Clerk call',async()=>{
   process.env.DIS_HOST_PRODUCTION='1';process.env.DIS_PUBLIC_ORIGIN='https://synthetic-dis.test';
   process.env.CLERK_SECRET_KEY='sk_test_synthetic';process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='pk_test_synthetic';
   const response=await post();assert.equal(response.status,200);assert.equal((await response.json()).state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(authCalls,0);
   delete process.env.DIS_HOST_PRODUCTION;delete process.env.DIS_PUBLIC_ORIGIN;delete process.env.CLERK_SECRET_KEY;delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  });
  await t.test('parallel duplicate submissions produce one provider POST',async()=>{
   const cookie=newCookie(),requestId=randomUUID(),before=posts;
   const responses=await Promise.all([post({requestId},cookie),post({requestId},cookie)]);assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);assert.equal(posts-before,1);
  });
  await t.test('Research carries a longer question, twelve unique sources, its framing and expanded output reserve',async()=>{
   const question='Which synthetic implementation strategies support community education outcomes? '+('Context from public research. '.repeat(150));
   const response=await post({prompt:question,depth:'Research'}),body=await response.json();assert.equal(response.status,200);assert.equal(body.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(body.capacity.depth,'Research');assert.equal(body.sources.length,12);assert.equal(new Set(body.sources.map((source:any)=>source.id)).size,12);assert.equal(lastOutputLimit,6000);assert.equal(body.scholarlyQueries.length,2);
  });
  await t.test('retired and paid providers make no model request or quota reservation',async()=>{
   const before=posts;process.env.DIS_AI_TRANSPORT='neon';const disabled=await (await post()).json();assert.equal(disabled.state,'MODEL_NOT_CONFIGURED');assert.equal(disabled.sources.length,6);
   process.env.DIS_AI_TRANSPORT='openrouter';mode='paid';const paid=await (await post()).json();assert.equal(paid.state,'MODEL_UNAVAILABLE');assert.match(paid.notice,/ZERO_PRICE_NOT_VERIFIED/);assert.equal(posts,before);mode='answer';
  });
  await t.test('an approved new question skips unavailable routes before sending, with no automatic replay',async()=>{
   const before=posts;mode='reject';providerFallback=true;
   const first=await (await post({routeAroundOutages:true})).json();
   assert.equal(first.state,'MODEL_UNAVAILABLE');
   assert.equal(posts,before+1);
   const paused=await (await post()).json();
   assert.match(paused.notice,/paused/);assert.equal(posts,before+1);
   mode='missing';
   const second=await (await post({routeAroundOutages:true})).json();
   assert.equal(second.state,'MODEL_UNAVAILABLE');assert.equal(posts,before+2);
   mode='other';
   const recovered=await (await post({routeAroundOutages:true})).json();providerFallback=false;
   assert.equal(recovered.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');
   assert.equal(posts,before+3);
   afterCooldown();mode='answer';
  });
  await t.test('429 offers a separate deliberate zero-price request only after settlement',async()=>{
   const cookie=newCookie(),before=posts;
   mode='reject';
   const rejected=await (await post({},cookie)).json();
   assert.equal(rejected.alternateAvailable,true);
   assert.equal(posts,before+1);
   mode='paid';
   assert.match((await (await post({tryAlternate:true},cookie)).json()).notice,/ZERO_PRICE_NOT_VERIFIED/);
   assert.equal(posts,before+1);
   mode='alternate';
   const answer=await (await post({tryAlternate:true},cookie)).json();
   assert.equal(answer.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');
   assert.equal(posts,before+2);
   afterCooldown();mode='answer';
  });
  await t.test('a missing endpoint offers the next distinct configured model without dispatching automatically',async()=>{
   const cookie=newCookie(),before=posts;
   mode='missing';
   const missing=await (await post({tryAlternate:0},cookie)).json();
   assert.equal(missing.nextChoice,1);
   assert.equal(missing.quota.state,'RELEASED');
   assert.equal(posts,before+1);
   for(const value of [-1,2,1.5,'1',null])assert.equal((await post({tryAlternate:value},cookie)).status,400);
   mode='other';
   const answer=await (await post({tryAlternate:missing.nextChoice},cookie)).json();
   assert.equal(answer.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');
   assert.equal(posts,before+2);
   afterCooldown();mode='answer';
  });
  await t.test('rejection releases the allowance, timeout retains it, neither automatically retries',async()=>{
   const cookie=newCookie(),before=posts;mode='reject';const rejected=await (await post({},cookie)).json();assert.equal(rejected.quota.state,'RELEASED');
   afterCooldown();mode='disconnect';const uncertain=await (await post({},cookie)).json();assert.equal(uncertain.quota.state,'UNCONFIRMED');assert.equal(posts-before,2);
   afterCooldown();mode='answer';assert.equal((await post({},cookie)).status,200);assert.equal((await post({},cookie)).status,429);
  });
  await t.test('missing ledger prevents dispatch and partial/citation-invalid responses remain counted',async()=>{
   const before=posts;await db.exec('ALTER TABLE dis_public_inquiry_control RENAME TO fixture_held_control');
   assert.equal((await post()).status,503);assert.equal(posts,before);await db.exec('ALTER TABLE fixture_held_control RENAME TO dis_public_inquiry_control');
   const cookie=newCookie();mode='partial';const partial=await (await post({},cookie)).json();assert.equal(partial.state,'INCOMPLETE');assert.equal(partial.quota.state,'COMPLETED');assert.equal(partial.deliberation,undefined);
   mode='bad-citation';const invalid=await (await post({},cookie)).json();assert.equal(invalid.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');assert.equal(invalid.deliberation,undefined);assert.equal((await post({},cookie)).status,429);mode='answer';
  });
  await t.test('unrelated sources are excluded before catalog, inference or quota reservation',async()=>{
   const beforePosts=posts,beforeCatalogs=catalogs,beforeRows=(await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows;
   mode='unrelated';const response=await (await post()).json();mode='answer';
   assert.equal(response.state,'EVIDENCE_INSUFFICIENT');assert.equal(response.sources.length,0);assert.ok(response.sourceAudit.candidates.every((row:any)=>row.decision==='EXCLUDED'));
   assert.equal(posts,beforePosts);assert.equal(catalogs,beforeCatalogs);assert.deepEqual((await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows,beforeRows);
  });
  await t.test('claim passage mismatch and old-format plain answers are withheld without releasing executed capacity',async()=>{
   const cookie=newCookie();
   for(const failure of ['unsupported-claim','plain-answer']){mode=failure;const response=await (await post({},cookie)).json();assert.equal(response.state,'CLAIM_SUPPORT_REVIEW_REQUIRED');assert.equal(response.deliberation,undefined);assert.equal(response.quota.state,'COMPLETED');}
   assert.equal((await post({},cookie)).status,429);mode='answer';
   mode='uncited-addition';const qualified=await (await post()).json();mode='answer';assert.equal(qualified.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(qualified.claimAudit.omittedCount,1);assert.ok(!JSON.stringify(qualified).includes('Unsupported decisive claim must disappear.'));
  });
  await t.test('explicit federal discovery uses only the official adapter, with source scope and unverified applicability',async()=>{
   const before={gets,posts,officialReads};
   const response=await (await post({prompt:'Find U.S. federal grants for dental equipment.'})).json();
   assert.equal(response.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(response.sourceAudit.intent,'OFFICIAL_FUNDING');assert.equal(response.sourceAudit.requestedScope.jurisdiction,'US_FEDERAL_EXPLICIT');
   assert.equal(response.capacity.evidenceScope,'RETRIEVED_PUBLIC_RECORD_EXCERPTS_ONLY');assert.deepEqual(response.scholarlyQueries,[]);assert.equal(response.sources[0].url,'https://www.grants.gov/search-results-detail/123');
   assert.equal(gets,before.gets);assert.equal(posts,before.posts+1);assert.equal(officialReads,before.officialReads+2);
  });
  await t.test('peer wire stays literature-only and its uncited prose is withheld rather than treated as verified evidence',async()=>{
   process.env.DIS_PUBLIC_RESEARCH_TOKEN='p'.repeat(43);process.env.DIS_PUBLIC_RESEARCH_PROVIDERS='Anthropic';
   const before={posts,officialReads,peerPosts},beforeRows=(await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows;
   const blocked=await (await post({prompt:'Find U.S. federal grants for dental equipment.',reviewProvider:'Anthropic',allowRpliceReview:true})).json();
   assert.equal(blocked.state,'PEER_SOURCE_SCOPE_UNAVAILABLE');assert.equal(officialReads,before.officialReads);assert.equal(peerPosts,before.peerPosts);assert.deepEqual((await db.query('SELECT count(*)::int AS count FROM dis_public_inquiry_requests')).rows,beforeRows);
   const peer=await (await post({reviewProvider:'Anthropic',allowRpliceReview:true})).json();
   assert.equal(peer.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED');assert.equal(peer.claimAudit.format,'legacy');assert.equal(peer.claimAudit.state,'QUALIFIED_DRAFT');assert.equal(peer.claimAudit.omittedCount,1);
   assert.match(peer.deliberation.synthesis,/Unverified interpretation/);assert.ok(!JSON.stringify(peer).includes('Unsupported decisive claim must disappear.'));assert.equal(peer.deliberation.primaryA,peer.claimAudit.renderedAnswer);assert.equal(posts,before.posts);assert.equal(peerPosts,before.peerPosts+1);
   mode='paid';const backup=await (await post({prompt:'Find U.S. federal grants for dental equipment.',backupProvider:'Anthropic',allowRpliceReview:true})).json();mode='answer';
   assert.equal(backup.state,'PEER_SOURCE_SCOPE_UNAVAILABLE');assert.equal(backup.quota,undefined);assert.equal(peerPosts,before.peerPosts+1);
   delete process.env.DIS_PUBLIC_RESEARCH_TOKEN;delete process.env.DIS_PUBLIC_RESEARCH_PROVIDERS;
  });
  await t.test('unknown usage cost is not zero and ledger records no public question or answer',async()=>{
   mode='unknown-cost';const body=await (await post()).json();assert.equal(body.cost.reportedUsd,null);assert.equal(body.cost.state,'USAGE_COST_UNKNOWN');mode='answer';
   const serialized=JSON.stringify((await db.query('SELECT * FROM dis_public_inquiry_requests')).rows);assert.ok(!serialized.includes('community education'));assert.ok(!serialized.includes('preliminary fixture conclusion'));
  });
  await t.test('public TinyFish retrieval survives model refusal and source-only mode never dispatches a model',async()=>{
   const before={posts,catalogs},savedFetch=globalThis.fetch;
   process.env.DIS_TINYSEARCH_ENABLED='true';process.env.TINYFISH_API_KEY='fake-key';
   let reads=0;
   const url='https://www.ed.gov/education';
   globalThis.fetch=async(target,init)=>{
    const host=new URL(String(target)).hostname;
    if(host==='api.search.tinyfish.ai'){reads++;return Response.json({results:[{url,title:'Community education implementation strategies',snippet:'Do not use this snippet.'}]});}
    if(host==='api.fetch.tinyfish.ai'){reads++;return Response.json({results:[{url,text:'Community education outcomes can help identify implementation strategies that need additional support.'}]});}
    return savedFetch(target,init);
   };
   try{
    const options={freeWeb:true,sourcesOnly:true};
    assert.equal((await post({...options,allowExternalResearch:false})).status,403);
    assert.equal((await post({...options,openaiPilot:true})).status,400);
    assert.equal(reads,0);
    const answer=await (await post(options)).json();
    assert.equal(answer.state,'PUBLIC_SOURCES_ONLY');
    assert.equal(answer.sources[0].url,url);
    assert.ok(answer.sources[0].abstract.includes('implementation strategies'));
    assert.equal(JSON.stringify(answer).includes('Do not use this snippet.'),false);
    assert.deepEqual({posts,catalogs},before);
    mode='paid';
    const failure=await (await post({freeWeb:true})).json();
    assert.equal(failure.state,'MODEL_UNAVAILABLE');assert.equal(failure.sources[0].url,url);
    assert.equal(posts,before.posts);assert.equal(reads,4);
   }finally{globalThis.fetch=savedFetch;mode='answer';delete process.env.DIS_TINYSEARCH_ENABLED;delete process.env.TINYFISH_API_KEY}
  });
  await t.test('a consented request recovers on another model, lists both attempts and uses one allowance',async()=>{
   afterCooldown();mode='answer';
   const savedFetch=globalThis.fetch,models:string[]=[],cookie=newCookie();
   globalThis.fetch=async(target,init)=>{
    if(!String(target).endsWith('/chat/completions'))return savedFetch(target,init);
    const body=JSON.parse(String(init?.body));models.push(body.model);
    if(models.length===1)return Response.json({},{status:503});
    const passage=String(body.messages[1].content).match(/\[(S\d+)\][^\n]*\n([^\n]+)/)!;
    const content=models.length===2?'An answer without evidence.':JSON.stringify({blocks:[{kind:'answer',text:'A preliminary fixture conclusion needs local verification.',citations:[{sourceId:passage[1],quote:passage[2]}]}]});
    return Response.json({id:'recovered-'+models.length,model:body.model,usage:{cost:0},choices:[{finish_reason:'stop',message:{content}}]});
   };
   try{
    const consent={routeAroundOutages:true,allowVerifiedModelFallbacks:true};
    const body=await (await post(consent,cookie)).json();
    assert.equal(body.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',body.notice);
    assert.deepEqual(body.modelAttempts.map((x:any)=>x.outcome),['PROVIDER_HTTP_503','ANSWER_NOT_USABLE','ANSWERED']);
    assert.equal(new Set(models).size,3);assert.deepEqual(body.modelProvenance.models,[models[2]]);
    assert.match(body.notice,/2 earlier attempts did not produce a usable answer/);
    assert.ok(!JSON.stringify(body).includes('An answer without evidence.'));
    assert.equal(body.quota.callerRemainingAtReservation,1,'three attempts, one visitor allowance');
    models.length=0;afterCooldown();
    const single=await (await post({routeAroundOutages:true},cookie)).json();
    assert.equal(single.state,'MODEL_UNAVAILABLE');assert.equal(models.length,1,'no failover without its own consent');
   }finally{globalThis.fetch=savedFetch;afterCooldown();}
  });
  await t.test('paid models answer only from retrieved sources, inside one reserved daily dollar limit',async()=>{
   afterCooldown();mode='answer';
   const savedFetch=globalThis.fetch,bodies:any[]=[];let reply:'answer'|'no-credit'|'over-ceiling'|'drop'='answer';
   const paidRow={id:'openai/gpt-6-luna',canonical_slug:'openai/gpt-6-luna-20260922',context_length:1050000,pricing:{prompt:'0.0000001',completion:'0.0000005',web_search:'0.01'}};
   const spent=async()=>Number((await db.query<{n:number}>('SELECT output_tokens AS n FROM dis_public_inquiry_budgets WHERE bucket=$1',[PAID_SPEND_BUCKET])).rows[0]?.n??0);
   globalThis.fetch=async(target,init)=>{
    if(String(target).endsWith('/api/v1/models')){const data=(await (await savedFetch(target,init)).json()).data;return Response.json({data:[...data,paidRow]});}
    if(!String(target).endsWith('/chat/completions'))return savedFetch(target,init);
    const body=JSON.parse(String(init?.body)),paid=body.model===paidRow.id;bodies.push(body);
    assert.equal(body.provider.data_collection,'deny');
    assert.deepEqual(body.provider.max_price,paid?{prompt:0.15,completion:0.75,request:0,image:0}:{prompt:0,completion:0,request:0,image:0});
    if(paid){assert.ok(await spent()>0,'the cost is reserved before anything is sent');assert.match(body.messages[1].content,/Only these retained source passages are available:\n\[S\d+\]/);}
    if(paid&&reply==='no-credit')return Response.json({error:{message:'Insufficient credits'}},{status:402});
    if(paid&&reply==='drop')throw Error('synthetic lost connection');
    const passage=String(body.messages[1].content).match(/\[(S\d+)\][^\n]*\n([^\n]+)/)!;
    return Response.json({id:'paid-'+bodies.length,model:paid?paidRow.canonical_slug:body.model,usage:{cost:paid?(reply==='over-ceiling'?9:0.0012):0},choices:[{finish_reason:'stop',message:{content:JSON.stringify({blocks:[{kind:'answer',text:'A preliminary fixture conclusion needs local verification.',citations:[{sourceId:passage[1],quote:passage[2]}]}]})}}]});
   };
   process.env.WRAPAROUND_OPENROUTER_API_KEY='synthetic-dedicated-key-not-real';
   const consent={routeAroundOutages:true,allowVerifiedModelFallbacks:true};
   try{
    const body=await (await post(consent)).json();
    assert.equal(body.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',body.notice);assert.equal(bodies[0].model,paidRow.id,'the paid model goes first');
    assert.equal(body.quota.costPolicy,'PAID_WITH_DAILY_DOLLAR_LIMIT');assert.equal(body.cost.catalogZeroPriceVerified,false);assert.equal(body.cost.reportedUsd,0.0012);
    assert.ok(body.citations.citedIds.length,'the answer cites a retrieved source');
    assert.equal(await spent(),1200,'the reservation is replaced by the reported cost');
    bodies.length=0;mode='unrelated';
    assert.equal((await (await post(consent)).json()).state,'EVIDENCE_INSUFFICIENT');assert.equal(bodies.length,0,'no sources, no paid request');mode='answer';
    reply='no-credit';
    const free=await (await post(consent)).json();
    assert.equal(free.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',free.notice);assert.equal(free.modelAttempts[0].outcome,'PROVIDER_HTTP_402');assert.equal(await spent(),1200,'a refused request costs nothing');
    afterCooldown();reply='answer';bodies.length=0;await db.query('UPDATE dis_public_inquiry_budgets SET output_tokens=1999900 WHERE bucket=$1',[PAID_SPEND_BUCKET]);
    const limited=await (await post(consent)).json();
    assert.equal(limited.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',limited.notice);assert.ok(bodies.every(x=>x.model!==paidRow.id),'at the limit only free models are asked');assert.equal(await spent(),1999900);
    await db.query('UPDATE dis_public_inquiry_budgets SET output_tokens=1200 WHERE bucket=$1',[PAID_SPEND_BUCKET]);
    process.env.DIS_PUBLIC_PAID_DAILY_USD='0';bodies.length=0;await post(consent);assert.ok(bodies.every(x=>x.model!==paidRow.id));
    delete process.env.DIS_PUBLIC_PAID_DAILY_USD;bodies.length=0;await post({routeAroundOutages:true});assert.ok(bodies.every(x=>x.model!==paidRow.id),'no paid model without the same consent');
    afterCooldown();reply='drop';await post(consent);assert.ok(await spent()>1200+1000,'an uncertain request keeps its full reservation');
    afterCooldown();reply='over-ceiling';await post(consent);
    assert.equal((await db.query<{hold_reason:string}>('SELECT hold_reason FROM dis_public_inquiry_control')).rows[0].hold_reason,'PRICE_CEILING_VIOLATION');
    assert.equal((await (await post(consent)).json()).state,'PUBLIC_COST_HOLD');
   }finally{
    globalThis.fetch=savedFetch;delete process.env.WRAPAROUND_OPENROUTER_API_KEY;delete process.env.DIS_PUBLIC_PAID_DAILY_USD;afterCooldown();
    await db.query('UPDATE dis_public_inquiry_control SET hold_reason=NULL');
   }
  });
  await t.test('live search turns a dead end into government pages, and deep research reads and writes more',async()=>{
   afterCooldown();mode='answer';
   const savedFetch=globalThis.fetch,url='https://www.ed.gov/education',limits:number[]=[];
   process.env.DIS_TINYSEARCH_ENABLED='true';process.env.TINYFISH_API_KEY='fake-key';
   globalThis.fetch=async(target,init)=>{
    const host=new URL(String(target)).hostname;
    if(host==='api.search.tinyfish.ai')return Response.json({results:[{url,title:'Dental clinic community education programs',snippet:'x'}]});
    if(host==='api.fetch.tinyfish.ai')return Response.json({results:[{url,text:'Community education programs can help families find a dental clinic that needs fewer documents.'}]});
    if(host==='openrouter.ai'&&String(target).endsWith('/chat/completions')){
     const body=JSON.parse(String(init?.body));limits.push(body.max_tokens);assert.match(body.messages[0].content,/exactly one short clarifying question/);assert.match(body.messages[0].content,/the person decides/);
     const passage=String(body.messages[1].content).match(/\[(S\d+)\][^\n]*\n([^\n]+)/)!;
     return Response.json({id:'live-'+limits.length,model:body.model,usage:{cost:0},choices:[{finish_reason:'stop',message:{content:JSON.stringify({blocks:[{kind:'answer',text:'A preliminary fixture conclusion needs local verification.',citations:[{sourceId:passage[1],quote:passage[2]}]}]})}}]});
    }
    if(host==='openrouter.ai'||host==='api.openalex.org')return savedFetch(target,init);
    throw Error('synthetic outage '+host);
   };
   const consent={routeAroundOutages:true,allowVerifiedModelFallbacks:true};
   try{
    const prompt='Where can I find a dental clinic near me?',before=gets;
    assert.equal((await post({...consent,prompt})).status,422,'the standard form still stops');
    const live=await (await post({...consent,prompt,liveSearch:true})).json();
    assert.equal(live.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',live.notice);assert.equal(live.sources[0].url,url);assert.equal(gets,before,'abstracts are not offered as clinics');
    assert.ok(live.sourceAudit.limitations.some((x:string)=>x.includes('do not confirm local availability')));
    const deep=await (await post({...consent,deepResearch:true})).json();
    assert.equal(deep.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',deep.notice);assert.equal(deep.capacity.depth,'Deep');assert.ok(deep.sources.length>6);assert.ok(limits.at(-1)!>limits[0]);
    assert.equal((await post({...consent,deepResearch:'yes'})).status,400);assert.equal((await post({prompt,liveSearch:true,allowExternalResearch:false})).status,403);
   }finally{globalThis.fetch=savedFetch;delete process.env.DIS_TINYSEARCH_ENABLED;delete process.env.TINYFISH_API_KEY;afterCooldown();}
  });
  await t.test('direct pilot needs fresh consent, bypasses gateway, audits answers and stops at 500 reservations',async()=>{
   const patch={openaiPilot:true};
   assert.equal((await post(patch)).status,403);
   process.env.DIS_PILOT_OPENAI_KEY='sk-'+'x'.repeat(45);
   process.env.DIS_PILOT_START_UTC=new Date(Date.now()-10000).toISOString();
   assert.equal((await post({...patch,allowExternalResearch:false})).status,403);
   assert.equal((await post({...patch,routeAroundOutages:true})).status,403);
   assert.equal((await post({...patch,tryAlternate:0})).status,403);
   const before={posts,catalogs},savedFetch=globalThis.fetch;
   let calls=0;
   globalThis.fetch=async(url,init)=>{
    if(String(url)!=='https://api.openai.com/v1/chat/completions')return savedFetch(url,init);
    calls++;
    assert.equal(inTransaction,false);assert.equal(init?.redirect,'error');
    const payload=JSON.parse(String(init?.body));
    assert.equal(payload.model,'gpt-5-mini-2025-08-07');assert.equal(payload.store,false);
    assert.equal(payload.max_completion_tokens,2000);
    if(calls===2)throw Error('synthetic loss');
    const passage=payload.messages[1].content.match(/\[(S\d+)\][^\n]*\n([^\n]+)/);
    const blocks=[{kind:'answer',text:'A preliminary fixture conclusion needs local verification.',citations:[{sourceId:passage[1],quote:passage[2]}]}];
    return Response.json({id:'chatcmpl-test',model:payload.model,usage:{prompt_tokens:1200,completion_tokens:120},
     choices:[{finish_reason:'stop',message:{content:JSON.stringify({blocks})}}]});
   };
   const cookie=newCookie(),requestId=randomUUID();
   const draft=await (await post({...patch,requestId},cookie)).json();
   assert.equal(draft.state,'PUBLIC_AI_DRAFT_REVIEW_REQUIRED',draft.notice);
   assert.equal(draft.cost.reportedUsd,null);assert.equal(draft.cost.estimatedUsd,0.00054);
   assert.equal((await post({...patch,requestId},cookie)).status,409);
   const lost=await (await post(patch)).json();
   assert.equal(lost.quota.state,'UNCONFIRMED');assert.equal(calls,2);
   await db.exec(`INSERT INTO dis_public_inquiry_requests(request_id,caller_hash,request_hash,usage_day,lane,output_tokens,state)
    SELECT gen_random_uuid(),repeat('1',64),'dec026aa'||repeat('2',56),current_date,'direct',10,'RELEASED' FROM generate_series(1,498)`);
   assert.equal((await (await post(patch)).json()).state,'PILOT_LIMIT');
   assert.equal(calls,2);assert.deepEqual({posts,catalogs},before);
   globalThis.fetch=savedFetch;
  });
 }finally{
  globalThis.fetch=originalFetch;delete globals.__publicRouteFixture;for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
