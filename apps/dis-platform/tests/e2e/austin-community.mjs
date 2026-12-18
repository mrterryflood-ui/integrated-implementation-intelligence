/** Built candidate browser acceptance using synthetic community records, not live source evidence. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';
mkdirSync(out,{recursive:true});
const rows=[{geoid:'48453000101',name:'Fictional tract A',population:4000,populationMoe:150,income:40000,incomeMoe:2000,disability:14,eviction:null,composite:50,lifeCoverage:0.8,measures:{uninsured_pct:18,uninsured_pct_moe:3,disability_pct:14,disability_pct_moe:1.5,pers_pov:1,temperature_diff:-2.5}},
{geoid:'48453000102',name:'Fictional tract B',population:5200,populationMoe:130,income:70000,incomeMoe:1000,disability:8,eviction:22,composite:72,lifeCoverage:null,measures:{uninsured_pct:9,uninsured_pct_moe:2,disability_pct:8,pers_pov:0,temperature_diff:1,evict_fil_rate:22}}];
const receipts=[];
for(const [engine,label,profile] of [[chromium,'chromium-desktop',{viewport:{width:1365,height:950}}],[webkit,'webkit-iphone',devices['iPhone 13']]]){
 const browser=await engine.launch({headless:true});
 const context=await browser.newContext(profile),page=await context.newPage(),errors=[],posts=[];
 page.on('pageerror',e=>errors.push(e.message));
 context.on('request',r=>{if(r.method()==='POST'&&/\/api\/(public-inquiry|council|research)/.test(r.url()))posts.push(r.url())});
 page.setDefaultTimeout(12000);
 let fail=false;
 try{
  await page.route('**/api/community/austin',route=>route.fulfill({status:fail?503:200,json:fail?{status:'SOURCE_UNAVAILABLE'}:{status:'SOURCE_RETURNED',release:'2026-08-03',retrievedAt:'2026-12-14T12:00:00Z',tracts:rows}}));
  await page.goto(base+'/austin#lemi=48453000101');
  const brief=page.locator('#lemi');
  await brief.getByText(/Fictional tract A · LEMI 50/).waitFor();
  const fields=brief.locator('select');
  for(const [i,value] of ['Childcare and education','Hours','Navigator','Tomorrow'].entries())await fields.nth(i).selectOption(value);
  await brief.getByRole('button',{name:'Copy proposed plan'}).waitFor();
  assert.doesNotMatch(await brief.locator('p').filter({hasText:/Proposed only/}).innerText(),/48453000101|Fictional tract|LEMI/);
  await brief.getByRole('button',{name:'Clear before next resident'}).click();
  await brief.getByText('No tract needed.').waitFor();
  assert.equal(await fields.first().inputValue(),'');
  await page.goto('about:blank');
  assert.equal((await page.goto(base+'/austin'))?.status(),200);
  assert.match(await page.title(),/Austin/i);
  await page.getByRole('heading',{name:'One Austin. Connected support.'}).waitFor();
  // A translated dock is not a translation of Austin's English main text.
  const dock=page.locator('.pw-dock');
  await page.locator('.pw-dock[data-hydrated="true"]').waitFor({state:'attached'});
  const more=dock.getByRole('button',{name:'More options'});
  const focused=locator=>locator.evaluate(el=>document.activeElement===el);
  await more.press('Enter');
  await page.waitForFunction(()=>document.activeElement?.matches('.pw-dock [role=group]'));
  await dock.getByRole('combobox',{name:'Language'}).selectOption('es');
  await dock.getByText(/Los controles están en español/).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await dock.getAttribute('lang'),'es');
  await page.locator('#austin-choices[lang="es"]').waitFor({state:'attached'});
  assert.equal(await page.locator('#austin-role').innerText(),'Un plan que se adapte a tu vida');
  assert.equal(await page.locator('#austin-resource-plan').innerText(),'Tu plan de recursos y seguimiento');
  assert.equal(await page.getByRole('heading',{name:'One Austin. Connected support.'}).isVisible(),true);
  await dock.getByRole('button',{name:'Cerrar'}).press('Enter');
  const mas=dock.getByRole('button',{name:'Más opciones'});
  assert.ok(await focused(mas));
  await mas.press('Enter');
  await dock.getByRole('combobox',{name:'Idioma'}).selectOption('en');
  await dock.getByRole('button',{name:'Close'}).press('Escape');
  assert.ok(await focused(more));
  for(const name of [/Ask AI/,/Listen/]){
   const trigger=dock.getByRole('button',{name});
   await trigger.press('Enter');
   await dock.getByRole('button',{name:'Close'}).press('Enter');
   assert.ok(await focused(trigger));
  }
  const photo=page.locator('.austin-hero-photo img');
  await photo.waitFor({state:'visible'});
  assert.equal(await photo.getAttribute('src'),'/panorama/austin-skyline.webp');
  const account=page.locator('.persistent-account');assert.equal(await account.isVisible(),true);assert.equal(await account.getAttribute('href'),'/planning');
  assert.equal(await page.getByRole('link',{name:/City leadership.*Open City Atlas/}).getAttribute('href'),'/city');
  assert.equal(await page.getByRole('link',{name:/Organization or partner.*Sign in to onboard/}).getAttribute('href'),'/planning');
  await page.waitForFunction(()=>{const img=document.querySelector('.austin-hero-photo img');return img?.complete&&img?.naturalWidth>0;});
  await page.screenshot({path:out+'/austin-hero-'+label+'.png'});
  await page.getByRole('button',{name:/Follow Maya.s story/}).click();
  await page.getByRole('heading',{name:'Maya’s journey'}).waitFor();
  assert.equal(await page.getByRole('checkbox',{name:/Childcare and education/}).isChecked(),true);
  await page.getByRole('button',{name:/Next: See the connections/}).click();
  await page.getByRole('heading',{name:'One change can affect the whole family.'}).waitFor();
  await page.getByRole('button',{name:/Next: Bring help together/}).click();
  await page.getByRole('heading',{name:'Build one plan around the day Maya actually lives.'}).waitFor();
  await page.waitForFunction(()=>{const img=document.querySelector('.austin-chapter-photo img');return img?.complete&&img?.naturalWidth>0;});
  await page.locator('.austin-chapter-photo img').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'/austin-coordination-'+label+'.png'});
  await page.getByRole('button',{name:/Next: Follow the outcome/}).click();
  await page.getByRole('heading',{name:'A referral is not the finish line.'}).waitFor();
  await page.getByLabel("View Maya's journey as").selectOption('community');
  await page.getByText('Through the eyes of Community health worker',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Find help for myself',exact:true}).click();
  await page.getByLabel("View Maya's journey as").selectOption('community');
  await page.getByRole('checkbox',{name:/Housing stability/}).check();
  const resourcePlan=page.getByRole('region',{name:'Your resource and follow-through plan'});
  await resourcePlan.getByRole('link',{name:/Austin Housing eviction prevention/}).waitFor();
  const searchRequests=[];
  await page.route('**/api/community/austin/resources',async route=>{
    searchRequests.push(route.request().postDataJSON());
    await route.fulfill({status:200,json:{state:'SOURCE_LEADS',leads:[{title:'Synthetic city resource',url:'https://www.austintexas.gov/housing/rental-assistance',snippet:'Synthetic source lead only'}],retrievedAt:'2026-12-14T12:00:00Z',limitations:[]}});
  });
  const checkIn=resourcePlan.getByRole('region',{name:'Talk through my options'});
  await checkIn.getByRole('button',{name:'Housing stability',exact:true}).click();
  await checkIn.getByLabel('When would help be useful?').selectOption({label:'Today'});
  await checkIn.getByRole('button',{name:'Cost',exact:true}).click();
  await checkIn.getByRole('button',{name:'Let me correct that'}).click();
  await checkIn.getByLabel('When would help be useful?').selectOption({label:'This week'});
  await checkIn.getByRole('button',{name:'No reply yet'}).click();
  await checkIn.getByRole('button',{name:'Yes, show my options'}).click();
  await checkIn.getByText(/Who can check on my earlier request/).waitFor();
  const includeCheck=checkIn.getByLabel('Include this check-in in my private plan');
  assert.equal(await includeCheck.isChecked(),false);
  await includeCheck.check();
  await resourcePlan.getByRole('button',{name:'Remove housing stability check-in from private plan'}).click();
  assert.equal(await includeCheck.isChecked(),false);
  await includeCheck.check();
  await checkIn.getByRole('button',{name:'I have a next step'}).click();
  await checkIn.getByText(/Nothing was marked complete/).waitFor();
  await checkIn.getByRole('button',{name:'Help me find more services'}).click();
  assert.equal(await resourcePlan.getByLabel('Choose one generic search topic').inputValue(),'Housing stability');
  const searchButton=resourcePlan.getByRole('button',{name:'Search public resources'});
  assert.equal(await searchButton.isDisabled(),true);
  await resourcePlan.getByRole('checkbox',{name:/I choose to search public sources/}).check();
  await searchButton.click();
  await resourcePlan.getByRole('link',{name:'Synthetic city resource'}).waitFor();
  assert.deepEqual(searchRequests,[{priority:'Housing stability',externalConsent:true}]);
  await resourcePlan.getByRole('checkbox',{name:/I choose to search public sources/}).uncheck();
  assert.equal(await resourcePlan.getByRole('link',{name:'Synthetic city resource'}).count(),0);
  await resourcePlan.getByLabel('My follow-through for Housing stability').selectOption('barrier');
  await resourcePlan.getByText('0 of 1 needs reported addressed · 1 barrier to revisit',{exact:true}).waitFor();
  const downloaded=page.waitForEvent('download');
  await resourcePlan.getByRole('button',{name:'Download my resource plan'}).click();
  const download=await downloaded;
  assert.equal(download.suggestedFilename(),'Panorama-Austin-Resource-Plan.txt');
  const planText=readFileSync(await download.path(),'utf8');
  assert.doesNotMatch(planText,/No reply yet/);assert.match(planText,/Housing stability/);assert.match(planText,/Encountered a barrier/);assert.ok(planText.split('\n').includes('Austin Housing eviction prevention: https://www.austintexas.gov/housing/rental-assistance'));assert.match(planText,/no referral, booking, eligibility or service availability is confirmed/);
  assert.equal(await resourcePlan.getByLabel('My follow-through for Housing stability').inputValue(),'barrier');

  await resourcePlan.getByText('Moving or changing location?',{exact:true}).click();
  await resourcePlan.getByLabel('New city').fill('123 Main Street');
  await resourcePlan.getByLabel('New state (two-letter abbreviation)').fill('TX');
  await resourcePlan.getByRole('button',{name:'Reassess my needs in this location'}).click();
  await resourcePlan.getByRole('alert').filter({hasText:'Do not enter a street address'}).waitFor();
  await resourcePlan.getByLabel('New city').fill('Pflugerville');
  await resourcePlan.getByRole('button',{name:'Reassess my needs in this location'}).click();
  await resourcePlan.getByRole('heading',{name:'Reassess support in Pflugerville, TX'}).waitFor();
  await resourcePlan.getByText('Prior Austin update: Encountered a barrier',{exact:true}).waitFor();
  await resourcePlan.getByText('Current: Needs reassessment',{exact:true}).waitFor();
  assert.equal(await resourcePlan.getByRole('link',{name:/Austin Housing eviction prevention/}).count(),0);
  assert.equal(await resourcePlan.getByRole('button',{name:'Search public resources'}).count(),0);
  await resourcePlan.getByRole('link',{name:/Find nearby services through 211/}).waitFor();
  const movedDownload=page.waitForEvent('download');
  await resourcePlan.getByRole('button',{name:'Download my continuity plan'}).click();
  const movedText=readFileSync(await (await movedDownload).path(),'utf8');
  assert.match(movedText,/Pflugerville, TX/);assert.match(movedText,/Prior Austin update: Encountered a barrier/);
  assert.doesNotMatch(movedText,/austintexas\.gov|No reply yet/);
  assert.deepEqual(searchRequests,[{priority:'Housing stability',externalConsent:true}]);
  await resourcePlan.getByRole('button',{name:'Return to my earlier Austin plan'}).click();
  assert.equal(await resourcePlan.getByLabel('My follow-through for Housing stability').inputValue(),'barrier');
    await resourcePlan.getByRole('button',{name:'Download my resource plan'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'/austin-plan-'+label+'.png'});
  await page.getByText('Explore Austin’s neighborhoods and economic mobility measures',{exact:true}).click();
  await page.getByRole('button',{name:'Load official community data'}).click();
  await page.getByRole('status').filter({hasText:'2 published tract records returned'}).waitFor();
  const primary=page.getByLabel('Community census tract',{exact:true});
  await primary.selectOption(rows[0].geoid);
  const compare=page.getByLabel('Optional comparison census tract',{exact:true});
  await compare.selectOption(rows[1].geoid);
  const table=page.getByRole('table');
  assert.equal(await table.getByRole('rowheader').count(),18);
  await table.getByRole('columnheader',{name:'Fictional tract A'}).waitFor();
  await table.getByRole('columnheader',{name:'Fictional tract B'}).waitFor();
  assert.match(await table.innerText(),/-2.5/);
  assert.match(await table.innerText(),/Not available/);
  assert.match(await table.innerText(),/MOE/);
  await primary.selectOption(rows[1].geoid);
  assert.equal(await compare.inputValue(),'');
  await page.getByLabel("View Maya's journey as").selectOption('care');
  await page.getByText('Tools for community partners, researchers and city leaders',{exact:true}).click();
  await page.getByRole('link',{name:'Explore health coverage',exact:true}).waitFor();
  const href=await page.getByRole('link',{name:'Continue to Panorama research inquiry',exact:true}).getAttribute('href');
  const packet=JSON.parse(decodeURIComponent(href.split('#panorama-inquiry=')[1]));
  assert.match(packet.question,/Clinician or care team/);
  assert.match(packet.question,/Housing stability/);
  assert.match(packet.question,/48453000102/);
  // The expanded research table on high-DPI mobile can exceed the browser's 32767-pixel full-page screenshot limit. Retain viewport evidence at each journey stage instead; no interaction or data assertion is skipped.
  await page.getByRole('link',{name:'Continue to Panorama research inquiry',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'/austin-community-handoff-'+label+'.png'});
  fail=true;
  await page.getByRole('button',{name:'Load official community data'}).click();
  await page.getByRole('status').filter({hasText:'Official data unavailable'}).waitFor();
  assert.equal(await page.getByRole('table').count(),0);
  // Explicit handoff: only the nonce enters the URL, choices and progress stay in this tab.
  await resourcePlan.getByText(/Before saving, the preparation stays in this tab for up to 20 minutes/).waitFor();
  await resourcePlan.getByText(/external-source search permission is not carried or reused/).waitFor();
  await resourcePlan.getByRole('button',{name:'Continue in my private workspace'}).click();
  await page.waitForURL(/\/planning\?view=plans&austinDraft=/);
  const preparedUrl=new URL(page.url()),nonce=preparedUrl.searchParams.get('austinDraft');
  assert.ok(nonce);assert.equal(preparedUrl.searchParams.has('priorities'),false);
  const stored=await page.evaluate(nonce=>JSON.parse(sessionStorage.getItem('panorama.austin-plan.'+nonce)),nonce);
  assert.deepEqual(stored.choices,[{priority:'Housing stability',status:'barrier',check:{timing:'This week',barrier:'No reply yet',hasNextStep:true}}]);
  await page.getByRole('heading',{name:'Account configuration required'}).waitFor();
  assert.equal(Object.hasOwn(stored,'externalConsent'),false);
  const separateTab=await context.newPage();
  try{
   await separateTab.goto(preparedUrl.href);
   assert.equal(await separateTab.evaluate(nonce=>sessionStorage.getItem('panorama.austin-plan.'+nonce),nonce),null);
   assert.notEqual(await page.evaluate(nonce=>sessionStorage.getItem('panorama.austin-plan.'+nonce),nonce),null);
  }finally{await separateTab.close();}
  const decisionPage=await context.newPage();
  try{
    decisionPage.setDefaultTimeout(16000);
    decisionPage.on('pageerror',e=>errors.push(e.message));
    await decisionPage.goto(base+'/austin');
    await decisionPage.waitForLoadState('load');
    const worksheet=decisionPage.locator('#compare-support');
    await worksheet.locator('summary').click();
    const button=name=>worksheet.getByRole('button',{name,exact:true}).click();
    await worksheet.getByLabel(/Whose goal/).waitFor();
    await button('Continue to People');
    await worksheet.getByLabel('View the same goal as').selectOption('funder');
    await button('Continue to Barriers');
    await worksheet.getByText(/Verify both times together/).waitFor();
    await button('Continue to Options');
    await button('Model a request');await button('No reply or no capacity');
    await worksheet.getByText(/original owner checks/).waitFor();
    await button('Model a request');await button('Receiver accepts');await button('Service delivered');
    await button('Need persists');await button('Continue to Value');
    await worksheet.getByLabel('Eligible people').fill('100');
    for(const [i,n] of [40,60,70,90].entries()){
      await worksheet.getByLabel('Total cost (USD)').nth(i).fill(String((i+1)*100));
      await worksheet.getByLabel('People achieving outcome').nth(i).fill(String(n));
    }
    await worksheet.getByLabel(/Optional monetary/).fill('15');
    await worksheet.getByText(/ROI 50.0%/).waitFor();
    await button('Continue to Review');
    const record=await worksheet.locator('.pi-record').innerText();
    const managerText=await worksheet.getByRole('region',{name:'Manager briefing'}).innerText();
    for (const fact of ['Need persists','Keep the unmet goal visible','one designated day','30 days']) {
      assert(managerText.includes(fact) && record.includes(fact), 'Both views must preserve '+fact);
    }
    assert(record.includes('Maya')&&record.includes('Need persists')&&record.includes('ROI 50.0%'));
    assert(await worksheet.getByRole('button',{name:'Download decision worksheet'}).isDisabled());
    await worksheet.getByRole('slider').fill('75');
    await worksheet.getByText(/1 of 4 options reach 75/).waitFor();
    assert(await worksheet.getByRole('button',{name:'Print journey poster'}).isDisabled());
    // A fast keyboard user can reach the first field before the next paint.
    // React commits the step change in a microtask after this discrete event.
    const focusKept=await worksheet.getByRole('button',{name:'5. Value',exact:true}).evaluate(async button=>{
      const root=button.closest('#compare-support');
      button.click();
      await Promise.resolve();
      const input=root.querySelector('input[inputmode="numeric"]');
      if(!input||document.activeElement!==root.querySelector('h2'))return false;
      input.focus();
      await new Promise(resolve=>requestAnimationFrame(resolve));
      return document.activeElement===input&&input.value==='100';
    });
    assert(focusKept,'Value heading should announce the step without taking focus back from the first field');
    await button('1. Goal');
    await worksheet.getByLabel('Choose a starting point').selectOption('custom');
    await button('Load selected example');
    await worksheet.getByLabel(/Whose goal/).fill('Our museum has a waiting list and no internet');
    await button('Suggest barriers from my goal');await button('3. Barriers');
    assert.equal(await worksheet.locator('input:checked').count(),2);
    await button('6. Review');
    assert(!(await worksheet.locator('.pi-record').innerText()).includes('ROI 50.0%'));
    await decisionPage.setViewportSize({width:320,height:720});
    assert(await worksheet.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    for(const [scenario,name,roi,lower,loss] of [['learning','Elena','25.0','100','-50.0'],['care','Danielle','20.0','80','-20.0']]){
      await button('1. Goal');
      await worksheet.getByLabel('Choose a starting point').selectOption(scenario);
      await button('Load selected example');
      assert((await worksheet.getByLabel(/Whose goal/).inputValue()).includes(name));
      await button('5. Value');
      await button('Load fictional costs and outcomes');
      await worksheet.getByText('ROI '+roi+'%',{exact:false}).first().waitFor();
      assert(await worksheet.getByRole('button',{name:'Load fictional costs and outcomes'}).isDisabled());
      await worksheet.getByLabel(/Optional monetary/).fill(lower);
      await worksheet.getByText('ROI '+loss+'%',{exact:false}).first().waitFor();
      await worksheet.getByLabel(/Optional monetary/).fill('');
      await worksheet.getByText(/No monetary benefit entered/).first().waitFor();
      await button('6. Review');
      assert((await worksheet.locator('.pi-record').innerText()).includes('Fictional inputs only.'));
      assert(await worksheet.getByRole('button',{name:'Download decision worksheet'}).isDisabled());
    }
    let checks=0;
    await decisionPage.route('**/api/current-evidence*',route=>{
      checks++;
      assert.equal(new URL(route.request().url()).search,'');
      return route.fulfill({status:200,json:{items:[{title:'Synthetic rural research study',href:'https://www.nih.gov/test',date:'2026-12-11',source:'NIH News Releases'}],checkedAt:'2026-12-16T12:00:00Z',unavailable:['FDA MedWatch']}});
    });
    const bar=decisionPage.locator('#persistent-dis-question');
    // A real failed-service question must not take a detour through research.
    for(const [question,expected] of [
      ['My SNAP was denied. Can I appeal?',/SNAP/],
      ['The benefits office is not responding',/follow-up/],
      ['Me negaron los cupones de comida, ¿cómo puedo apelar?',/SNAP/],
      ['I have chest pain and need housing',/911/],
      ['I applied for HUD housing and was discriminated against',/669-9777/]
    ]){
      await bar.fill(question);
      await bar.press('Enter');
      const help=decisionPage.locator('dialog.edesk[open]');
      await help.waitFor();
      assert.match(await help.innerText(),expected);
      if(question.startsWith('The benefits'))assert.equal(await help.locator('a[href="tel:911"]').count(),0);
      if(question.startsWith('Me negaron'))assert.equal(await help.getAttribute('lang'),'es');
      if(question.startsWith('My SNAP')){
        await help.locator('[data-testid="service-plan"] select').selectOption('blocked');
        assert.match(await help.innerText(),/accessible alternative/);
      }
      await help.getByRole('button',{name:/^(Close|Cerrar)$/}).click();
      await help.waitFor({state:'detached'});
    }
    await bar.fill('I get off at 5. It takes 45 minutes. My daughter has to be picked up by 5:30.');
    await bar.press('Enter');
    const guide=decisionPage.locator('dialog.edesk');
    await guide.getByText(/15 minutes late/).first().waitFor();
    await guide.getByRole('button',{name:'That did not work'}).click();
    assert((await guide.innerText()).includes('program coordinator'));
    await guide.getByRole('button',{name:'Open research notes with original times'}).click();
    await guide.getByLabel(/I reviewed this text/).check();
    await guide.getByLabel('Work ends').fill('17:10');
    await guide.getByLabel('Travel minutes').fill('25');
    await guide.getByLabel('Pickup deadline').fill('17:30');
    assert((await guide.innerText()).includes('Minutes late · 5'));
    assert(!(await guide.innerText()).includes('15 minutes late'));
    assert((await guide.locator('pre').innerText()).includes('Private calculations are excluded'));
    assert(await guide.getByRole('button',{name:'Download notes'}).isDisabled());
    await guide.getByLabel('Question or clues').fill('No he comido desde ayer');
    await guide.getByText('Comida para hoy',{exact:true}).waitFor();
    assert(!(await guide.innerText()).includes('program coordinator'));
    await guide.getByRole('button',{name:'Close',exact:true}).click();
    await guide.waitFor({state:'detached'});
    await bar.fill('Yellow breast cancer bus at El Buen in Austin');
    await bar.press('Enter');
    const desk=decisionPage.locator('dialog.edesk');
    await desk.getByRole('region',{name:'Connections to verify'}).getByText(/color conflicts/).waitFor();
    await desk.getByRole('button',{name:'Explore a partnership'}).click();
    await desk.getByText(/proposing a collaboration/).first().waitFor();
    assert.equal(checks,0);
    await desk.getByRole('button',{name:'Check recent updates'}).click();
    await desk.getByText(/Unavailable · FDA MedWatch/).waitFor();
    assert.equal(checks,1);
    await desk.getByLabel('Include in notes').check();
    assert(await desk.getByRole('button',{name:'Download notes'}).isDisabled());
    await desk.getByLabel(/I reviewed this text/).check();
    const researchDownload=decisionPage.waitForEvent('download');
    await desk.getByRole('button',{name:'Download notes'}).click();
    const notes=readFileSync(await (await researchDownload).path(),'utf8');
    assert(notes.includes('Synthetic rural research study')&&!notes.includes('Yellow breast cancer bus'));
    await desk.getByRole('button',{name:'Wrong match'}).click();
    assert.equal(await desk.getByText(/Big Pink Bus/).count(),0);
    assert(await desk.getByRole('button',{name:'Download notes'}).isDisabled());
    assert(await desk.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    await desk.getByRole('button',{name:'Close',exact:true}).click();
    await desk.waitFor({state:'detached'});
  }finally{await decisionPage.close();}
  assert.deepEqual(posts,[]);
  assert.deepEqual(errors,[]);
  receipts.push({profile:label,pass:true,scope:'Photo-led household journey, connected plan, role changes, consented resource search, synthetic tract fixtures, 18 measures, handoff and failure without automatic model call'});
 }finally{await context.close();await browser.close();}
}
writeFileSync(out+'/austin-browser-receipt.json',JSON.stringify(receipts,null,2)+'\n');
console.log('Austin candidate browser acceptance passed',receipts);
await import('./resident-access.mjs');
