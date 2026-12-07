/** Actual candidate UI in desktop/mobile browsers. All household content is
 * fictional. This verifies interaction and faithful context, not live AI,
 * stakeholder comprehension or clinical effectiveness. No provider is called.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';

const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const destination=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';
const mobileChromium=process.env.DIS_E2E_MOBILE_ENGINE==='chromium';
mkdirSync(destination,{recursive:true});
const receipts=[];
for(const [engine,label] of [[chromium,'desktop'],[mobileChromium?chromium:webkit,mobileChromium?'mobile-chromium':'iphone-webkit']]){
 const browser=await engine.launch({headless:true,...(engine===chromium&&process.env.DIS_E2E_CHROMIUM_PATH?{executablePath:process.env.DIS_E2E_CHROMIUM_PATH}:{})});
 const context=await browser.newContext(label==='iphone-webkit'?devices['iPhone 13']:label==='mobile-chromium'?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});
 const page=await context.newPage(),errors=[],posts=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(request.method()==='POST')posts.push(request.url());});
 try{
  const response=await page.goto(base+'/council',{waitUntil:'domcontentloaded',timeout:45000});
  assert.equal(response?.status(),200);
  const council=page.locator('#council');
  await council.getByText('Follow a household and see what the Council could do for your role',{exact:true}).click();
  const guide=council.getByTestId('council-stakeholder-guide');
  await page.waitForFunction(()=>document.querySelector('#council [data-testid="council-stakeholder-guide"]')?.getAttribute('data-hydrated')==='true');
  const story=guide.getByTestId('council-story-picker'),role=guide.getByTestId('council-stakeholder-picker');
  const roles=await role.locator('option').evaluateAll(options=>options.map(option=>option.value));
  assert.equal(roles.length,11);
  let views=0;
  for(const [id,anchor] of [['marcus','six months'],['danielle','preeclampsia'],['bennetts','cheerleading']]){
   await story.selectOption(id);
   const unchangedContext=await guide.getByTestId('council-story-context').innerText();
   assert.ok(unchangedContext.includes(anchor));
   for(const stakeholder of roles){
    await role.selectOption(stakeholder);
    assert.equal(await guide.getByTestId('council-story-context').innerText(),unchangedContext,'a role change must preserve the same household facts');
    const decision=guide.getByTestId('council-stakeholder-decision');
    assert.match(await decision.innerText(),/Ask the Council:/);
    assert.match(await decision.innerText(),/What you could use:/);
    const details=decision.locator('details');
    await details.evaluate(node=>{node.open=true;});
    assert.match(await decision.innerText(),/You contribute:/);
    assert.match(await decision.innerText(),/Who decides:/);
    assert.match(await decision.innerText(),/How the ecosystem fits:/);
    views++;
   }
  }
  const question=council.getByRole('textbox',{name:'What are you trying to understand, decide, or improve?'});
  const original='Keep this existing question until I choose to replace it.';
  await question.fill(original);
  await story.selectOption('danielle');await role.selectOption('care');
  await guide.getByRole('button',{name:'Use this question',exact:true}).click();
  assert.equal(await question.inputValue(),original);
  await guide.getByRole('button',{name:'Keep my question',exact:true}).click();
  assert.equal(await question.inputValue(),original);
  await guide.getByRole('button',{name:'Use this question',exact:true}).click();
  await guide.getByRole('button',{name:'Replace my question',exact:true}).click();
  const selected=await question.inputValue();
  assert.match(selected,/Fictional: Danielle, 26, Black/);
  assert.match(selected,/Severity, gestation, care, insurance and outcomes unknown/);
  assert.match(selected,/clinician-directed/);
  assert.ok(selected.length<=500,'story context must fit the smallest supported request');
  assert.match(await guide.getByRole('status').innerText(),/Nothing was sent/);
  const consent=council.getByRole('checkbox',{name:/Allow DIS to send this question to external scholarly/});
  assert.equal(await consent.isChecked(),false);
  await consent.check();
  await story.selectOption('bennetts');await role.selectOption('implementation');
  await guide.getByRole('button',{name:'Use this question',exact:true}).click();
  await guide.getByRole('button',{name:'Replace my question',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#council label.privacy-consent input')?.checked===false);
  assert.equal(await consent.isChecked(),false,'replacement must revoke the earlier transfer consent');
  assert.match(await question.inputValue(),/Each child’s priorities, support needs and coverage unknown/);
  assert.equal(await council.getByRole('button',{name:'Explore this question',exact:false}).count(),1);
  assert.equal(await council.getByRole('button',{name:'Convene the multi-model Council',exact:false}).count(),0,'public exploration must not claim full Council execution');
  assert.equal(posts.length,0,'role selection and question preparation must never dispatch or generate');
  const width=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(width.scroll<=width.client+3,'no horizontal overflow '+JSON.stringify(width));
  assert.deepEqual(errors,[]);
  await guide.screenshot({path:join(destination,'council-stakeholder-'+label+'.png')});
  receipts.push({environment:label,roleStoryViews:views,postRequests:posts.length,pageErrors:errors,viewport:width,replaceKeptUntilConfirmed:true,consentReset:true,providerExecution:'NOT_RUN',humanComprehension:'NOT_MEASURED'});
  console.log('PASS '+label+': 33 story/role views, explicit replacement, unchanged facts, consent reset, no dispatch or overflow');
 }finally{await context.close();await browser.close();}
}
writeFileSync(join(destination,'council-stakeholder-journey.json'),JSON.stringify({kind:'SYNTHETIC_CASE_BROWSER_ACCEPTANCE',receipts},null,2)+'\n');
