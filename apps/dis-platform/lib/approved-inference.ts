import {providerHealth} from './provider-health';
import {NetworkBudget} from "./ecosystem/transport";
import {BoundedJsonRequestError,readBoundedJsonRequest} from "./bounded-json-request";

type Environment = Record<string, string | undefined>;
export const APPROVED_AI_ORIGIN = "https://openrouter.ai";
export type ApprovedModel = {provider:"OpenRouter";transport:"openrouter";model:string;token:string};
export type ModelPreflight = {ok:true;configuration:ApprovedModel;contextLength:number;verifiedRoutes?:{model:string;contextLength:number}[];catalogSha256:string;checkedAt:number} | {ok:false;reason:string};
export class ApprovedInferenceError extends Error {
  constructor(readonly code:string, readonly disposition:"NOT_SENT"|"REJECTED"|"UNCONFIRMED", message:string,readonly reportedCostUsd:number|null=null) {super(message);this.name="ApprovedInferenceError";}
}
const modelPattern=/^[a-z][a-z0-9_-]{0,49}\/[A-Za-z0-9][A-Za-z0-9._-]{0,119}(?::free)?$/;
// Explicit dedicated credential takes priority. Never fall through on a malformed override.
const gatewayKey=(env:Environment)=>env.WRAPAROUND_OPENROUTER_API_KEY??env.OPENROUTER_API_KEY;
const configuredModelKeys=["AI_GATEWAY_MODEL","AI_GATEWAY_PRIMARY_A_MODEL","AI_GATEWAY_PRIMARY_B_MODEL","AI_GATEWAY_RED_MODEL","AI_GATEWAY_SYNTHESIS_MODEL","AI_GATEWAY_PLAN_MODEL"] as const;
const normalizedModel=(value:string|undefined)=>(value||"").trim();
const validModel=(model:string)=>modelPattern.test(model)&&!model.startsWith("openrouter/");
export type ApprovedInferenceConfigurationIssue="APPROVED_TRANSPORT_NOT_SELECTED"|"DEFAULT_MODEL_NOT_CONFIGURED"|"DEFAULT_MODEL_INVALID"|"SELECTED_MODEL_NOT_APPROVED"|"APPROVED_CREDENTIAL_NOT_CONFIGURED";
/** Fixed configuration reasons only: never return environment values or probe a
 * credential, provider, identity or database. This is not an availability check.
 */
