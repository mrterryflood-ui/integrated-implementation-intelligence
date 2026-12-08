/** Actual candidate browser UI / mocked provider boundary.
 * NO real model, credentials, credits or external requests are used.
 * The production HTTP boundary is witnessed separately after deployment.
 */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {chromium,webkit,devices}=createRequire(import.meta.url)("playwright");
import {mkdirSync,writeFileSync} from "node:fs";
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from "./browser-fault-observer.mjs";
import {verifyCandidateRscFaultObservation} from "./candidate-rsc-fault-contract.mjs";
import {join} from "node:path";
const base=(process.env.DIS_E2E_BASE_URL||"http://127.0.0.1:3000").replace(/\/$/,"");
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-candidate-browser";
mkdirSync(out,{recursive:true});
const mobileChromium=process.env.DIS_E2E_MOBILE_ENGINE==="chromium";
for(const [engine,label] of [[chromium,"desktop"],[mobileChromium?chromium:webkit,mobileChromium?"mobile-chromium":"iphone"]]){
 const controls=await verifyCandidateRscFaultObservation(engine);
 writeFileSync(join(out,"candidate-rsc-observer-controls-"+label+".json"),JSON.stringify(controls,null,2)+"\n");
 assert.equal(controls.failure,null,"candidate browser observation controls must pass");
 const browser=await engine.launch({headless:true});
 const context=await browser.newContext(label==="iphone"?devices["iPhone 13"]:label==="mobile-chromium"?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:800}});
 const page=await context.newPage(),captured=[];
 const faults=await installBrowserFaultObserver(context,page,{engine:engine.name(),candidateRscOrigin:new URL(base).origin});
 let fixtureFailure,finalReport;
 try{
  const metadataResponse=await context.request.get(base+"/api/council");
  assert.equal(metadataResponse.status(),200);
  assert.equal(metadataResponse.headers()["cache-control"],"no-store");
  const registry=await metadataResponse.json();
  assert.deepEqual(registry.publicInquiry,{defaultProvider:null,reviewProviders:[],peerReviewConfigured:false,availability:"NOT_CHECKED"},"the credential-free candidate must report its real public configuration");
  assert.equal(registry.runtime.model,null,"raw model configuration is not public metadata");
  assert.equal(registry.runtime.availability,"NOT_CHECKED");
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
  const res=await faults.navigate(base+"/#community-research="+encodeURIComponent(sharedQuestion),{waitUntil:"domcontentloaded",timeout:40000});
  assert.equal(res?.status(),200);
  assert.equal(await page.locator("body").getAttribute("data-dis-identity"),"public-only");
  const section=page.locator("#council"),button=section.getByRole("button",{name:/Explore this question/});
  await button.waitFor({state:"visible"});
  const publicStatus=section.getByRole("status",{name:"Public inquiry configuration"});
  assert.match(await publicStatus.innerText(),/No AI provider is configured for this public inquiry\./);
  assert.match(await publicStatus.innerText(),/You can still search public scholarly sources with your consent\./);
  assert.doesNotMatch(await publicStatus.innerText(),/Neon is the default/);
  assert.equal(await section.getByLabel("Research provider",{exact:true}).count(),0);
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
  assert.equal(await questionInput.getAttribute("maxlength"),"10000");
  assert.match(await section.getByLabel("Public inquiry capacity").innerText(),/12 retrieved abstracts/);
  assert.equal(captured.length,0,"a review suggestion must not start a provider call");
  const longQuestion="How can a fictional community improve program adoption? "+"Public context should remain intact across the request. ".repeat(80);
  await questionInput.fill(longQuestion);
  await section.getByLabel("Answer depth").selectOption("Quick");
  assert.equal(await button.isDisabled(),true,"changing to a smaller depth must reject, never trim, the longer question");
  assert.equal(await questionInput.inputValue(),longQuestion);
  await section.getByLabel("Answer depth").selectOption("Research");
  await button.click();
  await section.getByRole("alert").filter({hasText:/Explicit consent/}).waitFor({state:"visible"});
  assert.equal(captured.length,1);assert.equal(captured[0].allowExternalResearch,false);
  await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).check();
  await button.click();
  await section.getByText("SYNTHETIC UI ONLY [S1]").first().waitFor({state:"visible"});
  assert.equal(captured.length,2);assert.equal(captured[1].allowExternalResearch,true);
  assert.equal(captured[1].prompt,longQuestion);assert.equal(captured[1].depth,"Research");
  assert.match(captured[1].requestId,/^[a-f0-9-]{36}$/);
  assert.equal(await section.getByRole("button",{name:"Save plan and checkpoints"}).count(),0,"private persistence must stay gated");
  const citations=section.getByRole("region",{name:"End citations"});
  assert.equal(await citations.getByRole("link").count(),1);
  assert.equal(await citations.getByRole("link").getAttribute("href"),"https://example.org/dummy-source");
  assert.deepEqual(faults.report().fatalErrors,[],"real browser must have zero fatal document or unrecognized page JavaScript faults");
  await section.screenshot({path:join(out,"public-ai-"+label+".png")});

  const rosettaQuestion="How can a manufacturing team reduce downtime without increasing worker burden?";
  await faults.navigate(base+"/rosetta",{waitUntil:"domcontentloaded",timeout:40000});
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

  // Both public entries consume the actual metadata without model activation.
  await faults.navigate(base+"/council",{waitUntil:"domcontentloaded",timeout:40000});
  await publicStatus.waitFor({state:"visible"});
  assert.match(await publicStatus.innerText(),/No AI provider is configured for this public inquiry\./);
  assert.equal(await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false);
  assert.equal(captured.length,2,"opening the standalone Council must not start inference");
  await section.screenshot({path:join(out,"public-configuration-"+label+".png")});

  // Synthetic metadata exercises configured and alternative routes. No real
  // credential, catalog, receiving-platform request or model is involved.
  let publicInquiry={defaultProvider:"OpenRouter",reviewProviders:["OpenAI","Gemini"],peerReviewConfigured:true,availability:"NOT_CHECKED"};
  await context.route("**/api/council",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({...registry,publicInquiry})}));
  await faults.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"OpenRouter is configured as the default AI route."}).waitFor({state:"visible"});
  assert.match(await publicStatus.innerText(),/Provider availability and zero pricing have not been checked\./);
  assert.match(await publicStatus.innerText(),/shared server limits/);
  assert.equal(await section.getByLabel("Research provider",{exact:true}).inputValue(),"");
  assert.equal(await section.getByLabel("Research provider",{exact:true}).locator("option:checked").innerText(),"OpenRouter (configured default)");
  assert.equal(await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false);
  assert.equal(captured.length,2,"a configured provider is not invoked by discovery");

  publicInquiry={...publicInquiry,defaultProvider:null};
  await faults.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"No default AI provider is configured."}).waitFor({state:"visible"});
  const providerSelect=section.getByLabel("Research provider",{exact:true});
  assert.equal(await providerSelect.inputValue(),"","no alternative may be selected silently");
  assert.equal(await providerSelect.locator("option:checked").innerText(),"Default route (no AI configured)");
  assert.equal(await section.getByLabel("Backup research provider",{exact:true}).count(),0);
  await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).check();
  await providerSelect.selectOption("Gemini");
  assert.equal(await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false,"changing the recipient requires renewed external-transfer consent");
  const peerConsent=section.getByRole("checkbox",{name:/Allow DIS to send this public question and retrieved abstracts through RPLICE/});
  assert.equal(await peerConsent.isChecked(),false);assert.equal(await button.isDisabled(),true);
  await section.getByLabel("Backup research provider",{exact:true}).selectOption("OpenAI");
  await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).check();
  await peerConsent.check();
  assert.equal(captured.length,2,"choosing providers and consent must not submit automatically");
  await button.click();
  await section.getByText("SYNTHETIC UI ONLY [S1]").first().waitFor({state:"visible"});
  assert.equal(captured.length,3);assert.equal(captured[2].reviewProvider,"Gemini");
  assert.equal(captured[2].fallbackProvider,"OpenAI");assert.equal(captured[2].backupProvider,undefined);
  assert.equal(captured[2].allowExternalResearch,true);assert.equal(captured[2].allowRpliceReview,true);

  publicInquiry={...publicInquiry,defaultProvider:"OpenRouter",availability:"AVAILABLE"};
  await faults.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"Provider configuration has not been confirmed."}).waitFor({state:"visible"});
  assert.equal(await section.getByLabel("Research provider",{exact:true}).count(),0,"malformed metadata cannot advertise provider choices");
  assert.equal(await section.getByRole("checkbox",{name:/Allow DIS to send this question/}).isChecked(),false);
  assert.equal(captured.length,3);

  // A delayed registry failure cannot retain consent entered against an older
  // server-rendered configuration while the public refresh was pending.
  await context.unroute("**/api/council");
  let releaseRefresh;
  const delayedRefresh=new Promise(resolve=>{releaseRefresh=resolve});
  await context.route("**/api/council",async route=>{await delayedRefresh;return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Synthetic registry unavailable"})})});
  const pendingRefresh=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/council");
  await faults.reload({waitUntil:"domcontentloaded"});await pendingRefresh;
  const externalConsent=section.getByRole("checkbox",{name:/Allow DIS to send this question/});
  await externalConsent.check();assert.equal(await externalConsent.isChecked(),true);
  releaseRefresh();
  await publicStatus.filter({hasText:"Provider configuration has not been confirmed."}).waitFor({state:"visible"});
  assert.equal(await externalConsent.isChecked(),false,"unconfirmed configuration cannot retain public transfer consent");
  await section.getByRole("alert").filter({hasText:"Council registry unavailable"}).waitFor({state:"visible"});
  assert.equal(await button.isDisabled(),false,"public discovery remains usable after a registry failure");
  assert.equal(captured.length,3);
  assert.deepEqual(faults.report().fatalErrors,[],"configuration transitions must have zero fatal document or unrecognized page JavaScript faults");
 }catch(error){fixtureFailure={name:error.name,message:error.message,stack:error.stack};throw error;}
 finally{
  finalReport=await finalizeBrowserFaultObservation(context,faults);
  writeFileSync(join(out,"public-inquiry-browser-faults-"+label+".json"),JSON.stringify({
   ...finalReport,label,sourceRevision:process.env.GITHUB_SHA||process.env.DIS_SOURCE_REVISION||null,fixtureFailure:fixtureFailure||null,
   scope:"Credential-free candidate UI; raw native diagnostics retained, not production or human effectiveness acceptance"
  },null,2)+"\n");
  await browser.close();
  if(!fixtureFailure)assert.deepEqual(finalReport.fatalErrors,[],"the final closed-context record must have zero fatal JavaScript faults");
 }
 console.log("PASS "+label+": guest Council, Rosetta handoff, depth continuity, real source-only configuration on both entries, synthetic configuration transitions, explicit provider/backup consent, cited fixture rendering, private-save denial. Zero fatal JavaScript faults; "+finalReport.pageErrors.length+" raw page diagnostics retained ("+finalReport.diagnosticCount+" classified native replacement diagnostics). NO REAL MODEL.");
}

