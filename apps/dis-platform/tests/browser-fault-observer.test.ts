import assert from "node:assert/strict";
import test from "node:test";
import {createBrowserFaultLedger,finalizeBrowserFaultObservation,publicChunkAsset} from "./e2e/browser-fault-observer.mjs";

const origin="https://www.dynamicintel.io";
const probe="https://1-synthetic-p.client.protect.clerk.com:8443/ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj/probe";
const challengeProbe="https://1-synthetic-request-p.client.protect.clerk.com/ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj/c/1-synthetic-request/probe";
const client="https://clerk.dynamicintel.io/v1/client?__clerk_api_version=2026-11-18&_clerk_js_version=6.50.1&_clerk_retry_attempt=1";
function native(url=probe,kind="XMLHttpRequest"){
 const name=kind+" cannot load https";
 const first=kind+" cannot load "+url+" due to access control checks.";
 return {name,message:first.slice(name.length+2),stack:first+"\n    at provider (https://clerk.dynamicintel.io/clerk.js:1:2)"};
}
function setup(engine="webkit"){
 const ledger=createBrowserFaultLedger({engine});
 ledger.observeDocument({kind:"document",documentId:"first",origin});
 const navigation=ledger.beginNavigation(origin+"/?focus=next");
 return {ledger,navigation};
}
function finish(ledger:ReturnType<typeof createBrowserFaultLedger>,navigation:number,extra={}){
 ledger.observeDocument({kind:"pagehide",documentId:"first",origin});
 ledger.observeDocument({kind:"document",documentId:"second",origin});
 ledger.endNavigation(navigation,{status:200,finalOrigin:origin,documentId:"second",...extra});
 return ledger.report();
}
function withError(error=native(),engine="webkit"){
 const {ledger,navigation}=setup(engine);
 ledger.observeDocument({kind:"beforeunload",documentId:"first",origin});
 ledger.observePageError(error);
 return finish(ledger,navigation);
}

test("exact observed WebKit diagnostics retain full evidence while DOM faults remain separate",()=>{
 for(const url of [probe,probe.replace(":8443",":18443"),probe.replace(":8443",":2082"),probe.replace(":8443",":992"),client]){
  for(const kind of ["XMLHttpRequest","Fetch API"]){
   const error=native(url,kind),report=withError(error);
   assert.equal(report.diagnosticCount,1);assert.deepEqual(report.fatalErrors,[]);
   assert.equal(report.pageErrors[0].name,error.name);assert.equal(report.pageErrors[0].message,error.message);
   assert.equal(report.pageErrors[0].stack,error.stack);
   assert.equal(report.navigations[0].completed,true);
  }
 }
});

test("challenge-specific Fetch probes require the exact host-bound path and default HTTPS port",()=>{
 const report=withError(native(challengeProbe,"Fetch API"));
 assert.equal(report.diagnosticCount,1);assert.deepEqual(report.fatalErrors,[]);
 assert.equal(report.pageErrors[0].stack,native(challengeProbe,"Fetch API").stack);
 assert.equal(withError(native(challengeProbe,"XMLHttpRequest")).diagnosticCount,0,"the new observation was Fetch, not an unobserved XHR contract");
 for(const url of [
  challengeProbe.replace("/c/1-synthetic-request/","/c/different-request/"),
  challengeProbe.replace("/c/1-synthetic-request/","/c/1-synthetic-request/extra/"),
  challengeProbe.replace("/c/1-synthetic-request/","/c//"),
  challengeProbe.replace("/c/1-synthetic-request/","/c/1-synthetic%2Drequest/"),
  challengeProbe.replace("/c/1-synthetic-request/","/c/1-synthetic-request%2Fextra/"),
  challengeProbe.replace(".com/",".com:8443/"),
  challengeProbe.replace("-p.client.","-q.client."),
  challengeProbe.replace(".clerk.com/",".clerk.com.attacker.invalid/"),
  challengeProbe.replace("ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj","ins_anotherPublicInstance"),
  challengeProbe.replace("/probe","/sign_in"),challengeProbe+"?token=private",challengeProbe+"#fragment",
  challengeProbe.replace("https://","http://"),challengeProbe.replace("https://","https://user:secret@"),
 ]){
  const rejected=withError(native(url,"Fetch API"));
  assert.equal(rejected.diagnosticCount,0,url);assert.equal(rejected.fatalErrors.length,1,url);
 }
});

