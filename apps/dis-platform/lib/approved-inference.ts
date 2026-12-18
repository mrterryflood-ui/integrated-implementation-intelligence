import {providerHealth} from './provider-health';
import {NetworkBudget} from "./ecosystem/transport";
import {readBoundedJsonRequest} from "./bounded-json-request";
import {readCompletion,CompletionStreamError,type CompletionTiming} from "./completion-stream";
import {providerEvent} from "./provider-telemetry";
import {PAID_PUBLIC_ROUTES,paidDailyMicroUsd,withinCeiling,worstCaseMicroUsd,type PriceCeiling} from "./paid-public-routes";

type Environment = Record<string, string | undefined>;
export const APPROVED_AI_ORIGIN = "https://openrouter.ai";
export type ApprovedModel = {provider:"OpenRouter";transport:"openrouter";model:string;token:string;paidToken?:string};
/** reasoning: the least the catalog says this model accepts. Hidden reasoning spends the answer's token limit. */
export type VerifiedRoute={model:string;contextLength:number;reasoning?:"none"|"minimal"|"low";thinks?:true;paid?:PriceCeiling;canonical?:string};
export type ModelPreflight = {ok:true;configuration:ApprovedModel;contextLength:number;verifiedRoutes?:VerifiedRoute[];catalogSha256:string;checkedAt:number} | {ok:false;reason:string};
export class ApprovedInferenceError extends Error {
  constructor(readonly code:string, readonly disposition:"NOT_SENT"|"REJECTED"|"UNCONFIRMED", message:string,readonly reportedCostUsd:number|null=null,readonly reason?:RefusalReason) {super(message);this.name="ApprovedInferenceError";}
}
const modelPattern=/^[a-z][a-z0-9_-]{0,49}\/[A-Za-z0-9][A-Za-z0-9._-]{0,119}(?::free)?$/;
// Explicit dedicated credential takes priority. Never fall through on a malformed override.
const gatewayKey=(env:Environment)=>env.WRAPAROUND_OPENROUTER_API_KEY??env.OPENROUTER_API_KEY;
/** Paid answers use the main OpenRouter key, as the owner directed. The dedicated key carries a $0 limit, so it
 * serves free models only. One key is chosen by kind of model; a refusal never moves a request to the other key. */
export const paidGatewayKey=(env:Environment)=>/^[A-Za-z0-9._-]{20,4096}$/.test(env.OPENROUTER_API_KEY||"")?env.OPENROUTER_API_KEY:gatewayKey(env);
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
// Larger models first; the smallest is a last resort.
const publicFreeRoutes=['nvidia/nemotron-3.5-lightning:free','recursive/flint-v1.1:free','google/gemma-4-26b-a4b-it:free','liquid/lfm-3-1.7b:free'];
// A fixed list goes stale as free models are withdrawn. Also admit current free text models
// from these US model developers. Every admission rule below still applies to each one.
const US_MODEL_OWNERS=new Set(['nvidia','google','openai','meta-llama','microsoft','ibm-granite','allenai','liquid','recursive']);
const MAX_PUBLIC_ROUTES=8;
export const OPENROUTER_ACCOUNT='account:openrouter';
function discoverable(row:any,now=Date.now()):boolean{
  const id=row?.id,output=row?.architecture?.output_modalities;
  return typeof id==='string'&&id.endsWith(':free')&&validModel(id)&&US_MODEL_OWNERS.has(id.split('/')[0])&&
    !/embed|rerank|guard|safety|moderation/i.test(id)&&
    Array.isArray(output)&&output.length===1&&output[0]==='text'&&
    Array.isArray(row.supported_parameters)&&row.supported_parameters.includes('max_tokens')&&
    Number.isInteger(row.context_length)&&row.context_length>=32768&&
    (row.expiration_date==null||Date.parse(row.expiration_date)>now);
}
function leastReasoning(row:any):VerifiedRoute['reasoning']{
  const reasoning=row?.reasoning,efforts=Array.isArray(reasoning?.supported_efforts)?reasoning.supported_efforts:[];
  if(reasoning?.mandatory!==true&&efforts.includes('none'))return 'none';
  return efforts.includes('minimal')?'minimal':efforts.includes('low')?'low':undefined;
}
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
/** Metadata GET only. Unknown, negative or dynamic pricing is ineligible. Paid pricing is admitted only for the
 * owner-approved list, under its ceiling, when the caller asks for it and will reserve the cost first. */
