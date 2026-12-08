import assert from "node:assert/strict";
import test from "node:test";
import {createBrowserFaultLedger} from "./e2e/browser-fault-observer.mjs";
import {runHeldReplacement} from "./e2e/candidate-rsc-fault-contract.mjs";

const origin="http://127.0.0.1:3473";
const initial=origin+"/marketplace?_rsc=BFND6bWM-Z8CYZJK";
const refused=origin+"/marketplace?_rsc=gFXqptchOOx1IpZv";
function native(url=refused){
 const protocol=new URL(url).protocol.slice(0,-1),name="Fetch API cannot load "+protocol;
 const first="Fetch API cannot load "+url+" due to access control checks.";
 return {name,message:first.slice(name.length+2),stack:first+"\n    at C ("+origin+"/_next/static/chunks/0rbx4nims97sy.js:1:32508)"};
}
function setup({engine="webkit",network=true,prefetch=true,response=true,finished=true}={}){
 const ledger=createBrowserFaultLedger({engine,candidateRscOrigin:origin});
 if(network)ledger.markNetworkObservationReady();
 ledger.observeDocument({kind:"document",documentId:"departing",origin});
 if(prefetch){
  ledger.observeNetwork({kind:"request",id:1,url:initial,method:"GET",prefetch:"1"});
  if(response)ledger.observeNetwork({kind:"response",id:1,url:initial,status:200});
  if(finished)ledger.observeNetwork({kind:"requestfinished",id:1,url:initial});
 }
 const navigation=ledger.beginNavigation(origin+"/council","reload");
 return {ledger,navigation};
}
function finish(ledger:ReturnType<typeof createBrowserFaultLedger>,navigation:number,extra={}){
 ledger.observeDocument({kind:"pagehide",documentId:"departing",origin});
 ledger.observeDocument({kind:"document",documentId:"replacement",origin});
 ledger.endNavigation(navigation,{status:200,documentId:"replacement",finalOrigin:origin,...extra});
 return ledger.report();
}

test("candidate RSC classification requires the independently observed native replacement chain and keeps raw bytes",()=>{
 const {ledger,navigation}=setup();
 ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});
 const error=native();ledger.observePageError(error);
 const report=finish(ledger,navigation);
 assert.equal(report.diagnosticCount,1);assert.deepEqual(report.fatalErrors,[]);
 assert.equal(report.pageErrors[0].classification,"WEBKIT_CANDIDATE_RSC_REPLACEMENT_DIAGNOSTIC");
 assert.equal(report.pageErrors[0].name,error.name);assert.equal(report.pageErrors[0].message,error.message);
 assert.equal(report.pageErrors[0].stack,error.stack);assert.equal(report.network.length,3);
 assert.equal(report.navigations[0].kind,"reload");
});

test("the candidate extension requires an explicit loopback origin and never broadens the public monitor",()=>{
 for(const candidateRscOrigin of ["https://www.dynamicintel.io","http://localhost:3473","http://127.0.0.1","http://127.0.0.1:3473/","http://user:password@127.0.0.1:3473","invalid"])
  assert.throws(()=>createBrowserFaultLedger({engine:"webkit",candidateRscOrigin}),/explicit loopback origin/);
 const ledger=createBrowserFaultLedger({engine:"webkit"});
 ledger.observeDocument({kind:"document",documentId:"departing",origin});
 const navigation=ledger.beginNavigation(origin+"/council");
 ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
 assert.equal(finish(ledger,navigation).diagnosticCount,0);
});

test("stationary, other-engine, popup, incomplete and failed replacement diagnostics remain fatal",()=>{
 for(const engine of ["chromium","firefox","unknown"]){
  const {ledger,navigation}=setup({engine});ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
  const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
 }
 for(const kind of ["stationary","no-beforeunload","wrong-document","iframe-only","after-pagehide","popup","failed","foreign-origin","same-document","incomplete"]){
  const {ledger,navigation}=setup();
  if(kind!=="no-beforeunload")ledger.observeDocument({kind:"beforeunload",documentId:kind==="wrong-document"?"other":"departing",origin},kind!=="iframe-only");
  if(kind==="after-pagehide")ledger.observeDocument({kind:"pagehide",documentId:"departing",origin});
  if(kind==="stationary")finish(ledger,navigation);
  ledger.observePageError(native(),kind!=="popup");
  const extra=kind==="failed"?{status:503}:kind==="foreign-origin"?{finalOrigin:"https://other.invalid"}:kind==="same-document"?{documentId:"departing"}:{};
  const report=["stationary","incomplete"].includes(kind)?ledger.report():finish(ledger,navigation,extra);
  assert.equal(report.diagnosticCount,0,kind);assert.ok(report.fatalErrors.length>0,kind);
 }
});

test("only exact observed public RSC paths and query shape qualify",()=>{
 for(const url of [
  origin+"/api/council?_rsc=gFXqptchOOx1IpZv",origin+"/api/workspaces?_rsc=gFXqptchOOx1IpZv",origin+"/council?_rsc=gFXqptchOOx1IpZv",
  refused.replace("127.0.0.1","127.0.0.2"),refused.replace(":3473",":3474"),refused.replace("http:","https:"),
  refused.replace("marketplace","marketplace/"),refused.replace("marketplace","%6Darketplace"),
  refused+"&other=1",refused+"&_rsc=gFXqptchOOx1IpZv",refused+"#fragment",refused.replace("?_rsc=","?x="),
  refused.replace("gFXqptchOOx1IpZv","short"),refused.replace("gFXqptchOOx1IpZv","%67FXqptchOOx1IpZv"),
  refused.replace("http://","http://user:secret@"),
 ]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native(url));
  const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0,url);assert.ok(report.fatalErrors.length>0,url);
 }
});

