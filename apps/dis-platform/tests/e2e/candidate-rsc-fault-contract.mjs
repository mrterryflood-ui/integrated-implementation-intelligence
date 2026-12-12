import assert from "node:assert/strict";
import {createServer} from "node:http";
import {installBrowserFaultObserver,finalizeBrowserFaultObservation} from "./browser-fault-observer.mjs";

async function bounded(promise,label,timeoutMs=5000){
 let timer;
 try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Observer control timed out: "+label)),timeoutMs)})])}
 finally{clearTimeout(timer)}
}

// Observe rejection immediately, release the owned receiver on every failure,
// and bound startup, the old-document operation, and replacement completion.
// Exported for regression tests of failures that used to strand the fixture.
export async function runHeldReplacement(cell,origin,operation,timeoutMs=5000){
 const moving=cell.faults.navigate(origin+"/__fault-fixture/replacement",{waitUntil:"domcontentloaded",timeout:10000})
  .then(response=>({response}),error=>({error}));
 let result,failure;
 try{
  const started=await bounded(Promise.race([cell.requested.then(()=>({requested:true})),moving]),"replacement request",timeoutMs);
  if(started.error)throw started.error;
  if(!started.requested)throw new Error("Replacement completed before the owned receiver hold");
  result=await bounded(Promise.resolve().then(operation),"old-document operation",timeoutMs);
 }catch(error){failure=error}
 finally{
  cell.state.release();
  try{const ended=await bounded(moving,"replacement completion",timeoutMs);if(ended.error&&!failure)failure=ended.error}
  catch(error){failure??=error}
 }
 if(failure)throw failure;
 return result;
}