export async function preflightApprovedModel(env:Environment=process.env, override?:string, fetcher:typeof fetch=fetch,adaptivePublic=false,allowPaid=false):Promise<ModelPreflight> {
  const expanded=adaptivePublic&&!!env.WRAPAROUND_OPENROUTER_API_KEY;
  const selected=expanded&&override&&publicFreeRoutes.includes(override)?override:undefined;
  const base=approvedModel(env,selected?undefined:override);
  const configuration=base&&selected?{...base,model:selected}:base;
  if(!configuration)return {ok:false,reason:"NOT_CONFIGURED"};
  const paid=expanded&&allowPaid&&paidDailyMicroUsd(env)>0?PAID_PUBLIC_ROUTES:{};
  // The free allowance does not cover paid models, so its limit does not stop them.
  const freePaused=providerHealth.remaining(OPENROUTER_ACCOUNT)>0;
  if(freePaused&&!Object.keys(paid).length)return {ok:false,reason:"PROVIDER_DAILY_LIMIT"};
  // Adaptive requests look for another verified route; pinned requests never do.
  if(!adaptivePublic&&providerHealth.remaining(configuration.model))return {ok:false,reason:"PROVIDER_COOLDOWN"};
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
    if(expanded)for(const row of rows)if(discoverable(row)&&!providerHealth.remaining(row.id))options.add(row.id);
    if(adaptivePublic&&providerHealth.remaining(configuration.model))options.delete(configuration.model);
    if(freePaused)options.clear();
    for(const id of Object.keys(paid))if(!providerHealth.remaining(id))options.add(id);
    if(!options.size)return {ok:false,reason:"PROVIDER_COOLDOWN"};
    const verifiedRoutes:VerifiedRoute[]=[];
    let reason=freePaused?"PROVIDER_DAILY_LIMIT":"model_unavailable";
    for(const model of options){
      const matches=rows.filter(row=>row&&typeof row==="object"&&row.id===model);
      if(matches.length!==1)continue;
      const record=matches[0],pricing=record.pricing,ceiling=Object.hasOwn(paid,model)?paid[model]:undefined;
      if(!pricing||typeof pricing!=="object"||Array.isArray(pricing)||(ceiling?!withinCeiling(pricing,ceiling):!zero(pricing.prompt)||!zero(pricing.completion)||!Object.values(pricing).every(zero))){
        reason="ZERO_PRICE_NOT_VERIFIED";continue;
      }
      if(!Number.isInteger(record.context_length)||record.context_length<4096){reason="CONTEXT_LIMIT_UNVERIFIED";continue}
      const reasoning=leastReasoning(record);
      const thinks=Boolean(record.reasoning)&&reasoning!=='none';
      verifiedRoutes.push({model,contextLength:record.context_length,...(reasoning?{reasoning}:{}),...(thinks?{thinks}:{}),
        ...(ceiling?{paid:ceiling,...(typeof record.canonical_slug==="string"?{canonical:record.canonical_slug}:{})}:{})});
      if(!adaptivePublic)break;
    }
    if(adaptivePublic){
      // Paid routes first, in their reviewed order: free routes refuse or stall too often to lead.
      const order=[...Object.keys(paid),...providerHealth.rank(verifiedRoutes.filter(route=>!route.paid).map(route=>route.model)).slice(0,MAX_PUBLIC_ROUTES)];
      verifiedRoutes.sort((a,b)=>order.indexOf(a.model)-order.indexOf(b.model));
      verifiedRoutes.splice(0,verifiedRoutes.length,...verifiedRoutes.filter(route=>order.includes(route.model)));
    }
    const first=verifiedRoutes[0];
    if(first)return {ok:true,configuration:{...configuration,model:first.model,...(Object.keys(paid).length?{paidToken:paidGatewayKey(env)}:{})},contextLength:first.contextLength,
      ...(adaptivePublic?{verifiedRoutes}:{}),catalogSha256:wire.sha256,checkedAt:Date.now()};
    return {ok:false,reason};
  }catch{return {ok:false,reason:"catalog_unavailable"};}
}
const DAILY_LIMIT='OpenRouter reported a daily request limit.';
/** Why OpenRouter refused, as a fixed word an operator can act on. Provider text is never kept. */
export type RefusalReason='KEY_LIMIT'|'WORKSPACE_BUDGET'|'GUARDRAIL_BUDGET'|'NO_CREDIT'|'GUARDRAIL_OR_PERMISSION'|'CONTENT_FILTER'|'PRIVACY_RULE'|'NO_ENDPOINT'|'REGION'|'OTHER';
export function refusalReason(status:number,data:any):RefusalReason|undefined{
  if(![402,403,404].includes(status))return;
  const error=data?.error,source=String(error?.metadata?.limit_source??''),text=String(error?.message??'').toLowerCase()+' '+String(error?.metadata?.error_type??'').toLowerCase();
  if(source==='openrouter_key_limit'||/key limit|key.{0,20}limit exceeded/.test(text))return 'KEY_LIMIT';
  if(source==='openrouter_workspace_budget')return 'WORKSPACE_BUDGET';
  if(source==='openrouter_guardrail_budget')return 'GUARDRAIL_BUDGET';
  if(status===402)return 'NO_CREDIT';
  if(/privacy|data polic|data collection/.test(text))return 'PRIVACY_RULE';
  if(/country|region|territory/.test(text))return 'REGION';
  if(/moderation|content_policy|refusal|flagged/.test(text))return 'CONTENT_FILTER';
  if(status===403||/guardrail|allowed|ignored/.test(text))return 'GUARDRAIL_OR_PERMISSION';
  return /no endpoints|no available provider/.test(text)?'NO_ENDPOINT':'OTHER';
}
// Convert bounded vendor diagnostics to fixed messages. Never echo or log raw provider text.
export async function publicErrorCategory(response:Response):Promise<string>{
  if(response.status!==429&&response.status!==404){await response.body?.cancel().catch(()=>{});return '';}
  try{
    const data=await readBoundedJsonRequest(response,16384) as {error?:{message?:unknown;metadata?:{raw?:unknown}}};
    const message=[data?.error?.message,data?.error?.metadata?.raw].filter(x=>typeof x==='string').join(' ').toLowerCase();
    if(response.status===404 && /privacy|data polic|data collection/.test(message))return 'No endpoint met the privacy policy.';
    if(response.status===404 && /no endpoints|no available provider/.test(message))return 'No endpoint was available for the requested route.';
    if(response.status===429 && /free-models-per-day|daily (?:request )?(?:limit|quota)|requests per day/.test(message))return DAILY_LIMIT;
    if(response.status===429 && /free-models-per-min|requests per minute|per.minute limit/.test(message))return 'OpenRouter reported a per-minute request limit.';
    if(response.status===429 && /rate.limited upstream|upstream.{0,32}rate.limit|temporarily rate.limited/.test(message))return 'OpenRouter reported a temporarily rate-limited model provider.';
  }catch{/* An invalid body cannot establish a reason. */}
  return 'The provider did not identify a recognized limiting condition.';
}

