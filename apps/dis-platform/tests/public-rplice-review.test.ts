import test from "node:test";
import assert from "node:assert/strict";
import { publicRpliceReview, peerReviewPermitted } from "../lib/public-rplice-review";

const token = "x".repeat(48);
const sources = [{id:"S1", title:"Program adoption", abstract:"Illustrative program adoption research.", url:"https://doi.org/10.1000/test"}];
test("only explicit public consent and a known pre-inference billing block permit this handoff", () => {
  assert.equal(peerReviewPermitted(true,"credits_required",token),true);
  for (const reason of ["gateway_unavailable","rate_limited","authentication_required",null]) assert.equal(peerReviewPermitted(true,reason,token),false);
  assert.equal(peerReviewPermitted(false,"credits_required",token),false);
  assert.equal(peerReviewPermitted(true,"credits_required",undefined),false);
});
for (const mode of ["valid","wrong-id","bad-citation","denied","malformed"] as const) {
  test("RPLICE receipt and citation handling: "+mode, async () => {
    let calls=0;
    const result=await publicRpliceReview("Which factors affected adoption?",sources,token,async(url,init)=>{
      calls++;
      assert.equal(String(url),"https://www.bettersciencelab.com/api/v1/connect/public-literature-review");
      assert.equal(init?.redirect,"error");
      const body=JSON.parse(String(init?.body));
      assert.deepEqual(body.sources,sources);
      if(mode==="denied")return Response.json({error:"Denied"},{status:403});
      if(mode==="malformed")return new Response("<html>login</html>");
      return Response.json({version:body.version,state:"REVIEW_DRAFT",requestId:mode==="wrong-id"?"different":body.requestId,
        model:"claude-sonnet-4-6",provider:"Anthropic",responseId:"msg_fixture",
        answer:"Further review of this example is necessary "+(mode==="bad-citation"?"[S9]":"[S1]")});
    });
    assert.equal(calls,1);
    assert.equal(result.state,mode==="valid"?"PUBLIC_AI_DRAFT_REVIEW_REQUIRED":"PEER_REVIEW_UNAVAILABLE");
  });
}

for (const provider of ["OpenAI","Gemini","OpenRouter","LINER"] as const) {
  test("preserves an explicit "+provider+" choice across an independently deployed peer",async()=>{
    for(const mismatch of [false,true]){
      const result=await publicRpliceReview("What influences program adoption?",sources,token,async(_url,init)=>{
        const packet=JSON.parse(String(init?.body));
        assert.equal(packet.provider,provider);
        assert.equal(packet.version,"public-literature/provider-choice/v2");
        return Response.json({version:packet.version,requestId:packet.requestId,state:"REVIEW_DRAFT",
          provider:mismatch?"Anthropic":provider,requestedProvider:provider,failoverUsed:false,
          attempts:[{provider,outcome:"answered"}],model:"returned-model",responseId:"provider-response",
          answer:"Implementation context may influence adoption [S1]."});
      },undefined,provider);
      assert.equal(result.state,mismatch?"PEER_REVIEW_UNAVAILABLE":"PUBLIC_AI_DRAFT_REVIEW_REQUIRED");
    }
  });
}

test("a named backup can handle a catalog outage or rate limit with explicit consent",()=>{
 for(const reason of ["rate_limited","catalog_unavailable","gateway_unavailable"]){
  assert.equal(peerReviewPermitted(true,reason,token,"Gemini"),true);
  assert.equal(peerReviewPermitted(false,reason,token,"Gemini"),false);
  assert.equal(peerReviewPermitted(true,reason,undefined,"Gemini"),false);
  assert.equal(peerReviewPermitted(true,reason,token),false);
 }
 assert.equal(peerReviewPermitted(true,"authentication_required",token,"Gemini"),false);
 assert.equal(peerReviewPermitted(true,"response_model_unverified",token,"Gemini"),false);
});

for (const mode of ["valid","answered-with-200","not-configured","not-configured-with-status","contradictory-backup-status","unapproved","incorrect-primary","bad-attempts","unknown-citation","ambiguous"]) {
 test("named peer recovery verifies the actual provider, receipt and citations: "+mode,async()=>{
  const result=await publicRpliceReview("What affects adoption?",sources,token,async(_url,init)=>{
   const packet=JSON.parse(String(init?.body));
   assert.equal(packet.allowFailover,true);
   assert.equal(packet.fallbackProvider,"Gemini");
   return Response.json({version:packet.version,requestId:packet.requestId,state:"REVIEW_DRAFT",
    provider:mode==="unapproved"?"OpenAI":"Gemini",requestedProvider:mode==="incorrect-primary"?"OpenRouter":"Anthropic",
    failoverUsed:true,attempts:[{provider:"Anthropic",outcome:mode.startsWith("not-configured")?"not_configured":"rejected", ...(mode==="not-configured"?{}:mode==="not-configured-with-status"?{status:200}:{status:mode==="ambiguous"?500:429})},
    {provider:"Gemini",outcome:mode==="bad-attempts"?"rejected":"answered", ...(mode==="answered-with-200"?{status:200}:mode==="contradictory-backup-status"?{status:429}:{})}],
    model:"gemini-fixture",responseId:"receipt",answer:"Implementation context may influence adoption "+(mode==="unknown-citation"?"[S2].":"[S1].")});
  },undefined,"Anthropic","Gemini");
  const accepted=mode==="valid"||mode==="answered-with-200"||mode==="not-configured";
  assert.equal(result.state,accepted?"PUBLIC_AI_DRAFT_REVIEW_REQUIRED":"PEER_REVIEW_UNAVAILABLE");
  if(accepted){
    assert.ok("citations" in result);
    assert.equal(result.handoff.actualProvider,"Gemini");
    assert.equal(result.handoff.failoverUsed,true);
    assert.deepEqual(result.citations?.citedIds,["S1"]);
  }
 });
}

for (const mode of ["valid","answered-with-200","answered-with-299","string-status","fractional-status","redirect-status","missing-attempts","wrong-requested-provider","wrong-attempt-provider","duplicate-attempt","not-answered","missing-failover-flag","unexplained-status"] as const) {
  test("v2 primary routing receipt must account for the selected provider: "+mode,async()=>{
    const result=await publicRpliceReview("What influences program adoption?",sources,token,async(_url,init)=>{
      const packet=JSON.parse(String(init?.body));
      const attempts=[{provider:mode==="wrong-attempt-provider"?"Gemini":"OpenAI",outcome:mode==="not-answered"?"rejected":"answered",
        ...(mode==="unexplained-status"?{status:429}:mode==="answered-with-200"?{status:200}:mode==="answered-with-299"?{status:299}:mode==="string-status"?{status:"200"}:mode==="fractional-status"?{status:200.5}:mode==="redirect-status"?{status:302}:{})}];
      if(mode==="duplicate-attempt") attempts.push({provider:"Gemini",outcome:"answered"});
      return Response.json({version:packet.version,requestId:packet.requestId,state:"REVIEW_DRAFT",
        provider:"OpenAI",requestedProvider:mode==="wrong-requested-provider"?"Gemini":"OpenAI",
        failoverUsed:mode==="missing-failover-flag"?undefined:false,
        attempts:mode==="missing-attempts"?undefined:attempts,model:"gpt-fixture",responseId:"receipt",
        answer:"Implementation context may influence adoption [S1]."});
    },undefined,"OpenAI");
    assert.equal(result.state,["valid","answered-with-200","answered-with-299"].includes(mode)?"PUBLIC_AI_DRAFT_REVIEW_REQUIRED":"PEER_REVIEW_UNAVAILABLE");
  });
}
