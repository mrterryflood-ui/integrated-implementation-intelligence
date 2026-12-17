/**
 * Real candidate UI, with explicitly SYNTHETIC intercepted directory responses.
 * No real provider, model, referral receiver or authenticated record is used.
 * Run in the existing pinned Playwright CI image after starting the candidate:
 *   DIS_E2E_BASE_URL=http://127.0.0.1:3000 node tests/e2e/panorama-v04.mjs
 * This is browser engineering evidence, not clinical, E5-T or human validation.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from './browser-fault-observer.mjs';
import {verifyCandidateRscFaultObservation} from './candidate-rsc-fault-contract.mjs';
import {routeAccessibilitySources,verifyPanoramaRouteAccessibility} from './panorama-route-accessibility.mjs';

const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';
const expectedIdentity=process.env.DIS_E2E_EXPECT_IDENTITY_MODE||'public-only';
assert.equal(expectedIdentity,'public-only','this candidate fixture suite requires the credential-free public-only identity contract');
mkdirSync(out,{recursive:true});
const marker='SYNTHETIC-LOCAL-QUESTION-7429';
const time='2026-12-08T10:00:00.000Z';
const bindings={
 childcare:{capabilityId:'childcore-public-provider-directory',platformId:'education',sourceUrl:'https://acoustic-gull-63.convex.cloud/api/query',itemUrl:'https://childcorelearning.com',source:'ChildCORE / public community-provider directory'},
 veteran:{capabilityId:'veteran-public-resource-directory',platformId:'veterans',sourceUrl:'https://vetmissiontransition.com/api/resources',itemUrl:'https://vetmissiontransition.com/api/resources',source:'Mission Transition / public resource directory'},
};
function fixture(category,state='RETURNED',title='SYNTHETIC browser fixture lead'){
 const binding=bindings[category];
 return {schemaVersion:'panorama-public-discovery-v1',category,receipt:{
  capabilityId:binding.capabilityId,platformId:binding.platformId,state,startedAt:time,finishedAt:time,
  requestCount:1,httpStatus:state==='UPSTREAM_ERROR'?503:200,sourceUrl:binding.sourceUrl,
  responseSha256:state==='UPSTREAM_ERROR'?null:'a'.repeat(64),
  items:state==='RETURNED'?[{id:'synthetic-browser-lead',title,summary:'SYNTHETIC test data. No source retrieval, provider opening or human service is represented.',
   url:binding.itemUrl,source:binding.source,retrievedAt:time,referencePeriod:null,geography:'SYNTHETIC geography; no local match established.',status:'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
   data:{resourceUrl:'https://example.invalid/synthetic-browser-source',sourceUpdatedAt:null,sourceVerifiedAt:null,
    receiverDeploymentVerified:false,listingIndependentlyVerified:false,eligibilityVerified:false,serviceDeliveryVerified:false,
    projectionTruncated:false,...(category==='childcare'?{availabilityVerified:false,geographicMatchPerformed:false}:{})}}]:[],
  limitations:['SYNTHETIC intercepted browser fixture. No real public directory or receiver was contacted.'],
  reason:state==='UPSTREAM_ERROR'?'SYNTHETIC source unavailable; this is not evidence that services do not exist.':'SYNTHETIC intercepted directory response; no real retrieval occurred.',
  claimVerification:'NOT_PERFORMED',privateDataTransferred:false,
 }};
}
function deferred(){let release;const promise=new Promise(resolve=>{release=resolve});return {promise,release};}
async function within(promise,label){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' did not occur within 15 seconds')),15000)})])}finally{clearTimeout(timer)}}
async function paint(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
async function noOverflow(page){const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.client+3,'no horizontal document overflow: '+JSON.stringify(size));}
async function openDetails(scope,label){const summary=scope.locator('summary').filter({hasText:label});if(await summary.locator('..').getAttribute('open')===null)await summary.click();}
async function ask(page,question){const form=page.locator('#first-contact[data-panorama-first-contact-ready="true"]');await form.waitFor({state:'visible'});const field=form.locator('#first-question');await field.fill(question);assert.equal(await field.inputValue(),question,'The current visible question must retain the exact typed text');await form.getByRole('button',{name:/^Find my starting point/}).click();await form.locator('.panorama-response').waitFor({state:'visible'});}
async function verifyEvidence(page){
 const footer=page.locator('#page-evidence');
 assert.equal(await footer.locator('.panorama-signature span').innerText(),'The Unified Digital Experience Implementation and Coordination Platform','the portfolio identity remains consistent across public journeys');
 await openDetails(footer,'Why this page was designed this way');
 assert.match(await footer.innerText(),/Product decision:/);
 await openDetails(footer,'Evidence and original sources');
 const sources=footer.locator('.panorama-source-list > li');
 assert.ok(await sources.count()>0,'this public page must provide its relevant evidence');
 for(const source of await sources.all()){
  const link=source.getByRole('link').first();
  assert.match(await link.getAttribute('href'),/^https:\/\//);
  assert.equal(await link.getAttribute('target'),'_blank');
  assert.match(await link.getAttribute('rel'),/noopener/);
  assert.match(await source.innerText(),/What it supports:/);
  assert.match(await source.innerText(),/What it does not establish:/);
  assert.equal(await link.isVisible(),true,'the citation is readable after opening the disclosure');
 }
 await openDetails(footer,'Methods and capabilities underneath');
 assert.match(await footer.innerText(),/does not mean each was executed/);
 await openDetails(footer,'Limitations and what still needs validation');
 assert.match(await footer.innerText(),/Technical tests, actual service delivery and recipient-confirmed benefit are separate/);
}

const sourceFiles=['lib/panorama-brand.ts','lib/panorama-channels.ts','app/layout.tsx','app/journey.css','app/panorama-first-contact.tsx','app/panorama-session.tsx','app/marketplace/marketplace.tsx','app/privacy/privacy-choices.tsx','lib/panorama-first-contact.ts','lib/lived-needs.ts','app/evidence-desk.tsx','app/next-step.tsx','lib/ecosystem/core5-discovery-response.ts','app/persistent-search.tsx','app/page.tsx','app/rosetta/page.tsx','app/journey-navigation.tsx','app/panorama-evidence-footer.tsx','tests/e2e/browser-fault-observer.mjs','tests/e2e/candidate-rsc-fault-contract.mjs',...routeAccessibilitySources];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceDigests=()=>Object.fromEntries(sourceFiles.map(file=>[file,digest(readFileSync(new URL('../../'+file,import.meta.url)))]));
const sourceBefore=sourceDigests();
let gitHead=null;try{gitHead=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{}
const receipts=[];
const verifiedObserverEngines=new Map();
const profiles=[
 ['desktop-chromium',chromium,{viewport:{width:1365,height:950}}],
 ['mobile-chromium',chromium,{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}],
 ['iphone-webkit',webkit,devices['iPhone 13']],
];

for(const [label,engine,profile] of profiles){
 const receipt={label,engine:engine.name(),scope:'REAL_CANDIDATE_UI_WITH_SYNTHETIC_INTERCEPTED_DIRECTORY_RESPONSES',startedAt:new Date().toISOString(),cases:[],directoryRequests:[],unexpectedWrites:[],failure:null};
 let browser,context,page,faults,pending;
 let mode='empty';
 const requests=[];
 async function run(name,work){try{await work();receipt.cases.push({name,status:'PASSED'})}catch(error){receipt.cases.push({name,status:'FAILED',message:error.message});throw error}}
 try{
  // Exercise the existing independent positive/negative controls once per engine.
  // No new diagnostic allowlist: ordinary page errors, stationary denials and
  // errors without complete replacement/network evidence must still fail.
  if(!verifiedObserverEngines.has(engine.name())){
   const controls=await verifyCandidateRscFaultObservation(engine);
   writeFileSync(join(out,'panorama-v04-observer-controls-'+engine.name()+'.json'),JSON.stringify(controls,null,2));
   verifiedObserverEngines.set(engine.name(),controls);
  }
  const controls=verifiedObserverEngines.get(engine.name());
  assert.equal(controls.failure,null,'Existing native diagnostic observation controls must pass');
  receipt.observerControls=engine.name();
  browser=await engine.launch({headless:true});receipt.browserVersion=browser.version();
  context=await browser.newContext({...profile,serviceWorkers:'block'});
  page=await context.newPage();page.setDefaultTimeout(15000);
  const origin=new URL(base).origin;
  faults=await installBrowserFaultObserver(context,page,{engine:engine.name(),candidateRscOrigin:origin});
  page.on('request',request=>{
   const url=new URL(request.url());
   if(request.url().includes(marker))requests.push({kind:'QUESTION_IN_URL',path:url.pathname});
   if(!['GET','HEAD'].includes(request.method())&&url.pathname!=='/api/marketplace/discovery')receipt.unexpectedWrites.push({method:request.method(),path:url.pathname});
  });
  await context.route('**/api/marketplace/discovery',async route=>{
   const body=route.request().postDataJSON();
   receipt.directoryRequests.push({fixtureMode:mode,method:route.request().method(),body});
   const category=body.category;
   let response=fixture(category,mode==='empty'?'EMPTY_SOURCE_RESULT':mode==='unavailable'?'UPSTREAM_ERROR':'RETURNED',mode==='late'?'SYNTHETIC revoked result MUST NOT APPEAR':'SYNTHETIC browser fixture lead');
   if(mode==='malformed'){response.receipt.privateDataTransferred=true;response.receipt.items[0].title='MALFORMED SYNTHETIC ITEM MUST NOT APPEAR';}
   if(mode==='late'){const gate=pending;gate.seen.release();await gate.release.promise;}
   await route.fulfill({status:mode==='unavailable'?503:200,contentType:'application/json',body:JSON.stringify(response)});
  });
  const navigate=async path=>{const response=await faults.navigate(base+path,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(response?.status(),200);};

  await run('Public first contact and emergency, time-sensitive, social, safeguarding and uncertain paths',async()=>{
   await navigate('/');
   await page.locator('.pw-hero .pw-kicker').waitFor({state:'visible'});
   assert.equal(await page.title(),'Panorama Wraparound — The Unified Digital Experience Implementation and Coordination Platform');
   assert.equal((await page.locator('.pw-hero .pw-kicker').textContent()).trim(),'Panorama Wraparound — The Unified Digital Experience Implementation and Coordination Platform');
   assert.equal(await page.locator('body').getAttribute('data-dis-identity'),'public-only');
   await page.getByRole('heading',{name:'What would you like help with today?',exact:true}).waitFor();
   assert.equal(await page.locator('#first-question').getAttribute('maxlength'),'2400');
   assert.equal(await page.locator('#first-contact > p a[href="tel:911"]').count(),1,'Emergency guidance is available without submitting a question');
   for(const [question,heading,href] of [
    ['I am having a heart attack','Get emergency help now','tel:911'],
    ['I am having a medical emergency','Get emergency help now','tel:911'],
    ['My child has stopped breathing.','Get emergency help now','tel:911'],
    ['I have a severe headache and blurred vision while pregnant.','Get medical care now','https://www.cdc.gov/hearher/maternal-warning-signs/index.html'],
    ['I am pregnant with no headache but blurred vision.','Get medical care now','https://www.cdc.gov/hearher/maternal-warning-signs/index.html'],
    ['I gave birth two weeks ago and have severe headaches.','Get medical care now','https://www.cdc.gov/hearher/maternal-warning-signs/index.html'],
    ['I am pregnant with blurred vision and chest pain.','Get emergency help now','tel:911'],
    ['I have had blood in my urine for six months and no insurance.','Arrange prompt medical assessment','https://findahealthcenter.hrsa.gov/'],
    ['I have a fever.','Let’s avoid delaying appropriate help','https://findahealthcenter.hrsa.gov/'],
    ['I have no food.','Start with immediate practical support','https://www.211texas.org/'],
    ['My partner threatens me.','Choose a safe way to get support','https://www.thehotline.org/'],
   ]){
    await ask(page,question);
    const response=page.locator('.panorama-response');
    try{await response.getByRole('heading',{name:heading,exact:true}).waitFor();}catch(error){throw Error('First-contact case failed: expected '+heading+'; current input='+JSON.stringify(await page.locator('#first-question').inputValue())+'; displayed='+JSON.stringify(await response.locator('h3').allTextContents()),{cause:error});}
    assert.equal(await response.locator('.panorama-primary-path').count(),0,'safety bypasses ordinary discovery');
    assert.equal(await response.locator('a').filter({hasText:/Call 911|Read urgent maternal guidance|Find a health center|Find immediate local support|Official safety support/}).getAttribute('href'),href);
    assert.match(await response.innerText(),/not a clinically validated triage tool/);
   }
   assert.match(await page.locator('.panorama-response').innerText(),/does not erase browser history/);
   await page.getByRole('button',{name:'Need urgent help or unsure about safety?',exact:true}).click();
   await page.getByRole('heading',{name:'Let’s avoid delaying appropriate help',exact:true}).waitFor();
   assert.equal(receipt.directoryRequests.length,0);assert.deepEqual(receipt.unexpectedWrites,[]);
   await verifyEvidence(page);
   await noOverflow(page);
  });

  await run('Topic and food-program language preserve useful navigation without hiding current needs',async()=>{
   for(const [question,heading] of [
    ['I have no food allergies and need childcare.','Childcare and family support'],
    ['I am a researcher studying stroke prevention.','Research and implementation'],
   ]){
    await ask(page,question);
    await page.locator('.panorama-primary-path').getByRole('heading',{name:heading,exact:true}).waitFor();
   }
   await ask(page,'I have no food stamps and no food tonight.');
   await page.locator('.panorama-response').getByRole('heading',{name:'Start with immediate practical support',exact:true}).waitFor();
   await ask(page,'I study stroke prevention but think I am having a stroke.');
   await page.locator('.panorama-response').getByRole('heading',{name:'Get emergency help now',exact:true}).waitFor();
   assert.equal(receipt.directoryRequests.length,0);
   assert.deepEqual(receipt.unexpectedWrites,[]);
  });

  await run('Persistent public question clarifies incomplete untyped pickup in English and Spanish',async()=>{
   const form=page.getByRole('form',{name:'Persistent DIS question'}), field=form.locator('#persistent-dis-question');
   const desk=page.locator('dialog.edesk');
   for(const [question,title,summary] of [
     ['I get off work at 5 and have pickup at 5:30','Check the pickup time','What kind of pickup is this?'],
     ['Tengo recogida después del turno','Revisar la hora de recogida','¿Qué tipo de recogida es?'],
   ]){
    await field.fill(question);
    await form.getByRole('button',{name:'Ask DIS',exact:true}).click();
    await desk.getByRole('heading',{name:'What do you remember?'}).waitFor();
    const guide=desk.getByRole('region',{name:title});
    await guide.getByText(summary,{exact:true}).waitFor();
    assert.doesNotMatch(await guide.innerText(),/trusted adult|persona de confianza|Explore childcare resources|Explorar opciones de cuidado infantil/i);
    assert.equal(await guide.getByRole('link',{name:/Explore community resources|Explorar recursos comunitarios/}).count(),1);
    await desk.getByRole('button',{name:'Close',exact:true}).click();
    await desk.waitFor({state:'hidden'});
    assert(await field.evaluate(el=>el===document.activeElement),'Dismissal must restore the question field before the next edit');
    const next=page.locator('#first-question');
    await next.fill('A new question');
    assert.equal(await next.inputValue(),'A new question');
    assert(await next.evaluate(el=>el===document.activeElement),'No delayed focus change after a new edit');
   }
   assert.deepEqual(receipt.unexpectedWrites,[]);
  });

  await run('Elena retains chosen roles, changes clarity, and navigates without implicit transfer',async()=>{
   await ask(page,'I am a veteran, single mother and CHW working evening shifts. I need childcare. '+marker);
   const response=page.locator('.panorama-response');
   await response.getByRole('heading',{name:'Childcare and family support',exact:true}).waitFor();
   assert.equal(await response.locator('.panorama-related a').count(),2);
   await openDetails(response,'Your roles are yours to define');
   for(const name of ['Veteran','Single parent','Community health worker']){
    const checkbox=response.getByRole('checkbox',{name,exact:true});
    assert.equal(await checkbox.isChecked(),false,'mentioning a role does not select it');await checkbox.check();
   }
   assert.match(await response.innerText(),/No role establishes income, disability, credentials or program eligibility/);
   await response.getByRole('button',{name:'Clear as mud',exact:true}).click();
   assert.equal(await response.getByLabel('Explanation depth').inputValue(),'simple');
   assert.equal(await response.getByRole('button',{name:'Clear as mud',exact:true}).getAttribute('aria-pressed'),'true');
   assert.match(await response.locator('.panorama-clarified').innerText(),/No connection has been sent/);
   await response.getByRole('link',{name:/^Explore this starting point/}).click();
   await page.waitForURL('**/marketplace?category=childcare');
   for(const role of ['Veteran','Single parent','Community health worker'])assert.match(await page.locator('.panorama-context').first().innerText(),new RegExp(role));
   assert.equal(receipt.directoryRequests.length,0,'navigation never silently requests a directory');
  });

  await run('Postal ZIP, county filters, empty local coverage, source detail and Four-Reality MAP–GAP',async()=>{
   const county=page.getByLabel('County-specific pathways');
   await page.getByLabel('Postal ZIP (optional)').fill('78653');
   assert.equal(await county.inputValue(),'unspecified','postal ZIP must not infer a county');
   assert.match(await page.locator('#postal-note').innerText(),/does not infer a county, travel distance or eligibility/);
   await county.selectOption('travis');
   const cards=page.locator('.panorama-resource-card');
   assert.equal(await cards.getByRole('heading',{name:'Workforce Solutions Capital Area child care assistance',exact:true}).count(),1);
   assert.equal(await cards.getByRole('heading',{name:'Workforce Solutions Rural Capital Area child care assistance',exact:true}).count(),0);
   await county.selectOption('williamson');
   assert.equal(await cards.getByRole('heading',{name:'Workforce Solutions Capital Area child care assistance',exact:true}).count(),0);
   assert.equal(await cards.getByRole('heading',{name:'Workforce Solutions Rural Capital Area child care assistance',exact:true}).count(),1);
   const stateCard=cards.filter({has:page.getByRole('heading',{name:'Texas HHSC regulated child care search',exact:true})});
   await stateCard.getByRole('button',{name:/Review this resource/}).click();
   const detail=page.locator('.panorama-resource-detail');
   await detail.getByRole('heading',{name:'Texas HHSC regulated child care search',exact:true}).waitFor();
   for(const label of ['Service area','Eligibility','Current availability','Hours','Cost','Accessibility','Warm handoff participation'])assert.equal(await detail.locator('dt').filter({hasText:new RegExp('^'+label+'$')}).count(),1);
   assert.match(await detail.innerText(),/Not verified. Opening a source does not send a referral/);
   assert.match(await detail.getByRole('link',{name:/Open official source/}).getAttribute('href'),/^https:\/\/www\.hhs\.texas\.gov\//);
   await openDetails(detail,'What has been checked?');
   assert.match(await detail.innerText(),/Current operations and capacity have not been independently confirmed/);
   await page.getByLabel('Look within these pathways').fill('SYNTHETIC-NO-MATCH-7429');
   await page.getByRole('heading',{name:'No pathway matches these filters',exact:true}).waitFor();
   assert.match(await page.locator('.panorama-empty').innerText(),/does not establish an absence of services/);
   await page.getByRole('button',{name:'Clear filters',exact:true}).click();
   for(const reality of ['Ideal','Designed','Operational','Experienced'])await page.locator('.panorama-map-gap').getByRole('heading',{name:reality,exact:true}).waitFor();
   assert.equal(receipt.directoryRequests.length,0,'geographic and local filters send no request');
   await noOverflow(page);
  });

  await run('Synthetic empty, malformed and unavailable directory receipts preserve truthful fallbacks',async()=>{
   const section=page.locator('.panorama-live-discovery');
   const consent=section.getByRole('checkbox',{name:'I choose to request this public directory now.',exact:true});
   const check=section.getByRole('button',{name:'Check public directory',exact:true});
   assert.equal(await consent.isChecked(),false);assert.equal(await check.isDisabled(),true);
   await consent.check();assert.equal(receipt.directoryRequests.length,0,'checking consent alone must not submit');
   mode='empty';await check.click();
   await section.getByRole('heading',{name:'This directory returned no records',exact:true}).waitFor();
   assert.match(await section.innerText(),/does not establish that no services exist or that a community need is unmet/);
   assert.match(await section.innerText(),/Retrieval time is not a provider verification date. No referral was sent/);
   mode='malformed';await check.click();
   await section.getByRole('alert').filter({hasText:/response could not be confirmed/}).waitFor();
   assert.equal(await section.getByText('MALFORMED SYNTHETIC ITEM MUST NOT APPEAR',{exact:true}).count(),0);
   assert.equal(await section.locator('.panorama-live-result').count(),0);
   mode='unavailable';await check.click();
   await section.getByRole('alert').filter({hasText:/SYNTHETIC source unavailable/}).waitFor();
   assert.equal(await section.getByRole('heading',{name:'This directory returned no records',exact:true}).count(),0);
   assert.ok(await page.locator('.panorama-resource-card').count()>0,'official pathways survive upstream failure');
  });

  await run('Synthetic delayed transport cannot restore a receipt after consent revocation or category change',async()=>{
   // Adverse transport fixture deliberately ignores AbortSignal. This tests the
   // component revision guard in addition to the browser's ordinary cancellation.
   await page.evaluate(()=>{window.__panoramaOriginalFetch=window.fetch;window.fetch=(input,init)=>String(input)==='/api/marketplace/discovery'?window.__panoramaOriginalFetch(input,{...init,signal:undefined}):window.__panoramaOriginalFetch(input,init);});
   for(const action of ['revoke','category-change']){
    const section=page.locator('.panorama-live-discovery');
    const consent=section.getByRole('checkbox',{name:'I choose to request this public directory now.',exact:true});
    await consent.check();mode='late';pending={seen:deferred(),release:deferred()};
    await section.getByRole('button',{name:'Check public directory',exact:true}).click();
    await within(pending.seen.promise,'Synthetic delayed directory interception');
    if(action==='revoke')await consent.uncheck();else await page.getByRole('button',{name:'Veteran & family',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.panorama-live-discovery input[type="checkbox"]')?.checked===false);
    assert.equal(await section.getByRole('checkbox').isChecked(),false);
    const finished=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/marketplace/discovery');
    pending.release.release();await (await finished).finished();await paint(page);
    assert.equal(await page.getByText('SYNTHETIC revoked result MUST NOT APPEAR',{exact:true}).count(),0);
    assert.equal(await section.locator('.panorama-live-result').count(),0,'stale scope cannot repopulate the display');
    assert.equal(await section.getByRole('button',{name:'Check public directory',exact:true}).isDisabled(),true);
    pending=null;
   }
   await page.evaluate(()=>{window.fetch=window.__panoramaOriginalFetch;delete window.__panoramaOriginalFetch;});
   mode='returned';const section=page.locator('.panorama-live-discovery');
   await section.getByRole('checkbox').check();await section.getByRole('button',{name:'Check public directory',exact:true}).click();
   await section.getByRole('heading',{name:'1 source-reported leads returned',exact:true}).waitFor();
   await section.getByRole('heading',{name:'SYNTHETIC browser fixture lead',exact:true}).waitFor();
   assert.match(await section.innerText(),/No referral was sent/);
   await openDetails(section,'Source, scope and limitations');
   assert.match(await section.innerText(),/SYNTHETIC intercepted browser fixture/);
   assert.equal(receipt.directoryRequests.at(-1).body.category,'veteran');
   for(const request of receipt.directoryRequests){assert.equal(request.method,'POST');assert.deepEqual(request.body,{category:request.body.category,externalConsent:true});assert.ok(['childcare','veteran'].includes(request.body.category));}
   assert.equal(receipt.directoryRequests.length,6,'every request is an explicit, intercepted fixture action');
  });

  await run('Relevant evidence remains inspectable and optional permissions reset without data transfer',async()=>{
   await verifyEvidence(page);
   await page.locator('#page-evidence').getByRole('link',{name:'My Data. My Decisions.',exact:true}).click();
   await page.waitForURL('**/privacy');
   const switches=page.getByRole('switch');assert.equal(await switches.count(),7);
   for(const checkbox of await switches.all())assert.equal(await checkbox.isChecked(),false);
   const before=receipt.directoryRequests.length;
   await switches.nth(0).check();await switches.nth(2).check();
   assert.match(await page.locator('.panorama-preference-status').innerText(),/2 of 7/);
   await page.getByRole('button',{name:'Disable all optional preferences',exact:true}).click();
   for(const checkbox of await switches.all())assert.equal(await checkbox.isChecked(),false);
   assert.match(await page.locator('.panorama-privacy').getByRole('status').innerText(),/All seven optional preferences are off/);
   await page.getByRole('button',{name:'Clear this visit’s choices',exact:true}).click();
   assert.match(await page.locator('.panorama-privacy').innerText(),/Your selected roles: None/);
   assert.match(await page.locator('.panorama-privacy').getByRole('status').innerText(),/did not delete account records or browser history/);
   assert.equal(receipt.directoryRequests.length,before);
   await verifyEvidence(page);await noOverflow(page);
   await page.locator('.journey-brand').click();await page.waitForURL(base+'/');
   assert.equal(await page.locator('#first-question').inputValue(),'','reset clears the in-memory question across navigation');
  });

  await run('Organizational and personal funding requests select separate applicant tracks',async()=>{
   await ask(page,'What grants could our Manor maternal-health nonprofit pursue?');
   let start=page.locator('.panorama-primary-path').getByRole('link');
   assert.equal(await start.getAttribute('href'),'/marketplace?category=funding&track=organization');
   await start.click();await page.waitForURL('**/marketplace?category=funding&track=organization');
   assert.equal(await page.getByRole('radio',{name:'An organization or research team',exact:true}).isChecked(),true);
   assert.equal(await page.getByRole('link',{name:/Open Funding Path Pro/}).getAttribute('href'),'https://fundingpathpro.net/');
   assert.equal(await page.locator('.panorama-resource-card').getByRole('heading',{name:'Grants.gov: organizational funding discovery',exact:true}).count(),1);
   assert.equal(await page.locator('.panorama-resource-card').getByRole('heading',{name:'USA.gov benefits finder',exact:true}).count(),0);
   await page.locator('.journey-brand').click();await page.waitForURL(base+'/');
   await ask(page,'I work for a nonprofit and need a personal grant to pay my rent.');
   start=page.locator('.panorama-primary-path').getByRole('link');
   assert.equal(await start.getAttribute('href'),'/marketplace?category=funding&track=individual');
   await start.click();await page.waitForURL('**/marketplace?category=funding&track=individual');
   assert.equal(await page.getByRole('radio',{name:'An individual or family',exact:true}).isChecked(),true);
   assert.equal(await page.locator('.panorama-resource-card').getByRole('heading',{name:'Grants.gov: organizational funding discovery',exact:true}).count(),0);
   assert.equal(await page.locator('.panorama-resource-card').getByRole('heading',{name:'USA.gov benefits finder',exact:true}).count(),1);
   assert.equal(await page.getByRole('link',{name:/Open Funding Path Pro/}).count(),0);
   assert.match(await page.locator('.panorama-track').innerText(),/usually not the right route for a household need/);
  });

  await run('Tour distinguishes public, pilot, co-build and technical versus human evidence',async()=>{
   await page.getByRole('link',{name:'Guided tour',exact:true}).click();await page.waitForURL('**/tour');
   const available=page.locator('#available');
   for(const label of ['Public exploration','Pilot','Co-build'])assert.equal(await available.getByText(label,{exact:true}).count(),1);
   assert.match(await page.locator('main').innerText(),/Fictional example, not a recipient testimonial/);
   assert.match(await page.locator('main').innerText(),/A simulation cannot establish human benefit/);
   await verifyEvidence(page);await noOverflow(page);
   const storage=await page.evaluate(()=>[...Object.entries(localStorage),...Object.entries(sessionStorage)].some(([key,value])=>(key+value).includes('SYNTHETIC-LOCAL-QUESTION-7429')));
   assert.equal(storage,false,'the synthetic first-contact question is not persisted to browser storage');
   assert.deepEqual(requests,[],'the synthetic question never enters a request URL');
   assert.deepEqual(receipt.unexpectedWrites,[],'no model, referral, account or other write request is made');
   await page.screenshot({path:join(out,'panorama-v04-'+label+'-tour.png'),fullPage:false});
  });
  await run('Public route titles and disclosed tools preserve browser and keyboard orientation',async()=>{
   receipt.routeAccessibility=await verifyPanoramaRouteAccessibility(page,navigate);
   assert.deepEqual(receipt.unexpectedWrites,[],'title and keyboard navigation must not send a model, referral or account write');
  });
 }catch(error){
  receipt.failure={name:error.name,message:error.message,stack:error.stack};
  await page?.screenshot({path:join(out,'panorama-v04-'+label+'-failure.png'),fullPage:false}).catch(()=>{});
  console.error('FAIL Panorama v0.4 '+label+': '+error.message);
 }finally{
  pending?.release.release();
  if(context&&faults){
   const report=await finalizeBrowserFaultObservation(context,faults);
   writeFileSync(join(out,'panorama-v04-'+label+'-browser-faults.json'),JSON.stringify(report,null,2));
   receipt.browserFaults={pageErrors:report.pageErrors.length,domFaults:report.domFaults.length,diagnosticCount:report.diagnosticCount,fatalErrors:report.fatalErrors.length};
   if(report.fatalErrors.length&&!receipt.failure){receipt.failure={name:'BrowserFault',message:'Unexpected browser faults; see complete retained observer report.'};console.error('FAIL browser faults '+label+': '+JSON.stringify(report.fatalErrors.map(f=>({name:f.name,message:f.message,classification:f.classification})).slice(0,12)));}
  }else await context?.close();
  await browser?.close();receipt.completedAt=new Date().toISOString();receipts.push(receipt);
  writeFileSync(join(out,'panorama-v04-'+label+'-receipt.json'),JSON.stringify(receipt,null,2));
 }
 console.log((receipt.failure?'FAIL ':'PASS ')+'Panorama v0.4 '+label+': '+receipt.cases.filter(x=>x.status==='PASSED').length+' browser scenarios; synthetic directory fixtures only');
}
const sourceAfter=sourceDigests();
const summary={schemaVersion:'panorama-v04-browser/v1',gitHead,sourceDigests:sourceBefore,sourceChangedDuringRun:JSON.stringify(sourceBefore)!==JSON.stringify(sourceAfter),profiles:receipts,
 limitations:['Directory responses and adverse transports are synthetic; no provider availability, live federation or referral was tested.','No clinical accuracy, comprehensive multilingual safety, screen-reader conformance, production availability or human benefit is established.','These checks do not replace the existing private identity, consent, tenant-isolation or release gates.']};
writeFileSync(join(out,'panorama-v04-summary.json'),JSON.stringify(summary,null,2));
if(receipts.some(x=>x.failure)||summary.sourceChangedDuringRun)process.exitCode=1;
