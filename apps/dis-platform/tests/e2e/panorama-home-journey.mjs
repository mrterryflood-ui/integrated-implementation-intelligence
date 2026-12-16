/** Built application, real desktop Chromium / iPhone WebKit, fictional inputs.
 * No model calls or human-comprehension claims. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-candidate-browser';
mkdirSync(out,{recursive:true});
const receipts=[];
for(const [engine,label,profile] of [[chromium,'chromium-desktop',{viewport:{width:1365,height:950}}],[webkit,'webkit-iphone',devices['iPhone 13']]]){
 const browser=await engine.launch({headless:true});
 const context=await browser.newContext(profile),page=await context.newPage(),errors=[],posts=[];
 context.on('page',p=>p.on('pageerror',error=>errors.push(error.message)));
 page.on('pageerror',error=>errors.push(error.message));
 context.on('request',request=>{if(request.method()==='POST'&&/\/api\/(public-inquiry|council|research)/.test(request.url()))posts.push(request.url())});
 page.setDefaultTimeout(12000);
 let stage='home entry',popup;
 try{
  assert.equal((await page.goto(base+'/#panorama-stories'))?.status(),200);
  await page.locator('[data-panorama-hydrated="true"]').waitFor();
  const home=page.getByTestId('panorama-story-explorer'),picker=home.getByTestId('panorama-perspective-picker');
  const title=home.getByRole('heading',{name:'Three lives. One connected future.',exact:true});
  await home.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));
  const entryGeometry=await title.evaluate(node=>({titleTop:node.getBoundingClientRect().top,headerBottom:document.querySelector('.dis-persistent-search')?.getBoundingClientRect().bottom||0,viewport:innerHeight}));
  assert.ok(entryGeometry.titleTop>=entryGeometry.headerBottom&&entryGeometry.titleTop<entryGeometry.viewport,'The household heading remains visible below the persistent question bar');
  assert.equal(await page.getByRole('button',{name:'Open the workbench',exact:true}).getAttribute('aria-expanded'),'false','following stories must not open the full workbench');
  const roles=await picker.locator('option').evaluateAll(items=>items.map(item=>({id:item.value,label:item.textContent})));
  assert.equal(roles.length,28);
  for(const story of ['marcus','danielle','bennetts']){
   stage='household selection: '+story;
   await home.getByTestId('story-'+story).click();
   for(const role of roles){stage='story perspective: '+story+'/'+role.id;await picker.selectOption(role.id);await home.getByTestId('panorama-role-detail').getByText('YOUR PERSPECTIVE · '+role.label,{exact:true}).waitFor();}
   stage='household image: '+story;
   const picture=home.getByTestId('story-'+story).locator('img');
   await picture.scrollIntoViewIfNeeded();
   await picture.evaluate(image=>image.decode());
   assert.equal(await picture.evaluate(image=>image.naturalWidth),1000,'approved local image must load');
  }
  stage='implementation purpose and contextual meanings';
  const purpose=page.getByTestId('implementation-purpose');
  await purpose.getByRole('heading',{name:'Change the conditions. Change what may happen next.',exact:true}).waitFor();
  const reasons=purpose.locator('[data-reason]');
  assert.equal(await reasons.count(),8);
  assert.deepEqual(await reasons.evaluateAll(items=>items.map(i=>i.getAttribute('data-reason'))),['institutional-fragmentation','wrong-pocket-economics','static-implementation','short-funding-horizons','measurement-fragmentation','unresolved-barriers','limited-individual-adaptation','weak-research-to-action-continuity']);
  for(let index=0;index<8;index++){
   const reason=reasons.nth(index);
   assert.equal(await reason.locator('h4').count(),1);
   assert.deepEqual(await reason.locator('dt').allTextContents(),['What can go wrong','What we are striving to change','How we would know']);
   assert.equal(await reason.locator('dd').count(),3);
  }
  await purpose.getByRole('heading',{name:'Changing the counterfactual',exact:true}).waitFor();
  await purpose.getByText(/This is an illustrative design hypothesis, not a forecast/).waitFor();
  assert.equal(await purpose.getByRole('link',{name:'Explore the connected and usual-practice stories',exact:true}).getAttribute('href'),'/showcase/connected-wraparound');
  const meaningLink=purpose.getByRole('link',{name:'Explore contextual meanings in Rosetta',exact:true});
  assert.equal(await meaningLink.getAttribute('href'),'/rosetta#context-meanings');
  const rosPage=await context.newPage();
  try{
   assert.equal((await rosPage.goto(base+'/rosetta#context-meanings'))?.status(),200);
   const meanings=rosPage.locator('#context-meanings');
   await meanings.getByRole('heading',{name:'The same word can mean different things.',exact:true}).waitFor();
   await meanings.getByText('Rosetta: meanings and boundaries',{exact:true}).click();
   await meanings.getByRole('heading',{name:'Completion, delivery and resolution',exact:true}).waitFor();
   await meanings.getByRole('heading',{name:'Value, avoided cost and return',exact:true}).waitFor();
   assert.ok((await rosPage.evaluate(()=>document.documentElement.scrollWidth))<=await rosPage.evaluate(()=>innerWidth)+1,'Rosetta glossary fits the viewport');
  }finally{await rosPage.close();}
  await purpose.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));
  await page.screenshot({path:out+'/implementation-purpose-'+label+'.png',fullPage:false});
  assert.ok((await page.evaluate(()=>document.documentElement.scrollWidth))<=await page.evaluate(()=>innerWidth)+1,'implementation purpose fits the viewport');
  stage='nationwide municipal navigation';
  const municipal=page.locator('#municipal-reference');
  await municipal.getByLabel('City',{exact:true}).fill('Columbus');
  await municipal.getByLabel('State',{exact:true}).fill('OH');
  await municipal.getByRole('button',{name:'Explore community',exact:true}).click();
  const municipalResult=municipal.getByTestId('municipal-reference-result');
  await municipalResult.getByRole('heading',{name:'Columbus, OH — Community-wide',exact:true}).waitFor();
  assert.equal(await municipalResult.getByText('Austin’s local framework: 18 levers',{exact:true}).count(),0);
  assert.equal(await municipalResult.getByRole('link',{name:/Find nearby services through 211/}).count(),1);
  await municipal.getByRole('button',{name:'Explore the Austin example',exact:true}).click();
  await municipal.getByLabel('Municipal perspective',{exact:true}).selectOption('Austin Public Health');
  await municipal.getByRole('button',{name:'Explore community',exact:true}).click();
  await municipalResult.getByRole('heading',{name:'Austin, TX — Austin Public Health',exact:true}).waitFor();
  assert.equal(await municipalResult.locator('#municipal-lemi').count(),1);
  const austinPacket=JSON.parse(decodeURIComponent((await municipalResult.getByRole('link',{name:'Continue in Panorama inquiry',exact:true}).getAttribute('href')).split('#panorama-inquiry=')[1]));
  assert.match(austinPacket.question,/Austin Public Health/);
  assert.match(austinPacket.question,/18-lever/);
  await municipalResult.screenshot({path:out+'/municipal-reference-'+label+'.png'});
  await municipal.getByLabel('City',{exact:true}).fill('Austin');
  await municipal.getByLabel('State',{exact:true}).fill('MN');
  await municipal.getByRole('button',{name:'Explore community',exact:true}).click();
  await municipalResult.getByRole('heading',{name:'Austin, MN — Community-wide',exact:true}).waitFor();
  assert.equal(await municipalResult.locator('#municipal-lemi').count(),0);
  assert.equal(await municipalResult.locator('a[href*="austintexas.gov"]').count(),0);
  stage='additional perspectives';
  await home.getByTestId('story-marcus').click();await picker.selectOption('dentist');
  await home.getByText('Bring another perspective into the same question',{exact:true}).click();
  await home.getByLabel('Add a perspective',{exact:true}).selectOption('chw');
  await home.getByLabel('Add a perspective',{exact:true}).selectOption('payer');
  assert.equal(await home.getByLabel('Add a perspective',{exact:true}).isDisabled(),true);
  stage='public context label associations';
  await home.getByText('Add your setting and purpose',{exact:true}).click();
  for(const name of ['Setting','Place to explore','Who should understand the result?','Purpose or unlisted role']){
   const association=await home.getByLabel(name,{exact:true}).evaluate(control=>({id:control.id,labels:Array.from(control.labels||[]).map(label=>({htmlFor:label.htmlFor,text:label.textContent}))}));
   assert.ok(association.id,'Each public context control has a stable id');
   assert.deepEqual(association.labels,[{htmlFor:association.id,text:name}],'A context control has one exact, explicitly associated visible label');
  }
  stage='public context and explanation depth';
  await home.getByLabel('Setting',{exact:true}).selectOption('Community clinic');
  await home.getByLabel('Place to explore',{exact:true}).fill('A comparison county');
  await home.getByLabel('Who should understand the result?',{exact:true}).fill('Family and service teams');
  await home.getByLabel('Purpose or unlisted role',{exact:true}).fill('Plan a feasible handoff');
  await home.getByRole('button',{name:'Prepare a question for this perspective',exact:true}).click();
  const preview=home.getByTestId('panorama-question-preview');
  await preview.getByLabel('Explanation depth',{exact:true}).selectOption('Deep');
  const handoff=preview.getByRole('link',{name:'Use this question — review in a new tab',exact:true});
  const href=await handoff.getAttribute('href'),packet=JSON.parse(decodeURIComponent(href.split('#panorama-inquiry=')[1]));
  assert.equal(packet.level,'Deep');
  for(const text of ['Fictional: Marcus','Causes, access and outcomes unknown','Primary perspective:','Community clinic','A comparison county','Family and service teams','Plan a feasible handoff','Additional perspective'])assert.ok(packet.question.includes(text));
  stage='preserve original Council question';
  await page.locator('.pw-cta a[href="#council"]').click();
  await page.locator('#mission').fill('Preserve this independent question and do not send it.');
  stage='new-tab public handoff';
  const popupPromise=page.waitForEvent('popup');await handoff.click();popup=await popupPromise;
  await popup.locator('#mission').waitFor({state:'visible'});
  await popup.waitForFunction(expected=>document.getElementById('mission')?.value===expected&&document.getElementById('depth')?.value==='Deep',packet.question);
  assert.equal(await popup.locator('#mission').inputValue(),packet.question);
  assert.equal(await popup.locator('#depth').inputValue(),'Deep');
  assert.equal(await popup.getByRole('checkbox',{name:'Allow DIS to send this question to external public source search and AI model providers. Provider retention policies apply. Do not include confidential, personal or protected records.',exact:true}).isChecked(),false);
  assert.equal(await page.locator('#mission').inputValue(),'Preserve this independent question and do not send it.');
  assert.equal(new URL(popup.url()).hash,'#council','question removed from the address after import');
  await popup.close();
  stage='home layout';
  await home.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));
  await page.screenshot({path:out+'/panorama-stories-'+label+'.png',fullPage:false});
  const width=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
  assert.ok(width.document<=width.viewport+1,'no horizontal page overflow');
  stage='preference persistence and context reset';
  const remember=page.getByLabel('Remember board and perspectives on this browser');
  assert.equal(await remember.isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('panorama:home:v1')),null);
  await remember.check();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('panorama:home:v1')).place),'');
  await page.reload();await page.locator('[data-panorama-hydrated="true"]').waitFor();
  assert.equal(await picker.inputValue(),'dentist');
  assert.equal(await home.getByTestId('story-marcus').getAttribute('aria-pressed'),'true');
  await home.getByText('Bring another perspective into the same question',{exact:true}).click();
  assert.equal(await home.getByLabel('Add a perspective',{exact:true}).isDisabled(),true,'additional perspectives survive reload');
  await home.getByText('Add your setting and purpose',{exact:true}).click();
  assert.equal(await home.getByLabel('Place to explore',{exact:true}).inputValue(),'','free context is not persisted');
  stage='malformed preference and fragment recovery';
  await page.evaluate(()=>localStorage.setItem('panorama:home:v1',JSON.stringify({role:'care',board:['ask','ask','invalid'],perspective:'not-a-role',storyId:'not-a-household',additionalPerspectives:['family','invalid','family']})));
  await page.goto(base+'/#panorama-inquiry=%');await page.reload();await page.locator('[data-panorama-hydrated="true"]').waitFor();
  assert.equal(await picker.inputValue(),'care','invalid preference falls back to a valid broad role');
  await page.getByText('The shared public question or level could not be read. Enter your question below.',{exact:true}).waitFor();
  await remember.uncheck();
  assert.equal(await page.evaluate(()=>localStorage.getItem('panorama:home:v1')),null);
  stage='no-dispatch and page-error checks';
  assert.deepEqual(posts,[],'discovery, reload and question preparation never dispatch research or inference');
  assert.deepEqual(errors,[]);
  receipts.push({engine:label,state:'PASS',storyPerspectiveCases:84,implementationPurpose:'PASSED',contextualMeanings:'PASSED',imagery:'LOADED',multiplePerspectives:'PASSED',publicContextAndDepthHandoff:'PASSED',priorWorkPreserved:true,consentReset:true,preferenceRecovery:'PASSED',noDispatch:true,overflow:false,evidenceClass:'SYNTHETIC_BROWSER_NOT_HUMAN_OR_MODEL_ACCEPTANCE'});
 }catch(error){
  const screenshot='panorama-stories-failed-'+label+'.png';let screenshotSaved=false;
  try{await (popup&&!popup.isClosed()?popup:page).screenshot({path:out+'/'+screenshot,fullPage:false,timeout:4000});screenshotSaved=true;}catch{}
  receipts.push({engine:label,state:'FAIL',stage,error:String(error instanceof Error?error.stack||error.message:error).slice(0,4000),screenshot:screenshotSaved?screenshot:null,observedRequestCount:posts.length,pageErrors:errors.slice(0,10).map(message=>message.slice(0,500)),evidenceClass:'SYNTHETIC_BROWSER_NOT_HUMAN_OR_MODEL_ACCEPTANCE'});
  throw error;
 }finally{writeFileSync(out+'/panorama-home-journey.json',JSON.stringify(receipts,null,2));await browser.close();}
}
console.log(JSON.stringify(receipts));