type Message={role:"system"|"user"|"assistant";content:string};
/** A model that is still writing may finish; one that has gone quiet is released early. */
export const PINNED_TIMING:CompletionTiming={firstMs:45000,contentMs:55000,idleMs:20000,totalMs:65000};
type DispatchOptions={dataCollection?:"allow"|"deny";publicProviderFallback?:boolean;timing?:CompletionTiming;reasoning?:VerifiedRoute["reasoning"];paid?:PriceCeiling;canonical?:string};
/** Exactly one bounded OpenAI-compatible POST to one named model; no SDK, substitution or retry.
 * Catalog zero pricing and the provider-side price ceiling are separate controls.
 * A missing usage cost is UNKNOWN, never a fabricated zero-dollar receipt.
 */
export async function requestApprovedInference(preflight:Extract<ModelPreflight,{ok:true}>, messages:Message[],maxTokens:number,fetcher:typeof fetch=fetch,privacy:DispatchOptions={}) {
  const model=preflight.configuration.model,timing=privacy.timing??PINNED_TIMING;
  if(Date.now()-preflight.checkedAt>60000)throw new ApprovedInferenceError("PREFLIGHT_EXPIRED","NOT_SENT","Provider eligibility must be checked again.");
  const inputBytes=Buffer.byteLength(JSON.stringify(messages),"utf8");
  if(!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>8192||inputBytes>131072||inputBytes+maxTokens>preflight.contextLength)
    throw new ApprovedInferenceError("CONTEXT_BUDGET","NOT_SENT","The complete input and output reserve exceed the verified model context budget. No text was silently omitted.");
  if(providerHealth.remaining(model))throw new ApprovedInferenceError('PROVIDER_COOLDOWN','NOT_SENT','The selected route is temporarily paused. Nothing was sent.');
  const startedAt=Date.now(),controller=new AbortController();
  // Covers the wait for headers. Reading the answer has its own progress deadlines.
  const headerTimer=setTimeout(()=>controller.abort(),Math.min(timing.firstMs,timing.totalMs));
  let response:Response;
  try {
    response=await fetcher(APPROVED_AI_ORIGIN+"/api/v1/chat/completions",{
      method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+preflight.configuration.token},
      cache:"no-store",redirect:"error",credentials:"omit",signal:controller.signal,
      body:JSON.stringify({model,max_tokens:maxTokens,stream:true,messages,...(privacy.reasoning?{reasoning:{effort:privacy.reasoning}}:{}),
        provider:{allow_fallbacks:privacy.publicProviderFallback===true&&privacy.dataCollection==="deny",require_parameters:true,data_collection:privacy.dataCollection||"deny",max_price:{prompt:privacy.paid?.prompt??0,completion:privacy.paid?.completion??0,request:0,image:0}},
        plugins:[{id:"web",enabled:false}],usage:{include:true}}),
    });
  }catch{
    if(controller.signal.aborted){providerHealth.stalled(model);throw new ApprovedInferenceError("PROVIDER_STALLED","UNCONFIRMED","The model did not start answering in time.");}
    providerHealth.failed(model,503);throw new ApprovedInferenceError("RESPONSE_UNCONFIRMED","UNCONFIRMED","The provider response was not confirmed. This request will not be retried automatically.");
  }finally{clearTimeout(headerTimer);}
  if(!response.ok){
    const status=response.status;
    const retry=response.headers.get('retry-after');
    providerHealth.failed(model,status,retry);
    const reason=refusalReason(status,[402,403,404].includes(status)?await readBoundedJsonRequest(response.clone(),16384).catch(()=>null):null);
    const detail=await publicErrorCategory(response);
    if(detail===DAILY_LIMIT){
      // One account allowance covers every free model, so trying another only spends time.
      providerHealth.pause(OPENROUTER_ACCOUNT,900);
      throw new ApprovedInferenceError('PROVIDER_DAILY_LIMIT','REJECTED','The provider rejected this request. Provider status: HTTP 429. '+detail);
    }
    throw new ApprovedInferenceError('PROVIDER_HTTP_'+status,[400,401,402,403,404,413,422,429].includes(status)?'REJECTED':'UNCONFIRMED',
      'The provider rejected or could not confirm this request. Provider status: HTTP '+status+'. '+detail,null,reason);
  }
  let data:any;
  try{
    const type=response.headers.get("content-type")||"";
    if(response.redirected||(response.url&&new URL(response.url).origin!==APPROVED_AI_ORIGIN)||!/application\/json|text\/event-stream/.test(type))throw new CompletionStreamError("INVALID");
    data=await readCompletion(response,timing,startedAt);
  }catch(error){
    controller.abort();
    const reason=error instanceof CompletionStreamError?error.reason:"INVALID";
    // This path previously left a slow model marked healthy, so every visitor was sent back to it.
    if(reason==="STALLED"){providerHealth.stalled(model);throw new ApprovedInferenceError("PROVIDER_STALLED","UNCONFIRMED","The model accepted the request but stopped responding before it finished an answer.");}
    providerHealth.failed(model,502);
    if(reason==="PROVIDER_ERROR")throw new ApprovedInferenceError("PROVIDER_STREAM_ERROR","UNCONFIRMED","The provider reported an error while the answer was being written.");
    throw new ApprovedInferenceError("RESPONSE_UNCONFIRMED","UNCONFIRMED","The complete provider response could not be validated. No automatic retry is allowed.");
  }
  // A free variant may report the underlying canonical model without :free.
  const matchesPermittedModel = data?.model===model||data?.model===model.replace(/:free$/,"")||(privacy.canonical!==undefined&&data?.model===privacy.canonical);
  if(typeof data?.id!=="string"||!/^[A-Za-z0-9_./:-]{1,200}$/.test(data.id)||typeof data.model!=="string"||!matchesPermittedModel)
    throw new ApprovedInferenceError("MODEL_RECEIPT_INVALID","UNCONFIRMED","The response did not identify the exact selected model.");
  const observedCost=typeof data?.usage?.cost==="number"&&Number.isFinite(data.usage.cost)&&data.usage.cost>=0?data.usage.cost:null;
  const maximumUsd=privacy.paid?worstCaseMicroUsd(privacy.paid,inputBytes,maxTokens)/1e6:0;
  if(privacy.paid&&observedCost!==null&&observedCost>maximumUsd)throw new ApprovedInferenceError("PRICE_CEILING_VIOLATION","UNCONFIRMED","The provider reported a cost above the approved ceiling. Further public dispatch must be held for review.",observedCost);
  if(!privacy.paid&&observedCost!==null&&observedCost>0)throw new ApprovedInferenceError("ZERO_PRICE_VIOLATION","UNCONFIRMED","The provider reported a nonzero cost despite the enforced zero-price request. Further public dispatch must be held for review.",observedCost);
  return {data,modelIdentity:data.model as string,modelOwner:data.model.split("/")[0] as string,modelVerified:true,
    transport:"openrouter",recipient:"OpenRouter",endpoint:APPROVED_AI_ORIGIN+"/api/v1/chat/completions",responseId:data.id as string,
    cost:{catalogZeroPriceVerified:!privacy.paid,providerMaximumUsd:maximumUsd,reportedUsd:observedCost,state:observedCost===null?"USAGE_COST_UNKNOWN":observedCost===0?"PROVIDER_REPORTED_ZERO":"PROVIDER_REPORTED_COST",catalogSha256:preflight.catalogSha256}};
}