test("challenge probe classification never suppresses stationary, failed-navigation, auth or application faults",()=>{
 const error=native(challengeProbe,"Fetch API");
 for(const engine of ["chromium","firefox","unknown"])assert.equal(withError(error,engine).fatalErrors.length,1);
 const idle=createBrowserFaultLedger({engine:"webkit"});
 idle.observeDocument({kind:"document",documentId:"first",origin});idle.observePageError(error);
 assert.equal(idle.report().diagnosticCount,0);assert.equal(idle.report().fatalErrors.length,1);
 for(const kind of ["no-beforeunload","wrong-document","after-pagehide","failed-navigation","dom-rejection"]){
  const {ledger,navigation}=setup();
  if(kind!=="no-beforeunload")ledger.observeDocument({kind:"beforeunload",documentId:kind==="wrong-document"?"foreign":"first",origin});
  if(kind==="after-pagehide")ledger.observeDocument({kind:"pagehide",documentId:"first",origin});
  ledger.observePageError(error);
  if(kind==="dom-rejection")ledger.observeDocument({kind:"unhandledrejection",documentId:"first",origin,message:"Actual provider promise rejection"});
  const report=finish(ledger,navigation,kind==="failed-navigation"?{status:503}:{});
  assert.ok(report.fatalErrors.length>0,kind);
  assert.equal(report.diagnosticCount,kind==="dom-rejection"?1:0,kind);
 }
 for(const url of ["https://clerk.dynamicintel.io/v1/client/sign_ins","https://www.dynamicintel.io/api/council","https://openrouter.ai/api/v1/chat/completions"]){
  const report=withError(native(url,"Fetch API"));assert.equal(report.diagnosticCount,0);assert.equal(report.fatalErrors.length,1);
 }
});

test("all other engines and every real exception or unhandled rejection remain fatal",()=>{
 for(const engine of ["chromium","firefox","unknown"])assert.equal(withError(native(),engine).fatalErrors.length,1);
 for(const kind of ["error","unhandledrejection"]){
  const {ledger,navigation}=setup();
  ledger.observeDocument({kind:"beforeunload",documentId:"first",origin});
  ledger.observePageError(native());
  ledger.observeDocument({kind,documentId:"first",origin,message:"actual uncaught failure"});
  const report=finish(ledger,navigation);
  assert.equal(report.diagnosticCount,1);assert.equal(report.domFaults.length,1);assert.equal(report.fatalErrors.length,1);
 }
});

test("matching text alone, missing stack, changed name and ordinary provider errors cannot qualify",()=>{
 for(const error of [
  {...native(),name:"Error"},{...native(),stack:""},{...native(),message:"other error"},
  {...native(),stack:"Error: "+native().stack},
  {name:"TypeError",message:"Failed to fetch",stack:"TypeError: Failed to fetch"},
 ]){const report=withError(error);assert.equal(report.diagnosticCount,0);assert.equal(report.fatalErrors.length,1);}
});

test("foreign or malformed destinations, ports, paths and credential-bearing URLs remain fatal",()=>{
 for(const url of [
  probe.replace(".clerk.com", ".clerk.com.attacker.invalid"),
  probe.replace("1-synthetic-p.client", "client"),probe.replace(":8443",":443"),probe.replace(":8443",":9443"),
  probe.replace("/probe","/another"),probe+"?token=private",probe+"#fragment",probe.replace("https://","https://user:secret@"),
  probe.replace("ins_3LMX7aogSHeaTtYQuRpc3VOo7Yj","ins_anotherPublicInstance"),
  client.replace("clerk.dynamicintel.io","clerk.other.invalid"),client.replace("/v1/client","/v1/client/other"),
  client+"&token=private",client+"&_clerk_retry_attempt=2",client.replace("6.50.1","arbitrary"),
  "https://www.dynamicintel.io/api/workspaces", "https://clerk.dynamicintel.io/v1/client",
 ]){const report=withError(native(url));assert.equal(report.diagnosticCount,0,url);assert.equal(report.fatalErrors.length,1,url);}
});

test("lifecycle proof must bracket the error in the same departing main document",()=>{
 for(const kind of ["no-beforeunload","wrong-document","iframe-only","after-pagehide"]){
  const {ledger,navigation}=setup();
  if(kind!=="no-beforeunload")ledger.observeDocument({kind:"beforeunload",documentId:kind==="wrong-document"?"foreign":"first",origin},kind!=="iframe-only");
  if(kind==="after-pagehide")ledger.observeDocument({kind:"pagehide",documentId:"first",origin});
  ledger.observePageError(native());
  if(kind!=="after-pagehide")ledger.observeDocument({kind:"pagehide",documentId:"first",origin});
  ledger.observeDocument({kind:"document",documentId:"second",origin});
  ledger.endNavigation(navigation,{status:200,finalOrigin:origin,documentId:"second"});
  assert.equal(ledger.report().diagnosticCount,0,kind);assert.equal(ledger.report().fatalErrors.length,1,kind);
 }
});

