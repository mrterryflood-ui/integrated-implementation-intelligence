/** Built candidate browser acceptance using synthetic community records, not live source evidence. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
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
  await page.route('**/api/community/austin',route=>route.fulfill({status:fail?503:200,json:fail?{status:'SOURCE_UNAVAILABLE'}:{status:'SOURCE_RETURNED',retrievedAt:'2026-12-14T12:00:00Z',tracts:rows}}));
  assert.equal((await page.goto(base+'/austin'))?.status(),200);
  assert.match(await page.title(),/Austin/i);
  await page.getByRole('heading',{name:/See Austin through the eyes/}).waitFor();
  await page.getByRole('button',{name:/Community advocate or CHW/}).click();
  await page.getByRole('checkbox',{name:'Housing stability'}).check();
  const resourcePlan=page.getByRole('region',{name:'Your resource and follow-through plan'});
  await resourcePlan.getByRole('link',{name:/Austin Housing eviction prevention/}).waitFor();
  const searchRequests=[];
  await page.route('**/api/community/austin/resources',async route=>{
    searchRequests.push(route.request().postDataJSON());
    await route.fulfill({status:200,json:{state:'SOURCE_LEADS',leads:[{title:'Synthetic city resource',url:'https://www.austintexas.gov/housing/rental-assistance',snippet:'Synthetic source lead only'}],retrievedAt:'2026-12-14T12:00:00Z',limitations:[]}});
  });
  await resourcePlan.getByLabel('Choose one generic search topic').selectOption('Housing stability');
  const searchButton=resourcePlan.getByRole('button',{name:'Search public resources'});
  assert.equal(await searchButton.isDisabled(),true);
  await resourcePlan.getByRole('checkbox',{name:/I choose to search public sources/}).check();
  await searchButton.click();
  await resourcePlan.getByRole('link',{name:'Synthetic city resource'}).waitFor();
  assert.deepEqual(searchRequests,[{priority:'Housing stability',externalConsent:true}]);
  await resourcePlan.getByRole('checkbox',{name:/I choose to search public sources/}).uncheck();
  assert.equal(await resourcePlan.getByRole('link',{name:'Synthetic city resource'}).count(),0);
  await resourcePlan.getByLabel('My follow-through for Housing stability').selectOption('barrier');
  assert.equal(await resourcePlan.getByLabel('My follow-through for Housing stability').inputValue(),'barrier');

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
  await page.getByRole('button',{name:/Clinician or care team/}).click();
  await page.getByRole('link',{name:'Explore health coverage',exact:true}).waitFor();
  const href=await page.getByRole('link',{name:'Continue to Panorama research inquiry',exact:true}).getAttribute('href');
  const packet=JSON.parse(decodeURIComponent(href.split('#panorama-inquiry=')[1]));
  assert.match(packet.question,/Clinician or care team/);
  assert.match(packet.question,/Housing stability/);
  assert.match(packet.question,/48453000102/);
  await page.screenshot({path:out+'/austin-'+label+'.png',fullPage:true});
  fail=true;
  await page.getByRole('button',{name:'Load official community data'}).click();
  await page.getByRole('status').filter({hasText:'Official data unavailable'}).waitFor();
  assert.equal(await page.getByRole('table').count(),0);
  assert.deepEqual(posts,[]);
  assert.deepEqual(errors,[]);
  receipts.push({profile:label,pass:true,scope:'Synthetic tract fixtures, 18 raw measures, role and priority handoff, comparison reset and failure without automatic model call'});
 }finally{await context.close();await browser.close();}
}
writeFileSync(out+'/austin-browser-receipt.json',JSON.stringify(receipts,null,2)+'\n');
console.log('Austin candidate browser acceptance passed',receipts);