export const PUBLIC_ANSWER_BUDGET_MS=70000;
export const PUBLIC_MAX_ATTEMPTS=3;
/** Added for models that must reason first, so thinking cannot use up the answer. Reserved in the ledger. */
export const REASONING_TOKENS=2000;
// Refused before any model read the question: busy, withdrawn, or outside the no-data-collection rule.
const REFUSED=/^(PROVIDER_HTTP_(404|429)|PROVIDER_COOLDOWN)$/;
/** costMicroUsd: paid routes only. The provider's figure, or the most it could be when the provider gave none. */
export type InferenceAttempt={model:string;outcome:string;ms:number;costMicroUsd?:number};
const paidMaximum=(route:VerifiedRoute,inputBytes:number,maxTokens:number)=>route.paid?worstCaseMicroUsd(route.paid,inputBytes,Math.min(8192,maxTokens+(route.thinks?REASONING_TOKENS:0))):0;
/** The most one question can spend if every paid route answers and is rejected. Reserve this before sending. */
export function paidReserveMicroUsd(preflight:Extract<ModelPreflight,{ok:true}>,messages:Message[],maxTokens:number):number{
  const inputBytes=Buffer.byteLength(JSON.stringify(messages),"utf8");
  return (preflight.verifiedRoutes??[]).reduce((sum,route)=>sum+paidMaximum(route,inputBytes,maxTokens),0);
}
// No credit, or a paid setting refused this model. Free routes may still answer.
const PAID_REFUSED=/^PROVIDER_HTTP_(400|401|402|403)$/;
type ApprovedInference=Awaited<ReturnType<typeof requestApprovedInference>>;
export class PublicInferenceError extends ApprovedInferenceError{
  constructor(cause:ApprovedInferenceError,disposition:ApprovedInferenceError["disposition"],readonly attempts:InferenceAttempt[]){
    super(cause.code,disposition,cause.message,cause.reportedCostUsd);this.name="PublicInferenceError";
  }
}
// The account, price or request itself is the problem. Another model cannot help.
const STOP=/^(PROVIDER_DAILY_LIMIT|PROVIDER_HTTP_(400|401|402|403|413|422)|ZERO_PRICE_VIOLATION|PRICE_CEILING_VIOLATION|MODEL_RECEIPT_INVALID|PREFLIGHT_EXPIRED|CONTEXT_BUDGET)$/;
/** Public, consented questions only. One visitor request lets up to three models read it, in
 * turn, each in a separate dispatch to the same recipient, inside one time budget. Every attempt is
 * returned for disclosure and logged without content. Private workflows never call this.
 */
