import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
const pw=await import(process.env.DIS_E2E_PLAYWRIGHT_MODULE||'playwright');
const {chromium}=pw.default||pw;
const base=process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3102';
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-audience-browser';
mkdirSync(out,{recursive:true});
let server,browser;
const receipts=[];
try{
 if(process.env.DIS_E2E_START_SERVER==='1'){
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',new URL(base).port],{stdio:['ignore','ignore','pipe']});
  let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(base);if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500));}assert.ok(ready,'candidate server starts');
 }
 browser=await chromium.launch({headless:true,...(process.env.DIS_E2E_CHROMIUM_PATH?{executablePath:process.env.DIS_E2E_CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 for(const viewport of [{width:1365,height:950},{width:390,height:844}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const response=await page.goto(base,{waitUntil:'domcontentloaded'});assert.equal(response?.status(),200);
  await page.locator('#perspectives[data-hydrated="true"]').waitFor({state:'attached'});
  assert.equal(await page.locator('select.persistent-mode').count(),0);
  await page.locator('.persistent-ask').click();
  await page.locator('.dis-persistent-search [role=alert]').waitFor();
  assert.match(await page.locator('.panorama-intro').innerText(),/people, organizations and communities/);
  assert.equal(await page.locator('.panorama-intro').getByText(/Maya|Austin/).count(),0);
  await page.locator('.panorama-intro img').first().evaluate(img=>img.decode());
  await page.locator('.landing-actions a[href="#example"]').click();
  await page.locator('.visitor-story button').filter({hasText:'25 min'}).click();
  assert.match(await page.locator('.visitor-story [role=status]').innerText(),/5:25.*5 minutes to spare/);
  await page.locator('.landing-actions a[href="#choose-role"]').click();
  assert.equal(await page.locator('#choose-role > div a').count(),8);
  assert.equal(await page.locator('#choose-role a[href^="/planning"]').count(),0);
  await page.locator('#choose-role a[href="#panorama-stories"]').click();
  assert.equal(await page.getByTestId('panorama-perspective-picker').locator('option').count(),28);
  await page.locator('#start').scrollIntoViewIfNeeded();const cards=page.locator('.audience-card');assert.equal(await cards.count(),8);
  for(const card of await cards.all())assert.match(await card.getAttribute('href'),/^\//,'each audience has a native destination');
  const dimensions=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth}));assert.ok(dimensions.document<=dimensions.width+1,'no horizontal page overflow');
  await page.screenshot({path:out+'/audiences-'+viewport.width+'.png',fullPage:false});
  await page.getByRole('link',{name:/Individuals and families/}).click();
  const wrap=page.getByRole('region',{name:'One person. Connected needs. Accountable services.'});
  await wrap.waitFor({state:'visible'});
  assert.equal(await wrap.getByRole('img',{name:'How Panorama connects evidence and action'}).count(),1);
  await wrap.getByRole('heading',{name:'Ideal · Real · Feel',exact:true}).waitFor({state:'visible'});
  await wrap.getByRole('heading',{name:'See the broader system',exact:true}).waitFor({state:'visible'});
  await wrap.getByRole('heading',{name:'Six interacting systems',exact:true}).waitFor({state:'visible'});
  await wrap.getByRole('heading',{name:'From research to local action and learning',exact:true}).waitFor({state:'visible'});
  await wrap.locator('summary').filter({hasText:"See each platform's role in the learning cycle"}).click();
  for(const name of ['Biological','Clinical','Behavioral','Social','Environmental','Institutional','Local adaptation','Sustainment'])await wrap.getByText(name,{exact:true}).waitFor({state:'visible'});
  assert.equal(await wrap.locator('a[href*="shieldatlas"], a[href*="secureassure"]').count(),0);
  for(const name of ['HerHealth Matters','MaleHealth Matters','Whole-Person Health','Mission Transition']){
   const link=wrap.getByRole('link',{name:new RegExp(name)});
   assert.equal(await link.count(),1);assert.match(await link.getAttribute('href'),/^https:\/\//);
  }
  const transport=wrap.getByRole('link',{name:/Find transportation assistance/});
  await transport.waitFor({state:'visible'});
  assert.equal(await transport.getAttribute('href'),'https://lifetransitionsaid.org/navigator?category=transportation');
  assert.match(await transport.innerText(),/Kansas, including Wichita/);
  assert.match(await transport.innerText(),/does not book a ride or confirm a referral/);
  await wrap.screenshot({path:out+'/wraparound-'+viewport.width+'.png'});
  await wrap.getByRole('link',{name:/Compare ideal, real and feel/}).click();
  await page.waitForURL('**/rosetta#instruments');
  const reality=page.getByRole('combobox',{name:'Instrument 1 reality',exact:true});
  for(const kind of ['Designed','Operational','Experienced'])assert.equal(await reality.getByRole('option',{name:kind,exact:true}).count(),1);
  await page.goto(base+'/#wraparound');
  await page.locator('#wraparound').getByRole('link',{name:/Explore ChainWeb and research/}).click();
  await page.waitForURL('**/research-program');
  await page.getByRole('heading',{name:'Understand the population. Investigate the causes. Test what works.',exact:true}).waitFor({state:'visible'});
  await page.goto(base+'/#wraparound');
  await page.locator('#wraparound').getByRole('link',{name:/Coordinate the wider ecosystem/}).click();
  await page.getByRole('region',{name:'Coordinate the ecosystem',exact:true}).waitFor({state:'visible'});
  await page.goto(base+'/#wraparound');
  await wrap.getByRole('link',{name:/Healthcare and veterans/}).click();
  await page.getByRole('region',{name:'Selected focus: Healthcare & clinical systems'}).waitFor({state:'visible'});
  await page.goto(base);await page.getByRole('link',{name:/Government and community leaders/}).click();
  await page.getByRole('region',{name:'Selected focus: Policy & community'}).waitFor({state:'visible'});
  await page.goto(base+'/#wraparound');await page.locator('#wraparound').getByRole('link',{name:/Walk through an illustrative case/}).click();
  await page.waitForURL('**/showcase/wichita-wraparound');
  await page.getByText(/SYNTHETIC DEMONSTRATION/).waitFor({state:'visible'});
  await page.goto(base);
  await page.getByRole('link',{name:/Inquisitive people/}).click();
  await page.getByRole('region',{name:'Selected focus: Learning & everyday decisions'}).waitFor({state:'visible'});
  assert.match(page.url(),/focus=everyday-learning/);
  await page.goto(base);await page.getByRole('link',{name:/Committees and leaders/}).click();
  await page.waitForURL('**/planning?view=meetings');assert.equal(new URL(page.url()).searchParams.get('view'),'meetings');
  await page.goto(base,{waitUntil:'domcontentloaded'});
  // Exercise the role shortcut after hydration, when a same-page link can change the URL while leaving the workbench closed.
  await page.locator('#perspectives[data-hydrated="true"]').waitFor({state:'attached'});
  assert.equal(await page.getByRole('button',{name:'Open the workbench',exact:true}).getAttribute('aria-expanded'),'false');
  await page.locator('summary').filter({hasText:'Choose a workspace for my role'}).click();
  await page.getByRole('navigation',{name:'Workspaces by role'}).getByRole('link',{name:'Business or community organization',exact:true}).click();
  await page.waitForURL('**/?focus=enterprise-leadership#consult');
  const business=page.locator('#consult').getByRole('region',{name:'Selected focus: Enterprise & leadership',exact:true});
  await business.getByRole('button',{name:/^Explore example:/}).first().waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  receipts.push({viewport,status:response.status(),audiences:8,wraparoundDiscovery:'PASSED',threeRealitiesRoute:'PASSED',sixSystems:'PASSED',learningRoleDisclosure:'PASSED',noDefenseLink:'PASSED',researchRoute:'PASSED',ecosystemCoordinationRoute:'PASSED',healthcareFocus:'PASSED',governmentFocus:'PASSED',businessWorkspaceFocus:'PASSED',syntheticShowcase:'PASSED',overflow:false,curiosityRoute:'PASSED',groupDecisionRoute:'PASSED',scope:'PUBLIC_NAVIGATION_NOT_AUTHENTICATED_ACCEPTANCE'});
  await page.close();
 }
}finally{await browser?.close();server?.kill('SIGTERM');writeFileSync(out+'/audience-home-receipt.json',JSON.stringify(receipts,null,2));}
console.log(JSON.stringify(receipts));
