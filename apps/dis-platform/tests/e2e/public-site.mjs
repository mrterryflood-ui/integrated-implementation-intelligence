/**
 * Independent real-browser, real-HTTP public DIS acceptance test.
 * This is NOT a test of authenticated private features, scientific validity
 * or real-person stakeholder evidence. It deliberately tests the user journey
 * that a real iPhone visitor reported as broken.
 *
 * Run from apps/dis-platform after installing Playwright browsers:
 *   DIS_E2E_BASE_URL=https://dynamicintel.io DIS_E2E_EXPECT_IDENTITY_MODE=live-production node tests/e2e/public-site.mjs
 * The isolated candidate defaults to public-only. An explicit expectation,
 * not the page's own claim, selects the acceptance contract.
 */
import assert from "node:assert/strict";
import {chromium, webkit, devices} from "playwright";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from "./browser-fault-observer.mjs";
import {verifyBrowserFaultObservation} from "./browser-fault-contract.mjs";

const base=(process.env.DIS_E2E_BASE_URL||"https://dynamicintel.io").replace(/\/$/,"");
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-public-browser";
const expectedIdentity=process.env.DIS_E2E_EXPECT_IDENTITY_MODE??"public-only";
assert.ok(["public-only","live-production"].includes(expectedIdentity),"explicit supported identity expectation required");
const publicOnly=expectedIdentity==="public-only";
const sites=[
 ["funding-contracts","Funding & contracts"],
 ["research-healthcare","Research & healthcare"],
 ["clinical-health-systems","Healthcare & clinical systems"],
 ["social-health","Social health & whole-person care"],
 ["research-universities","Universities, research & implementation"],
 ["software-technology","Software & technology"],
 ["enterprise-leadership","Enterprise & leadership"],
 ["policy-community","Policy & community"],
 ["everyday-learning","Learning & everyday decisions"]
];
mkdirSync(out,{recursive:true});

async function clickAndObserve(page,locator,description){
 await locator.scrollIntoViewIfNeeded();
 assert.equal(await locator.isVisible(),true,description+" must be visible");
 await locator.click({timeout:12000});
}