export async function requestPublicInference(preflight:Extract<ModelPreflight,{ok:true}>,messages:Message[],maxTokens:number,accept:(data:unknown)=>boolean,fetcher:typeof fetch=fetch,budgetMs=PUBLIC_ANSWER_BUDGET_MS):Promise<ApprovedInference&{attempts:InferenceAttempt[]}>{
  const inputBytes=Buffer.byteLength(JSON.stringify(messages),"utf8");
  const routes=(preflight.verifiedRoutes??[]).filter(route=>route.contextLength>=inputBytes+maxTokens+(route.thinks?REASONING_TOKENS:0));
  if(!routes.length)throw new PublicInferenceError(new ApprovedInferenceError("CONTEXT_BUDGET","NOT_SENT","No verified model can hold the complete question and sources. No text was silently omitted."),"NOT_SENT",[]);
  const attempts:InferenceAttempt[]=[],started=Date.now();
  let paidCreditRefused=false;
  let unusable:ApprovedInference|undefined,failure:ApprovedInferenceError|undefined,unconfirmed=false,dispatched=0;
  for(const [index,route] of routes.entries()){
    // Paid routes share a credential. A 402 cannot be cured by changing models.
    if(paidCreditRefused&&route.paid)continue;
    if(dispatched>=PUBLIC_MAX_ATTEMPTS)break;
    const left=budgetMs-(Date.now()-started);
    if(index&&left<Math.min(8000,budgetMs/4))break;
    const last=index===routes.length-1||dispatched===PUBLIC_MAX_ATTEMPTS-1,at=Date.now();
    // Move on quickly while there is somewhere to go; give the last route the remaining time.
    const timing:CompletionTiming={firstMs:last?left:Math.min(12000,left/2),contentMs:last?left:Math.min(25000,left*0.6),idleMs:12000,totalMs:left};
    let finish:string|undefined;
    const record=(outcome:string,status?:number,costUsd:number|null=null,sent=true,reason?:RefusalReason)=>{
      const costMicroUsd=!route.paid?undefined:!sent?0:costUsd===null?paidMaximum(route,inputBytes,maxTokens):Math.ceil(costUsd*1e6);
      const attempt={model:route.model,outcome,ms:Date.now()-at,...(costMicroUsd===undefined?{}:{costMicroUsd})};attempts.push(attempt);
      providerEvent({provider:"OpenRouter",...attempt,attempt:attempts.length,status,finish,reason});
    };
    try{
      const result=await requestApprovedInference({...preflight,configuration:{...preflight.configuration,model:route.model,...(route.paid&&preflight.configuration.paidToken?{token:preflight.configuration.paidToken}:{})},contextLength:route.contextLength},messages,Math.min(8192,maxTokens+(route.thinks?REASONING_TOKENS:0)),fetcher,
        {dataCollection:"deny",publicProviderFallback:true,timing,reasoning:route.reasoning,paid:route.paid,canonical:route.canonical});
      dispatched++;
      finish=String((result.data as any)?.choices?.[0]?.finish_reason??'none');
      if(accept(result.data)){providerHealth.succeeded(route.model);record("ANSWERED",undefined,result.cost.reportedUsd);return {...result,attempts};}
      // The evidence check decides, not the model. Keep the receipt; never show the text.
      record("ANSWER_NOT_USABLE",undefined,result.cost.reportedUsd);unusable??=result;
    }catch(error){
      const known=error instanceof ApprovedInferenceError?error:new ApprovedInferenceError("RESPONSE_UNCONFIRMED","UNCONFIRMED","The provider response was not confirmed.");
      const paidRefusal=Boolean(route.paid)&&PAID_REFUSED.test(known.code);
      if(paidRefusal&&known.code==='PROVIDER_HTTP_402'){
        paidCreditRefused=true;
        for(const candidate of routes)if(candidate.paid)providerHealth.pause(candidate.model,600);
      }else if(paidRefusal)providerHealth.pause(route.model,600);
      if(!paidRefusal&&!REFUSED.test(known.code))dispatched++;
      record(known.code,Number(known.code.match(/^PROVIDER_HTTP_(\d+)$/)?.[1])||undefined,known.reportedCostUsd,known.disposition==="UNCONFIRMED",known.reason);
      failure=known;unconfirmed||=known.disposition==="UNCONFIRMED";
      if(known.code==="ZERO_PRICE_VIOLATION"||known.code==="PRICE_CEILING_VIOLATION")throw new PublicInferenceError(known,"UNCONFIRMED",attempts);
      if(!paidRefusal&&STOP.test(known.code))break;
    }
  }
  if(unusable)return {...unusable,attempts};
  throw new PublicInferenceError(failure!,unconfirmed?"UNCONFIRMED":failure!.disposition,attempts);
}
