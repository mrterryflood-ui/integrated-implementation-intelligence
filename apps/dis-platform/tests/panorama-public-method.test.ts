import test from "node:test";
import assert from "node:assert/strict";
import {dispatch} from "../app/api/mcp/dispatch";
import {panoramaPublicMethod} from "../lib/panorama-public-method";
import {researchPlanningDigest} from "../lib/research-planning-handoff";
const input={question:"Does augmented implementation support improve outcomes over usual practice?",population:"Adults in a proposed public comparative study",outcome:"Prespecified outcome",intervention:"Usual practice with coordination",comparator:"Usual practice",sourceReferences:["https://europepmc.org/article/MED/12345678"]};
test("Panorama public method uses the original inquiry audit and retains absent observations",()=>{
 const x=panoramaPublicMethod(input,()=>new Date("2026-11-30T00:00:00Z"));
 assert.equal(x.audit.status,"insufficient");assert.equal(x.audit.completeCount,1);assert.equal(x.audit.activeCount,3);assert.equal(x.audit.gateUnassessed.length,5);
 assert.equal(x.inputSha256,researchPlanningDigest(input));assert.match(x.brief,/PANORAMA/);assert.equal(x.authority.actionAuthorized,false);
 const {reviewSha256,...body}=x;assert.equal(reviewSha256,researchPlanningDigest(body));
 assert.throws(()=>panoramaPublicMethod({...input,sourceReferences:["https://evil.example/a"]}),/scholarly/);
 assert.throws(()=>panoramaPublicMethod({...input,question:"Question about MRN: 1234"}),/identifiers/);
});
test("MCP advertises and executes actual Panorama method, fails closed on unknown private fields",async()=>{
 const good:any=await dispatch({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"panorama_review_public_inquiry",arguments:input}});
 assert.equal(good.id,1);assert.equal(good.result.isError,false);
 const x=JSON.parse(good.result.content[0].text);assert.equal(x.schemaVersion,"panorama-public-method-review/v1");assert.equal(x.audit.status,"insufficient");
 const bad:any=await dispatch({jsonrpc:"2.0",id:2,method:"tools/call",params:{name:"panorama_review_public_inquiry",arguments:{...input,patientName:"synthetic"}}});assert.equal(bad.error.code,-32602);
});