test("missing successful prefetch evidence and actual requests for the refused URL fail closed",()=>{
 for(const options of [{network:false},{prefetch:false},{response:false},{finished:false}]){
  const {ledger,navigation}=setup(options);ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
  const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
 }
 const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});
 ledger.observeNetwork({kind:"request",id:2,url:refused,method:"GET",prefetch:"1"});ledger.observePageError(native());
 const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
});

test("native-shaped actual exceptions or rejections cannot be discounted, including child documents",()=>{
 for(const kind of ["error","unhandledrejection"]){
  for(const mainFrame of [true,false]){
   const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});
   ledger.observePageError(native());
   ledger.observeDocument({kind,documentId:mainFrame?"departing":"child",origin,message:native().message,stack:native().stack},mainFrame);
   const report=finish(ledger,navigation);assert.ok(report.fatalErrors.length>0);assert.equal(report.domFaults.length,1);
   if(mainFrame)assert.equal(report.diagnosticCount,0);
  }
 }
});

test("late network evidence revises an earlier clean classification through the final observation",()=>{
 for(const kind of ["request","response","requestfailed"]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
  ledger.observeNetwork({kind,id:2,url:refused,method:"GET",prefetch:"1",status:403});
  const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0,kind);assert.ok(report.fatalErrors.length>0,kind);
 }
 for(const requestStartedAt of [undefined,-1,0,Date.now()-10000]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
  assert.equal(finish(ledger,navigation).diagnosticCount,1);
  // Delivery after a new document was observed cannot assign an old or
  // unknown-timing request to that new document merely by callback order.
  ledger.observeNetwork({kind:"request",id:2,url:refused,method:"GET",prefetch:"1",requestStartedAt});
  const final=ledger.report();assert.equal(final.diagnosticCount,0);assert.ok(final.fatalErrors.length>0);
 }
 for(const offset of [0,0.1,0.5,0.999]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
  const prior=finish(ledger,navigation);
  ledger.observeNetwork({kind:"request",id:2,url:refused,requestStartedAt:prior.navigations[0].pageHideAt+offset});
  assert.equal(ledger.report().diagnosticCount,0,"same-millisecond timing is ambiguous: "+offset);
  assert.ok(ledger.report().fatalErrors.length>0);
 }
 const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(native());
 const before=finish(ledger,navigation),requestStartedAt=before.navigations[0].pageHideAt+1;
 ledger.observeNetwork({kind:"request",id:2,url:refused,method:"GET",prefetch:"1",requestStartedAt:0});
 assert.equal(ledger.report().diagnosticCount,0,"unresolved initial WebKit timing is not proof");
 ledger.observeNetwork({kind:"response",id:2,url:refused,status:200,requestStartedAt});
 assert.equal(ledger.report().diagnosticCount,1,"a proven later-document request is a distinct network operation");
 ledger.observeNetwork({kind:"requestfinished",id:2,url:refused,requestStartedAt:requestStartedAt+2});
 assert.equal(ledger.report().diagnosticCount,0,"contradictory timestamps cannot prove a later operation");
});

test("a failed replacement navigation is observed immediately and releases the receiver",async()=>{
 let released=false;
 const cell={faults:{navigate:()=>Promise.reject(new Error("Synthetic navigation closed"))},requested:new Promise(()=>{}),state:{release(){released=true}}};
 await assert.rejects(runHeldReplacement(cell,origin,()=>Promise.resolve(),25),/Synthetic navigation closed/);
 assert.equal(released,true);
});

test("missing receiver startup, a hung old-document operation and completion each time out and release",async()=>{
 for(const kind of ["startup","operation","completion"]){
  let releaseNavigation:()=>void=()=>{},released=false;
  const moving=new Promise<void>(resolve=>{releaseNavigation=resolve});
  const cell={faults:{navigate:()=>moving},requested:kind==="startup"?new Promise(()=>{}):Promise.resolve(),
   state:{release(){released=true;if(kind!=="completion")releaseNavigation()}}};
  const operation=kind==="operation"?()=>new Promise(()=>{}):()=>Promise.resolve();
  await assert.rejects(runHeldReplacement(cell,origin,operation,25),/Observer control timed out:/,kind);
  assert.equal(released,true,kind);releaseNavigation();
 }
});

test("a failing old-document operation retains its cause and still completes replacement cleanup",async()=>{
 let releaseNavigation:()=>void=()=>{},released=false;
 const moving=new Promise<void>(resolve=>{releaseNavigation=resolve});
 const cell={faults:{navigate:()=>moving},requested:Promise.resolve(),state:{release(){released=true;releaseNavigation()}}};
 await assert.rejects(runHeldReplacement(cell,origin,()=>{throw new Error("Synthetic operation failure")},25),/Synthetic operation failure/);
 assert.equal(released,true);
});

test("malformed native signatures and non-Next or foreign stack frames remain fatal",()=>{
 for(const error of [
  {...native(),name:"Error"},{...native(),message:"other"},{...native(),stack:""},
  {...native(),stack:"Error: "+native().stack},
  {...native(),stack:native().stack.replace("/_next/static/chunks/","/application/")},
  {...native(),stack:native().stack.replace(origin+"/_next","http://127.0.0.2:3473/_next")},
  {...native(),stack:native().stack.replace(origin+"/_next","http://bad-host:invalid/_next")},
  {...native(),stack:native().stack.replace("0rbx4nims97sy.js","x.js")},
  {name:"Fetch API cannot load http",message:"/bad-host:",stack:"Fetch API cannot load http://bad-host:xxx due to access control checks."},
 ]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"departing",origin});ledger.observePageError(error);
  const report=finish(ledger,navigation);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
 }
});
