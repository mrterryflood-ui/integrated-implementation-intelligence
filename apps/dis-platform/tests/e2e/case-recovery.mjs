/** Actual case-editor components with explicit synthetic HTTP fixtures.
 * This proves browser behavior, not Clerk sign-in or a production database journey.
 */
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
import {build} from "esbuild";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from 'node:child_process';
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const eventRevision=process.env.GITHUB_SHA||null;
for(const variable of ['DIS_E2E_EXPECTED_SHA','DIS_SOURCE_EXPECTED_SHA']){
 const expectedRevision=process.env[variable];
 if(expectedRevision!==undefined)assert.equal(sourceRevision,expectedRevision,variable+' must identify the actual checkout');
}
const out=process.env.DIS_E2E_ARTIFACT_DIR||"test-results/dis-candidate-browser";
mkdirSync(out,{recursive:true});
const caseId="10000000-0000-4000-8000-000000000001",eventId="20000000-0000-4000-8000-000000000001";
const bundled=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import CaseClient from './app/workspace/case/case-client';const root=createRoot(document.getElementById('root'));window.__renderFixtureCase=id=>root.render(<CaseClient caseId={id}/>);window.__renderFixtureCase("${caseId}");`,resolveDir:process.cwd(),loader:"tsx"},bundle:true,write:false,platform:"browser",format:"iife",jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"fixture-next-link",setup(b){b.onResolve({filter:/^next\/link$/},()=>({path:"next-link",namespace:"fixture"}));b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:`import React from 'react';export default function Link({href,children,...p}){return React.createElement('a',{href,...p},children)}`,loader:"js",resolveDir:process.cwd()}));}}]});
const bundle=bundled.outputFiles[0].text,bundleSha256=createHash("sha256").update(bundle).digest("hex");
const original={state:"REVIEW",deliberation:{synthesis:"Synthetic archived assessment retained exactly."}};
const current={state:"REVIEW",deliberation:{synthesis:"Synthetic current assessment before recovery."}};
const playbook={objective:"Fixture",decision:"Review",assumptions:[],alternatives:[],tasks:[{id:"t1",phase:"Review",title:"Review the source",why:"Retain evidence",success:"Complete report retained",owner:"Saved owner",due:null,done:false,evidence:"",review:null}],metrics:[{id:"m1",label:"Synthetic measure",baseline:"8",target:"12",observed:"10",unit:"synthetic units",verified:false,source:"Synthetic source",observedAt:"2026-01-02"}],nextReview:"Next review",progressNotes:[],evidenceLevel:"SYNTHETIC",version:1};
for(const[label,engine,device]of[["desktop",chromium,{viewport:{width:1280,height:850}}],["iphone",webkit,devices["iPhone 13"]]]){
 const browser=await engine.launch({headless:true}),context=await browser.newContext(device),page=await context.newPage();
 const errors=[],restoreRequests=[],checks=[];page.on("pageerror",e=>errors.push(e.message));
 let item,history,mode="success",gets=0,releaseRestore,restoreStarted,releaseWrite,writeStarted;
 const recheckRequests=[];
 const otherCaseId="10000000-0000-4000-8000-000000000002";
 const reset=()=>{item={id:caseId,title:"Synthetic recovery case",question:"Can the earlier assessment be restored safely?",version:3,status:"REVIEW",playbook:structuredClone(playbook),report:structuredClone(current),updated_at:"2026-01-02T00:00:00Z"};history=[{id:eventId,event_type:"REASSESSMENT",created_at:"2026-01-02T00:00:00Z",payload:{previousVersion:1,newVersion:3,previousReport:original}}];gets=0;
  if(mode.startsWith("guidance")){
   // Minimal component fixture; actual full-report persistence is exercised by the route suite.
   item.report={schemaVersion:"dis-evidence-action-case-v1",gapLedger:[{id:"literature-not-retrieved",severity:"RESEARCH_REQUIRED",problem:"Synthetic discovery leads are attached; source appraisal remains open.",ownerRole:"Proposed reviewer",nextEvidence:"Appraise the original sources and local applicability."}],investigation:{literature:[{id:"synthetic-lead",claimVerified:false}]},causalEffectEstablished:false,interventionAuthorized:false};
   Object.assign(item.playbook.tasks[0],{title:"Investigate: No fresh scholarly retrieval attached to this case.",why:"Evidence gap literature-not-retrieved. Proposed review owner: Research librarian.",evidence:"Synthetic prior notes",done:true});
  }
 };reset();
 const payload=()=>({case:item,history,historyPage:{hasMore:false,isFirstPage:true,incompleteCoverage:false,caseVersion:item.version,returnedCount:history.length,limit:250,order:"created_at_desc_id_desc",maxResponseBytes:3145728,nextCursor:null}});
 await context.route("https://case-fixture.test/**",async route=>{
  const request=route.request(),url=new URL(request.url());
  const json=(body,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
  if(url.pathname==="/")return route.fulfill({contentType:"text/html",body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>'});
  if(url.pathname==="/fixture.js")return route.fulfill({contentType:"text/javascript",body:bundle});
  if(url.pathname==="/api/cases"&&request.method()==="GET"){if(url.searchParams.get("id")===otherCaseId){const p=payload();return json({...p,case:{...p.case,id:otherCaseId,title:"Other synthetic case",version:1},history:[],historyPage:{...p.historyPage,caseVersion:1,returnedCount:0}});}gets++;return mode==="history-failure"&&gets>1?json({error:"Synthetic history unavailable"},503):json(payload());}
  if(url.pathname==="/api/cases"&&request.method()==="PATCH"){
   assert.ok(mode.startsWith("guidance")||mode.startsWith("pending-save"));const body=request.postDataJSON();assert.equal(body.id,caseId);assert.equal(body.version,3);
   if(mode.startsWith("pending-save")){writeStarted();await new Promise(resolve=>{releaseWrite=resolve});if(mode.endsWith("failure"))return json({error:"Synthetic save failed; local progress retained."},503);}
   if(mode==="guidance-conflict")return json({error:"Version conflict. Reload before retrying."},409);
   const previousPlaybook=item.playbook;item={...item,version:4,playbook:body.playbook};
   history.unshift({id:"20000000-0000-4000-8000-000000000003",event_type:"CHECKPOINT",created_at:"2026-01-03T00:00:00Z",payload:{previousVersion:3,caseVersion:4,previousPlaybook,playbook:item.playbook}});
   return json({case:item,historyRecorded:true});
  }
  if(url.pathname==="/api/cases/recheck"&&request.method()==="POST"){
   assert.ok(mode.startsWith("pending-recheck"));const body=request.postDataJSON();recheckRequests.push(body);
   assert.deepEqual(body,{id:caseId,version:3,externalTransferConsent:{allowed:true,caseId,caseVersion:3}});
   writeStarted();await new Promise(resolve=>{releaseWrite=resolve});
   if(mode.endsWith("failure"))return json({error:"Synthetic recheck incomplete; existing assessment retained."},503);
   const previousReport=item.report;item={...item,version:4,report:{state:"PRELIMINARY_DELIBERATION",release:{state:"DRAFT_REVIEW_REQUIRED"},deliberation:{synthesis:"Synthetic reassessment for browser state testing only."}}};
   history.unshift({id:"20000000-0000-4000-8000-000000000004",event_type:"REASSESSMENT",created_at:"2026-01-03T00:00:00Z",payload:{previousVersion:3,newVersion:4,previousReport}});
   return json({case:item,historyRecorded:true,note:"Synthetic recheck and predecessor recorded; not a live Council result."});
  }
  if(url.pathname==="/api/cases/restore"&&request.method()==="POST"){
   const body=request.postDataJSON();restoreRequests.push(body);assert.deepEqual(body,{id:caseId,version:3,eventId});
   if(mode==="conflict")return json({error:"The case changed. Reload before restoring."},409);
   if(mode.startsWith("navigation")){restoreStarted();await new Promise(resolve=>{releaseRestore=resolve});}
   const previousReport=item.report;item={...item,version:4,report:structuredClone(original)};
   history.unshift({id:"20000000-0000-4000-8000-000000000002",event_type:"REASSESSMENT",created_at:"2026-01-03T00:00:00Z",payload:{previousVersion:3,newVersion:4,previousReport,revisionAction:"RESTORE_PRIOR_ASSESSMENT"}});
   return json({case:item,historyRecorded:true,note:"Assessment restored as a new review revision."});
  }
  throw Error("Unexpected fixture request "+request.method()+" "+url.pathname);
 });
 const openArchive=async()=>{await page.getByText("Earlier assessments and their retained source evidence",{exact:true}).click();await page.locator("summary").filter({hasText:"Archived assessment before revision 3"}).click();};
 try{
  await page.goto("https://case-fixture.test/");await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();
  await page.getByLabel("Responsible person").fill("Unsaved owner survives");await openArchive();
  await page.getByRole("button",{name:"Restore this assessment",exact:true}).click();await page.getByRole("button",{name:"Cancel restoration"}).click();assert.equal(restoreRequests.length,0);checks.push("cancel_does_not_write");
  await page.getByRole("button",{name:"Restore this assessment",exact:true}).click();await page.getByRole("button",{name:"Confirm assessment restoration"}).click();
  await page.getByText("DIS decision workspace · Version 4",{exact:true}).waitFor();await page.getByRole("status").filter({hasText:"Unsaved action-plan edits are retained"}).waitFor();assert.equal(await page.getByLabel("Responsible person").inputValue(),"Unsaved owner survives");assert.equal(restoreRequests.length,1);assert.equal(gets,2);checks.push("restore_uses_only_ids_and_expected_version","new_revision_and_history_refresh","unsaved_action_plan_preserved");
  await page.getByText("Read the council's latest preliminary assessment",{exact:true}).click();await page.getByText(original.deliberation.synthesis,{exact:true}).first().waitFor();checks.push("selected_assessment_is_current");
  await page.screenshot({path:join(out,"case-recovery-"+label+".png"),fullPage:false});
  mode="conflict";reset();await page.reload();await page.getByLabel("Responsible person").fill("Conflict draft retained");await openArchive();await page.getByRole("button",{name:"Restore this assessment",exact:true}).click();await page.getByRole("button",{name:"Confirm assessment restoration"}).click();await page.getByRole("status").filter({hasText:"The case changed"}).waitFor();assert.equal(await page.getByLabel("Responsible person").inputValue(),"Conflict draft retained");assert.equal(item.version,3);checks.push("conflict_preserves_current_assessment_and_draft");
  mode="history-failure";reset();await page.reload();await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();await openArchive();await page.getByRole("button",{name:"Restore this assessment",exact:true}).click();await page.getByRole("button",{name:"Confirm assessment restoration"}).click();await page.getByRole("status").filter({hasText:"History refresh was not confirmed: Synthetic history unavailable"}).waitFor();await page.getByText("DIS decision workspace · Version 4",{exact:true}).waitFor();checks.push("successful_restore_with_failed_history_is_explicit");
  for(const back of [false,true]){
   mode="navigation-race";reset();await page.reload();await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();await openArchive();await page.getByRole("button",{name:"Restore this assessment",exact:true}).click();
   const started=new Promise(resolve=>{restoreStarted=resolve});await page.getByRole("button",{name:"Confirm assessment restoration"}).click();await started;
   await page.evaluate(id=>window.__renderFixtureCase(id),otherCaseId);await page.getByRole("heading",{name:"Other synthetic case"}).waitFor();
   if(back){await page.evaluate(id=>window.__renderFixtureCase(id),caseId);await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();}
   await page.getByLabel("Responsible person").fill("New editor draft");const done=page.waitForResponse(r=>r.url().endsWith("/api/cases/restore"));releaseRestore();const restoredResponse=await done;await restoredResponse.finished();
   // Follow a browser rendering turn after delivery of the delayed response.
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await page.getByRole("heading",{level:1}).textContent(),back?"Synthetic recovery case":"Other synthetic case");
   await page.getByText("DIS decision workspace · Version "+(back?3:1),{exact:true}).waitFor();assert.equal(await page.getByLabel("Responsible person").inputValue(),"New editor draft");checks.push(back?"late_response_cannot_replace_returned_case_generation":"late_response_cannot_replace_other_case");
  }
  mode="guidance";reset();await page.reload();await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();
  await page.getByLabel("Responsible person").fill("Synthetic retained owner");
  await page.getByText("Review or edit task guidance",{exact:true}).click();
  await page.getByRole("button",{name:"Use current guidance for task 1",exact:true}).click();
  assert.equal(await page.getByRole("textbox",{name:"Task title 1",exact:true}).inputValue(),"Appraise discovery leads and record source applicability");
  assert.equal(await page.getByLabel("Responsible person").inputValue(),"Synthetic retained owner");
  assert.equal(await page.getByLabel("Observation, source or test evidence").inputValue(),"Synthetic prior notes");assert.equal(item.version,3);
  assert.equal(await page.getByRole("checkbox").first().isChecked(),false);
  await page.screenshot({path:join(out,"task-guidance-"+label+".png"),fullPage:true});
  await page.getByRole("button",{name:"Save progress",exact:true}).click();await page.getByText("DIS decision workspace · Version 4",{exact:true}).waitFor();
  await page.getByRole("status").filter({hasText:"Progress and time-stamped learning checkpoint saved together"}).waitFor();
  assert.equal(item.playbook.tasks[0].sourceGapId,"literature-not-retrieved");assert.equal(item.playbook.tasks[0].done,false);assert.equal(history[0].payload.previousPlaybook.tasks[0].done,true);assert.equal(item.report.causalEffectEstablished,false);assert.equal(item.report.interventionAuthorized,false);
  await page.reload();await page.getByText("DIS decision workspace · Version 4",{exact:true}).waitFor();
  await page.getByText("Recorded task guidance changes",{exact:true}).click();
  await page.getByText(/title: Investigate: No fresh scholarly retrieval attached/).waitFor();
  await page.getByText(/title: Appraise discovery leads and record source applicability/).waitFor();
  checks.push("current_gap_guidance_requires_explicit_draft_adoption","changed_guidance_requires_renewed_completion","task_owner_and_evidence_retained","saved_guidance_and_prior_wording_survive_reload");
  mode="guidance-conflict";reset();await page.reload();await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();
  await page.getByText("Review or edit task guidance",{exact:true}).click();await page.getByRole("textbox",{name:"Task title 1",exact:true}).fill("Synthetic deliberate local task adaptation");
  await page.getByRole("button",{name:"Save progress",exact:true}).click();await page.getByRole("status").filter({hasText:"Version conflict"}).waitFor();
  assert.equal(await page.getByRole("textbox",{name:"Task title 1",exact:true}).inputValue(),"Synthetic deliberate local task adaptation");assert.equal(item.version,3);checks.push("task_edit_conflict_preserves_unsaved_draft");
  // Hold actual component requests open so each editable field is checked during
  // the response window that previously allowed edits to be silently overwritten.
  for(const action of ["save","recheck"]){for(const failure of [false,true]){
   mode="pending-"+action+(failure?"-failure":"-success");reset();await page.reload();await page.getByRole("heading",{name:"Synthetic recovery case"}).waitFor();
   const observed=page.getByLabel("Observed Synthetic measure",{exact:true});
   const consent=page.getByRole("checkbox",{name:/I allow this exact saved revision/});
   const recheck=page.getByRole("button",{name:"Recheck with council",exact:true});
   assert.equal(await recheck.isDisabled(),true);
   if(action==="save"){
    await observed.fill("11");assert.equal(await consent.isDisabled(),true);assert.equal(await recheck.isDisabled(),true);
   }else{
    const before=recheckRequests.length;await consent.check();assert.equal(recheckRequests.length,before,"consent alone must not dispatch");
   }
   const started=new Promise(resolve=>{writeStarted=resolve});
   await page.getByRole("button",{name:action==="save"?"Save progress":"Recheck with council",exact:true}).click();await started;
   await page.getByRole("status").filter({hasText:"Editing is paused while this saved-case request finishes"}).waitFor();
   for(const control of [
    page.getByLabel("Responsible person"),page.getByLabel("Observation, source or test evidence"),
    page.getByLabel("Target for Synthetic measure",{exact:true}),observed,
    page.getByLabel("Source reviewed by you for Synthetic measure",{exact:true}),
    page.getByLabel("Evidence source for Synthetic measure",{exact:true}),page.getByLabel("Observation date for Synthetic measure",{exact:true}),
    page.getByLabel("What did the evidence teach us?",{exact:true}),
    page.getByLabel("What capability was developed or still needs improvement?",{exact:true}),
    page.getByLabel("Which strategy should we retain, revise, or stop—and why?",{exact:true}),
    page.getByLabel("What should we test next, with what safeguards?",{exact:true}),
    page.getByLabel("Next review date (or trigger)",{exact:true}),page.getByPlaceholder("Progress update or changed assumption"),
    page.getByRole("button",{name:"Add progress note",exact:true}),consent,
   ])assert.equal(await control.isDisabled(),true,"every mutable case control must stay locked while "+action+" is pending");
   assert.equal(await page.getByRole("button",{name:"Save progress",exact:true}).isDisabled(),true);assert.equal(await recheck.isDisabled(),true);
   const response=page.waitForResponse(r=>new URL(r.url()).pathname===(action==="save"?"/api/cases":"/api/cases/recheck")&&r.request().method()===(action==="save"?"PATCH":"POST"));releaseWrite();await (await response).finished();
   await page.getByRole("status").filter({hasText:"Editing is paused while this saved-case request finishes"}).waitFor({state:"detached"});
   assert.equal(await observed.isDisabled(),false);assert.equal(await observed.inputValue(),action==="save"?"11":"10");
   assert.equal(item.version,failure?3:4);assert.equal(await consent.isChecked(),false);assert.equal(await recheck.isDisabled(),true,"a completed or failed request must not retain permission for another recheck");
   if(failure)await page.getByRole("status").filter({hasText:action==="save"?"Synthetic save failed":"Synthetic recheck incomplete"}).waitFor();
   checks.push(action+"_locks_all_edits_while_pending_"+(failure?"and_unlocks_without_losing_draft_on_failure":"and_unlocks_after_confirmed_response"));
  }}
  checks.push("recheck_requires_saved_revision_permission","consent_selection_does_not_dispatch","recheck_consent_resets_after_success_and_failure");
  assert.deepEqual(errors,[]);writeFileSync(join(out,"case-recovery-"+label+".json"),JSON.stringify({kind:"SYNTHETIC_COMPONENT_BROWSER_FIXTURE",revision:sourceRevision,eventRevision,device:label,bundleSha256,checks,clientErrors:errors,clerkSignInVerified:false,productionDatabaseUsed:false},null,2));console.log("PASS case recovery "+label+": "+checks.length+" component behavior checks");
 }finally{await context.close();await browser.close();}
}
