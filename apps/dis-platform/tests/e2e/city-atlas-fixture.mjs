/** Synthetic map transport/browser contract; never live city source verification. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=(process.env.DIS_E2E_BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf2sAAAAASUVORK5CYII=','base64');
const ring=[[-97.742,30.273],[-97.738,30.273],[-97.738,30.276],[-97.742,30.276],[-97.742,30.273]];
const other=ring.map(([lon,lat])=>[lon+.008,lat]);
const rows=[{geoid:'48453000101',name:'Synthetic A',composite:50,population:4000,measures:{med_hh_income:40000,pers_pov:5}},{geoid:'48453000102',name:'Synthetic B',composite:70,population:5000,measures:{med_hh_income:60000,pers_pov:2}}];
const browser=await chromium.launch({headless:true});
try { for(const width of [1366,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/city/austin/tracts',route=>route.fulfill({json:{tracts:rows.map((r,i)=>({geoid:r.geoid,paths:[i?other:ring]}))}}));
 await page.route('**/api/community/austin',route=>route.fulfill({json:{status:'SOURCE_RETURNED',tracts:rows,release:'synthetic'}}));
 await page.route('**/api/city/austin?*',route=>route.fulfill({json:{status:'SOURCE_UNAVAILABLE'}}));
 await page.route('https://basemap.nationalmap.gov/**/tile/**',route=>width===390?route.abort():route.fulfill({contentType:'image/png',body:png}));
 await page.route('**/api/city/basemap?*',route=>route.fulfill({contentType:'image/png',body:png}));
 let parcelFound=true;await page.route('**/api/realty/parcel?*',route=>route.fulfill({json:parcelFound?{status:'PUBLIC_GEOMETRY_FOUND',geojson:{type:'Feature',geometry:{type:'Polygon',coordinates:[ring]},properties:{}}}:{status:'UNAVAILABLE',note:'Synthetic county unavailable'}}));
 assert.equal((await page.goto(base+'/city')).status(),200);
 await page.locator('#city-tract-choice option').nth(2).waitFor({state:'attached'});
 await page.waitForFunction(()=>[...document.querySelectorAll('.leaflet-tile-loaded')].some(img=>img.naturalWidth>0));
 await page.locator('#city-tract-choice').selectOption(rows[0].geoid);await page.locator('#city-tract-peer').selectOption(rows[1].geoid);
 await page.getByText('Difference · B minus A').waitFor();assert.match(await page.locator('.comparison-readout').innerText(),/20/);
 await page.getByRole('button',{name:'Streets',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.leaflet-tile-loaded')].some(img=>img.naturalWidth>0&&(img.src.includes('USGSTopo')||img.src.includes('mode=streets'))));
 await page.getByRole('button',{name:'Inspect public parcel',exact:true}).click();
 await page.getByRole('button',{name:'Inspect public Capitol parcel'}).click();
 await page.getByText(/Public parcel outlined in orange. Travis County reports reference geometry/).waitFor({timeout:15000});
 assert.ok(await page.locator('.leaflet-overlay-pane path[stroke="#ff9548"]').count(),'visible parcel geometry');
 parcelFound=false;await page.getByRole('button',{name:'Inspect public Capitol parcel'}).click();await page.getByText('Synthetic county unavailable').waitFor();
 assert.equal(await page.locator('.leaflet-overlay-pane path[stroke="#ff9548"]').count(),0,'old outline removed on failure');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);console.log('PASS synthetic City Atlas, parcel and failure, width',width);await page.close();
 }}finally{await browser.close();}
