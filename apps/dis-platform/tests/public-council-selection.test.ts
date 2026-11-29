import test from "node:test";
import assert from "node:assert/strict";
import { publicCouncilSelection } from "../lib/public-council-selection";
import { publicRpliceReview } from "../lib/public-rplice-review";

const question="How can public clinics understand missed appointments?";
test("a solo choice follows the user's lens and reading depth",()=>{
 const {framing,report}=publicCouncilSelection(question,{selectionMode:"custom",primaryMode:"solo",selected:["deming"],challengeEnabled:false,depth:"Quick"});
 assert.equal(report.primary[0].id,"deming");assert.equal(report.primary.length,1);
 assert.deepEqual(framing.perspectives,[report.primary[0].perspective]);assert.deepEqual(framing.challengePerspectives,[]);
 assert.equal(framing.depth,"Quick");
 assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",selected:["no-such-member"]}));
});
test("a peer must acknowledge the requested framing before DIS displays its draft",async()=>{
 const {framing}=publicCouncilSelection(question,{depth:"Research"});
 const sources=[{id:"S1",title:"Fixture",abstract:"Illustrative only",url:"https://example.org/research"}];
 for(const accepted of [true,false]){
  const result=await publicRpliceReview(question,sources,"x".repeat(48),async(_url,init)=>{
   const body=JSON.parse(String(init?.body));assert.deepEqual(body.framing,framing);
   return Response.json({version:body.version,state:"REVIEW_DRAFT",requestId:body.requestId,provider:"Anthropic",model:"claude-sonnet-4-6",responseId:"msg_fixture",framingReceived:accepted,answer:"A provisional answer based on the supplied record [S1]."});
  },framing);
  assert.equal(result.state,accepted?"PUBLIC_AI_DRAFT_REVIEW_REQUIRED":"PEER_REVIEW_UNAVAILABLE");
 }
});
