/** Actual candidate UI in desktop/mobile browsers. All household content is
 * fictional. This verifies interaction and faithful context, not live AI,
 * stakeholder comprehension or clinical effectiveness. No provider is called.
 */
import assert from 'node:assert/strict';
import {appendFileSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';

const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const destination=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';
const mobileChromium=process.env.DIS_E2E_MOBILE_ENGINE==='chromium';
const pressureEnabled=process.env.DIS_COUNCIL_BROWSER_PRESSURE==='1';
if(process.env.DIS_COUNCIL_BROWSER_PRESSURE&&!pressureEnabled)throw Error('DIS_COUNCIL_BROWSER_PRESSURE must be 1 when enabled.');
// Keep the default supported-browser suite unchanged. Pressure mode is a
// non-dispatching local candidate exercise, never live AI or user acceptance.
if(pressureEnabled)assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname),'Browser pressure requires the isolated local candidate.');
const pressureTools=pressureEnabled?await import('../helpers/council-pressure-corpus.ts'):null;
const hash=value=>createHash('sha256').update(value).digest('hex');
function localSource(){
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
 const paths=git('ls-files','--','app','lib','package.json','package-lock.json').split('\n').filter(Boolean);
 paths.push('tests/e2e/council-stakeholder-journey.mjs','tests/helpers/council-pressure-corpus.ts','tests/council-pressure-corpus.test.ts');
 const files=[...new Set(paths)].sort().map(path=>({path,sha256:hash(readFileSync(path))}));
 return {revision:git('rev-parse','HEAD'),dirty:git('status','--porcelain=v1','--untracked-files=all').length>0,sourceSha256:hash(JSON.stringify(files)),buildId:readFileSync('.next/BUILD_ID','utf8').trim(),files};
}
const sourceBefore=pressureEnabled?localSource():null;
if(pressureEnabled&&process.env.DIS_PRESSURE_EXPECTED_SHA)assert.equal(sourceBefore.revision,process.env.DIS_PRESSURE_EXPECTED_SHA);
mkdirSync(destination,{recursive:true});
const pressureDirectory=pressureEnabled?mkdtempSync(join(destination,'council-stakeholder-pressure-')):null;
const receipts=[];

