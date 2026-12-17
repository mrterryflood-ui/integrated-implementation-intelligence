/** Public-sources-only browser verification against an explicitly selected origin. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/dis-city-intelligence';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.DIS_CHROME_PATH?{executablePath:process.env.DIS_CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{}),...(process.env.DIS_E2E_BROWSER_PROXY?{proxy:{server:process.env.DIS_E2E_BROWSER_PROXY,bypass:'localhost,127.0.0.1'}}:{})});
const receipts=[];
try{
  for(const width of [1366,390]){
    const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:!!process.env.DIS_E2E_BROWSER_PROXY,serviceWorkers:'block'}),page=await context.newPage();
    const mark={width,errors:[]};receipts.push(mark);page.on('pageerror',e=>mark.errors.push(e.message));
    if(width===390)await page.route('https://basemap.nationalmap.gov/**/tile/**',route=>route.abort('failed'));
    const response=await page.goto(base+'/city',{waitUntil:'domcontentloaded',timeout:90000});assert.equal(response.status(),200);
    await page.locator('#city-tract-choice option').nth(3).waitFor({state:'attached',timeout:75000});
    const image=kind=>page.waitForFunction(name=>[...document.querySelectorAll('.leaflet-tile-loaded')].some(img=>img.naturalWidth>0&&(img.src.includes('/'+name+'/')||img.src.includes('mode='+(name==='USGSImageryOnly'?'aerial':'streets')))),kind,{timeout:45000});
    await image('USGSImageryOnly');mark.aerial=await page.locator('.leaflet-tile-loaded').first().evaluate(img=>({src:img.currentSrc,width:img.naturalWidth}));
    await page.locator('.atlas-viewport').scrollIntoViewIfNeeded();
    const point=await page.locator('.atlas-viewport').evaluate(m=>{const box=m.getBoundingClientRect();const paths=[...m.querySelectorAll('.leaflet-overlay-pane path')];for(const p of paths){const b=p.getBoundingClientRect();const x=b.left+b.width/2,y=b.top+b.height/2,mtx=p.getScreenCTM();if(b.width<6||b.height<6||!mtx||x<box.x+40||x>box.right-20||y<box.y+45||y>box.bottom-30)continue;if(p.isPointInFill(new DOMPoint(x,y).matrixTransform(mtx.inverse())))return {x,y};}return null;});assert.ok(point,'Visible official tract polygon');
    await page.mouse.click(point.x,point.y);await page.waitForFunction(()=>document.getElementById('city-tract-choice')?.value);mark.mapClick=await page.locator('#city-tract-choice').inputValue();
    const ordered=await page.locator('#city-tract-choice option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean));const comparison=ordered.find(id=>id!==mark.mapClick);await page.locator('#city-tract-peer').selectOption(comparison);await page.locator('#city-tract-metric').selectOption('med_hh_income');
    mark.primary=await page.locator('.tract-inspector .comparison-readout').innerText();assert.match(mark.primary,/Difference · B minus A/);await page.getByText(/boundary midpoint lies/).waitFor();
    mark.external3d=await page.getByRole('link',{name:/3D buildings in ArcGIS/}).getAttribute('href');mark.streetView=await page.getByRole('link',{name:/street-level imagery/}).getAttribute('href');assert.ok(mark.external3d.includes('webscene=')&&mark.streetView.includes('map_action=pano'));
    await page.getByLabel(/Housing projects ·/).check();await page.getByText(/of \d+ completed multifamily rental projects mapped/).waitFor({timeout:45000});
    await page.getByLabel(/311 street reports/).check();await page.getByText(/street-light and pothole requests shown/).waitFor({timeout:45000});
    mark.housing=await page.locator('.layer-note').filter({hasText:'housing inventory'}).innerText();mark.street=await page.locator('.layer-note').filter({hasText:'311 source'}).innerText();
    await page.locator('#map-title').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/city-intelligence-${width}.png`});
    await page.getByRole('button',{name:'Streets',exact:true}).click();await image('USGSTopo');mark.streets=true;
    await page.getByRole('button',{name:'Inspect public parcel',exact:true}).click();const parcelResponse=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/realty/parcel');await page.getByRole('button',{name:'Inspect public Capitol parcel'}).click();const parcelData=await (await parcelResponse).json();mark.parcelSource=parcelData.status;await page.waitForFunction(()=>{const t=document.querySelector('.parcel-inspection [role=status]')?.textContent;return t&&!t.startsWith('Reading');},{},{timeout:25000});mark.parcel=await page.locator('.parcel-inspection [role=status]').innerText();assert.match(mark.parcel,/Public parcel outlined/,`County status ${parcelData.status}. ${mark.parcel}`);
    await page.getByRole('button',{name:'Researcher',exact:true}).click();await page.getByText('Researcher perspective',{exact:true}).waitFor();mark.association=await page.locator('.tract-association strong').innerText();assert.match(mark.association,/Pearson r/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal page overflow');
    await page.getByLabel('City intelligence community').selectOption('sa');await page.getByRole('heading',{name:'Explore San Antonio'}).waitFor();assert.equal(await page.locator('#city-requests').count(),0);assert.equal(await page.locator('#city-tract-choice').count(),0);await image('USGSImageryOnly');mark.sanAntonio=true;
    await page.getByLabel('City intelligence community').selectOption('austin');await page.locator('#city-tract-choice option').nth(3).waitFor({state:'attached'});await page.getByRole('link',{name:'Add city data and this place to my dashboard'}).click();await page.waitForURL('**/dashboard');mark.dashboard=true;
    assert.deepEqual(mark.errors,[]);await context.close();
  }
}finally{await browser.close();writeFileSync(out+'/city-intelligence.json',JSON.stringify(receipts,null,2));}
