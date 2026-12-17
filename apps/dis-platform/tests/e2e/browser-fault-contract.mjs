import assert from "node:assert/strict";
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from "./browser-fault-observer.mjs";

// Synthetic, intercepted-only controls for the observation contract. These
// URLs never reach DIS or Clerk; an unrecognized request is aborted and fails.
const origin="https://www.dynamicintel.io";
const probe="https://1-synthetic-p.client.protect.clerk.com:8443/ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj/probe";
const challengeProbe="https://1-synthetic-request-p.client.protect.clerk.com/ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj/c/1-synthetic-request/probe";

export async function verifyBrowserFaultObservation(browserType, launchOptions={}){
 const receipt={kind:"SYNTHETIC_BROWSER_OBSERVER_CONTROLS",engine:browserType.name(),realNetworkRequests:0,
  observedAt:new Date().toISOString(),positiveControls:null,finalOperationControl:null,navigationControl:null,
  fetchNavigationControl:null,stationaryFetchFailureControl:null,chunkEvidenceControl:null,failure:null};
 let browser,release;
 try{
  browser=await browserType.launch({headless:true,...launchOptions});
  async function fixture(probeUrl=probe,{rejectProbe=false}={}){
   const context=await browser.newContext(),page=await context.newPage();
   const faults=await installBrowserFaultObserver(context,page,{engine:browserType.name()});
   const unexpected=[];let probeRequests=0,signal;
   const replacementRequested=new Promise(resolve=>{signal=resolve});
   await context.route("**/*",async route=>{
    const request=route.request(),url=request.url();
    if(request.method()==="GET"&&url===origin+"/__fault-fixture/first"){
     return route.fulfill({status:200,contentType:"text/html",body:"<h1>Initial synthetic observation</h1>"});
    }
    if(request.method()==="GET"&&url===origin+"/__fault-fixture/replacement"){
     const allowed=new Promise(resolve=>{release=resolve});signal();await allowed;
     return route.fulfill({status:200,contentType:"text/html",body:"<h1>Replacement synthetic observation</h1>"});
    }
    if(request.method()==="GET"&&url===origin+"/_next/static/chunks/synthetic-missing.js"){
     return route.fulfill({status:404,headers:{"cache-control":"no-store","age":"0","content-type":"application/javascript"},body:""});
    }
    if(request.method()==="GET"&&url===origin+"/_next/static/chunks/synthetic-aborted.js"){
     return route.abort("failed");
    }
    if(request.method()==="GET"&&url===probeUrl){
     probeRequests++;
     if(rejectProbe)return route.abort("accessdenied");
     return route.fulfill({status:200,headers:{"access-control-allow-origin":origin,"content-type":"application/json"},body:'{"fixture":true}'});
    }
    unexpected.push({method:request.method(),origin:new URL(url).origin});await route.abort();
   });
   await faults.navigate(origin+"/__fault-fixture/first",{waitUntil:"domcontentloaded"});
   return {context,page,faults,unexpected,replacementRequested,get probeRequests(){return probeRequests}};
  }
  const controls=await fixture();
  try{
   await controls.page.evaluate(()=>{
    setTimeout(()=>{throw new Error("Intentional exception observer control")},0);
    setTimeout(()=>{void Promise.reject(new Error("Intentional rejection observer control"))},0);
   });
   const deadline=Date.now()+3000;
   while(Date.now()<deadline&&controls.faults.report().domFaults.length<2)await new Promise(resolve=>setTimeout(resolve,10));
   const report=controls.faults.report();receipt.positiveControls=report;
   assert.equal(report.domFaults.length,2,"both actual uncaught exception and unhandled rejection must be detected");
   assert.equal(report.pageErrors.length,2,"native browser error observers must also detect the positive controls");
   assert.equal(report.diagnosticCount,0);assert.equal(report.fatalErrors.length,4);
   assert.deepEqual(controls.unexpected,[]);
  }finally{await controls.context.close()}

  const chunkCell=await fixture();
  try{
   const outcomes=await chunkCell.page.evaluate(async root=>{
    return await Promise.all(["synthetic-missing.js","synthetic-aborted.js"].map(file=>new Promise(resolve=>{
     const script=document.createElement("script");script.onload=()=>resolve("loaded");script.onerror=()=>resolve("error");
     script.src=root+"/_next/static/chunks/"+file;document.head.append(script);
    })));
   },origin);
   const report=await finalizeBrowserFaultObservation(chunkCell.context,chunkCell.faults);
   receipt.chunkEvidenceControl={outcomes,assets:report.assetNetwork};
   assert.deepEqual(outcomes,["error","error"]);assert.equal(report.assetObservationReady,true);
   assert.ok(report.assetNetwork.some(row=>row.kind==="response"&&row.path.endsWith("synthetic-missing.js")&&row.status===404&&row.cache["cache-control"]==="no-store"));
   assert.ok(report.assetNetwork.some(row=>row.kind==="requestfailed"&&row.path.endsWith("synthetic-aborted.js")&&row.failure));
   assert.ok(report.assetNetwork.every(row=>row.origin===origin&&!Object.hasOwn(row,"url")));
   assert.deepEqual(chunkCell.unexpected,[]);
  }finally{await chunkCell.context.close()}
  
  const finalOperation=await fixture();
  try{
   const before=finalOperation.faults.report();assert.deepEqual(before.fatalErrors,[]);
   // This is the last page operation. A verdict taken before it would miss a
   // real uncaught exception, even if a later artifact happened to retain it.
   const width=await finalOperation.page.evaluate(()=>new Promise(resolve=>{
    setTimeout(()=>{throw new Error("Intentional final page operation control")},0);
    setTimeout(()=>resolve({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}),25);
   }));
   const report=await finalizeBrowserFaultObservation(finalOperation.context,finalOperation.faults);
   receipt.finalOperationControl={beforeFinalOperation:before,width,report};
   assert.equal(report.domFaults.length,1,"a fault during the final page operation must remain fatal");
   assert.equal(report.pageErrors.length,1);assert.equal(report.fatalErrors.length,2);
   assert.equal(report.diagnosticCount,0);
   assert.match(report.domFaults[0].message,/Intentional final page operation control/);
   assert.deepEqual(finalOperation.unexpected,[]);
  }finally{await finalOperation.context.close()}

  if(browserType.name()==="webkit"){
   const cell=await fixture();
   try{
    const oldDocument=await cell.page.evaluateHandle(url=>({async request(){return await new Promise(resolve=>{
     const xhr=new XMLHttpRequest(),events=[];
     xhr.addEventListener("load",()=>events.push("loaded"));
     xhr.addEventListener("error",()=>events.push("handled-network-error"));
     xhr.addEventListener("loadend",()=>resolve({status:xhr.status,events}));
     xhr.open("GET",url);xhr.send();
    })}}),probe);
    const control=await oldDocument.evaluate(handle=>handle.request());
    assert.deepEqual(control,{status:200,events:["loaded"]});assert.equal(cell.probeRequests,1);
    assert.deepEqual(cell.faults.report().fatalErrors,[]);
    const moving=cell.faults.navigate(origin+"/__fault-fixture/replacement",{waitUntil:"domcontentloaded"});
    await cell.replacementRequested;
    let cancelled;
    try{cancelled=await oldDocument.evaluate(handle=>handle.request())}finally{release();release=undefined}
    await moving;
    const report=cell.faults.report();receipt.navigationControl={control,cancelled,probeRequests:cell.probeRequests,report};
    assert.deepEqual(cancelled,{status:0,events:["handled-network-error"]});
    assert.equal(cell.probeRequests,1,"replacement-phase refusal must occur before the fixture receiver");
    assert.equal(report.pageErrors.length,1);assert.equal(report.domFaults.length,0);
    assert.equal(report.diagnosticCount,1,"only the fully observed native cancellation is classified separately");
    assert.deepEqual(report.fatalErrors,[]);assert.deepEqual(cell.unexpected,[]);
   }finally{release?.();release=undefined;await cell.context.close()}

   const fetchCell=await fixture(challengeProbe);
   try{
    const oldDocument=await fetchCell.page.evaluateHandle(url=>({async request(){
     try{const response=await fetch(url);return {status:response.status,events:["loaded"]}}
     catch{return {status:0,events:["handled-network-error"]}}
    }}),challengeProbe);
    const control=await oldDocument.evaluate(handle=>handle.request());
    assert.deepEqual(control,{status:200,events:["loaded"]});assert.equal(fetchCell.probeRequests,1);
    assert.deepEqual(fetchCell.faults.report().fatalErrors,[]);
    const moving=fetchCell.faults.navigate(origin+"/__fault-fixture/replacement",{waitUntil:"domcontentloaded"});
    await fetchCell.replacementRequested;
    let cancelled;
    try{cancelled=await oldDocument.evaluate(handle=>handle.request())}finally{release();release=undefined}
    await moving;
    const report=await finalizeBrowserFaultObservation(fetchCell.context,fetchCell.faults);
    receipt.fetchNavigationControl={control,cancelled,probeRequests:fetchCell.probeRequests,report};
    assert.deepEqual(cancelled,{status:0,events:["handled-network-error"]});
    assert.equal(fetchCell.probeRequests,1,"the replacement-phase Fetch refusal must happen before the fixture receiver");
    assert.equal(report.pageErrors.length,1);assert.equal(report.domFaults.length,0);
    assert.equal(report.pageErrors[0].name,"Fetch API cannot load https");
    assert.equal(report.diagnosticCount,1);assert.deepEqual(report.fatalErrors,[]);assert.deepEqual(fetchCell.unexpected,[]);
   }finally{release?.();release=undefined;await fetchCell.context.close()}

   // An intercepted access-denied transport failure in a stationary document
   // must remain fatal even when the application's Fetch rejection is handled.
   // route.fulfill is not a valid CORS-negative fixture in WebKit interception.
   const stationary=await fixture(challengeProbe,{rejectProbe:true});
   try{
    const result=await stationary.page.evaluate(async url=>{
     try{const response=await fetch(url);return {status:response.status,events:["loaded"]}}
     catch{return {status:0,events:["handled-network-error"]}}
    },challengeProbe);
    const report=await finalizeBrowserFaultObservation(stationary.context,stationary.faults);
    receipt.stationaryFetchFailureControl={fault:"INTERCEPTED_ACCESS_DENIED",result,probeRequests:stationary.probeRequests,report};
    assert.deepEqual(result,{status:0,events:["handled-network-error"]});assert.equal(stationary.probeRequests,1);
    assert.ok(report.pageErrors.length>0,"a stationary transport failure must be observed by the native instrument");
    assert.equal(report.domFaults.length,0,"the handled rejection is distinct from an uncaught application failure");
    assert.ok(report.pageErrors.some(error=>error.name==="Fetch API cannot load https"&&error.navigationId===null));
    assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);assert.deepEqual(stationary.unexpected,[]);
   }finally{await stationary.context.close()}
  }
 }catch(error){receipt.failure={name:error.name,message:error.message,stack:error.stack}}
 finally{release?.();await browser?.close()}
 return receipt;
}