// A real loopback receiver, an intentionally held replacement document, and an
// ordinary handled Fetch isolate the WebKit loader signal. No application,
// provider, credential, external request, error filter, or prefetch change is
// involved. The actual Next candidate journey retains its own separate ledger.
export async function verifyCandidateRscFaultObservation(browserType){
 const receipt={kind:"SYNTHETIC_LOOPBACK_BROWSER_OBSERVER_CONTROLS",engine:browserType.name(),observedAt:new Date().toISOString(),
  externalNetworkRequests:null,observedRequests:[],positiveControls:null,replacementControls:[],stationaryDenial:null,
  failedReplacement:null,nativeShapedFaults:[],failure:null};
 let browser,active,server;
 const initialToken="BFND6bWM-Z8CYZJK",refusedToken="gFXqptchOOx1IpZv";
 const chunk="/_next/static/chunks/dis_rsc_control1.js";
 const html='<h1>Owned browser observation fixture</h1><script src="'+chunk+'"></script>';
 const script=`window.runObservedPrefetch=async function candidatePrefetch(url){
  try{const response=await fetch(url,{headers:{"next-router-prefetch":"1"}});await response.text();return {status:response.status,handled:false}}
  catch{return {status:0,handled:true}}
 };`;
 async function waitFor(predicate,label){
  const end=Date.now()+3000;
  while(!predicate()){
   if(Date.now()>end)throw new Error("Observer control timed out: "+label);
   await new Promise(resolve=>setTimeout(resolve,10));
  }
 }
 try{
  server=createServer(async(request,response)=>{
   const path=request.url;
   if(path==="/__fault-fixture/first"||path===chunk){
    response.writeHead(200,{"content-type":path===chunk?"application/javascript":"text/html"});
    response.end(path===chunk?script:html);return;
   }
   if(path==="/__fault-fixture/replacement"){
    const state=active;state.replacementRequested();await state.replacementRelease;
    response.writeHead(state.replacementStatus,{"content-type":"text/html"});response.end(html);return;
   }
   if(/^\/(?:marketplace)?\?_rsc=[A-Za-z0-9_-]{16}$/.test(path)){
    active.receiverRequests.push(path);response.writeHead(200,{"content-type":"text/x-component"});response.end("owned synthetic response");return;
   }
   active?.unexpected.push(path);response.writeHead(404);response.end("unrecognized fixture request");
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
  const origin="http://127.0.0.1:"+server.address().port;
  receipt.origin=origin;
  browser=await browserType.launch({headless:true});
  async function fixture(path="/marketplace",replacementStatus=200){
   const state={receiverRequests:[],unexpected:[],replacementStatus};
   state.replacementRelease=new Promise(resolve=>{state.release=resolve});
   const requested=new Promise(resolve=>{state.replacementRequested=resolve});
   active=state;
   const context=await browser.newContext(),page=await context.newPage();
   context.on("request",request=>receipt.observedRequests.push({url:request.url(),origin:new URL(request.url()).origin,method:request.method()}));
   const faults=await installBrowserFaultObserver(context,page,{engine:browserType.name(),candidateRscOrigin:origin});
   await faults.navigate(origin+"/__fault-fixture/first",{waitUntil:"domcontentloaded",timeout:10000});
   await page.waitForFunction(()=>typeof window.runObservedPrefetch==="function",null,{timeout:5000});
   const document=await page.evaluateHandle(()=>({request:window.runObservedPrefetch,
    fault(kind,native){return new Promise(resolve=>{
     setTimeout(()=>{const error=new Error(native.message);error.name=native.name;error.stack=native.stack;
      if(kind==="error")throw error;void Promise.reject(error);
     },0);setTimeout(resolve,30);
    })}}));
   const first=origin+path+"?_rsc="+initialToken,refused=origin+path+"?_rsc="+refusedToken;
   const control=await bounded(document.evaluate((handle,url)=>handle.request(url),first),"initial same-origin request");
   assert.deepEqual(control,{status:200,handled:false});
   await waitFor(()=>faults.report().network.some(event=>event.kind==="requestfinished"&&event.url===first),"initial prefetch receiver completion");
   assert.deepEqual(faults.report().fatalErrors,[]);
   return {context,page,faults,document,state,requested,first,refused,control};
  }
  const positive=await fixture();
  try{
   await positive.page.evaluate(()=>{
    setTimeout(()=>{throw new Error("Candidate observation exception control")},0);
    setTimeout(()=>{void Promise.reject(new Error("Candidate observation rejection control"))},0);
   });
   await waitFor(()=>positive.faults.report().domFaults.length===2,"exception and rejection controls");
   const report=await finalizeBrowserFaultObservation(positive.context,positive.faults);
   receipt.positiveControls=report;
   assert.equal(report.domFaults.length,2);assert.equal(report.pageErrors.length,2);
   assert.equal(report.diagnosticCount,0);assert.equal(report.fatalErrors.length,4);
   assert.deepEqual(positive.state.unexpected,[]);
  }finally{positive.state.release();await positive.context.close()}

  if(browserType.name()==="webkit"){
   for(const path of ["/","/marketplace"]){
    const cell=await fixture(path);
    try{
     const refused=await runHeldReplacement(cell,origin,()=>cell.document.evaluate((handle,url)=>handle.request(url),cell.refused));
     const report=await finalizeBrowserFaultObservation(cell.context,cell.faults);
     receipt.replacementControls.push({path,control:cell.control,refused,receiverRequests:cell.state.receiverRequests,report});
     assert.deepEqual(refused,{status:0,handled:true});
     assert.deepEqual(cell.state.receiverRequests,[path+"?_rsc="+initialToken],"the new replacement-phase request must be refused before server ingress");
     assert.equal(report.pageErrors.length,1);assert.equal(report.domFaults.length,0);assert.equal(report.diagnosticCount,1);
     assert.equal(report.pageErrors[0].classification,"WEBKIT_CANDIDATE_RSC_REPLACEMENT_DIAGNOSTIC");
     assert.deepEqual(report.fatalErrors,[]);assert.deepEqual(cell.state.unexpected,[]);
    }finally{cell.state.release();await cell.context.close()}
   }
   const stationary=await fixture();
   try{
    await stationary.context.route(stationary.refused,route=>route.abort("accessdenied"));
    const refused=await bounded(stationary.document.evaluate((handle,url)=>handle.request(url),stationary.refused),"stationary denied request");
    const report=await finalizeBrowserFaultObservation(stationary.context,stationary.faults);
    receipt.stationaryDenial={kind:"INTENTIONAL_INTERCEPTED_ACCESS_DENIAL",refused,report};
    assert.deepEqual(refused,{status:0,handled:true});assert.ok(report.pageErrors.length>0);
    assert.equal(report.domFaults.length,0);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
    assert.ok(report.network.some(event=>event.kind==="request"&&event.url===stationary.refused));
    assert.deepEqual(stationary.state.unexpected,[]);
   }finally{stationary.state.release();await stationary.context.close()}

   const failed=await fixture("/marketplace",503);
   try{
    await runHeldReplacement(failed,origin,()=>failed.document.evaluate((handle,url)=>handle.request(url),failed.refused));
    const report=await finalizeBrowserFaultObservation(failed.context,failed.faults);receipt.failedReplacement=report;
    assert.equal(report.navigations.at(-1).completed,false);assert.equal(report.pageErrors.length,1);
    assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);assert.deepEqual(failed.state.unexpected,[]);
   }finally{failed.state.release();await failed.context.close()}

   for(const kind of ["error","unhandledrejection"]){
    const cell=await fixture();
    try{
     await runHeldReplacement(cell,origin,async()=>{
      await cell.document.evaluate((handle,url)=>handle.request(url),cell.refused);
      const native=cell.faults.report().pageErrors[0];assert.ok(native,"native diagnostic must precede the shaped genuine fault");
      await cell.document.evaluate((handle,{kind,native})=>handle.fault(kind,native),{kind,native});
      await waitFor(()=>cell.faults.report().domFaults.some(event=>event.kind===kind),"native-shaped "+kind);
     });
     const report=await finalizeBrowserFaultObservation(cell.context,cell.faults);receipt.nativeShapedFaults.push({kind,report});
     assert.equal(report.domFaults.length,1);assert.ok(report.pageErrors.length>=2);
     assert.equal(report.diagnosticCount,0,"a corresponding document fault prevents native replacement classification");
     assert.ok(report.fatalErrors.length>=3);assert.deepEqual(cell.state.unexpected,[]);
    }finally{cell.state.release();await cell.context.close()}
   }
  }
 }catch(error){receipt.failure={name:error.name,message:error.message,stack:error.stack}}
 finally{
  active?.release();await browser?.close();server?.closeAllConnections();
  await new Promise(resolve=>server?server.close(resolve):resolve());
  receipt.externalNetworkRequests=receipt.observedRequests.filter(request=>request.origin!==receipt.origin).length;
  if(receipt.externalNetworkRequests>0&&!receipt.failure)receipt.failure={name:"UnexpectedExternalRequest",message:"Owned browser controls attempted an external request"};
 }
 return receipt;
}
