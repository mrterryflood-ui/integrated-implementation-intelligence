import {approvedModel,APPROVED_AI_ORIGIN} from './approved-inference';
import {readBoundedJsonRequest} from './bounded-json-request';

// Compare the account's public masked label hint only. No API token, label,
// account details, error body or prompt is ever returned. A short hint isn't identity proof.
export async function gatewayReadiness(env:Record<string,string|undefined>,send:typeof fetch=fetch,report?:(allowance:Record<string,number>)=>void){
 const model=approvedModel(env);
 if(!model)return 'CONFIGURATION_UNAVAILABLE';
 try{
  const response=await send(APPROVED_AI_ORIGIN+'/api/v1/key',{
   method:'GET',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000),
   headers:{Authorization:'Bearer '+model.token,Accept:'application/json'}
  });
  if(!response.ok){await response.body?.cancel();return response.status===401?'AUTH_REJECTED':'CHECK_UNAVAILABLE'}
  if(response.redirected||!response.headers.get('content-type')?.includes('application/json'))return 'CHECK_UNAVAILABLE';
  const result=await readBoundedJsonRequest(response,32768) as {data?:{label?:unknown;free_model_daily_requests?:unknown;limit?:unknown;limit_remaining?:unknown}};
  // Numbers only: the free-model counter and ceiling that decide whether any free model can answer.
  const daily=result?.data?.free_model_daily_requests;
  if(report&&daily&&typeof daily==='object')report(Object.fromEntries(Object.entries(daily).filter(([key,value])=>/^[a-z_]{1,40}$/.test(key)&&typeof value==='number'&&Number.isFinite(value)).slice(0,8)));
  // A key can be valid and still unable to pay. Dollars only; no account detail.
  const {limit,limit_remaining:left}=result?.data??{};
  if(report&&limit!==undefined)report(limit===null?{key_has_no_dollar_limit:1}:{key_limit_usd:typeof limit==='number'?limit:-1,key_remaining_usd:typeof left==='number'?left:-1});
  const label=result?.data?.label;
  if(typeof label!=='string'||!label.includes('...'))return 'AUTH_OK_UNKNOWN_LABEL';
  return label.endsWith(env.WRAPAROUND_OPENROUTER_API_KEY?'489':'a42')?'AUTH_OK_WRAPAROUND_HINT':'AUTH_OK_OTHER_HINT';
 }catch{return 'CHECK_UNAVAILABLE'}
}
