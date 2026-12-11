/** Actual React components with explicit synthetic HTTP services. No real identity,
 * partner, database, inference or participant evidence is claimed here. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const {createContinuation,advanceContinuation,continuationResult}=require('../../lib/ecosystem/continuation.ts');
const {buildEngagementPackage,evidenceBundle}=require('../../lib/ecosystem/deliverables.ts');
const origin='https://continuation-fixture.test',out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/ecosystem-continuation';mkdirSync(out,{recursive:true});
const problem='SYNTHETIC community health, housing, transportation, veterans, education, research and funding review.';
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import Ecosystem from './app/ecosystem-engagement-panel';import Assessment from './app/implementation-assessment-panel';import Council from './app/council-lab';
createRoot(document.getElementById('root')).render(location.search.includes('council')?<Council privateReady={true} authenticated={true}/>:<><Ecosystem privateReady={true} problem={${JSON.stringify(problem)}} audience="Synthetic operators" onResult={(pkg,intel,context,ref)=>window.__retained={pkg,intel,context,ref}}/><Assessment privateReady={true} onRetain={body=>window.__assessment=body}/></>);`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,outfile:join(out,'fixture.js'),platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const js=built.outputFiles.find(f=>f.path.endsWith('.js')).text,css=built.outputFiles.find(f=>f.path.endsWith('.css'))?.text||'';
const files=['app/ecosystem-engagement-panel.tsx','app/implementation-assessment-panel.tsx','app/council-lab.tsx','lib/ecosystem/continuation.ts','lib/ecosystem/continuation-store.ts','lib/ecosystem/catalog.ts','lib/ecosystem/public-adapters.ts','lib/ecosystem/public-resource-adapters.ts','lib/ecosystem/public-scorecard-adapter.ts','lib/ecosystem/childcore-public-directory-adapter.ts','lib/ecosystem/finlit-public-curriculum-adapter.ts'];
const sourceHashes=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(readFileSync(f)).digest('hex')]));
const checks=[],failures=[],unexpected=[],errors=[],failureDiagnostics=[];
const browser=await chromium.launch({headless:true,...(process.env.DIS_E2E_CHROMIUM_PATH?{executablePath:process.env.DIS_E2E_CHROMIUM_PATH}:{})});
const publicReads=[];
const fetcher=async(raw,init)=>{
 const url=new URL(String(raw));
 if(url.hostname==='finlitspark.com'){
  assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(new Headers(init.headers).has('authorization'),false);publicReads.push(url.href);
  if(url.pathname==='/api/fn/query'){
   assert.equal(init.method,'POST');assert.equal(init.body,JSON.stringify({name:'curriculum:listModules',args:{}}));
   return Response.json({status:'success',value:[{_id:'synthetic-module',_creationTime:Date.parse('2026-01-01T00:00:00Z'),topicId:'synthetic_topic',level:'middle',title:'Synthetic financial-literacy module',description:'Wholly invented public curriculum FINLIT-BROWSER-END',estimatedMinutes:20,lessonCount:4,quizCount:1,order:1}]});
  }
  assert.equal(url.pathname,'/api/knowledge/manifest');assert.equal(init.method,'GET');assert.equal(init.body,undefined);
  return Response.json({platform:'finlitspark',schema:'iss-knowledge-manifest/1',corpus_version:createHash('sha256').update('').digest('hex'),generated_at:new Date().toISOString(),truncated:false,documents:[]});
 }
 if(['vetmissiontransition.com','mentalwellnesssupport.net','thecommunityvioleneceregister.org'].includes(url.hostname)){
  assert.equal(init.method,'GET');assert.equal(init.body,undefined);assert.equal(init.credentials,'omit');assert.equal(new Headers(init.headers).has('authorization'),false);publicReads.push(url.href);
 }
 if(url.href==='https://acoustic-gull-63.convex.cloud/api/query'){
  assert.equal(init.method,'POST');assert.equal(init.credentials,'omit');assert.equal(new Headers(init.headers).has('authorization'),false);
  assert.deepEqual(JSON.parse(init.body),{path:'public:browseProviders',args:{limit:100},format:'json'});publicReads.push(url.href);
  return Response.json({status:'success',value:[{_id:'syntheticChildcore',name:'Synthetic ChildCORE public lead',providerType:'childcare',address:'Excluded street address',city:'Synthetic city',state:'TX',zipCode:'78701',agesServed:'Source-reported preschool ages',fundingSources:[],source:'Synthetic directory source CHILDCORE-BROWSER-END'}]});
 }
 if(url.href==='https://vetmissiontransition.com/api/resources')return Response.json([{id:1,title:'Synthetic veteran resource lead',description:'Complete public directory test description RESOURCE-BROWSER-END',category:'Transition',url:'https://synthetic-public-resource.example/guide',isFeatured:false}]);
 if(url.origin==='https://mentalwellnesssupport.net'&&url.pathname==='/api/resources/search')return Response.json({total:0,resources:[],searchExpanded:false,expansionNote:null});
 if(url.href==='https://thecommunityvioleneceregister.org/api/public/v1/scorecard'){
  const missing=state=>({state,ourCount:null,officialCount:null,ratio:null,latestOfficialYear:null,lastOfficialMonth:null,overlappingYears:[],status:'no official data yet'});
  return Response.json({generatedAt:new Date().toISOString(),sourceUrl:'https://data.cdc.gov/d/fpsi-y8tj',granularity:'calendar-year',note:'Official firearm deaths include suicides. The register excludes suicides. The ratio is not reporting completeness.',states:'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ').map(missing),national:missing('US')});
 }
 return Response.json({error:'Synthetic unavailable source'}, {status:503});
};
function response(saved){const result=continuationResult(saved.body);return{run:{id:saved.body.id,version:saved.version,status:saved.body.status,pending:saved.body.pending.length,completed:saved.body.order.length-saved.body.pending.length,total:saved.body.order.length,batches:saved.body.batches.length,leaseUntil:null,interruptedBatches:0},result,package:buildEngagementPackage(result),intelligence:evidenceBundle(result)}}
async function fixture(viewport,view=''){
 const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600}),page=await context.newPage();page.setDefaultTimeout(10000);const state={saved:null,posts:[],failAdvance:false,hold:false,release:null,councilState:'PRELIMINARY_DELIBERATION',councilRelease:'DRAFT_REVIEW_REQUIRED'};
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url()),json=(v,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(v)});
  if(url.origin!==origin){unexpected.push(req.method()+' '+url.origin+url.pathname);return route.abort()}
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'textarea,input,select{max-width:100%;box-sizing:border-box}body{margin:16px;font-family:sans-serif}label{display:block;margin:8px 0}button{margin:6px}</style></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>'});
  if(url.pathname==='/fixture.js')return route.fulfill({contentType:'text/javascript',body:js});
  if(url.pathname==='/api/workspaces')return json({workspaces:[]});
  if(url.pathname==='/api/council'){
   if(req.method()==='GET')return json({members:[],publicInquiry:null});
   const b=req.postDataJSON();state.posts.push(b);if(state.hold)await new Promise(resolve=>state.release=resolve);
   return json({primary:[],red:[],stages:[],assurance:'Synthetic browser boundary',state:state.councilState,release:{state:state.councilRelease,independentlyVerified:false},deliberation:{primaryA:'Synthetic',primaryB:'Synthetic',challenge:'Synthetic',synthesis:'SYNTHETIC retained Council answer for '+b.prompt.slice(-20)}});
  }
  if(url.pathname==='/api/ecosystem-runs'){
   if(req.method()==='GET')return json(url.searchParams.has('id')?response(state.saved):{runs:state.saved?[{id:state.saved.body.id,problem,updated_at:'2026-12-06T21:00:00Z'}]:[]});
   const b=req.postDataJSON();state.posts.push(b);
   if(b.action==='start'){state.saved={version:1,body:createContinuation(b.engagement)};return json(response(state.saved),201)}
   if(state.failAdvance){state.failAdvance=false;return json({error:'Synthetic temporary source outage; saved progress retained'},503)}
   if(state.hold)await new Promise(resolve=>state.release=resolve);
   if(b.version!==state.saved.version)return json({error:'Synthetic revision conflict'},409);
   state.saved.body=await advanceContinuation(state.saved.body,{kind:'AUTHENTICATED_AGGREGATE',subjectId:'synthetic'},{env:{},fetcher});state.saved.version++;
   return json(response(state.saved));
  }
  if(url.pathname==='/api/implementation-assessment'){
   const b=req.postDataJSON();state.posts.push(b);assert.equal(b.externalConsent,true);assert.ok(b.assessment.checklist.every(c=>Object.keys(c).sort().join(',')==='critical,id,passed'));assert.ok(!req.postData().includes('Private local task wording'));
   return json({checklist:{passed:1,total:2},review:{humanCheckpointIndicated:true},notice:'Synthetic deterministic response; no real approval.',receipts:[{responseSha256:'a'.repeat(64)}]});
  }
  unexpected.push(req.method()+' '+url.pathname);return json({error:'Unexpected synthetic boundary'},500);
 });
 await page.goto(origin+(view?'/?'+view:''));return {context,page,state};
}
async function failureSnapshot(page,viewport,stage,state){
 const diagnostic={viewport:viewport.width,stage,observedPosts:state.posts.length,councilState:state.councilState,councilRelease:state.councilRelease};
 try{diagnostic.layout=await page.evaluate(()=>{
  const button=document.querySelector('button.primary-cta'),question=document.querySelector('[data-testid="council-submitted-question"]'),consent=document.querySelector('label.privacy-consent input[type="checkbox"]'),rect=button?.getBoundingClientRect();
  const point=rect?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:null;
  const hit=point?document.elementFromPoint(point.x,point.y):null;
  return {documentWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,innerWidth,innerHeight,scrollX,scrollY,visualViewport:visualViewport?{width:visualViewport.width,height:visualViewport.height,scale:visualViewport.scale,offsetTop:visualViewport.offsetTop,offsetLeft:visualViewport.offsetLeft}:null,activeElement:document.activeElement?.id||document.activeElement?.tagName,consentChecked:consent instanceof HTMLInputElement?consent.checked:null,button:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height,disabled:button.disabled}:null,buttonCenter:point,hit:hit?{tag:hit.tagName,id:hit.id,className:hit.getAttribute('class'),text:hit.textContent?.slice(0,120)}:null,question:question?{clientWidth:question.clientWidth,scrollWidth:question.scrollWidth,overflowWrap:getComputedStyle(question).overflowWrap,whiteSpace:getComputedStyle(question).whiteSpace}:null};
 });}catch(error){diagnostic.layoutError=String(error).slice(0,500);}
 try{const screenshot='failure-'+viewport.width+'-'+stage.replace(/[^a-z0-9-]/gi,'-').slice(0,80)+'.png';await page.screenshot({path:join(out,screenshot),fullPage:false,timeout:4000});diagnostic.screenshot=screenshot;}catch(error){diagnostic.screenshotError=String(error).slice(0,500);}
 failureDiagnostics.push(diagnostic);
}
async function assertQuestionDisplay(page,question,viewport,resultText){
 const answer=page.locator('#council-answer'),submitted=answer.getByTestId('council-submitted-question');
 const summary=answer.getByText('View submitted question',{exact:true}),disclosure=summary.locator('..');
 assert.equal(await disclosure.evaluate(node=>node instanceof HTMLDetailsElement&&!node.open),true,'The complete question starts in a closed native disclosure');
 assert.equal(await submitted.isVisible(),false,'The long question must not precede the expanded answer or blocker');
 const result=answer.getByText(resultText,{exact:true});
 const initial=await result.evaluate(node=>{const content=node.tagName==='STRONG'?node.parentElement:node,r=content.getBoundingClientRect();return{top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,viewportWidth:innerWidth,viewportHeight:innerHeight,focused:document.activeElement?.id}});
 assert.equal(initial.focused,'council-answer','Measure the initial result after the application moves focus, without test scrolling');
 assert.ok(initial.width>0&&initial.height>0&&initial.top>=0&&initial.bottom<=initial.viewportHeight&&initial.left>=0&&initial.right<=initial.viewportWidth,'The substantive answer or blocker must be visible in the initially focused viewport: '+JSON.stringify(initial));
 if(resultText.startsWith('SYNTHETIC retained Council answer'))await page.screenshot({path:join(out,'private-council-answer-'+viewport.width+'.png'),fullPage:false});
 await summary.focus();await summary.press('Enter');
 await submitted.waitFor({state:'visible'});
 assert.equal(await disclosure.evaluate(node=>node.open),true,'Keyboard activation opens the native question disclosure');
 assert.equal(await submitted.textContent(),question,'The submitted question must retain every character');
 const dimensions=await submitted.evaluate(node=>({questionClient:node.clientWidth,questionScroll:node.scrollWidth,questionHeight:node.getBoundingClientRect().height,whiteSpace:getComputedStyle(node).whiteSpace,overflowWrap:getComputedStyle(node).overflowWrap,documentClient:document.documentElement.clientWidth,documentScroll:document.documentElement.scrollWidth,innerWidth,visualWidth:visualViewport?.width??null}));
 assert.ok(dimensions.questionClient>0&&dimensions.questionHeight>0,'Measure actual expanded text, not a hidden zero-width paragraph');
 assert.equal(dimensions.whiteSpace,'pre-wrap');assert.equal(dimensions.overflowWrap,'anywhere');
 assert.ok(dimensions.questionScroll<=dimensions.questionClient+1,'The unbroken question must wrap inside its paragraph: '+JSON.stringify(dimensions));
 assert.ok(dimensions.documentScroll<=viewport.width+1,'The question must not expand the mobile document or its hit-test coordinates: '+JSON.stringify(dimensions));
 await summary.focus();await summary.press('Enter');
 await submitted.waitFor({state:'hidden'});
 assert.equal(await disclosure.evaluate(node=>node.open),false,'Keyboard activation closes the question without losing its exact text');
 assert.equal(await submitted.textContent(),question);
}
async function assertExternalConsentReset(page,consent){
 // Context changes clear consent in a React effect. Observe that committed DOM
 // state within the existing 10-second timeout before making the strict check;
 // a one-shot read immediately after fill/select can see the previous render.
 await page.waitForFunction(()=>{const control=document.querySelector('label.privacy-consent input[type="checkbox"]');return control instanceof HTMLInputElement&&control.checked===false});
 assert.equal(await consent.isChecked(),false,'Changed context must require fresh external consent');
}
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const {context,page,state}=await fixture(viewport);
  let stage='ecosystem-start';
  try{
   const panel=page.getByRole('region',{name:'Coordinate the ecosystem'});
   await panel.getByLabel('Study boundary').selectOption('county');await panel.getByLabel('State FIPS',{exact:true}).fill('48');await panel.getByLabel('County FIPS for regional context').fill('48453');
   assert.equal(await panel.getByRole('button',{name:'Retrieve evidence and update the package'}).isEnabled(),false);
   await panel.getByRole('checkbox').check();state.failAdvance=true;await panel.getByRole('button',{name:'Retrieve evidence and update the package'}).click();
   await panel.getByRole('alert').filter({hasText:'saved progress retained'}).waitFor();assert.equal(state.posts.filter(p=>p.action==='start').length,1);assert.equal(state.saved.body.batches.length,0);
   stage='ecosystem-resume';await panel.getByRole('button',{name:'Reopen saved status'}).click();await panel.getByRole('button',{name:'Continue the saved engagement'}).waitFor();assert.equal(await panel.getByRole('checkbox').isChecked(),false);
   await panel.getByRole('checkbox').check();await panel.getByRole('button',{name:'Continue the saved engagement'}).click();
   // A substring also matches the initial "30 remain." state. Wait for the
   // observed zero count, including a numeric boundary, before inspecting all batches.
   await page.waitForFunction(()=>window.__retained?.ref&&/\b0 remain\./.test(document.querySelector('[aria-label="Coordinate the ecosystem"]')?.textContent??''));
   assert.ok(state.saved.body.order.length>8);assert.equal(state.saved.body.receipts.length,state.saved.body.order.length);assert.equal(state.posts.filter(p=>p.action==='start').length,1);
   assert.equal(await page.evaluate(()=>window.__retained.ref.version),state.saved.version);
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='veteran-public-resource-directory')?.state,'RETURNED');
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='mental-health-public-resource-directory')?.state,'EMPTY_SOURCE_RESULT');
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='community-firearm-count-comparison')?.state,'EMPTY_SOURCE_RESULT');
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='childcore-public-provider-directory')?.state,'RETURNED');
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='finlit-public-curriculum')?.state,'RETURNED');
   assert.equal(state.saved.body.receipts.find(r=>r.capabilityId==='finlit-public-knowledge-manifest')?.state,'EMPTY_SOURCE_RESULT');
   assert.ok(await page.evaluate(()=>window.__retained.pkg.documents.some(d=>d.body.includes('RESOURCE-BROWSER-END'))));
   assert.ok(await page.evaluate(()=>window.__retained.pkg.documents.some(d=>d.body.includes('CHILDCORE-BROWSER-END'))));
   assert.ok(await page.evaluate(()=>window.__retained.pkg.documents.some(d=>d.body.includes('FINLIT-BROWSER-END')&&d.body.includes('learning outcomes have not been verified'))));
   stage='ecosystem-evidence';await panel.getByText('See which contributions worked and which still need attention').click();
   await panel.getByText('Public veteran resource directory',{exact:true}).last().waitFor({state:'visible'});
   await panel.getByText('Public ChildCORE provider directory',{exact:true}).last().waitFor({state:'visible'});
   await panel.getByText('Public financial-literacy curriculum catalog',{exact:true}).last().waitFor({state:'visible'});
   assert.match(await panel.innerText(),/The public knowledge manifest returned no documents; corpus coverage remains unknown/);
   assert.match(await panel.innerText(),/No directory records were returned; service need and service availability remain unknown/);
   assert.ok(await panel.getByRole('link',{name:'Download the complete evidence and attempt record'}).getAttribute('href'));
   // A full page reload reopens server-retained work and requires fresh consent.
   stage='ecosystem-reload';await page.reload();const saved=page.getByText('Reopen a saved engagement for this question');await saved.click();await panel.getByRole('button',{name:/Reopen progress from/}).click();await panel.getByRole('link',{name:'Download the complete evidence and attempt record'}).waitFor();assert.equal(await panel.getByRole('checkbox').isChecked(),false);
   stage='implementation-checklist';
   const assessment=page.getByRole('region',{name:'Review implementation steps'});await assessment.getByLabel('Plan steps, one per line').fill('Private local task wording\nConfirm review owner');
   await assessment.getByLabel('Completed',{exact:true}).first().check();await assessment.getByLabel('Core step',{exact:true}).nth(1).check();await assessment.getByLabel('An acceptance condition is on hold').check();
   await assessment.getByLabel('Send these generic checklist values and review triggers to RPLICE for this assessment.').check();await assessment.getByRole('button',{name:'Check implementation steps'}).click();await assessment.getByRole('status').waitFor();assert.match(await page.evaluate(()=>window.__assessment),/Private local task wording/);
   const dim=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert.ok(dim.scroll<=dim.width+1,JSON.stringify(dim));
   await page.screenshot({path:join(out,'continuation-'+viewport.width+'.png'),fullPage:true});checks.push({viewport:viewport.width,batches:state.saved.body.batches.length,capabilities:state.saved.body.order.length,modelCalls:0,realPartnerCalls:0});
  }catch(error){await failureSnapshot(page,viewport,stage,state);throw error;}finally{state.release?.();await context.close()}
  const privateFixture=await fixture(viewport,'council'),privatePage=privateFixture.page,privateState=privateFixture.state;
  let privateStage='private-question-entry';
  try{
   const question='SYNTHETIC long inquiry '+ 'q'.repeat(9900),updated=question+' UPDATED';
   await privatePage.getByLabel('Answer depth',{exact:true}).selectOption('Research');
   await privatePage.locator('#mission').fill(question);assert.equal(await privatePage.locator('#mission').getAttribute('maxlength'),'10000');
   const consent=privatePage.getByRole('checkbox',{name:'Allow DIS to send this question to external scholarly search and AI model providers. Provider retention policies apply. Do not include confidential, personal or protected records.',exact:true});await consent.check();
   privateStage='private-pending-edit';privateState.hold=true;await privatePage.getByRole('button',{name:/Convene the multi-model Council/}).click();
   const pendingCouncil=privatePage.getByRole('button',{name:'Reviewing your question…',exact:true});
   await pendingCouncil.waitFor();assert.equal(await pendingCouncil.isDisabled(),true);
   for(let poll=0;privateState.posts.length===0&&poll<250;poll++)await privatePage.waitForTimeout(20);assert.ok(privateState.posts.length>0,'The private inquiry request must reach its declared boundary');
   await privatePage.locator('#mission').fill(updated);await assertExternalConsentReset(privatePage,consent);
   assert.equal(await privatePage.locator('#mission').inputValue(),updated);await pendingCouncil.waitFor({state:'hidden'});
   assert.equal(privateState.posts.length,1,'Editing the pending question must not dispatch another request');
   privateState.hold=false;privateState.release();await privatePage.waitForTimeout(100);
   assert.equal(await privatePage.getByText(/SYNTHETIC retained Council answer/).count(),0,'A delayed prior answer must not attach to an edited question');
   privateStage='private-positive-answer';await consent.check();await privatePage.getByRole('button',{name:/Convene the multi-model Council/}).click();
   await privatePage.getByText(/SYNTHETIC retained Council answer/).waitFor();assert.equal(privateState.posts.at(-1).prompt,updated);assert.equal(privateState.posts.at(-1).depth,'Research');
   await privatePage.waitForFunction(()=>document.activeElement?.id==='council-answer');
   const answer=privatePage.locator('#council-answer');assert.match(await answer.innerText(),/Your answer — preliminary analysis/);await assertQuestionDisplay(privatePage,updated,viewport,'SYNTHETIC retained Council answer for '+updated.slice(-20));
   for(const [stateName,releaseState] of [['SYNTHETIC_ONLY','DRAFT_REVIEW_REQUIRED'],['ANSWER_WITHHELD','WITHHELD'],['INCOMPLETE','INCOMPLETE'],['PRELIMINARY_DELIBERATION','WITHHELD']]){
    privateStage='private-resubmit-'+stateName+'-'+releaseState;
    privateState.councilState=stateName;privateState.councilRelease=releaseState;
    await privatePage.getByRole('button',{name:/Convene the multi-model Council/}).click();
    await answer.getByRole('heading',{name:'Your question has not been answered'}).waitFor();
    assert.equal(await privatePage.getByText(/SYNTHETIC retained Council answer/).count(),0,'Unknown or withheld results cannot leak a synthesis');
    await privatePage.waitForFunction(()=>document.activeElement?.id==='council-answer');
    await assertQuestionDisplay(privatePage,updated,viewport,'No substantive answer was returned.');
    assert.equal(await privatePage.getByRole('button',{name:'Save plan and checkpoints',exact:true}).count(),0,'An incomplete or withheld result cannot be offered as a saved plan');
   }
   privateStage='private-depth-reduction';await privatePage.getByLabel('Answer depth',{exact:true}).selectOption('Quick');await assertExternalConsentReset(privatePage,consent);assert.equal(await privatePage.locator('#mission').inputValue(),updated);assert.equal(await privatePage.getByRole('button',{name:/Convene the multi-model Council/}).isEnabled(),false);
   await privatePage.screenshot({path:join(out,'private-council-capacity-'+viewport.width+'.png'),fullPage:false});checks.push({viewport:viewport.width,privateQuestionCharacters:updated.length,lateAnswerDiscarded:true,smallerDepthRetainsOriginal:true,withheldStates:['SYNTHETIC_ONLY','ANSWER_WITHHELD','INCOMPLETE','PRELIMINARY_DELIBERATION/WITHHELD'],answerFocusVerified:true,initialAnswerAndBlockersVisible:true,questionDisclosureKeyboardVerified:true,exactQuestionRetained:true,questionWidthBounded:true,modelCalls:0});
  }catch(error){await failureSnapshot(privatePage,viewport,privateStage,privateState);throw error;}finally{privateState.release?.();await privateFixture.context.close()}
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
}catch(e){failures.push(e.stack||String(e));throw e}
finally{writeFileSync(join(out,'ecosystem-continuation-browser.json'),JSON.stringify({kind:'SYNTHETIC_COMPONENT_BROWSER_ACCEPTANCE',sourceHashes,checks,publicReadFixtureRequests:publicReads,failures,failureDiagnostics,unexpected,errors,humanAcceptance:false,liveIdentityAcceptance:false},null,2));await browser.close()}
console.log(JSON.stringify(checks));
