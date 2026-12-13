import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium,webkit,devices}=createRequire(import.meta.url)('playwright');
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const eventRevision=process.env.GITHUB_SHA||null;
for(const variable of ['DIS_E2E_EXPECTED_SHA','DIS_SOURCE_EXPECTED_SHA']){
 const expectedRevision=process.env[variable];
 if(expectedRevision!==undefined)assert.equal(sourceRevision,expectedRevision,variable+' must identify the actual checkout');
}
const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';mkdirSync(out,{recursive:true});
const receipts=[];
const localMobile=process.env.DIS_E2E_MOBILE_ENGINE==='chromium';
for(const [name,engine]of [['chromium',chromium],[localMobile?'mobile-chromium':'iphone-webkit',localMobile?chromium:webkit]]){
 const browser=await engine.launch({headless:true});let context,page;
 const pendingRequests=new Set(),errors=[],unexpectedInvocations=[];
 try{
  context=await browser.newContext(name==='iphone-webkit'?devices['iPhone 13']:name==='mobile-chromium'?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{pendingRequests.add(r.url());if(r.method()==='POST'&&/\/api\/(capability-fabric|council|consultation\/(research|parallax))/.test(r.url()))unexpectedInvocations.push(new URL(r.url()).pathname);});
  page.on('requestfinished',r=>pendingRequests.delete(r.url()));page.on('requestfailed',r=>pendingRequests.delete(r.url()));
  // Readiness is the visible usable journey, not global network silence.
  // The previous CI run completed 18 public journeys then timed out on networkidle here.
  const navigation=await page.goto(base+'/#first-contact',{waitUntil:'domcontentloaded',timeout:30000});assert.equal(navigation?.status(),200);
  const firstContact=page.locator('#first-contact[data-panorama-first-contact-ready="true"]');await firstContact.waitFor({state:'visible'});
  const preventionQuestion='How can our city use evidence to prevent gun violence?';
  await firstContact.locator('#first-question').fill(preventionQuestion);
  await firstContact.getByRole('button',{name:/^Find my starting point/}).click();
  await firstContact.getByRole('heading',{name:'Gun violence prevention and community safety'}).waitFor({state:'visible'});
  await firstContact.getByRole('link',{name:/Prepare my prevention investigation/}).click();
  const handoff=page.getByRole('region',{name:'Continue your prevention question'});await handoff.waitFor({state:'visible'});
  await handoff.getByRole('button',{name:'Use my prevention question'}).click();
  const mission=page.locator('#ci-mission');await mission.waitFor({state:'visible'});
  assert.equal(await mission.inputValue(),preventionQuestion,'the exact public question survives the deliberate handoff');
  assert.ok(!page.url().includes(encodeURIComponent(preventionQuestion)),'the question does not travel in the URL');
  const preventionPanel=page.getByRole('region',{name:'Coordinate the ecosystem'});await preventionPanel.waitFor({state:'visible'});
  await preventionPanel.getByLabel('Public place name').fill('Manor');
  await preventionPanel.getByLabel('State FIPS',{exact:true}).fill('48');
  await preventionPanel.getByLabel('County FIPS for regional context').fill('48453');
  const [preventionResponse]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/mcp')&&r.request().method()==='POST'),preventionPanel.getByRole('button',{name:'Show the capability plan'}).click()]);
  assert.equal(preventionResponse.status(),200);
  const preventionPlan=JSON.parse((await preventionResponse.json()).result.content[0].text);
  assert.equal(preventionPlan.state,'PLAN_ONLY');assert.equal(preventionPlan.networkRequests,0);
  assert.ok(preventionPlan.selected.some(c=>c.id==='community-firearm-count-comparison'),'first contact reaches the actual existing aggregate capability plan');
  assert.equal(await preventionPanel.getByRole('button',{name:'Retrieve evidence and update the package'}).isEnabled(),false,'public discovery must not execute protected reads');
  await page.getByRole('button',{name:'New consultation',exact:true}).click();
  await mission.fill('Assess community impact, CEDS alignment and economic development funding.');
  const panel=page.getByRole('region',{name:'Coordinate the ecosystem'});await panel.waitFor({state:'visible'});
  await panel.getByLabel('Public place name').fill('Manor');
  await panel.getByLabel('State FIPS',{exact:true}).fill('48');
  await panel.getByLabel('County FIPS for regional context').fill('48453');
  const nameBox=await panel.getByLabel('Public place name').boundingBox();
  const stateBox=await panel.getByLabel('State FIPS',{exact:true}).boundingBox();
  const countyBox=await panel.getByLabel('County FIPS for regional context').boundingBox();
  const panelBox=await panel.boundingBox();
  assert.ok(nameBox&&stateBox&&countyBox&&panelBox,'geographic fields have rendered geometry');
  assert.ok(stateBox.y>=nameBox.y+nameBox.height+8&&countyBox.y>=stateBox.y+stateBox.height+8,'field labels and controls remain in distinct vertically spaced rows');
  for(const box of [nameBox,stateBox,countyBox])assert.ok(box.x>=panelBox.x&&box.x+box.width<=panelBox.x+panelBox.width,'field stays inside panel');
  assert.equal(await mission.inputValue(),'Assess community impact, CEDS alignment and economic development funding.','early input survives editor initialization');
  const [response]=await Promise.all([
   page.waitForResponse(r=>r.url().endsWith('/api/mcp')&&r.request().method()==='POST'),
   panel.getByRole('button',{name:'Show the capability plan'}).click()
  ]);
  const body=await response.json();
  assert.equal(response.status(),200);const plan=JSON.parse(body.result.content[0].text);
  assert.equal(plan.state,'PLAN_ONLY');assert.equal(plan.networkRequests,0);assert.equal(plan.question,null);
  for(const id of ['community','civic','funding','business','research'])assert.ok(plan.selected.some(c=>c.platformId===id),id+' coverage');
  await panel.getByText('Public funding notice candidates',{exact:true}).waitFor({state:'visible'});
  assert.ok(plan.selected.some(c=>c.id==='funding-public-opportunities'),'the reviewed public notice reader appears in the first bounded batch');
  assert.ok(plan.deferred.some(c=>c.capabilityId==='funding-qualified-intelligence'),'broader qualification/readiness remains an explicitly deferred gap, not satisfied by notice candidates');
  assert.equal(await panel.getByRole('button',{name:'Retrieve evidence and update the package'}).isEnabled(),false);
  await panel.getByRole('checkbox').check();
  assert.equal(await panel.getByRole('button',{name:'Retrieve evidence and update the package'}).isEnabled(),false);
  await panel.getByLabel('Public place name').fill('Hutto');
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Coordinate the ecosystem"] input[type="checkbox"]')?.checked);
  assert.equal(await panel.getByRole('checkbox').isChecked(),false);
  const protectedCall=await context.request.post(base+'/api/capability-fabric',{data:{mode:'ecosystem-invoke',engagement:{problem:'Assess community impact',geography:{kind:'city',label:'Manor',stateFips:'48',countyFips:'48453'},externalConsent:true}}});
  assert.ok([401,503].includes(protectedCall.status()),'private execution remains gated');
  const untrusted=await context.request.post(base+'/api/mcp',{data:{jsonrpc:'2.0',id:9,method:'tools/call',params:{name:'dis_ecosystem_plan',arguments:{problem:'Assess community impact',token:'not-accepted'}}}});
  assert.ok((await untrusted.json()).error);assert.deepEqual(unexpectedInvocations,[]);assert.deepEqual(errors,[]);
  await panel.getByRole('heading',{name:'Bring the right capabilities together'}).scrollIntoViewIfNeeded();
  const pageDimensions=await page.evaluate(()=>({documentHeight:document.documentElement.scrollHeight,documentWidth:document.documentElement.scrollWidth,viewportHeight:innerHeight,viewportWidth:innerWidth}));
  // This long-form studio can exceed browser full-page image limits. Capture
  // the tested panel's viewport without changing any functional assertions.
  await page.screenshot({path:join(out,'ecosystem-'+name+'.png'),fullPage:false});
  receipts.push({engine:name,sourceRevision,eventRevision,state:'PUBLIC_PLANNING_AND_IDENTITY_DENIAL_PASSED',privateSignedInAcceptance:false,partnerRoundTrip:false,observedAt:new Date().toISOString(),checks:14,screenshotScope:'tested-panel-viewport',pageDimensions});
 }catch(error){receipts.push({engine:name,sourceRevision,eventRevision,state:'FAILED',error:error instanceof Error?error.message:String(error),pageErrors:errors,pendingRequests:[...pendingRequests].map(u=>{const v=new URL(u);return v.origin+v.pathname}),observedAt:new Date().toISOString()});await page?.screenshot({path:join(out,'ecosystem-'+name+'-failure.png'),fullPage:false}).catch(()=>{});throw error;}
 finally{writeFileSync(join(out,'ecosystem-planning-receipts.json'),JSON.stringify(receipts,null,2));await context?.close();await browser.close();}
}
console.log(JSON.stringify(receipts));