async function pressureJourney({page,council,guide,story,role,question,consent,roles,label,errors,posts}){
 const runId=randomUUID(),attempts=[],batches=[];
 const ledger=join(pressureDirectory,label+'-attempts.jsonl');
 const depth=council.getByRole('combobox',{name:'Answer depth'}),depths=['Quick','Standard','Deep','Research'];
 const stories=['marcus','danielle','bennetts'];
 const consentIs=expected=>page.waitForFunction(value=>document.querySelector('#council label.privacy-consent input')?.checked===value,expected,{timeout:5000});
 for(const seed of pressureTools.COUNCIL_PRESSURE_SEEDS.slice(0,3)){
  const corpus=pressureTools.councilBrowserPressureCorpus(seed);
  for(const trial of corpus){
   const row={id:trial.id,attemptId:runId+'/'+label+'/'+trial.id,seed,firstAttempt:1,scenario:trial.scenario,journey:trial.journeyId,stakeholder:trial.stakeholderId,depth:trial.depth,startedAt:new Date().toISOString(),passed:false};
   try{
    const original='Keep the prepared question for '+trial.id+' until explicit replacement.';
    await question.fill(original);await depth.selectOption(trial.depth);await consentIs(false);
    await story.selectOption(trial.journeyId);
    const context=await guide.getByTestId('council-story-context').innerText();
    await role.selectOption(trial.stakeholderId);
    assert.equal(await guide.getByTestId('council-story-context').innerText(),context);
    const decision=guide.getByTestId('council-stakeholder-decision');
    await decision.locator('details').evaluate(node=>{node.open=true;});
    for(const text of ['Ask the Council:','What you could use:','You contribute:','Who decides:','How the ecosystem fits:'])assert.ok((await decision.innerText()).includes(text));
    const use=guide.getByRole('button',{name:'Use this question',exact:true});
    const replace=guide.getByRole('button',{name:'Replace my question',exact:true});
    if(trial.scenario==='empty_question'){
     await question.fill('');await consentIs(false);await use.click();
    }else{
     await consent.check();await consentIs(true);await use.click();
     assert.equal(await question.inputValue(),original,'preparing replacement cannot overwrite work');
     if(trial.scenario==='keep_question'){
      await guide.getByRole('button',{name:'Keep my question',exact:true}).click();
      assert.equal(await question.inputValue(),original);assert.equal(await consent.isChecked(),true);
     }else if(trial.scenario==='clearing_cancels'){
      await question.fill('');await consentIs(false);assert.equal(await replace.count(),0);await use.click();
     }else{
      if(trial.scenario==='role_change_cancels'||trial.scenario==='return_to_role_cancels'){
       await role.selectOption(roles[(roles.indexOf(trial.stakeholderId)+1)%roles.length]);
       assert.equal(await replace.count(),0);assert.equal(await question.inputValue(),original);
       if(trial.scenario==='return_to_role_cancels'){await role.selectOption(trial.stakeholderId);assert.equal(await replace.count(),0);}
       await use.click();
      }
      if(trial.scenario==='story_change_cancels'){
       await story.selectOption(stories[(stories.indexOf(trial.journeyId)+1)%stories.length]);
       assert.equal(await replace.count(),0);assert.equal(await question.inputValue(),original);
       await story.selectOption(trial.journeyId);assert.equal(await replace.count(),0);await use.click();
      }
      if(trial.scenario==='depth_before_replacement'){
       await depth.selectOption(depths[(depths.indexOf(trial.depth)+1)%depths.length]);await consentIs(false);
       assert.equal(await question.inputValue(),original);
      }
      await replace.click();
     }
    }
    if(trial.scenario!=='keep_question'){
     await consentIs(false);
     const selected=await question.inputValue();assert.notEqual(selected,original);
     assert.ok(selected.startsWith('Fictional:'));assert.ok(selected.includes(trial.unknowns));
     assert.match(await guide.getByRole('status').innerText(),/Nothing was sent/);
     if(trial.scenario==='edit_resets_consent'){
      await consent.check();await question.fill(selected+' My unverified follow-up.');await consentIs(false);
      assert.equal(await question.inputValue(),selected+' My unverified follow-up.');
     }
     if(trial.scenario==='depth_resets_consent'){
      await consent.check();await depth.selectOption(depths[(depths.indexOf(trial.depth)+1)%depths.length]);await consentIs(false);
      assert.equal(await question.inputValue(),selected,'changing depth must preserve the complete question');
     }
    }
    assert.equal(posts.length,0);assert.deepEqual(errors,[]);
    const width=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(width.scroll<=width.client+3,'no horizontal overflow');
    row.actual={questionSha256:hash(await question.inputValue()),selectedStakeholder:await role.inputValue(),selectedDepth:await depth.inputValue(),externalConsent:await consent.isChecked(),postRequests:posts.length,pageErrors:errors.length,viewport:width};row.passed=true;
   }catch(error){row.failure=String(error?.message||error).slice(0,3000);}
   row.finishedAt=new Date().toISOString();attempts.push(row);appendFileSync(ledger,JSON.stringify(row)+'\n');
  }
  const batch={seed,...pressureTools.pressureBatchResult(corpus,attempts.filter(row=>row.seed===seed))};batches.push(batch);
  console.log(JSON.stringify({suite:'COUNCIL_LOCAL_BROWSER_PRESSURE',environment:label,...batch}));
 }
 const summary={kind:'COUNCIL_LOCAL_BROWSER_PRESSURE',environment:label,runId,batches,sourceBefore,sourceAfter:localSource(),ledger,ledgerSha256:hash(readFileSync(ledger)),attempts:attempts.length,failures:attempts.filter(row=>!row.passed),liveAcceptance:'NOT_RUN',humanComprehension:'NOT_MEASURED',providerExecution:'NOT_RUN',reliabilityEstablished:false};
 summary.sourceUnchanged=summary.sourceBefore.revision===summary.sourceAfter.revision&&summary.sourceBefore.sourceSha256===summary.sourceAfter.sourceSha256&&summary.sourceBefore.buildId===summary.sourceAfter.buildId;
 summary.sourceBound=Boolean(process.env.DIS_PRESSURE_EXPECTED_SHA&&sourceBefore.revision===process.env.DIS_PRESSURE_EXPECTED_SHA&&summary.sourceUnchanged&&!sourceBefore.dirty&&!summary.sourceAfter.dirty);
 summary.state=summary.failures.length?'FAIL':!summary.sourceUnchanged?'SOURCE_CHANGED':process.env.DIS_PRESSURE_EXPECTED_SHA&&!summary.sourceBound?'SOURCE_BINDING_FAILED':summary.sourceBound?'LOCAL_BROWSER_CONTRACTS_PASSED':'LOCAL_BROWSER_CONTRACTS_PASSED_UNBOUND';
 const summaryPath=join(pressureDirectory,label+'-summary.json');writeFileSync(summaryPath,JSON.stringify(summary,null,2)+'\n');
 assert.ok(summary.state==='LOCAL_BROWSER_CONTRACTS_PASSED'||summary.state==='LOCAL_BROWSER_CONTRACTS_PASSED_UNBOUND','Browser pressure failed; retained every first attempt at '+summaryPath);
 return {summaryPath,state:summary.state,batches};
}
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
  const pressure=pressureEnabled?await pressureJourney({page,council,guide,story,role,question,consent,roles,label,errors,posts}):null;
  const width=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(width.scroll<=width.client+3,'no horizontal overflow '+JSON.stringify(width));
  assert.deepEqual(errors,[]);
  await guide.screenshot({path:join(destination,'council-stakeholder-'+label+'.png')});
  receipts.push({environment:label,roleStoryViews:views,postRequests:posts.length,pageErrors:errors,viewport:width,replaceKeptUntilConfirmed:true,consentReset:true,providerExecution:'NOT_RUN',humanComprehension:'NOT_MEASURED',...(pressure?{pressure}:{})});
  console.log('PASS '+label+': 33 story/role views, explicit replacement, unchanged facts, consent reset, no dispatch or overflow');
 }finally{await context.close();await browser.close();}
}
writeFileSync(join(destination,'council-stakeholder-journey.json'),JSON.stringify({kind:'SYNTHETIC_CASE_BROWSER_ACCEPTANCE',receipts},null,2)+'\n');
