/** Live public Austin acceptance. No fixture responses, account, referral or external search. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from './browser-fault-observer.mjs';

const base=(process.env.DIS_E2E_BASE_URL||'https://dynamicintel.io').replace(/\/$/,'');
const out=process.env.DIS_AUSTIN_LIVE_ARTIFACT_DIR||'test-results/dis-public-browser/austin';
mkdirSync(out,{recursive:true});
const profiles=[
 [chromium,'chromium-desktop',{viewport:{width:1365,height:950}}],
 [chromium,'chromium-mobile',{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}],
 [webkit,'webkit-iphone',devices['iPhone 13']]
];
const receipts=[];
for(const [engine,label,profile] of profiles){
 let browser,context,page,faults,failure;
 const steps=[],writes=[];
 try{
  browser=await engine.launch({headless:true});
  context=await browser.newContext(profile);
  page=await context.newPage();
  page.setDefaultTimeout(18000);
  context.on('request',r=>{
   if(!['GET','HEAD','OPTIONS'].includes(r.method())&&/\/api\//.test(new URL(r.url()).pathname))writes.push(new URL(r.url()).pathname);
  });
  faults=await installBrowserFaultObserver(context,page,{engine:engine.name()});
  const response=await faults.navigate(base+'/austin',{waitUntil:'domcontentloaded',timeout:40000});
  assert.equal(response?.status(),200);
  assert.match(await page.title(),/Austin/i);
  // This monitor tests the currently serving release, including the pre-cutover
  // release when run on a pull request. Exact release acceptance requires a
  // separately bound deployment receipt and the expected new heading.
  const expectedHeading=process.env.DIS_AUSTIN_EXPECTED_HEADLINE;
  const heading=page.getByRole('heading',{level:1,name:expectedHeading||/^(Every part of a life is connected\.|One Austin\. Connected support\.)$/});
  await heading.waitFor();
  steps.push('Observed production heading: '+await heading.innerText());
  await page.waitForFunction(()=>{const img=document.querySelector('.austin-hero-photo img');return img?.complete&&img?.naturalWidth>0;});
  steps.push('live document and hero image');
  await page.getByRole('button',{name:/Follow Maya.s story/}).click();
  await page.getByRole('heading',{name:'Maya’s journey'}).waitFor();
  await page.getByLabel("View Maya's journey as").selectOption({label:'City or policy leader'});
  await page.getByRole('button',{name:/Next: See the connections/}).click();
  await page.getByRole('heading',{name:'One change can affect the whole family.'}).waitFor();
  await page.getByRole('button',{name:/Next: Bring help together/}).click();
  await page.getByRole('heading',{name:'Build one plan around the day Maya actually lives.'}).waitFor();
  await page.waitForFunction(()=>{const img=document.querySelector('.austin-chapter-photo img');return img?.complete&&img?.naturalWidth>0;});
  await page.getByRole('button',{name:/Next: Follow the outcome/}).click();
  await page.getByRole('heading',{name:'A referral is not the finish line.'}).waitFor();
  steps.push('Maya story, City role, connections, coordinated plan and outcome');
  const plan=page.getByRole('region',{name:'Your resource and follow-through plan'});
  await plan.waitFor();
  for(const name of ['Childcare','Transportation','Income and employment','Housing stability']){
   await plan.getByText(name,{exact:false}).first().waitFor();
  }
  await plan.getByRole('link',{name:/Austin Housing eviction prevention/}).waitFor();
  steps.push('public resource plan, no provider handoff');
  await page.screenshot({path:join(out,label+'-journey.png')});
  const bar=page.locator('#persistent-dis-question');
  await bar.fill('I get off at 5. It takes 45 minutes. My daughter has to be picked up by 5:30.');
  await page.getByRole('button',{name:'Ask DIS',exact:true}).click();
  const guide=page.locator('dialog.edesk');
  // This job targets production. During PR review the new build is exercised separately in panorama-home-journey.
  const pickupHeading=guide.getByRole('heading',{name:'Can I get there on time?',exact:true});
  const priorHeading=guide.getByRole('heading',{name:'What do you remember?',exact:true});
  if(process.env.GITHUB_EVENT_NAME==='pull_request'){
    await pickupHeading.or(priorHeading).first().waitFor();
    steps.push(await pickupHeading.isVisible()?'Production pickup heading':'Production prior research heading');
  }else{
    await pickupHeading.waitFor();
    steps.push('Production pickup heading');
  }
  await guide.getByLabel('Work ends').fill('17:00');
  await guide.getByLabel('Travel minutes').fill('45');
  await guide.getByLabel('Pickup deadline').fill('17:30');
  await page.waitForFunction(()=>document.querySelector('dialog.edesk')?.innerText.includes('Minutes late · 15'));
  await guide.getByRole('button',{name:'That did not work'}).click();
  await guide.getByText(/Ask the program coordinator to help identify an approved backup/).first().waitFor();
  await page.screenshot({path:join(out,label+'-guide.png')});
  steps.push('fictional 15-minute pickup gap and changed guidance');
  assert.deepEqual(writes,[],'public rehearsal must not make API mutations or submit a referral');
  const width=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(width.scroll<=width.client+3,'horizontal document overflow: '+JSON.stringify(width));
  steps.push('no public API mutation; no horizontal document overflow');
 }catch(error){
  failure=String(error);
  if(page)await page.screenshot({path:join(out,label+'-failure.png')}).catch(()=>{});
 }finally{
  if(context&&faults){
   try{
    const report=await finalizeBrowserFaultObservation(context,faults);
    writeFileSync(join(out,label+'-browser-faults.json'),JSON.stringify(report,null,2));
    assert.deepEqual(report.fatalErrors,[],'no unhandled browser faults');
    assert.deepEqual(writes,[],'no public API mutation');
   }catch(error){failure=[failure,String(error)].filter(Boolean).join('; ');}
  }
  if(browser)await browser.close().catch(()=>{});
 }
 const receipt={label,base,steps,failure:failure||null};
 receipts.push(receipt);
 console.log((failure?'FAIL ':'PASS ')+label+' '+JSON.stringify(receipt));
}
writeFileSync(join(out,'austin-live-receipts.json'),JSON.stringify(receipts,null,2));
if(receipts.some(r=>r.failure))process.exitCode=1;
