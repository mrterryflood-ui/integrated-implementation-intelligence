/** Actual candidate browser UI / mocked provider boundary.
 * NO real model, credentials, credits or external requests are used.
 * The production HTTP boundary is witnessed separately after deployment.
 */
import assert from "node:assert/strict";
import {auditPublicAnswer} from "../../lib/public-inquiry-claim-audit.ts";
import {createRequire} from "node:module";
const {chromium,webkit,devices}=createRequire(import.meta.url)("playwright");
import {mkdirSync} from "node:fs";
import {join} from "node:path";
const base=(process.env.DIS_E2E_BASE_URL||"http://127.0.0.1:3000").replace(/\/$/,"");
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-candidate-browser";
mkdirSync(out,{recursive:true});
const mobileChromium=process.env.DIS_E2E_MOBILE_ENGINE==="chromium";
const publicResearchConsentName="Allow DIS to send this question to external public source search and AI model providers. Provider retention policies apply. Do not include confidential, personal or protected records.";
const claimAudit=auditPublicAnswer("SYNTHETIC UI ONLY [S1]",[{id:"S1",url:"https://example.org/dummy-source",passages:["Synthetic only; no retrieval occurred."]}],{format:"legacy"});
assert.equal(claimAudit.state,"QUALIFIED_DRAFT");
async function assertInitiallyVisibleResult(page,answerPanel,substantive,label){
 const disclosure=answerPanel.getByTestId('council-submitted-question-disclosure');
 assert.equal(await disclosure.getAttribute('open'),null,label+': the full question starts collapsed');
 assert.equal(await answerPanel.getByTestId('council-submitted-question').isVisible(),false,label+': repeated question text must not precede the answer or blocker visually');
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'council-answer',label+': verify initial result focus before any disclosure action or extra scrolling');
 assert.equal(await substantive.isVisible(),true,label+': the actual answer or blocker is rendered');
 const bounds=await substantive.evaluate(node=>{const rect=node.getBoundingClientRect(),viewport=window.visualViewport;return {top:rect.top,bottom:rect.bottom,height:rect.height,viewportTop:viewport?.offsetTop??0,viewportHeight:viewport?.height??window.innerHeight};});
 assert.ok(bounds.height>0&&bounds.top>=bounds.viewportTop&&bounds.bottom<=bounds.viewportTop+bounds.viewportHeight,label+': the actual answer or blocker must be inside the initially focused viewport, without scrolling it into view: '+JSON.stringify(bounds));
}
async function inspectExactSubmittedQuestion(answerPanel,question){
 const disclosure=answerPanel.getByTestId('council-submitted-question-disclosure'),summary=disclosure.locator('summary'),submitted=disclosure.getByTestId('council-submitted-question');
 assert.equal(await summary.textContent(),'View submitted question');
 await summary.focus();await summary.press('Enter');
 await submitted.waitFor({state:'visible'});
 assert.equal(await disclosure.evaluate(node=>node.open),true,'Native keyboard activation opens the full question');
 assert.equal(await submitted.textContent(),question,'The expanded question retains every submitted character, including trailing whitespace');
 const dimensions=await submitted.evaluate(node=>({whiteSpace:getComputedStyle(node).whiteSpace,questionClient:node.clientWidth,questionScroll:node.scrollWidth,questionHeight:node.getBoundingClientRect().height,documentClient:document.documentElement.clientWidth,documentScroll:document.documentElement.scrollWidth}));
 assert.equal(dimensions.whiteSpace,'pre-wrap','The expanded question preserves its visual formatting');
 assert.ok(dimensions.questionClient>0&&dimensions.questionHeight>0,'Wrapping is checked on the visible expanded paragraph, not zero-size hidden content: '+JSON.stringify(dimensions));
 assert.ok(dimensions.questionScroll<=dimensions.questionClient+1,'The expanded question wraps inside its paragraph: '+JSON.stringify(dimensions));
 assert.ok(dimensions.documentScroll<=dimensions.documentClient+1,'The expanded question does not widen the document: '+JSON.stringify(dimensions));
 await summary.press('Enter');await submitted.waitFor({state:'hidden'});
 assert.equal(await disclosure.getAttribute('open'),null,'Native keyboard activation closes the question again');
 assert.equal(await summary.evaluate(node=>node===document.activeElement),true,'The disclosure retains accessible keyboard focus after closing');
}
// Each case keeps the valid answer envelope and corrupts an optional display
// structure. The whole response must fail before any draft or diagnostics render.
const malformedOptional={
 "malformed-capacity":{capacity:{depth:"Research",sourceCount:2,maxSources:12,maxOutputTokens:6000,truncatedAbstracts:null}},
 "malformed-call-statuses":{callStatuses:{length:1}},
 "malformed-provenance":{modelProvenance:{models:{length:1},verifiedProviderCount:1}},
 "malformed-selection":{selection:{primaryMode:"auto",redMode:"auto",ancientPair:"Synthetic anchors",reasons:{},focusGroups:{length:1}}},
 "malformed-readiness":{engagementAssurance:{readyToPropose:false,nextAction:"Synthetic review",limits:"Synthetic only",blockers:[],executionBlockers:[],inquiryMethod:{explanation:"Synthetic preflight",sourceLeadIds:[],assessment:{state:"REVIEW_REQUIRED",findings:[],methodologicalQuestions:[{}]}},evidenceMesh:{reviewedRecordCount:0,repeatedReferenceGroups:[],issues:[],sources:[],operatingRule:"Synthetic rule",nextDecision:"Synthetic next step"}}},
 "malformed-quota":{quota:{requestId:{id:"synthetic"},state:"COMPLETED"}},
 "malformed-routing":{routing:{primary:{provider:"synthetic"},primaryReason:"Synthetic unavailable",backup:"Synthetic backup",backupAnswered:false}},
 "malformed-handoff":{handoff:{from:"DIS",to:"RPLICE",requestId:"synthetic-request",state:"RETURNED",responseId:{id:"synthetic"}}},
 "malformed-source":{sources:[{id:"S1",title:"Synthetic fixture literature",url:"https://example.org/dummy-source",year:{year:2025},abstract:"Synthetic only"}]},
 "malformed-notice":{notice:{text:"Synthetic status"}},
 "malformed-claim-audit":{claimAudit:{...claimAudit,renderedAnswer:"An unaudited replacement claim."}},
 "malformed-source-audit":{sourceAudit:{intent:"SCIENTIFIC_RESEARCH",scopeStatus:"DISCOVERY_ONLY",requestedScope:{jurisdiction:"NOT_REQUIRED",geography:null,population:null,referencePeriod:null,outcome:null},searchedScopes:null,limitations:[],candidates:[]}},
};
for(const [engine,label] of [[chromium,"desktop"],[mobileChromium?chromium:webkit,mobileChromium?"mobile-chromium":"iphone"]]){
 const browser=await engine.launch({headless:true});
 const context=await browser.newContext(label==="iphone"?devices["iPhone 13"]:label==="mobile-chromium"?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:800}});
 const page=await context.newPage(),captured=[],errors=[];
 let responseMode="success";
 page.on("pageerror",e=>errors.push(e.message));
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
   if(responseMode==="quota")return route.fulfill({status:429,contentType:"application/json",body:JSON.stringify({error:"SYNTHETIC request limit reached; retry after the stated reset."})});
   if(responseMode==="unreadable")return route.fulfill({status:502,contentType:"text/html",body:"<p>Synthetic gateway failure</p>"});
   if(responseMode==="malformed")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({state:"PUBLIC_AI_DRAFT_REVIEW_REQUIRED",deliberation:{synthesis:"SYNTHETIC malformed response must not become an answer"}})});
   if(responseMode==="network")return route.abort("failed");
   if(!data.allowExternalResearch){return route.fulfill({status:403,contentType:"application/json",body:JSON.stringify({error:"Explicit consent for external public source search and AI is required"})});}
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
    question:data.prompt,
    primary:[{id:"deming",name:"W. Edwards Deming",perspective:"Quality systems",question:"What would measurement show?"}],
    red:[{id:"socrates",name:"Socrates",challenge:"Which assumptions could fail?"}],
    stages:["Establish mission","Review evidence","Test hypotheses"],
    state:responseMode==="unknown"?"SYNTHETIC_ONLY":responseMode==="withheld"?"ANSWER_WITHHELD":"PUBLIC_AI_DRAFT_REVIEW_REQUIRED",
    sources:[{id:"S1",title:"Synthetic fixture literature",url:"https://example.org/dummy-source",year:2025,abstract:"Synthetic only; no retrieval occurred."},{id:"S2",title:"Uncited fixture",url:"https://example.org/uncited",year:2025,abstract:"Unused test record."}],
    claimAudit,
    sourceAudit:{intent:"SCIENTIFIC_RESEARCH",scopeStatus:"DISCOVERY_ONLY",requestedScope:{jurisdiction:"NOT_REQUIRED",geography:null,population:null,referencePeriod:null,outcome:null},searchedScopes:[{provider:"Synthetic fixture source",query:"Synthetic implementation question",scope:"Browser fixture only; no retrieval",status:"RETURNED"}],limitations:["Synthetic source-screening display; no external request occurred."],candidates:[{id:"S1",title:"Synthetic fixture literature",url:"https://example.org/dummy-source",decision:"ADMITTED",reasons:["LEXICAL_OVERLAP_NOT_SEMANTIC_VERIFICATION"],matchedTerms:["implementation"]},{id:"S2",title:"Uncited fixture",url:"https://example.org/uncited",decision:"ADMITTED",reasons:["LEXICAL_OVERLAP_NOT_SEMANTIC_VERIFICATION"],matchedTerms:["implementation"]},{id:"S3",title:"Synthetic unrelated metaverse record",url:"https://example.org/excluded",decision:"EXCLUDED",reasons:["NO_TOPIC_OVERLAP"],matchedTerms:[]}]},
    citations:{citedIds:["S1"],unknownIds:[],checked:"IDENTIFIER_AND_PASSAGE_AUDIT",claimSupport:"NOT_INDEPENDENTLY_VERIFIED"},
    modelProvenance:{models:["synthetic-fixture"],verifiedProviderCount:1,independentSystemsVerified:false},
    deliberation:{primaryA:claimAudit.renderedAnswer,primaryB:"Not executed",challenge:"Not independent",synthesis:claimAudit.renderedAnswer},
    assurance:"Fixture only; no model execution.",
    ...malformedOptional[responseMode]
   })});
  });
  const sharedQuestion="Which community programs improve access during heat waves?";
  const res=await page.goto(base+"/#community-research="+encodeURIComponent(sharedQuestion),{waitUntil:"domcontentloaded",timeout:40000});
  assert.equal(res?.status(),200);
  assert.equal(await page.locator("body").getAttribute("data-dis-identity"),"public-only");
  const section=page.locator("#council"),button=section.getByRole("button",{name:/Explore this question/});
  await button.waitFor({state:"visible"});
  const publicStatus=section.getByRole("status",{name:"Public inquiry configuration"});
  assert.match(await publicStatus.innerText(),/No AI provider is configured for this public inquiry\./);
  assert.match(await publicStatus.innerText(),/You can still search public sources with your consent\./);
  assert.doesNotMatch(await publicStatus.innerText(),/Neon is the default/);
  assert.equal(await section.getByLabel("Research provider",{exact:true}).count(),0);
  const questionInput=section.getByRole("textbox",{name:/What are you trying to understand/});
  await page.waitForURL("**/#council");
  await page.waitForFunction((expected)=>document.getElementById("mission")?.value===expected,sharedQuestion,{timeout:10000});
  assert.equal(await questionInput.inputValue(),sharedQuestion,"the editable question crosses the civilian handoff");
  assert.equal(captured.length,0,"importing a question must not start research or inference");
  await questionInput.fill("What are my transportation options in Austin, TX?");
  const transitPanel=section.getByRole("region",{name:"Transportation options"});
  await transitPanel.getByRole("heading",{name:"Planning a trip in Austin, Texas?"}).waitFor();
  assert.equal(await transitPanel.getByRole("link",{name:"CapMetro schedules and maps"}).getAttribute("href"),"https://www.capmetro.org/using-schedmap");
  assert.equal(await transitPanel.getByRole("link",{name:"CapMetro Pickup"}).getAttribute("href"),"https://www.capmetro.org/pickup/");
  await questionInput.fill("What are my transit options in Austin, Minnesota?");
  await transitPanel.getByRole("heading",{name:"Find transportation that fits your location"}).waitFor();
  assert.equal(await transitPanel.getByRole("link",{name:/CapMetro/}).count(),0);
  await questionInput.fill(sharedQuestion);
  await transitPanel.waitFor({state:"hidden"});
  assert.equal(captured.length,0,"local source guidance must not start research or inference");
  assert.equal(await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false);
  assert.equal(await button.isDisabled(),false,"a guest must be able to start the inquiry");
  const reviewTip=section.getByText(/Consider a second provider/);
  assert.equal(await reviewTip.count(),0);
  await section.getByLabel("Answer depth").selectOption("Research");
  await reviewTip.waitFor({state:"visible"});
  assert.equal(await questionInput.getAttribute("maxlength"),"10000");
  assert.match(await section.getByLabel("Public inquiry capacity").innerText(),/12 source excerpts/);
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
  const answerPanel=section.locator('#council-answer');
  const submittedQuestion=answerPanel.getByTestId('council-submitted-question');
  await answerPanel.getByRole('heading',{name:'Your question has not been answered'}).waitFor();
  assert.equal(await submittedQuestion.textContent(),longQuestion,'An HTTP failure must retain the exact submitted question, including trailing whitespace');
  assert.equal(await submittedQuestion.evaluate(node=>getComputedStyle(node).whiteSpace),'pre-wrap','The submitted question preserves its formatting visually');
  await page.waitForFunction(()=>document.activeElement?.id==='council-answer');
  await assertInitiallyVisibleResult(page,answerPanel,answerPanel.locator('p').filter({hasText:'Explicit consent for external public source search and AI is required'}),'HTTP failure');
  await inspectExactSubmittedQuestion(answerPanel,longQuestion);
  await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).check();
  await button.click();
  await section.getByText("SYNTHETIC UI ONLY [S1]").first().waitFor({state:"visible"});
  assert.equal(captured.length,2);assert.equal(captured[1].allowExternalResearch,true);
  assert.equal(captured[1].prompt,longQuestion);assert.equal(captured[1].depth,"Research");
  assert.equal(await submittedQuestion.textContent(),longQuestion,'A returned answer preserves the exact submitted question');
  assert.equal(await questionInput.inputValue(),longQuestion);
  assert.match(captured[1].requestId,/^[a-f0-9-]{36}$/);
  await page.waitForFunction(()=>document.activeElement?.id==='council-answer');
  await assertInitiallyVisibleResult(page,answerPanel,answerPanel.locator('.deliberation > .council-text > p').filter({hasText:'SYNTHETIC UI ONLY [S1]'}),'Public draft');
  await inspectExactSubmittedQuestion(answerPanel,longQuestion);
  assert.equal(await section.locator('.council-result > :first-child').getAttribute('id'),'council-answer','The answer precedes methodology and roster details');
  const methodology=section.locator('details').filter({has:page.getByText('How this was investigated — evidence, analytical lenses and execution',{exact:true})});
  assert.equal(await methodology.getAttribute('open'),null,'Investigation details start collapsed');
  assert.equal(await section.getByRole("button",{name:"Save plan and checkpoints"}).count(),0,"private persistence must stay gated");
  await section.getByText("Search scope and source selection",{exact:true}).click();
  const scopeDetails=section.getByTestId("public-source-scope");
  assert.match(await scopeDetails.innerText(),/Not specified or not established/);
  assert.match(await scopeDetails.innerText(),/excluded from supporting evidence/);
  assert.match(await scopeDetails.innerText(),/no matching topic terms/);
  assert.equal(await scopeDetails.getByRole("link",{name:"Synthetic unrelated metaverse record",exact:true}).getAttribute("href"),"https://example.org/excluded");
  assert.equal(await section.getByRole("region",{name:"End citations"}).getByRole("link",{name:/metaverse/}).count(),0,"an excluded record must not become supporting evidence");
  await section.getByText("Search scope and source selection",{exact:true}).click();
  await section.getByText("Inspect claim support and unresolved evidence",{exact:true}).click();
  const claimDetails=section.getByTestId("public-claim-evidence");
  assert.match(await claimDetails.innerText(),/Claim support has not been independently verified/);
  assert.match(await claimDetails.innerText(),/No matching passage was supplied/);
  assert.equal(await claimDetails.getByRole("link",{name:/Synthetic fixture literature/}).getAttribute("href"),"https://example.org/dummy-source");
  await section.getByText("Inspect claim support and unresolved evidence",{exact:true}).click();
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
  assert.equal(await nextCouncil.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false);
  assert.equal(captured.length,2,"Rosetta handoff must not start research or inference");
  assert.equal(await page.getByRole("textbox",{name:"Your role or experience",exact:true}).inputValue(),"Synthetic role kept local");
  assert.equal(await page.getByRole("textbox",{name:"Your question",exact:true}).inputValue(),rosettaQuestion);
  assert.ok(!next.url().includes("Synthetic"),"local role must not be transferred");
  await next.close();

  // Both public entries consume the actual metadata without model activation.
  await page.goto(base+"/council",{waitUntil:"domcontentloaded",timeout:40000});
  await publicStatus.waitFor({state:"visible"});
  assert.match(await publicStatus.innerText(),/No AI provider is configured for this public inquiry\./);
  assert.equal(await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false);
  assert.equal(captured.length,2,"opening the standalone Council must not start inference");
  await section.screenshot({path:join(out,"public-configuration-"+label+".png")});

  // Synthetic metadata exercises configured and alternative routes. No real
  // credential, catalog, receiving-platform request or model is involved.
  let publicInquiry={defaultProvider:"OpenRouter",reviewProviders:["OpenAI","Gemini"],peerReviewConfigured:true,availability:"NOT_CHECKED"};
  await context.route("**/api/council",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({...registry,publicInquiry})}));
  await page.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"OpenRouter is configured as the default AI route."}).waitFor({state:"visible"});
  assert.match(await publicStatus.innerText(),/Provider availability and zero pricing have not been checked\./);
  assert.match(await publicStatus.innerText(),/shared server limits/);
  assert.equal(await section.getByLabel("Research provider",{exact:true}).inputValue(),"");
  assert.equal(await section.getByLabel("Research provider",{exact:true}).locator("option:checked").innerText(),"OpenRouter (configured default)");
  assert.equal(await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false);
  assert.equal(captured.length,2,"a configured provider is not invoked by discovery");
  await section.getByRole('button',{name:'Choose my council (optional)',exact:true}).click();
  const inquiryLens=section.locator('[data-lens-id="socrates"]');
  assert.equal(await inquiryLens.locator('strong').first().innerText(),'Critical inquiry');
  assert.equal(await inquiryLens.getByText('Who is Socrates?',{exact:true}).count(),1);
  const unreviewedLens=section.locator('[data-lens-id="deming"]');
  assert.equal(await unreviewedLens.getByText('W. Edwards Deming',{exact:true}).count(),0,'Unverified biographies cannot be the advertised expertise');
  assert.equal(await unreviewedLens.getByText('No named biography has been verified for this lens.',{exact:true}).count(),1);
  await section.getByRole('button',{name:'Automatic selection',exact:true}).click();
  assert.equal(captured.length,2,'Selecting educational lenses cannot invoke a provider');

  publicInquiry={...publicInquiry,defaultProvider:null};
  await page.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"No default AI provider is configured."}).waitFor({state:"visible"});
  const providerSelect=section.getByLabel("Research provider",{exact:true});
  assert.equal(await providerSelect.inputValue(),"","no alternative may be selected silently");
  assert.equal(await providerSelect.locator("option:checked").innerText(),"Default route (no AI configured)");
  assert.equal(await section.getByLabel("Backup research provider",{exact:true}).count(),0);
  await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).check();
  await providerSelect.selectOption("Gemini");
  assert.equal(await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false,"changing the recipient requires renewed external-transfer consent");
  const peerConsent=section.getByRole("checkbox",{name:/Allow DIS to send this public question and retrieved abstracts through RPLICE/});
  assert.equal(await peerConsent.isChecked(),false);assert.equal(await button.isDisabled(),true);
  await section.getByLabel("Backup research provider",{exact:true}).selectOption("OpenAI");
  await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).check();
  await peerConsent.check();
  assert.equal(captured.length,2,"choosing providers and consent must not submit automatically");
  await button.click();
  await section.getByText("SYNTHETIC UI ONLY [S1]").first().waitFor({state:"visible"});
  assert.equal(captured.length,3);assert.equal(captured[2].reviewProvider,"Gemini");
  assert.equal(captured[2].fallbackProvider,"OpenAI");assert.equal(captured[2].backupProvider,undefined);
  assert.equal(captured[2].allowExternalResearch,true);assert.equal(captured[2].allowRpliceReview,true);

  publicInquiry={...publicInquiry,defaultProvider:"OpenRouter",availability:"AVAILABLE"};
  await page.reload({waitUntil:"domcontentloaded"});
  await publicStatus.filter({hasText:"Provider configuration has not been confirmed."}).waitFor({state:"visible"});
  assert.equal(await section.getByLabel("Research provider",{exact:true}).count(),0,"malformed metadata cannot advertise provider choices");
  assert.equal(await section.getByRole("checkbox",{name:publicResearchConsentName,exact:true}).isChecked(),false);
  assert.equal(captured.length,3);

  // A delayed refresh with the same confirmed recipients must not silently
  // withdraw the user's choice. No external request may start before it settles.
  await context.unroute("**/api/council");
  let releaseUnchanged;
  const unchangedRefresh=new Promise(resolve=>{releaseUnchanged=resolve});
  await context.route("**/api/council",async route=>{await unchangedRefresh;return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(registry)})});
  const pendingUnchanged=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/council");
  await page.reload({waitUntil:"domcontentloaded"});await pendingUnchanged;
  const sameConsent=section.getByRole("checkbox",{name:publicResearchConsentName,exact:true});
  await sameConsent.check();
  assert.equal(await sameConsent.isChecked(),true);
  assert.equal(await button.isDisabled(),true,"external transfer waits for the recipient refresh");
  releaseUnchanged();
  await section.getByRole("status",{name:"Research permission status"}).waitFor({state:"hidden"});
  assert.equal(await button.isDisabled(),false,"confirmed recipient refresh permits explicit submission");
  assert.equal(await sameConsent.isChecked(),true,"same confirmed recipients retain the explicit choice");
  assert.equal(captured.length,3,"refresh and consent never submit a question");

  // A delayed registry failure cannot retain consent entered against an older
  // server-rendered configuration while the public refresh was pending.
  await context.unroute("**/api/council");
  let releaseRefresh;
  const delayedRefresh=new Promise(resolve=>{releaseRefresh=resolve});
  await context.route("**/api/council",async route=>{await delayedRefresh;return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Synthetic registry unavailable"})})});
  const pendingRefresh=page.waitForRequest(request=>new URL(request.url()).pathname==="/api/council");
  await page.reload({waitUntil:"domcontentloaded"});await pendingRefresh;
  const externalConsent=section.getByRole("checkbox",{name:publicResearchConsentName,exact:true});
  await externalConsent.check();assert.equal(await externalConsent.isChecked(),true);
  assert.equal(await button.isDisabled(),true,"a pending recipient refresh prevents external submission");
  releaseRefresh();
  await publicStatus.filter({hasText:"Provider configuration has not been confirmed."}).waitFor({state:"visible"});
  assert.equal(await externalConsent.isChecked(),false,"unconfirmed configuration cannot retain public transfer consent");
  await section.getByRole("status",{name:"Research permission status"}).filter({hasText:"Your earlier permission was cleared"}).waitFor({state:"visible"});
  await section.getByRole("alert").filter({hasText:"Council registry unavailable"}).waitFor({state:"visible"});
  assert.equal(await button.isDisabled(),false,"public discovery remains usable after a registry failure");
  assert.equal(captured.length,3);
  assert.deepEqual(errors,[],"configuration transitions must not cause browser JavaScript errors");
  // Normal error, unreadable/malformed response, unavailable connection, and
  // unknown/withheld execution states must end at an honest focused status.
  for(const mode of ['quota','unreadable','malformed','network','unknown','withheld',...Object.keys(malformedOptional)]){
   responseMode=mode;
   const failureQuestion='Which public processes support a fictional community? Synthetic boundary '+mode;
   const previousRequests=captured.length;
   await questionInput.fill(failureQuestion);
   assert.equal(await externalConsent.isChecked(),false,mode+": changing the question revokes prior consent before accepting another choice");
   await externalConsent.check();
   assert.equal(await externalConsent.isChecked(),true,mode+": a deliberate fresh choice must remain checked");
   assert.equal(captured.length,previousRequests,mode+": consent alone does not send a request");
   await button.click();
   await answerPanel.getByRole('heading',{name:'Your question has not been answered'}).waitFor();
   await page.waitForFunction(()=>document.activeElement?.id==='council-answer');
   assert.equal(captured.length,previousRequests+1,'The test exercises one explicit request');
   assert.equal(captured.at(-1).allowExternalResearch,true,mode+': The malformed fixture reaches response validation after explicit consent');
   assert.equal(await submittedQuestion.textContent(),failureQuestion,'Every non-answer retains the exact submitted question');
   assert.equal(captured.at(-1).prompt,failureQuestion,'The submitted payload remains exact');
   if(mode.startsWith('malformed'))assert.match(await answerPanel.innerText(),/incomplete response/,'Malformed optional diagnostics fail at the response boundary');
   assert.equal(await questionInput.inputValue(),failureQuestion);
   assert.equal(await section.getByText('SYNTHETIC UI ONLY [S1]',{exact:true}).count(),0,'No withheld answer text may leak');
   assert.equal(await section.getByText('SYNTHETIC malformed response must not become an answer',{exact:true}).count(),0);
   assert.equal(await section.getByRole('region',{name:'End citations'}).count(),0,'Unanswered questions cannot present answer citations');
  }
  assert.deepEqual(errors,[],"failure states must not crash the rendered application");
  console.log("PASS "+label+": guest Council, Rosetta handoff, depth continuity, real source-only configuration on both entries, synthetic configuration transitions, explicit provider/backup consent, cited fixture rendering, answer-first focus and initial-viewport answer/blocker visibility, native keyboard disclosure with exact expanded question and wrapping, unknown/withheld/error response handling, discipline-first lenses, private-save denial. NO REAL MODEL.");
 }finally{await context.close();await browser.close();}
}