export function approvedInferenceConfigurationIssues(env:Environment=process.env,override?:string):ApprovedInferenceConfigurationIssue[] {
  const issues:ApprovedInferenceConfigurationIssue[]=[];
  if(env.DIS_AI_TRANSPORT!=="openrouter")issues.push("APPROVED_TRANSPORT_NOT_SELECTED");
  const base=normalizedModel(env.AI_GATEWAY_MODEL);
  if(!base)issues.push("DEFAULT_MODEL_NOT_CONFIGURED");
  else if(!validModel(base))issues.push("DEFAULT_MODEL_INVALID");
  const model=normalizedModel(override??base);
  const allowed=configuredModelKeys.map(key=>normalizedModel(env[key])).filter(Boolean);
  if(validModel(base)&&(!validModel(model)||!allowed.includes(model)))issues.push("SELECTED_MODEL_NOT_APPROVED");
  if(!/^[A-Za-z0-9._-]{20,4096}$/.test(gatewayKey(env)||""))issues.push("APPROVED_CREDENTIAL_NOT_CONFIGURED");
  return issues;
}
/** Configuration is explicit. Retired transport credentials never activate a fallback. */
export function approvedModel(env:Environment=process.env, override?:string):ApprovedModel|null {
  // The metadata/consent projection is rooted in a valid default. A leftover
  // role-specific selection cannot activate inference behind a disabled preview.
  if(approvedInferenceConfigurationIssues(env,override).length)return null;
  return {provider:"OpenRouter",transport:"openrouter",model:normalizedModel(override??env.AI_GATEWAY_MODEL),token:gatewayKey(env)!};
}
/** Only a server-configured alternative. Catalog and pricing checks still apply at dispatch. */
// Additional public-only routes. Never extend pinned, private or peer-review choices.
const publicFreeRoutes=['liquid/lfm-3-1.7b:free','recursive/flint-v1.1:free','nvidia/nemotron-3.5-lightning:free','google/gemma-4-26b-a4b-it:free'];
export function availablePublicModel(env:Environment){
 const primary=approvedModel(env);
 if(!primary)return;
 const others=configuredModelKeys.flatMap(key=>{
  const model=approvedModel(env,env[key])?.model;
  return model&&model!==primary.model?[model]:[];
 });
 return providerHealth.choose(primary.model,env.WRAPAROUND_OPENROUTER_API_KEY?[...publicFreeRoutes,...others]:others);
}
export function alternatePublicModel(env:Environment=process.env,index=0):string|undefined {
  const primary=approvedModel(env);
  if(!primary)return;
  const choices=new Set<string>();
  for(const key of configuredModelKeys){
    const candidate=approvedModel(env,env[key]);
    if(candidate&&candidate.model!==primary.model)choices.add(candidate.model);
  }
  return Array.from(choices)[index];
}
function zero(value:unknown):boolean {
  return (typeof value==="number"&&Number.isFinite(value)&&value===0)||
    (typeof value==="string"&&/^0(?:\.0+)?$/.test(value));
}
/** Metadata GET only. Unknown, negative/dynamic or paid pricing is ineligible. */
export async function preflightApprovedModel(env:Environment=process.env, override?:string, fetcher:typeof fetch=fetch,adaptivePublic=false):Promise<ModelPreflight> {
  const expanded=adaptivePublic&&!!env.WRAPAROUND_OPENROUTER_API_KEY;
  const selected=expanded&&override&&publicFreeRoutes.includes(override)?override:undefined;
  const base=approvedModel(env,selected?undefined:override);
  const configuration=base&&selected?{...base,model:selected}:base;
  if(!configuration)return {ok:false,reason:"NOT_CONFIGURED"};
  if(providerHealth.remaining(configuration.model))return {ok:false,reason:"PROVIDER_COOLDOWN"};
  try {
    const wire=await new NetworkBudget(1,7000,2097152,fetcher).request(APPROVED_AI_ORIGIN+"/api/v1/models",{headers:{Accept:"application/json"}},APPROVED_AI_ORIGIN);
    if(wire.status!==200)return {ok:false,reason:wire.status===429?"rate_limited":"catalog_unavailable"};
    const rows=(wire.data as {data?:unknown})?.data;
    if(!Array.isArray(rows))return {ok:false,reason:"catalog_unavailable"};
    // Pick only an explicitly configured free model, before any prompt is sent.
    const options=new Set([configuration.model]);
    if(expanded)for(const id of publicFreeRoutes)if(!providerHealth.remaining(id))options.add(id);
    if(adaptivePublic)for(const key of configuredModelKeys){
      const id=approvedModel(env,env[key])?.model;
      if(id&&!providerHealth.remaining(id))options.add(id);
    }
    const verifiedRoutes:{model:string;contextLength:number}[]=[];
    let reason="model_unavailable";
    for(const model of options){
      const matches=rows.filter(row=>row&&typeof row==="object"&&row.id===model);
      if(matches.length!==1)continue;
      const record=matches[0],pricing=record.pricing;
      if(!pricing||typeof pricing!=="object"||Array.isArray(pricing)||!zero(pricing.prompt)||!zero(pricing.completion)||!Object.values(pricing).every(zero)){
        reason="ZERO_PRICE_NOT_VERIFIED";continue;
      }
      if(!Number.isInteger(record.context_length)||record.context_length<4096){reason="CONTEXT_LIMIT_UNVERIFIED";continue}
      verifiedRoutes.push({model,contextLength:record.context_length});
      if(!adaptivePublic)break;
    }
    const first=verifiedRoutes[0];
    if(first)return {ok:true,configuration:{...configuration,model:first.model},contextLength:first.contextLength,
      ...(adaptivePublic?{verifiedRoutes}:{}),catalogSha256:wire.sha256,checkedAt:Date.now()};
    return {ok:false,reason};
  }catch{return {ok:false,reason:"catalog_unavailable"};}
}
// Convert bounded vendor diagnostics to fixed messages. Never echo or log raw provider text.
export async function publicErrorCategory(response:Response):Promise<string>{
  if(response.status!==429&&response.status!==404){await response.body?.cancel().catch(()=>{});return '';}
  try{
    const data=await readBoundedJsonRequest(response,16384) as {error?:{message?:unknown;metadata?:{raw?:unknown}}};
    const message=[data?.error?.message,data?.error?.metadata?.raw].filter(x=>typeof x==='string').join(' ').toLowerCase();
    if(response.status===404 && /privacy|data polic|data collection/.test(message))return 'No endpoint met the privacy policy.';
    if(response.status===404 && /no endpoints|no available provider/.test(message))return 'No endpoint was available for the requested route.';
    if(response.status===429 && /free-models-per-day|daily (?:request )?(?:limit|quota)|requests per day/.test(message))return 'OpenRouter reported a daily request limit.';
    if(response.status===429 && /free-models-per-min|requests per minute|per.minute limit/.test(message))return 'OpenRouter reported a per-minute request limit.';
    if(response.status===429 && /rate.limited upstream|upstream.{0,32}rate.limit|temporarily rate.limited/.test(message))return 'OpenRouter reported a temporarily rate-limited model provider.';
  }catch{/* An invalid body cannot establish a reason. */}
  return 'The provider did not identify a recognized limiting condition.';
}

