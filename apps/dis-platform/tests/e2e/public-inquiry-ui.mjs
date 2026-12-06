/** Actual candidate browser UI / mocked provider boundary.
 * NO real model, credentials, credits or external requests are used.
 * The production HTTP boundary is witnessed separately after deployment.
 */
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
import {mkdirSync} from "node:fs";
import {join} from "node:path";
const base=(process.env.DIS_E2E_BASE_URL||"http://127.0.0.1:3000").replace(/\/$/,"");
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-candidate-browser";
mkdirSync(out,{recursive:true});
for(const [engine,label] of [[chromium,"desktop"],[webkit,"iphone"]]){
 const browser=await engine.launch({headless:true});
 const context=await browser.newContext(label==="iphone"?devices["iPhone 13"]:{viewport:{width:1280,height:800}});
 const page=await context.newPage(),captured=[],errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 try{
  await context.route("**/api/public-inquiry",async route=>{
   const data=JSON.parse(route.request().postData()||"{}");captured.push(data);
   if(!data.allowExternalResearch){return route.fulfill({status:403,contentType:"application/json",body:JSON.stringify({error:"Explicit consent for external scholarly research and AI is required"})});}
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
    question:data.prompt,
    primary:[{id:"deming",name:"W. Edwards Deming",perspective:"Quality systems",question:"What would measurement show?"}],
    red:[{id:"socrates",name:"Socrates",challenge:"Which assumptions could fail?"}],
    stages:["Establish mission","Review evidence","Test hypotheses"],
    state:"PUBLIC_AI_DRAFT_REVIEW_REQUIRED",
    sources:[{id:"S1",title:"Synthetic fixture literature",url:"https://example.org/dummy-source",year:2025,abstract:"Synthetic only; no retrieval occurred."},{id:"S2",title:"Uncited fixture",url:"https://example.org/uncited",year:2025,abstract:"Unused test record."}],
    citations:{citedIds:["S1"],unknownIds:[],checked:"IDENTIFIER_EXISTENCE_ONLY",claimSupport:"NOT_INDEPENDENTLY_VERIFIED"},
    modelProvenance:{models:["synthetic-fixture"],verifiedProviderCount:1,independentSystemsVerified:false},
    deliberation:{primaryA:"SYNTHETIC UI ONLY [S1]",primaryB:"Not executed",challenge:"Not independent",synthesis:"SYNTHETIC UI ONLY [S1]"},
    assurance:"Fixture only; no model execution."
   })});
  });
  const sharedQuestion="Which community programs improve access during heat waves?";
  const res=await page.goto(base+"/#community-research="+encodeURIComponent(sharedQuestion),{waitUntil:"domcontentloaded",timeout:40000});
  assert.equal(res?.status(),200);
  assert.equal(await page.locator("body").getAttribute("data-dis-identity"),"public-only");
  const section=page.locator("#council"),button=section.getByRole("button",{name:/Convene the council/});
  await button.waitFor({state:"visible"});
  const questionInput=section.getByRole("textbox",{name:/What are you trying to understand/});
  await page.waitForURL("**/#council");
  await page.waitForFunction((expected)=>document.getElementById("mission")?.value===expected,sharedQuestion,{timeout:10000});
  assert.equal(await questionInput.inputValue(),sharedQuestion,"the editable question crosses the civilian handoff");
  assert.equal(captured.length,0,"importing a question must not start research or inference");
  assert.equal(await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false);
  assert.equal(await button.isDisabled(),false,"a guest must be able to start the inquiry");
  const reviewTip=section.getByText(/Consider a second provider/);
  assert.equal(await reviewTip.count(),0);
  await section.getByLabel("Answer depth").selectOption("Research");
  await reviewTip.waitFor({state:"visible"});
  assert.equal(captured.length,0,"a review suggestion must not start a provider call");
  await section.getByRole("textbox",{name:/What are you trying to understand/}).fill("How can a fictional community improve program adoption?");
  await button.click();
  await section.getByRole("alert").filter({hasText:/Explicit consent/}).waitFor({state:"visible"});
  assert.equal(captured.length,1);assert.equal(captured[0].allowExternalResearch,false);
  await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).check();
  await button.click();
  await section.getByText("SYNTHETIC UI ONLY [S1]").first().waitFor({state:"visible"});
  assert.equal(captured.length,2);assert.equal(captured[1].allowExternalResearch,true);
  assert.equal(await section.getByRole("button",{name:"Save plan and checkpoints"}).count(),0,"private persistence must stay gated");
  const citations=section.getByRole("region",{name:"End citations"});
  assert.equal(await citations.getByRole("link").count(),1);
  assert.equal(await citations.getByRole("link").getAttribute("href"),"https://example.org/dummy-source");
  assert.deepEqual(errors,[],"real browser must have no page JavaScript errors");
  await section.screenshot({path:join(out,"public-ai-"+label+".png")});

  const rosettaQuestion="How can a manufacturing team reduce downtime without increasing worker burden?";
  await page.goto(base+"/rosetta",{waitUntil:"domcontentloaded",timeout:40000});
  await page.locator('[data-rosetta-hydrated="true"]').waitFor({state:"visible"});
  await page.getByRole("textbox",{name:"Your question",exact:true}).fill(rosettaQuestion);
  await page.getByRole("textbox",{name:"Your role or experience",exact:true}).fill("Synthetic role kept local");
  await page.getByRole("button",{name:"Research",exact:true}).click();
  const pendingTab=context.waitForEvent("page");
  await page.getByRole("link",{name:/Continue with Council/}).click();
  const next=await pendingTab;
  await next.waitForURL("**/#council");
  const nextCouncil=next.locator("#council");
  await next.waitForFunction(expected=>document.getElementById("mission")?.value===expected,rosettaQuestion);
  assert.equal(await nextCouncil.getByLabel("Answer depth").inputValue(),"Research");
  assert.equal(await nextCouncil.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false);
  assert.equal(captured.length,2,"Rosetta handoff must not start research or inference");
  assert.equal(await page.getByRole("textbox",{name:"Your role or experience",exact:true}).inputValue(),"Synthetic role kept local");
  assert.equal(await page.getByRole("textbox",{name:"Your question",exact:true}).inputValue(),rosettaQuestion);
  assert.ok(!next.url().includes("Synthetic"),"local role must not be transferred");
  await next.close();
  console.log("PASS "+label+": guest Council, Rosetta handoff, depth continuity, explicit consent, cited fixture rendering, private-save denial. NO REAL MODEL.");
 }finally{await context.close();await browser.close();}
}

