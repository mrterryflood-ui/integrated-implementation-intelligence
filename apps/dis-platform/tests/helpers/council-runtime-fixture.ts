import {MEMBERS} from '../../lib/council';
import type {CouncilInferenceResult} from '../../lib/council-runtime';

/** Synthetic transport receipts only. No test helper calls a provider. */
export const councilModelFixture = {
 AI_GATEWAY_MODEL:'fixture/model-a:free',
 AI_GATEWAY_PRIMARY_A_MODEL:'fixture/model-a:free',
 AI_GATEWAY_PRIMARY_B_MODEL:'fixture/model-b:free',
 AI_GATEWAY_RED_MODEL:'fixture/model-c:free',
 AI_GATEWAY_SYNTHESIS_MODEL:'fixture/model-a:free',
 AI_GATEWAY_PLAN_MODEL:'fixture/model-b:free',
};
export function installCouncilModelFixture() {
 const saved=Object.fromEntries(Object.keys(councilModelFixture).map(key=>[key,process.env[key]]));
 Object.assign(process.env,councilModelFixture);
 return ()=>{for(const [key,value] of Object.entries(saved)){if(value===undefined)delete process.env[key];else process.env[key]=value;}};
}
export async function withCouncilModelFixture<T>(run:()=>Promise<T>):Promise<T> {
 const restore=installCouncilModelFixture();try{return await run();}finally{restore();}
}
let responseSequence=0;
export function syntheticReceipt(model:string|undefined,text:string):CouncilInferenceResult {
 return {ok:true,text,model:(model||councilModelFixture.AI_GATEWAY_MODEL).replace(/:free$/,''),modelVerified:true,fallbackUsed:false,responseId:'synthetic-fixture-'+(++responseSequence),
  cost:{catalogZeroPriceVerified:true,providerMaximumUsd:0,reportedUsd:0,state:'PROVIDER_REPORTED_ZERO',catalogSha256:'f'.repeat(64)}};
}
export const syntheticPlan=JSON.stringify({
 tasks:[{title:'Inspect original evidence',why:'Check the hypothesis',success:'Source limitations recorded'},
  {title:'Agree a reversible next step',why:'Retain human authority',success:'Owner confirms scope and stop conditions'}],
 metrics:[{label:'Adoption and sustainment',baseline:'Not measured',target:'To be agreed',unit:'Defined by the team'}],
});
export const singlePerspectiveFixture={primaryMembers:[MEMBERS[0]],redMembers:[],challengeEnabled:false};
