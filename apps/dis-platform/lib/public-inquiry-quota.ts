import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import {inOrganizationTransaction,type Queryable} from "./organizations/database";
import {productionRelease} from "./release-gates";
import {PAID_SPEND_BUCKET} from "./paid-public-routes";

export const PUBLIC_QUOTA_ACTOR="dis:public:quota:v1";
export const PUBLIC_QUOTA_COOKIE="dis_public_quota";
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const HASH=/^[a-f0-9]{64}$/;
type Environment=Record<string,string|undefined>;
export type PublicQuotaPolicy={anonymousDaily:number;authenticatedDaily:number;globalDaily:number;globalOutputTokens:number;peerDaily:number};
/** Zero disables a lane. Invalid configuration fails closed, never resets to defaults. */
export function publicQuotaPolicy(env:Environment=process.env):PublicQuotaPolicy|null {
  const read=(key:string,fallback:number,maximum:number)=>{
    const raw=env[key];if(raw===undefined)return fallback;
    if(!/^\d{1,9}$/.test(raw))throw Error("Invalid quota policy");
    const value=Number(raw);if(!Number.isSafeInteger(value)||value>maximum)throw Error("Invalid quota policy");return value;
  };
  try{return {anonymousDaily:read("DIS_PUBLIC_ANONYMOUS_DAILY_LIMIT",5,100),authenticatedDaily:read("DIS_PUBLIC_AUTHENTICATED_DAILY_LIMIT",20,1000),
    globalDaily:read("DIS_PUBLIC_GLOBAL_DAILY_LIMIT",200,10000),globalOutputTokens:read("DIS_PUBLIC_GLOBAL_OUTPUT_TOKEN_LIMIT",512000,10000000),
    // Existing peer routes have no verified dollar-cost receipt. Do not expand their prior ceiling.
    peerDaily:read("DIS_PUBLIC_PEER_DAILY_LIMIT",1,1)};}catch{return null;}
}
export function publicQuotaSecret(env:Environment=process.env):string|null {
  return /^[A-Za-z0-9_-]{43,128}$/.test(env.DIS_PUBLIC_QUOTA_SECRET||"")?env.DIS_PUBLIC_QUOTA_SECRET!:null;
}
export function publicRequestId(value:unknown):value is string{return typeof value==="string"&&UUID.test(value);}
export function publicRequestHash(secret:string,value:unknown):string {
  return createHmac("sha256",secret).update("request\0"+JSON.stringify(value)).digest("hex");
}
export type PublicCaller={hash:string;authenticated:boolean;cookie?:string};
/** Signed pseudonymous browser allowance, not authentication or a private-data grant.
 * Cookie deletion can obtain another allowance; the durable global ceiling remains authoritative.
 */
export function publicCaller(req:Request,secret:string,verifiedSubject:string|null=null,now=Date.now()):PublicCaller {
  if(verifiedSubject)return {hash:createHmac("sha256",secret).update("subject\0"+verifiedSubject).digest("hex"),authenticated:true};
  const sign=(value:string)=>createHmac("sha256",secret).update("cookie\0"+value).digest("base64url");
  const raw=(req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(PUBLIC_QUOTA_COOKIE+"="))?.slice(PUBLIC_QUOTA_COOKIE.length+1);
  let identity:string|undefined;
  if(raw&&raw.length<200){
    const parts=raw.split(".");
    if(parts.length===4&&parts[0]==="1"&&UUID.test(parts[1])&&/^\d{10,13}$/.test(parts[2])&&/^[A-Za-z0-9_-]{43}$/.test(parts[3])){
      const unsigned=parts.slice(0,3).join("."),expected=sign(unsigned);
      const issued=Number(parts[2]);
      if(issued<=now&&now-issued<30*86400000&&timingSafeEqual(Buffer.from(expected),Buffer.from(parts[3])))identity=parts[1];
    }
  }
  let cookie:string|undefined;
  if(!identity){identity=randomUUID();const unsigned="1."+identity+"."+now;
    cookie=PUBLIC_QUOTA_COOKIE+"="+unsigned+"."+sign(unsigned)+"; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000"+(new URL(req.url).protocol==="https:"||productionRelease(process.env)?"; Secure":"");}
  return {hash:createHmac("sha256",secret).update("anonymous\0"+identity).digest("hex"),authenticated:false,cookie};
}
export type QuotaRequest={pilot?:boolean;requestId:string;requestHash:string;caller:PublicCaller;lane:"direct"|"peer";maxOutputTokens:number;paid?:{reserveMicroUsd:number;dailyMicroUsd:number}};
export type QuotaReservation={ok:true;requestId:string;day:string;callerRemaining:number;globalRemaining:number;paidReserved?:boolean}|{ok:false;code:string;state?:string};
export async function inPublicQuotaTransaction<T>(work:(db:Queryable)=>Promise<T>):Promise<T>{
  // Reuse the restricted-role, transaction-local subject and rollback boundary.
  return inOrganizationTransaction(PUBLIC_QUOTA_ACTOR,work);
}
/** Caller and global budgets are reserved atomically. The global row serializes
 * concurrent instances; request ID + caller + content digest prevents replay.
 */
