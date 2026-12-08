/** Shared, bounded admission before optional provider work. No request body is
 * accepted by this module, so household inputs cannot enter the usage ledger. */
import {randomUUID} from 'node:crypto';
import {inOrganizationTransaction,type Queryable} from '../organizations/database';
import {publicCaller,publicQuotaSecret} from '../public-inquiry-quota';
export const PREVIEW_QUOTA_ACTOR='dis:marketplace:quota:v1';
export type PreviewCapacityPolicy={perMinute:number;perDay:number;perCallerDay:number;concurrent:number};
export class PreviewCapacityError extends Error {
 constructor(readonly code:'PREVIEW_CAPACITY_CONFIGURATION'|'PREVIEW_CAPACITY_UNAVAILABLE'|'PREVIEW_CAPACITY_FULL',readonly status=503){
  super(code==='PREVIEW_CAPACITY_FULL'?'Preview capacity is temporarily full. Your preparation is unchanged; use the official Marketplace or try later.':'Live previews are temporarily unavailable. Your preparation and official Marketplace route remain available.');this.name='PreviewCapacityError';
 }
}
export function previewCapacityPolicy(env:Readonly<Record<string,string|undefined>>=process.env):PreviewCapacityPolicy{
 const read=(name:string,fallback:number,maximum:number)=>{const value=env[name];if(value===undefined)return fallback;if(!/^\d{1,5}$/.test(value)||Number(value)>maximum)throw new PreviewCapacityError('PREVIEW_CAPACITY_CONFIGURATION');return Number(value);};
 return{perMinute:read('DIS_CMS_PREVIEW_MINUTE_LIMIT',20,100),perDay:read('DIS_CMS_PREVIEW_DAILY_LIMIT',200,2000),perCallerDay:read('DIS_CMS_PREVIEW_CALLER_DAILY_LIMIT',20,100),concurrent:read('DIS_CMS_PREVIEW_CONCURRENT_LIMIT',4,8)};
}
function validPolicy(p:PreviewCapacityPolicy){return Object.keys(p).length===4&&Number.isSafeInteger(p.perMinute)&&p.perMinute>=0&&p.perMinute<=100&&Number.isSafeInteger(p.perDay)&&p.perDay>=0&&p.perDay<=2000&&Number.isSafeInteger(p.perCallerDay)&&p.perCallerDay>=0&&p.perCallerDay<=100&&Number.isSafeInteger(p.concurrent)&&p.concurrent>=0&&p.concurrent<=8;}
/** Caller holds an ordinary restricted-role transaction. The advisory lock
 * serializes admissions across instances; a crash leaves at most a45-second
 * lease. The actual provider adapter has a15-second total deadline. */
export async function reservePreviewCapacity(db:Queryable,callerHash:string,policy:PreviewCapacityPolicy):Promise<string>{
 if(!/^[a-f0-9]{64}$/.test(callerHash)||!validPolicy(policy))throw new PreviewCapacityError('PREVIEW_CAPACITY_CONFIGURATION');
 await db.query("SELECT pg_advisory_xact_lock(hashtext('dis-marketplace-preview-capacity-v1'))");
 const identity=(await db.query("SELECT current_user AS principal,current_setting('dis.subject_id',true) AS actor")).rows[0];
 if(identity?.principal!=='dis_app_safe'||identity.actor!==PREVIEW_QUOTA_ACTOR)throw new PreviewCapacityError('PREVIEW_CAPACITY_UNAVAILABLE');
 await db.query('DELETE FROM dis_marketplace_preview_leases WHERE expires_at<=clock_timestamp()');
 await db.query("DELETE FROM dis_marketplace_preview_usage WHERE period_start<now()-interval '30 days'");
 const leases=(await db.query('SELECT count(*)::int AS count FROM dis_marketplace_preview_leases')).rows[0];
 if(!leases||leases.count>=policy.concurrent)throw new PreviewCapacityError('PREVIEW_CAPACITY_FULL',429);
 const periods=(await db.query("SELECT date_trunc('minute',now()) AS minute,date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AS day")).rows[0];
 if(!periods)throw new PreviewCapacityError('PREVIEW_CAPACITY_UNAVAILABLE');
 const entries=[{kind:'minute',start:periods.minute,bucket:'global',limit:policy.perMinute},{kind:'day',start:periods.day,bucket:'global',limit:policy.perDay},{kind:'day',start:periods.day,bucket:'caller:'+callerHash,limit:policy.perCallerDay}];
 for(const item of entries){
  await db.query('INSERT INTO dis_marketplace_preview_usage(period_start,period_kind,bucket,calls) VALUES($1,$2,$3,0) ON CONFLICT DO NOTHING',[item.start,item.kind,item.bucket]);
  const row=(await db.query('SELECT calls FROM dis_marketplace_preview_usage WHERE period_start=$1 AND period_kind=$2 AND bucket=$3 FOR UPDATE',[item.start,item.kind,item.bucket])).rows[0];
  if(!row||row.calls>=item.limit)throw new PreviewCapacityError('PREVIEW_CAPACITY_FULL',429);
 }
 for(const item of entries)await db.query('UPDATE dis_marketplace_preview_usage SET calls=calls+1 WHERE period_start=$1 AND period_kind=$2 AND bucket=$3',[item.start,item.kind,item.bucket]);
 const lease=randomUUID();await db.query("INSERT INTO dis_marketplace_preview_leases(id,expires_at) VALUES($1,now()+interval '45 seconds')",[lease]);return lease;
}
export async function releasePreviewCapacity(db:Queryable,lease:string){
 if(!/^[a-f0-9-]{36}$/.test(lease))throw new PreviewCapacityError('PREVIEW_CAPACITY_CONFIGURATION');
 await db.query('DELETE FROM dis_marketplace_preview_leases WHERE id=$1',[lease]);
 // Attempts are deliberately never refunded after admission: ambiguous provider
 // failures or process restarts cannot grant unbounded additional requests.
}
export async function admitMarketplacePreview(request:Request){
 const secret=publicQuotaSecret();if(!secret)throw new PreviewCapacityError('PREVIEW_CAPACITY_CONFIGURATION');
 const caller=publicCaller(request,secret),policy=previewCapacityPolicy();
 let lease:string;
 try{lease=await inOrganizationTransaction(PREVIEW_QUOTA_ACTOR,db=>reservePreviewCapacity(db,caller.hash,policy));}
 catch(error){if(error instanceof PreviewCapacityError)throw error;throw new PreviewCapacityError('PREVIEW_CAPACITY_UNAVAILABLE');}
 return{cookie:caller.cookie,release:async()=>{
  try{await inOrganizationTransaction(PREVIEW_QUOTA_ACTOR,db=>releasePreviewCapacity(db,lease));}
  catch{console.warn(JSON.stringify({code:'PREVIEW_LEASE_RELEASE_PENDING',expiresWithinSeconds:45,privateInputsLogged:false}));}
 }};
}
