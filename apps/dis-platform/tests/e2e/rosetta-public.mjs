/**
 * Real Chromium and iPhone WebKit verification of the domain-agnostic public
 * workbench. No real stakeholders, clinical data, sources, or AI are used.
 */
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
import {readFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
const base=(process.env.DIS_E2E_BASE_URL||"http://127.0.0.1:3000").replace(/\/$/,"");
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-candidate-browser";
mkdirSync(out,{recursive:true});
async function journey(browserType,name){
 const browser=await browserType.launch({headless:true});
 const context=await browser.newContext({...(name==="iphone-webkit"?devices["iPhone 13"]:{viewport:{width:1350,height:920}}),acceptDownloads:true});
 const page=await context.newPage();const posts=[],errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("request",request=>{if(request.method()==="POST"&&/\/api\//.test(request.url()))posts.push(request.url())});
 try{
  const response=await page.goto(base+"/rosetta",{waitUntil:"domcontentloaded",timeout:40000});
  assert.equal(response?.status(),200);
  await page.waitForFunction(()=>document.querySelector("[data-rosetta-hydrated]")?.getAttribute("data-rosetta-hydrated")==="true",undefined,{timeout:30000});
  await page.getByRole("textbox",{name:"Your role or experience"}).fill("Municipal engineer and community learner");
  await page.getByRole("textbox",{name:"Intended audience"}).fill("A neighbor, a technical council, and a first-time visitor");
  await page.getByRole("textbox",{name:"Discipline or setting"}).fill("Cross-sector custom question, not a template");
  await page.getByRole("textbox",{name:"Desired outcome"}).fill("Understand the handoff failure without inventing a diagnosis");
  await page.getByRole("textbox",{name:"Your question"}).fill("Why do several observations disagree about our own pilot?");
  await page.getByRole("textbox",{name:"Instrument 1 name"}).fill("Operations ledger");
  await page.getByRole("textbox",{name:"Instrument 1 reading"}).fill("System events completed 9 out of 20");
  await page.getByRole("textbox",{name:"Instrument 1 source"}).fill("Synthetic ledger L01");
  await page.getByRole("textbox",{name:"Instrument 2 name"}).fill("Community interviews");
  await page.getByRole("textbox",{name:"Instrument 2 reading"}).fill("Three fictional participants describe a delayed handoff");
  await page.getByRole("textbox",{name:"Instrument 2 source"}).fill("Synthetic interviews S02");
  await page.getByRole("button",{name:"Research",exact:true}).click();
  await page.getByText("The observations below were entered by the operator.",{exact:false}).waitFor();
  assert.equal(await page.getByText("A neighbor, a technical council, and a first-time visitor",{exact:false}).count()>0,true);
  assert.ok((await page.locator(".rosetta-visual").innerText()).includes("Operations ledger"));
  await page.getByRole("button",{name:"Explore deeper methods and decisions"}).click();
  await page.getByRole("textbox",{name:"Condition present"}).fill("Resource collision during the deadline");
  await page.getByRole("textbox",{name:"Condition absent"}).fill("Resources are deliberately separated");
  await page.getByRole("button",{name:"Without / altered factor"}).click();
  await page.getByText("Hypothetical factor:",{exact:false}).waitFor();
  assert.match(await page.locator(".rosetta-script").innerText(),/Resources are deliberately separated/);
  await page.getByRole("button",{name:"Peel a layer"}).click();
  await page.getByRole("textbox",{name:"Layer 1 name"}).fill("Unobserved and observed pilots");
  await page.getByRole("textbox",{name:"Layer 1 observed"}).fill("3");
  await page.getByRole("textbox",{name:"Layer 1 eligible"}).fill("12");
  await page.getByText("25% based on user-entered counts",{exact:false}).waitFor();
  await page.getByRole("textbox",{name:"Candidate mechanism"}).fill("Loss of redundancy");
  await page.getByRole("textbox",{name:"Transfer limitations"}).fill("Field-specific rules and measurements differ");
  await page.getByRole("textbox",{name:"Deliverer statement"}).fill("The fictional pilot is on schedule");
  await page.getByText("No recipient statement entered.",{exact:false}).waitFor();
  await page.getByRole("textbox",{name:"Candidate route"}).fill("Ask which denominator and time period are authoritative");
  assert.match(await page.locator("#navigation").innerText(),/FRASI remains unresolved/);
  assert.deepEqual(posts,[],"public worksheet must not call private or AI endpoints");
  const dl=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export full review with caveats"}).click();
  const file=await dl; const text=readFileSync(await file.path(),"utf8");
  assert.match(text,/Municipal engineer and community learner/);
  assert.match(text,/Unobserved and observed pilots/);
  assert.match(text,/observed=3; eligible=12; 25%/);
  assert.match(text,/No route is authorized or scientifically validated/);
  assert.match(text,/not automatically an econometric difference-in-differences estimate/);
  assert.ok(!text.includes("ROOT CAUSE VERIFIED"));
  await page.getByText('Keep the full inquiry together in a private plan',{exact:true}).click();
  const inquiryDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download full inquiry for planning',exact:true}).click();
  const inquiryFile=await inquiryDownload,exported=JSON.parse(readFileSync(await inquiryFile.path(),'utf8'));
  assert.equal(exported.schema,'panorama-inquiry-transfer/v1');
  const retained=JSON.parse(exported.records[0].payloadJson);
  assert.equal(retained.inquiry.speaker,'Municipal engineer and community learner');
  assert.equal(retained.inquiry.audience,'A neighbor, a technical council, and a first-time visitor');
  assert.equal(retained.inquiry.strata[0].observed,'3');assert.equal(retained.inquiry.strata[0].eligible,'12');
  assert.equal(retained.inquiry.observations[1].source,'Synthetic interviews S02');
  assert.equal(retained.view.selectedFactor,'without');assert.equal(retained.providerConsent,false);
  assert.deepEqual(posts,[],'Local inquiry export must not import, share or call a provider.');
  await page.getByRole('status').filter({hasText:'Nothing was sent, shared or approved.'}).waitFor();
  assert.deepEqual(errors,[]);
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  assert.ok(width.scroll<=width.viewport+2,"workbench must not overflow the device viewport: "+JSON.stringify(width));
  await page.screenshot({path:join(out,"rosetta-"+name+".png"),fullPage:false});
  console.log("PASS "+name+": free role/audience, deep method, evidence, condition toggle, nested denominator, FRASI guard, full text and inquiry exports, no API posts");
 }finally{await context.close();await browser.close()}
}
for(const [engine,name] of [[chromium,"desktop-chromium"],[webkit,"iphone-webkit"]])await journey(engine,name);