type Message={role:"system"|"user"|"assistant";content:string};
/** Exactly one bounded OpenAI-compatible POST; no SDK, model substitution or retry.
 * Catalog zero pricing and the provider-side price ceiling are separate controls.
 * A missing usage cost is UNKNOWN, never a fabricated zero-dollar receipt.
 */
export async function requestApprovedInference(preflight:Extract<ModelPreflight,{ok:true}>, messages:Message[],maxTokens:number,fetcher:typeof fetch=fetch,privacy:{dataCollection?:"allow"|"deny";publicProviderFallback?:boolean;modelFallbackConsent?:boolean;deadlineAt?:number}={}) {
  if(Date.now()-preflight.checkedAt>60000)throw new ApprovedInferenceError("PREFLIGHT_EXPIRED","NOT_SENT","Provider eligibility must be checked again.");
  const inputBytes=Buffer.byteLength(JSON.stringify(messages),"utf8");
  if(!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>8192||inputBytes>131072||inputBytes+maxTokens>preflight.contextLength)
    throw new ApprovedInferenceError("CONTEXT_BUDGET","NOT_SENT","The complete input and output reserve exceed the verified model context budget. No text was silently omitted.");
  if(providerHealth.remaining(preflight.configuration.model))throw new ApprovedInferenceError('PROVIDER_COOLDOWN','NOT_SENT','The selected route is temporarily paused. Nothing was sent.');
  // Old clients, named choices and all private workflows continue to pin the original model.
  const pool = privacy.modelFallbackConsent && privacy.publicProviderFallback && privacy.dataCollection==='deny'
    ? (preflight.verifiedRoutes ?? []).filter(route => route.contextLength >= inputBytes + maxTokens && !providerHealth.remaining(route.model)).slice(0,3)
    : [];
  const permitted = pool.length > 1 ? pool.map(route => route.model) : [preflight.configuration.model];
  const selection = permitted.length > 1 ? {models:permitted} : {model:permitted[0]};
  const adaptivePublic=privacy.publicProviderFallback===true&&privacy.dataCollection==="deny";
  const timeoutMs=adaptivePublic&&Number.isFinite(privacy.deadlineAt)
    ? Math.min(75000, Math.floor(privacy.deadlineAt!-Date.now())) : 45000;
  if(timeoutMs<1000)throw new ApprovedInferenceError("REQUEST_DEADLINE","NOT_SENT","The source search used the time available for this request.");
  const deadline=AbortSignal.timeout(timeoutMs);
  let response:Response;
  try {
    response=await fetcher(APPROVED_AI_ORIGIN+"/api/v1/chat/completions",{
      method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+preflight.configuration.token},
      cache:"no-store",redirect:"error",credentials:"omit",signal:deadline,
      body:JSON.stringify({...selection,max_tokens:maxTokens,stream:false,messages,
        provider:{...(adaptivePublic?{sort:"latency"}:{}),allow_fallbacks:privacy.publicProviderFallback===true&&privacy.dataCollection==="deny",require_parameters:true,data_collection:privacy.dataCollection||"deny",max_price:{prompt:0,completion:0,request:0,image:0}},
        plugins:[{id:"web",enabled:false}],usage:{include:true}}),
    });
  }catch{providerHealth.failed(preflight.configuration.model,503);
    if(deadline.aborted)throw new ApprovedInferenceError("PROVIDER_HEADER_TIMEOUT","UNCONFIRMED","The provider did not begin its response before the request deadline.");
    throw new ApprovedInferenceError("RESPONSE_UNCONFIRMED","UNCONFIRMED","The provider response was not confirmed. This request will not be retried automatically.");}
  if(!response.ok){
    const status=response.status;
    const retry=response.headers.get('retry-after');
    providerHealth.failed(preflight.configuration.model,status,retry);
    const detail=await publicErrorCategory(response);
    throw new ApprovedInferenceError('PROVIDER_HTTP_'+status,[400,401,402,403,404,413,422,429].includes(status)?'REJECTED':'UNCONFIRMED',
      'The provider rejected or could not confirm this request. Provider status: HTTP '+status+'. '+detail);
  }
  let data:any;
  try{
    if(response.redirected||(response.url&&new URL(response.url).origin!==APPROVED_AI_ORIGIN))
      throw new ApprovedInferenceError("PROVIDER_ORIGIN_INVALID","UNCONFIRMED","The response origin could not be verified.");
    if(response.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")
      throw new ApprovedInferenceError("PROVIDER_CONTENT_TYPE_INVALID","UNCONFIRMED","The provider did not return the requested JSON content type.");
    data=await readBoundedJsonRequest(response,524288);
  }catch(error){
    await response.body?.cancel().catch(()=>{});
    if(error instanceof ApprovedInferenceError)throw error;
    if(deadline.aborted)throw new ApprovedInferenceError("PROVIDER_BODY_TIMEOUT","UNCONFIRMED","The provider began responding but did not finish before the request deadline.");
    if(error instanceof BoundedJsonRequestError&&error.status===413)
      throw new ApprovedInferenceError("PROVIDER_BODY_TOO_LARGE","UNCONFIRMED","The provider response exceeded the accepted size.");
    throw new ApprovedInferenceError("PROVIDER_BODY_INVALID","UNCONFIRMED","The provider response was interrupted or did not contain a complete JSON document.");
  }
  if(data?.error)throw new ApprovedInferenceError("PROVIDER_COMPLETION_ERROR","UNCONFIRMED","The provider returned an error in the completion response.");
  // A free variant may report the underlying canonical model without :free.
  const matchesPermittedModel = permitted.some(model => data?.model === model || data?.model === model.replace(/:free$/,""));
  if(typeof data?.id!=="string"||!/^[A-Za-z0-9_./:-]{1,200}$/.test(data.id)||typeof data.model!=="string"||!matchesPermittedModel)
    throw new ApprovedInferenceError("MODEL_RECEIPT_INVALID","UNCONFIRMED","The response did not identify the exact selected model.");
  const observedCost=typeof data?.usage?.cost==="number"&&Number.isFinite(data.usage.cost)&&data.usage.cost>=0?data.usage.cost:null;
  if(observedCost!==null&&observedCost>0)throw new ApprovedInferenceError("ZERO_PRICE_VIOLATION","UNCONFIRMED","The provider reported a nonzero cost despite the enforced zero-price request. Further public dispatch must be held for review.",observedCost);
  return {data,modelIdentity:data.model as string,modelOwner:data.model.split("/")[0] as string,modelVerified:true,
    transport:"openrouter",recipient:"OpenRouter",endpoint:APPROVED_AI_ORIGIN+"/api/v1/chat/completions",responseId:data.id as string,
    cost:{catalogZeroPriceVerified:true,providerMaximumUsd:0,reportedUsd:observedCost,state:observedCost===0?"PROVIDER_REPORTED_ZERO":"USAGE_COST_UNKNOWN",catalogSha256:preflight.catalogSha256}};
}

