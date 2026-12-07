import {withCouncilModelFixture,syntheticReceipt,syntheticPlan} from './helpers/council-runtime-fixture';
import test from "node:test";
import assert from "node:assert/strict";
import {selectCouncil,MEMBERS} from "../lib/council";
import {reconstruct,citationAudit,convene,parseActionPlan,infer} from "../lib/council-engine";
test("council registry has unique IDs and requested limits",()=>{
 assert.equal(new Set(MEMBERS.map(m=>m.id)).size,MEMBERS.length);
 assert.equal(selectCouncil("health and clinical study",6).length,6);
 assert.equal(selectCouncil("some question",50).length,16);
 assert.equal(selectCouncil("some question",1).length,2);
});
test("explicit member remains present and duplicates are removed",()=>{
 const selected=selectCouncil("engineering problem",5,["marian-croak","marian-croak"]);
 assert.equal(selected[0].id,"marian-croak");
 assert.equal(new Set(selected.map(x=>x.id)).size,selected.length);
});
test("abstract reassembly is deterministic",()=>{
 assert.equal(reconstruct({Good:[0],evidence:[1],matters:[2]}),"Good evidence matters");
 assert.equal(reconstruct(null),null);
});
test("citation register rejects invented references",()=>{
 const audit=citationAudit("A claim [S1], and unsupported [S99]",[{id:"S1",title:"Test",doi:null,url:"https://example.org",year:2024,abstract:"A claim"}]);
 assert.deepEqual(audit.unknownIds,["S99"]);
 assert.equal(audit.claimSupport,"NOT INDEPENDENTLY VERIFIED");
});
test("actual deliberation invokes separate research, primary and challenge passes",()=>withCouncilModelFixture(async()=>{
 const calls:string[]=[];
 const research=async()=>({status:"ABSTRACT_AND_METADATA",sources:[{id:"S1",title:"Title",doi:null,url:"https://example.org",year:2024,abstract:"One useful abstract."}]});
 const infer=async(system:string,prompt:string,model?:string)=>{calls.push(system);return syntheticReceipt(model,system.includes("Return ONLY a JSON object")?syntheticPlan:"Preliminary assessment [S1]")};
 const result=await convene({prompt:"How can a community improve?",count:4,redCount:3,selected:[],redSelected:[],depth:"Standard"},{research,infer});
 assert.equal(calls.length,5);
 assert.ok(calls.some(x=>x.includes("challenge")));
 assert.equal(result.state,"PRELIMINARY_DELIBERATION");
 assert.equal(result.citations?.claimSupport,"NOT INDEPENDENTLY VERIFIED");
}));
test("failure prevents fabricated council consensus",()=>withCouncilModelFixture(async()=>{
 const result=await convene({prompt:"How can our organization improve?",count:4,redCount:3,selected:[],redSelected:[],depth:"Standard"},{research:async()=>({sources:[],status:"UNAVAILABLE"}),infer:async()=>({ok:false,text:"",error:"offline"})});
 assert.equal(result.state,"EVIDENCE_INSUFFICIENT");
 assert.ok(result.error?.includes("incomplete"));
}));

test("proposed action plans require structured tasks and measures",()=>{
 const plan=parseActionPlan(JSON.stringify({tasks:[{title:"Pilot the service",why:"Test an alternative",success:"Observed outcomes reported"},{title:"Validate costs",why:"Control spend",success:"Cost estimate verified"}],metrics:[{label:"Adoption",baseline:"Unknown",target:"To agree",unit:"%"}]}));
 assert.equal(plan?.status,"MODEL_PROPOSED_UNVERIFIED");
 assert.equal(plan?.tasks.length,2);
 assert.equal(parseActionPlan("not json"),null);
 assert.equal(parseActionPlan(JSON.stringify({tasks:[],metrics:[]})),null);
});

test("turning off challenge council does not invoke adversarial model",async()=>{
 const calls:string[]=[];
 const result=await convene({prompt:"How might we improve a grant platform?",count:4,redCount:3,selected:[],redSelected:[],depth:"Standard",challengeEnabled:false},{research:async()=>({sources:[],status:"NO_RESULTS"}),infer:async(system:string)=>{calls.push(system);return {ok:true,text:"Working hypothesis"};}});
 assert.equal(result.red?.length,0);
 assert.equal(calls.filter(x=>x.includes("Independent challenge strand")).length,0);
});

test("retired fallback keys do not activate a provider or substitute a model",async()=>{
 const keys=['DIS_AI_TRANSPORT','AI_GATEWAY_API_KEY','AI_GATEWAY_MODEL'];const saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 try{
  Object.assign(process.env,{DIS_AI_TRANSPORT:'vercel',AI_GATEWAY_API_KEY:'synthetic-old-key',AI_GATEWAY_MODEL:'synthetic/free-model'});
  let calls=0;const result=await infer('Test evidence','A short question','google/selected',async()=>{calls++;throw Error('unexpected egress')});
  assert.equal(result.ok,false);assert.equal(result.unavailableReason,'NOT_CONFIGURED');assert.equal(result.fallbackUsed,false);assert.equal(calls,0);
 }finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;}
});

test("one configured free model is withheld instead of simulating a multi-model council",async()=>{
 const prior=process.env.AI_GATEWAY_MODEL,force=process.env.AI_GATEWAY_FORCE_MULTIPROVIDER;
 process.env.AI_GATEWAY_MODEL="nvidia/nemotron-3.5-lightning-free";delete process.env.AI_GATEWAY_FORCE_MULTIPROVIDER;
 try{
  let calls=0;
  const result=await convene({prompt:"How should a clinic test its scheduling prototype?",count:5,redCount:3,selected:[],redSelected:[],depth:"Deep"},{
   research:async()=>({sources:[{id:"S1",title:"Synthetic study",url:"https://example.org/study",doi:null,year:2024,abstract:"A prototype needs a local evaluation; this is a test fixture."}],status:"ABSTRACT_AND_METADATA"}),
   infer:async()=>{calls++;return {ok:true,text:"Pilot: measure baseline, errors, user completion and uncertainty.",model:"nvidia/nemotron-3.5-lightning-free"}}
  });
  assert.equal(calls,0);
  assert.equal(result.state,"COUNCIL_CONFIGURATION_REQUIRED");
  assert.equal(result.modelProvenance?.independentSystemsVerified,false);
  assert.match(result.error||"",/three distinct/);
 }finally{if(prior===undefined)delete process.env.AI_GATEWAY_MODEL;else process.env.AI_GATEWAY_MODEL=prior;if(force===undefined)delete process.env.AI_GATEWAY_FORCE_MULTIPROVIDER;else process.env.AI_GATEWAY_FORCE_MULTIPROVIDER=force}
});