export async function reservePublicInquiry(db:Queryable,request:QuotaRequest,policy:PublicQuotaPolicy):Promise<QuotaReservation>{
  if(!publicRequestId(request.requestId)||!HASH.test(request.requestHash)||!HASH.test(request.caller.hash)||
    !Number.isInteger(request.maxOutputTokens)||request.maxOutputTokens<1||request.maxOutputTokens>8192)throw Error("Invalid quota request");
  if(request.paid&&(request.lane!=="direct"||request.pilot||![request.paid.reserveMicroUsd,request.paid.dailyMicroUsd].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=25_000_000)))throw Error("Invalid paid reservation");
  const control=await db.query("SELECT hold_reason FROM dis_public_inquiry_control WHERE singleton=true FOR UPDATE");
  if(control.rows.length!==1)throw Error("Quota schema is not ready");
  if(control.rows[0].hold_reason)return {ok:false,code:"PUBLIC_COST_HOLD"};
  const date=await db.query("SELECT to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD') AS day");
  const day=String(date.rows[0].day);
  await db.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket) VALUES($1,'global') ON CONFLICT DO NOTHING",[day]);
  const global=(await db.query("SELECT calls,output_tokens FROM dis_public_inquiry_budgets WHERE usage_day=$1 AND bucket='global' FOR UPDATE",[day])).rows[0];
  const previous=(await db.query("SELECT caller_hash,request_hash,state FROM dis_public_inquiry_requests WHERE request_id=$1",[request.requestId])).rows[0];
  if(previous){
    if(previous.caller_hash!==request.caller.hash||previous.request_hash!==request.requestHash)return {ok:false,code:"REQUEST_ID_CONFLICT"};
    return {ok:false,code:"REQUEST_ALREADY_RECORDED",state:previous.state};
  }
  // The control row serializes all replicas. Namespace the HMAC (224 bits retained)
  // so even lost replies, rejected calls and key rotations cannot replenish the pilot.
  if(request.pilot){
    if(request.lane!=="direct"||!request.requestHash.startsWith("dec026aa"))throw Error("Invalid pilot reservation");
    const count=await db.query("SELECT count(*) AS n FROM dis_public_inquiry_requests WHERE request_hash LIKE 'dec026aa%'");
    // One non-renewing pilot. 500 x $0.04 = $20, with $5 left outside this route.
    if(!(Number(count.rows[0]?.n)<500))return {ok:false,code:"PILOT_LIMIT"};
  }
  const bucket="caller:"+request.caller.hash;
  await db.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket) VALUES($1,$2) ON CONFLICT DO NOTHING",[day,bucket]);
  const caller=(await db.query("SELECT calls FROM dis_public_inquiry_budgets WHERE usage_day=$1 AND bucket=$2 FOR UPDATE",[day,bucket])).rows[0];
  const callerLimit=request.caller.authenticated?policy.authenticatedDaily:policy.anonymousDaily;
  if(caller.calls>=callerLimit)return {ok:false,code:"PUBLIC_CALLER_DAILY_LIMIT"};
  if(global.calls>=policy.globalDaily||global.output_tokens+request.maxOutputTokens>policy.globalOutputTokens)return {ok:false,code:"PUBLIC_GLOBAL_DAILY_LIMIT"};
  if(request.lane==="peer"){
    await db.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket) VALUES($1,'peer') ON CONFLICT DO NOTHING",[day]);
    const peer=(await db.query("SELECT calls FROM dis_public_inquiry_budgets WHERE usage_day=$1 AND bucket='peer' FOR UPDATE",[day])).rows[0];
    if(peer.calls>=policy.peerDaily)return {ok:false,code:"PUBLIC_PEER_DAILY_LIMIT"};
  }
  const buckets=["global",bucket,...(request.lane==="peer"?["peer"]:[])];
  for(const key of buckets)await db.query("UPDATE dis_public_inquiry_budgets SET calls=calls+1,output_tokens=output_tokens+$3,updated_at=now() WHERE usage_day=$1 AND bucket=$2",[day,key,request.maxOutputTokens]);
  // Reserve the most this question could cost before anything is sent. At the limit, the question may
  // still use free models. The control row above serializes every instance.
  let paidReserved:boolean|undefined;
  if(request.paid){
    await db.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket) VALUES($1,$2) ON CONFLICT DO NOTHING",[day,PAID_SPEND_BUCKET]);
    const spent=(await db.query("SELECT output_tokens FROM dis_public_inquiry_budgets WHERE usage_day=$1 AND bucket=$2 FOR UPDATE",[day,PAID_SPEND_BUCKET])).rows[0];
    paidReserved=request.paid.reserveMicroUsd>0&&Number(spent.output_tokens)+request.paid.reserveMicroUsd<=request.paid.dailyMicroUsd;
    if(paidReserved)await db.query("UPDATE dis_public_inquiry_budgets SET calls=calls+1,output_tokens=output_tokens+$3,updated_at=now() WHERE usage_day=$1 AND bucket=$2",[day,PAID_SPEND_BUCKET,request.paid.reserveMicroUsd]);
  }
  await db.query("INSERT INTO dis_public_inquiry_requests(request_id,caller_hash,request_hash,usage_day,lane,output_tokens,state) VALUES($1,$2,$3,$4,$5,$6,'RESERVED')",[request.requestId,request.caller.hash,request.requestHash,day,request.lane,request.maxOutputTokens]);
  return {ok:true,requestId:request.requestId,day,callerRemaining:callerLimit-caller.calls-1,globalRemaining:policy.globalDaily-global.calls-1,...(paidReserved===undefined?{}:{paidReserved})};
}
export async function markPublicInquiryDispatched(db:Queryable,requestId:string,callerHash:string):Promise<boolean>{
  const rows=await db.query("UPDATE dis_public_inquiry_requests SET state='DISPATCHED',updated_at=now() WHERE request_id=$1 AND caller_hash=$2 AND state='RESERVED' RETURNING request_id",[requestId,callerHash]);
  return rows.rows.length===1;
}
export type QuotaOutcome={state:"COMPLETED"|"RELEASED"|"UNCONFIRMED";code?:string;reportedCostUsd?:number|null;confirmedRejection?:boolean;paid?:{reservedMicroUsd:number;spentMicroUsd:number}};
export async function settlePublicInquiry(db:Queryable,requestId:string,callerHash:string,outcome:QuotaOutcome):Promise<void>{
  // Same lock order as reserve avoids deadlocks and makes release idempotent.
  await db.query("SELECT singleton FROM dis_public_inquiry_control WHERE singleton=true FOR UPDATE");
  const row=(await db.query("SELECT * FROM dis_public_inquiry_requests WHERE request_id=$1 AND caller_hash=$2 FOR UPDATE",[requestId,callerHash])).rows[0];
  if(!row||!["RESERVED","DISPATCHED"].includes(row.state))return;
  if(outcome.state==="RELEASED"&&row.state==="DISPATCHED"&&!outcome.confirmedRejection)throw Error("Unconfirmed dispatched work cannot be refunded");
  if(outcome.state==="COMPLETED"&&row.state!=="DISPATCHED")throw Error("Unsent work cannot be completed");
  const cost=outcome.reportedCostUsd??null;
  if(cost!==null&&(!Number.isFinite(cost)||cost<0))throw Error("Invalid cost receipt");
  if(outcome.code==="ZERO_PRICE_VIOLATION"||outcome.code==="PRICE_CEILING_VIOLATION")await db.query("UPDATE dis_public_inquiry_control SET hold_reason=$1,updated_at=now() WHERE singleton=true",[outcome.code]);
  if(outcome.paid){
    const {reservedMicroUsd,spentMicroUsd}=outcome.paid;
    if(![reservedMicroUsd,spentMicroUsd].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("Invalid paid receipt");
    // Runs once: a settled request returned above. A lost settlement leaves the full reservation counted.
    await db.query("UPDATE dis_public_inquiry_budgets SET output_tokens=output_tokens-$3::integer+$4::integer,updated_at=now() WHERE usage_day=$1 AND bucket=$2",[row.usage_day,PAID_SPEND_BUCKET,reservedMicroUsd,spentMicroUsd]);
  }
  if(outcome.state==="RELEASED")for(const key of ["global","caller:"+callerHash,...(row.lane==="peer"?["peer"]:[])]){
    await db.query("UPDATE dis_public_inquiry_budgets SET calls=calls-1,output_tokens=output_tokens-$3,updated_at=now() WHERE usage_day=$1 AND bucket=$2",[row.usage_day,key,row.output_tokens]);
  }
  await db.query("UPDATE dis_public_inquiry_requests SET state=$3,failure_code=$4,reported_cost_usd=$5,updated_at=now() WHERE request_id=$1 AND caller_hash=$2",[requestId,callerHash,outcome.state,outcome.code||null,cost]);
}