test("errors outside replacement, failed navigation and changed document origin stay fatal",()=>{
 const idle=createBrowserFaultLedger({engine:"webkit"});idle.observeDocument({kind:"document",documentId:"first",origin});idle.observePageError(native());
 assert.equal(idle.report().fatalErrors.length,1);
 for(const extra of [{status:500},{finalOrigin:"https://other.invalid"},{documentId:"first"},{documentId:"unwitnessed"}]){
  const {ledger,navigation}=setup();ledger.observeDocument({kind:"beforeunload",documentId:"first",origin});ledger.observePageError(native());
  const report=finish(ledger,navigation,extra);assert.equal(report.diagnosticCount,0);assert.ok(report.fatalErrors.length>0);
 }
});

test("missing instrumentation and unfinished navigation fail closed; child-frame faults remain fatal",()=>{
 const empty=createBrowserFaultLedger({engine:"webkit"});assert.equal(empty.report().fatalErrors.length,1);
 const {ledger,navigation}=setup();assert.throws(()=>ledger.beginNavigation(origin),/Overlapping/);
 assert.throws(()=>ledger.endNavigation(navigation+1,{}),/does not match/);
 assert.equal(ledger.report().fatalErrors.length,1);
 ledger.observeDocument({kind:"error",documentId:"child",origin:"https://clerk.dynamicintel.io",message:"child exception"},false);
 const report=finish(ledger,navigation);assert.equal(report.domFaults.length,1);assert.equal(report.fatalErrors.length,1);
});

test("the final report waits for context closure and retains faults arriving after an earlier clean report",async()=>{
 const ledger=createBrowserFaultLedger({engine:"webkit"});
 ledger.observeDocument({kind:"document",documentId:"first",origin});
 assert.deepEqual(ledger.report().fatalErrors,[]);
 const context={async close(){
  await Promise.resolve();
  ledger.observeDocument({kind:"error",documentId:"first",origin,message:"late actual error"});
  ledger.observePageError({name:"Error",message:"late actual error",stack:"Error: late actual error"});
 }};
 const report=await finalizeBrowserFaultObservation(context,ledger);
 assert.equal(report.domFaults.length,1);assert.equal(report.pageErrors.length,1);assert.equal(report.fatalErrors.length,2);
 assert.deepEqual(JSON.parse(JSON.stringify(report)).fatalErrors,report.fatalErrors,"the retained report must preserve the fatal verdict");
});

test("failed context closure cannot produce a clean final observation",async()=>{
 const ledger=createBrowserFaultLedger({engine:"webkit"});
 ledger.observeDocument({kind:"document",documentId:"first",origin});
 const report=await finalizeBrowserFaultObservation({async close(){throw new Error("synthetic close failure")}},ledger);
 assert.equal(report.fatalErrors.length,1);assert.equal(report.fatalErrors[0].kind,"OBSERVATION_CLOSE_FAILURE");
 assert.equal(report.fatalErrors[0].message,"synthetic close failure");
 assert.match(report.instrumentationFailures[0],/did not close successfully/);
});

test("production chunk observations retain bounded public cache evidence without query values or diagnostic exemptions",()=>{
 const path="/_next/static/chunks/app_abcdef.js";
 assert.deepEqual(publicChunkAsset("https://www.dynamicintel.io"+path+"?v=sensitive", "script"),{origin:"https://www.dynamicintel.io",path,queryPresent:true});
 assert.deepEqual(publicChunkAsset("https://dynamicintel.io"+path,"script"),{origin:"https://dynamicintel.io",path,queryPresent:false});
 for(const url of ["https://other.example"+path,"https://www.dynamicintel.io/api/private","https://u:p@www.dynamicintel.io"+path,"https://www.dynamicintel.io"+path+"#fragment"])assert.equal(publicChunkAsset(url,"script"),null);
 assert.equal(publicChunkAsset("https://www.dynamicintel.io"+path,"fetch"),null);
 assert.equal(publicChunkAsset("http://127.0.0.1:3000"+path,"script"),null);
 assert.ok(publicChunkAsset("http://127.0.0.1:3000"+path,"script","http://127.0.0.1:3000"));
 assert.equal(publicChunkAsset("https://other.example"+path,"script","https://other.example"),null);
 const ledger=createBrowserFaultLedger({engine:"chromium"});
 ledger.observeDocument({kind:"document",documentId:"document",origin:"https://www.dynamicintel.io"});
 ledger.markAssetObservationReady();
 ledger.observeAsset({kind:"response",id:1,path,status:404,cache:{"cache-control":"no-store"}});
 ledger.observeAsset({kind:"requestfailed",id:2,path,failure:"net::ERR_FAILED"});
 ledger.observePageError(new Error("ChunkLoadError: actual uncaught error"));
 const report=ledger.report();
 assert.equal(report.assetObservationReady,true);assert.equal(report.assetNetwork.length,2);
 assert.equal(report.assetNetwork[0].status,404);
 assert.equal(report.pageErrors[0].classification,"UNRECOGNIZED_PAGE_ERROR");
 assert.equal(report.fatalErrors.length,1);
});