async function journey(browserType,label){
 const browser=await browserType.launch({headless:true});
 const profile=label==="webkit-iphone"?devices["iPhone 13"]: {viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};
 const context=await browser.newContext({...profile,acceptDownloads:true});
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 const faults=await installBrowserFaultObserver(context,page,{engine:browserType.name()});
 const outgoing=[];
 const devIdentityRequests=[];
 page.on("request",request=>{
  if(request.method()==="POST"&&/\/api\/(council|consultation\/research|consultation\/parallax)/.test(request.url()))outgoing.push(request.url());
  if(/https?:\/\/[^/]*\.clerk\.accounts\.dev\//.test(request.url()))devIdentityRequests.push(request.url());
 });
 let journeyFailure;
 try {
  for(const [id,name] of sites){
   const url=base+"/?focus="+id+"#consult";
   const res=await faults.navigate(url,{waitUntil:"domcontentloaded",timeout:40000});
   assert.ok(res && res.status()===200,"GET "+url+" must respond 200");
   const chosen=page.getByRole("region",{name:"Selected focus: "+name});
   await chosen.waitFor({state:"visible"});
   assert.equal(await page.locator("body").getAttribute("data-dis-identity"),publicOnly?"public-only":"clerk-enabled","root identity must match the declared test environment");
   assert.equal(await page.getByRole("link",{name:"Explore what’s available",exact:true}).count()>0,publicOnly,"public-only home exposes capability boundaries instead of an unavailable private sign-in");
   if(!publicOnly)assert.equal(await page.getByRole("button",{name:"Sign in",exact:true}).isVisible(),true,"live test remains an anonymous visitor");
   const example=chosen.getByRole("button",{name:/Explore example:/}).first();
   await clickAndObserve(page,example,"example from "+name);
   const result=page.getByRole("heading",{name:"Design studio and finished draft package"});
   await result.waitFor({state:"visible",timeout:15000});
   assert.equal(await page.getByRole("tab",{name:"4. Design & deliver"}).getAttribute("aria-selected"),"true");
   assert.equal(await page.getByRole("status").filter({hasText:"editable preliminary package"}).count()>0,true);
   const slides=page.locator("#consult-workflow-panel .slide-list button");
   assert.equal(await slides.count(),12,"local draft has 12 editable slides");
   // No hidden interaction: the new panel is in the viewport after the click.
   // Check the observable mobile result after the browser's layout cycle.
   // A synchronous DOM query immediately after click can precede WebKit paint.
   await page.waitForFunction(()=>{
    const panel=document.querySelector("#consult-workflow-panel");
    if(!panel)return false;
    const r=panel.getBoundingClientRect();
    return r.top>=-5&&r.top<innerHeight-60;
   },null,{timeout:2500,polling:"raf"});
   if(id==="software-technology"){
    // Private DIS integrations must remain fail-closed while the public-only
    // release is serving test identity. Exercise HTTP, not an inert button.
    if(publicOnly){
     const denied=await page.request.post(new URL("/api/capability-fabric",page.url()).toString(),{data:{problem:"Evaluate the science of implementation",mode:"invoke",externalConsent:true}});
     assert.equal(denied.status(),503,"production must deny private specialist calls before Clerk live identity exists");
    }
    await page.screenshot({path:join(out,label+"-software-preview.png"),fullPage:false});
    const download=page.waitForEvent("download",{timeout:12000});
    await clickAndObserve(page,page.getByRole("button",{name:"Export Markdown"}),"Markdown export");
    const received=await download;
    assert.ok(received.suggestedFilename().endsWith(".md"),"Markdown file must actually download");
    await page.getByRole("tab",{name:"1. Consult"}).click();
    await page.locator("#ci-mission").waitFor({state:"visible"});
    const question=await page.locator("#ci-mission").inputValue();
    assert.ok(question.length>8&&question.toLowerCase().includes("platform"),"example must persist in editable question");
    await clickAndObserve(page,page.getByRole("tab",{name:"2. Investigate"}),"Investigate tab");
    const research=page.getByRole("button",{name:"Search live public records"});
    assert.equal(await research.isDisabled(),publicOnly,"research control must match configured release state");
    if(!publicOnly){
     assert.equal(await page.getByRole("checkbox",{name:/^I consent to sending this consultation question/}).isChecked(),false,"research consent starts unchecked");
     await clickAndObserve(page,research,"research without external consent");
     await page.getByRole("alert").filter({hasText:"Give permission before sending this question to external research services."}).waitFor({state:"visible"});
     assert.deepEqual(outgoing,[],"unchecked research consent must block all requests");
    }
    await clickAndObserve(page,page.getByRole("tab",{name:"3. Council review"}),"Council tab");
    // The public monitor exercises the deployed release, which may precede this
    // candidate. The observed deployed label includes "(beta)". Accept only the
    // two reviewed labels on that live surface; the
    // isolated candidate must expose the new multi-model action. In both cases
    // select the consultation's own control and keep the same consent/HTTP gates.
    const councilControl=page.locator("#consult-workflow-panel").getByRole("button",{
     name:publicOnly?"Run multi-model Council review":/^(?:Run multi-model Council review|Run council review \(beta\))$/,
     exact:true
    });
    await councilControl.waitFor({state:"visible"});
    assert.equal(await councilControl.count(),1,"one consultation Council action must be present");
    console.log("OBSERVED "+label+" Council action: "+await councilControl.innerText());
    assert.equal(await councilControl.isDisabled(),publicOnly,"council control must match configured release state");
    if(!publicOnly){
     assert.equal(await page.getByRole("checkbox",{name:/^I authorize external AI and scholarly discovery/}).isChecked(),false,"council consent starts unchecked");
     await clickAndObserve(page,councilControl,"council without external consent");
     await page.getByRole("alert").filter({hasText:"Give separate permission before sending your question for external council analysis."}).waitFor({state:"visible"});
     assert.deepEqual(outgoing,[],"unchecked council consent must block all requests");
    }
    await clickAndObserve(page,page.getByRole("tab",{name:"1. Consult"}),"Return to consultation");
    await page.locator("#ci-mission").waitFor({state:"visible"});
    await page.locator("#ci-mission").fill("Evaluate and improve a real multi-organization workflow with evidence");
    await clickAndObserve(page,page.getByRole("button",{name:"Build my first draft →"}),"custom question to draft");
    await result.waitFor({state:"visible"});
    await clickAndObserve(page,page.getByRole("button",{name:"New consultation"}),"reset consultation");
    await page.locator("#ci-mission").waitFor({state:"visible"});
    assert.equal(await page.locator("#ci-mission").inputValue(),"","reset clears the prior example");
   }
   console.log("PASS "+label+" "+id+": tap -> real draft -> visible output");
  }
  // The public homepage can redirect apex -> www. A real visitor's actions
  // originate from the final browser origin, which the strict host gate accepts.
  // This test must not bypass that security check by relaxing the server.
  const activeOrigin=new URL(page.url()).origin;
  if(publicOnly){
   // Bypassing Clerk's public handshake must NEVER unblock private endpoints.
   for(const route of ["/api/workspaces","/api/capability-fabric","/api/consultation/parallax"]){
    const response=await page.request.get(activeOrigin+route);
    assert.equal(response.status(),503,route+" must remain fail-closed without production identity");
   }
   const council=await page.request.post(activeOrigin+"/api/council",{data:{prompt:"Public-only gate test"}});
   assert.equal(council.status(),503,"council execution must remain fail-closed");
  }else{
   // Use actual anonymous HTTP boundaries, with external consent deliberately
   // false. No credentials, private records or external inference are requested.
   const workspace=await page.request.get(activeOrigin+"/api/workspaces");
   assert.equal(workspace.status(),401,"live workspaces require authentication");
   assert.deepEqual(await workspace.json(),{error:"Unauthorized"},"anonymous response must not contain workspace records");
   const probes=[
    ["/api/consultation/research",{intake:{mission:"Synthetic public release assurance"},externalConsent:false},"Sign in to investigate"],
    ["/api/capability-fabric",{problem:"Synthetic public release assurance",mode:"plan",externalConsent:false},"Authentication required"],
    ["/api/consultation/parallax",{scenario:"Synthetic public release assurance",stakeholders:[],externalConsent:false},"Sign in required"]
   ];
   for(const [route,data,error] of probes){
    const denied=await page.request.post(activeOrigin+route,{data});
    assert.equal(denied.status(),401,route+" requires authentication before research or exchange");
    const response=await denied.json();
    assert.deepEqual(response,{error},route+" must explain denial without private or research results");
   }
   const council=await page.request.post(activeOrigin+"/api/council",{data:{prompt:"Synthetic public release assurance",allowExternalResearch:false}});
   assert.equal(council.status(),200,"anonymous council returns its documented public preview");
   const preview=await council.json();
   assert.equal(preview.state,"SIGN_IN_REQUIRED","public council preview is not an executed deliberation");
   for(const key of ["deliberation","intelligence","evidenceSnapshot","modelProvenance","actionPlan","sources","sourceReceipts"])assert.equal(Object.hasOwn(preview,key),false,"anonymous council must not contain executed "+key);
   assert.match(preview.notice,/does not consume paid inference/,"public preview must explain its execution boundary");
   console.log("PASS "+label+": live identity, anonymous401 denials, unexecuted council preview and consent-blocked controls");
  }
  assert.deepEqual(outgoing,[],"offline example must not send prompts to external AI/research services");
  if(devIdentityRequests.length){
   // Only emit origins and paths, never credential-like URL query parameters.
   console.error("DEV CLERK REQUESTS "+label+" "+JSON.stringify(devIdentityRequests.slice(0,5).map(u=>{
    const requestUrl=new URL(u);
    return requestUrl.origin+requestUrl.pathname;
   })));
  }
  assert.deepEqual(devIdentityRequests,[],"public-only production must not initialize a development Clerk tenant in the browser");
  const width=await page.evaluate(()=>{
    const root=document.documentElement,client=root.clientWidth,scroll=root.scrollWidth;
    const offenders=[...document.querySelectorAll("body *")].map(el=>{
      const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
      return {tag:el.tagName,cls:typeof el.className==="string"?el.className.slice(0,90):"",right:Math.round(r.right),left:Math.round(r.left),width:Math.round(r.width),overflowX:cs.overflowX};
    }).filter(x=>x.right>client+3||x.left< -3).slice(0,25);
    return {client,scroll,offenders};
   });
   console.log("MOBILE WIDTH "+label+" "+JSON.stringify(width));
   assert.ok(width.scroll<=width.client+3,"mobile page must not cause horizontal document overflow: "+JSON.stringify(width));
 }catch(error){
  journeyFailure=error;
  const filename=join(out,label+"-failure.png");
  await page.screenshot({path:filename,fullPage:false}).catch(()=>{});
  const contextInfo=await page.evaluate(()=>({url:location.href,title:document.title,ready:document.readyState,
    bodyText:document.body?.innerText.slice(0,1400)||"",rootTags:Array.from(document.querySelectorAll("h1,h2,[role=region]")).slice(0,12).map(n=>n.textContent?.trim().slice(0,85))})).catch(()=>({url:page.url()}));
  console.error("PAGE STATE "+label+" "+JSON.stringify(contextInfo));
  console.error("BROWSER FAULT EVIDENCE "+label+" "+JSON.stringify(faults.report()));
  console.error("FAIL "+label+" "+String(error)+"; screenshot: "+filename);
 }finally{
  // Retain every pageerror's full name/message/stack and observed lifecycle,
  // including the reviewed native diagnostics. Earlier failed runs stay failed.
  // The final page operation (or failure screenshot/context read) has finished.
  // Close the context before taking the exact snapshot retained and judged.
  const browserFaults=await finalizeBrowserFaultObservation(context,faults);
  try{
   writeFileSync(join(out,label+"-browser-faults.json"),JSON.stringify(browserFaults,null,2));
   console.log("BROWSER FAULT OBSERVATION "+label+" "+JSON.stringify({pageErrors:browserFaults.pageErrors.length,
    navigationLoaderDiagnostics:browserFaults.diagnosticCount,domFaults:browserFaults.domFaults.length,fatalErrors:browserFaults.fatalErrors.length}));
   if(browserFaults.fatalErrors.length)console.error("FINAL BROWSER FAULT EVIDENCE "+label+" "+JSON.stringify(browserFaults));
   assert.deepEqual(browserFaults.fatalErrors,[],"no unhandled browser faults or unrecognized page errors");
   assert.deepEqual(outgoing,[],"completed journey must not send prompts to external AI/research services");
   assert.deepEqual(devIdentityRequests,[],"completed journey must not initialize a development Clerk tenant");
  }catch(error){
   if(journeyFailure)console.error("FINAL OBSERVATION FAILURE "+label+" "+String(error));
   else journeyFailure=error;
  }finally{
   try{await browser.close()}catch(error){if(!journeyFailure)journeyFailure=error}
  }
 }
 if(journeyFailure)throw journeyFailure;
 console.log("PASS "+label+": nine links, visible previews, Markdown, tabs, reset, negative auth checks, no external calls");
}

let failures=0;
for(const [engine,name] of [[chromium,"chromium-mobile"],[webkit,"webkit-iphone"]]){
 try {
  const controls=await verifyBrowserFaultObservation(engine);
  writeFileSync(join(out,name+"-fault-observer-controls.json"),JSON.stringify(controls,null,2));
  assert.equal(controls.failure,null,"browser fault observation controls must pass before the public journey");
  await journey(engine,name);
 }catch(e){failures++;console.error(name+" failed:",e);}
}
if(failures)process.exitCode=1;
