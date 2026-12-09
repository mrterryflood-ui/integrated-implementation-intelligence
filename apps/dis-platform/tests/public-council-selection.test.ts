import test from "node:test";
import assert from "node:assert/strict";
import { publicCouncilSelection } from "../lib/public-council-selection";
import { publicRpliceReview } from "../lib/public-rplice-review";
import { MEMBERS } from "../lib/council";
import { assemble } from "../lib/council-assembly";
import { LENS_PROFILES, lensProfile, publicLensName } from "../lib/council-lens-profiles";

const question="How can public clinics understand missed appointments?";
test("a solo choice follows the user's lens and reading depth",()=>{
 const {framing,report}=publicCouncilSelection(question,{selectionMode:"custom",primaryMode:"solo",selected:["deming"],challengeEnabled:false,depth:"Quick"});
 assert.equal(report.primary[0].id,"deming");assert.equal(report.primary.length,1);
 assert.equal(report.primary[0].name,"Quality systems lens");
 assert.deepEqual(framing.perspectives,[report.primary[0].perspective]);assert.deepEqual(framing.challengePerspectives,[]);
 assert.equal(framing.depth,"Quick");
 assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",selected:["no-such-member"]}));
});
test("every named profile supplies a canonical identity, attributed method and explicit limit",()=>{
 assert.equal(Object.keys(LENS_PROFILES).length,10);
 for(const [id,profile] of Object.entries(LENS_PROFILES)){
  assert.equal(profile.name,MEMBERS.find(member=>member.id===id)?.name,id);
  for(const field of [profile.discipline,profile.bio,profile.method,profile.methodSourceLabel,profile.methodLimit])assert.ok(field.trim().length>10,id);
  assert.equal(new URL(profile.source).protocol,"https:",id);
  assert.equal(new URL(profile.methodSource).protocol,"https:",id);
  assert.equal(profile.checkedOn,"2026-12-08");
 }
 assert.match(lensProfile("hypatia")!.methodLimit,/NASA, not a reconstructed Hypatia procedure/);
 assert.match(lensProfile("sarah-lord")!.methodLimit,/Proctor and colleagues, not a personal assessment by Lord/);
 assert.match(lensProfile("marcelo-claure")!.methodLimit,/organization's stated approach, not Claure's personal advice/);
 assert.match(lensProfile("sheryl-sandberg")!.methodLimit,/not Sandberg participating/);
});
test("inherited and unknown profile keys cannot acquire a named authority",()=>{
 for(const id of ["__proto__","constructor","toString","hasOwnProperty","unreviewed"]){
  assert.equal(lensProfile(id),undefined,id);
  assert.equal(publicLensName(id,"Quality systems"),"Quality systems lens",id);
  assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",primaryMode:"solo",selected:[id]}),/Choose a listed Council perspective/);
 }
});
test("all registry choices retain internal IDs and framing while unsupported public names become neutral",()=>{
 const original=structuredClone(MEMBERS);
 for(const member of MEMBERS){
  const {report,framing}=publicCouncilSelection(question,{selectionMode:"custom",primaryMode:"solo",selected:[member.id],challengeEnabled:false});
  assert.equal(report.primary[0].id,member.id);
  assert.equal(report.primary[0].perspective,member.lens);
  assert.deepEqual(framing.perspectives,[member.lens]);
  const reviewed=lensProfile(member.id);
  assert.equal(report.primary[0].name,reviewed?.name||`${member.domain} lens`);
  if(!reviewed)assert.ok(!JSON.stringify(report).includes(member.name),member.id);
 }
 assert.deepEqual(MEMBERS,original,"public projection must not rename the internal model registry");
});
test("public projection preserves automatic order and paired anchors without a participant claim",()=>{
 const roster=assemble({prompt:question});
 const {report,framing}=publicCouncilSelection(question,{});
 assert.deepEqual(report.primary.map(member=>member.id),roster.primary.map(member=>member.id));
 assert.deepEqual(report.red.map(member=>member.id),roster.red.map(member=>member.id));
 assert.deepEqual(report.primary.slice(0,2).map(member=>member.id),["socrates","hypatia"]);
 assert.deepEqual(report.selection.reasons,roster.reasons);
 assert.deepEqual(framing.perspectives,roster.primary.map(member=>member.lens));
 assert.deepEqual(framing.challengePerspectives,roster.red.map(member=>member.lens));
 assert.match(report.selection.ancientPair,/educational references/);
 assert.match(report.selection.ancientPair,/No historical person is participating/);
 assert.match(report.assurance,/do not participate or endorse/);
 assert.match(report.assurance,/No independent AI model execution or verified consensus has occurred/);
});
test("manual challenge labels and public selection errors describe perspectives",()=>{
 const {report}=publicCouncilSelection(question,{selectionMode:"custom",selected:["deming"],redMode:"manual",redSelected:["katherine-johnson"]});
 assert.deepEqual(report.primary.map(member=>member.id),["socrates","hypatia","deming"]);
 assert.equal(report.primary[2].name,"Quality systems lens");
 assert.equal(report.red[0].id,"katherine-johnson");
 assert.equal(report.red[0].name,"Mathematics lens");
 assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",selected:MEMBERS.slice(0,13).map(member=>member.id)}),/at most 12 selected perspectives/);
 assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",selected:[]}),/Choose perspectives or switch/);
 assert.throws(()=>publicCouncilSelection(question,{selectionMode:"custom",selected:["deming"],redMode:"manual",redSelected:["deming"]}),/cannot repeat a primary perspective/);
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
