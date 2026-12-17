import {ApprovedInferenceError} from './approved-inference';
import {readBoundedJsonRequest} from './bounded-json-request';

const model='gpt-5-mini-2025-08-07';
const endpoint='https://api.openai.com/v1/chat/completions';
export function pilotReady(now=Date.now(),env:Record<string,string|undefined>=process.env){
 const start=Date.parse(env.DIS_PILOT_START_UTC||'');
 return now>=start&&now<start+30*86400000&&/^sk-[\w-]{30,250}$/.test(env.DIS_PILOT_OPENAI_KEY||'');
}
export async function requestPublicPilot(messages:{role:string;content:string}[],limit:number){
 const body=JSON.stringify({model,messages,store:false,stream:false,service_tier:'default',
  reasoning_effort:'minimal',max_completion_tokens:limit});
 if(!pilotReady()||!Number.isInteger(limit)||limit<1||limit>6000||Buffer.byteLength(body)>40000)
  throw new ApprovedInferenceError('PILOT_LIMIT','NOT_SENT','The pilot is closed or this request exceeds its limits. No text was shortened.');
 try{
  const response=await fetch(endpoint,{method:'POST',body,redirect:'error',credentials:'omit',cache:'no-store',
   signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.DIS_PILOT_OPENAI_KEY}});
  if(!response.ok||(response.url&&response.url!==endpoint)||!response.headers.get('content-type')?.includes('application/json')){
   await response.body?.cancel();
   throw Error('Invalid pilot response');
  }
  const data:any=await readBoundedJsonRequest(response,524288);
  const input=data?.usage?.prompt_tokens,output=data?.usage?.completion_tokens;
  if(data?.model!==model||!/^chatcmpl-[\w-]{1,200}$/.test(data?.id||'')||
     !Number.isInteger(input)||input<1||input>42000||!Number.isInteger(output)||output<1||output>limit)
   throw Error('Unverified pilot receipt');
  // Standard uncached text pricing, USD per million tokens. Never report an estimate as a bill.
  return {data,modelIdentity:'OpenAI direct / '+model,cost:{state:'ESTIMATED',reportedUsd:null,
    estimatedUsd:(input*0.25+output*2)/1e6,input,output}};
 }catch{
  throw new ApprovedInferenceError('PILOT_UNCONFIRMED','UNCONFIRMED','OpenAI did not return a verified response. The pilot reservation was retained. No automatic retry was made.');
 }
}
