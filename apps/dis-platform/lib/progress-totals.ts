import {createHash} from 'node:crypto';
import type {Queryable} from './organizations/database';
import {GROUPS,isItem,PLACES,type Place} from './progress-items';

/** Daily totals people choose to add to. Each is one number per day: no person, session, text or address is kept.
 * They share the ledger table and its restricted role. A fixed digest names each total, as the dollar total does. */
export const totalBucket=(place:Place,item:string)=>'caller:'+createHash('sha256').update('dis:progress:v1\0'+place+'\0'+item).digest('hex');
/** Below this, a total is withheld: in a small group, a number can point to a person. */
export const SMALLEST_SHOWN=10;
const WINDOW_DAYS=90;
export type Shown={id:string;about:number|null};
export type ProgressTotals={place:Place;days:number;groups:Record<string,Shown[]>};

export function readSubmission(value:any):{place:Place;items:string[]}|null{
 if(!value||typeof value!=='object'||!PLACES.includes(value.place)||!Array.isArray(value.items))return null;
 const items=[...new Set<unknown>(value.items)];
 return items.length&&items.length<=30&&items.every(isItem)?{place:value.place,items:items as string[]}:null;
}
export async function addToTotals(db:Queryable,place:Place,items:string[]):Promise<void>{
 // Fixed order avoids deadlocks. The timestamp is the day only, so totals added together cannot be matched by time.
 for(const bucket of items.map(item=>totalBucket(place,item)).sort())
  await db.query("INSERT INTO dis_public_inquiry_budgets(usage_day,bucket,calls,updated_at) VALUES((now() AT TIME ZONE 'UTC')::date,$1,1,date_trunc('day',now())) ON CONFLICT(usage_day,bucket) DO UPDATE SET calls=dis_public_inquiry_budgets.calls+1",[bucket]);
}
/** Rounded down to a multiple of five, so watching a total change does not reveal one answer. */
export const shownTotal=(count:number)=>count<SMALLEST_SHOWN?null:Math.floor(count/5)*5;
export async function readTotals(db:Queryable,place:Place):Promise<ProgressTotals>{
 const names=new Map(Object.values(GROUPS).flat().map(id=>[totalBucket(place,id),id]));
 const rows=(await db.query("SELECT bucket,sum(calls)::int AS n FROM dis_public_inquiry_budgets WHERE bucket=ANY($1::text[]) AND usage_day>(now() AT TIME ZONE 'UTC')::date-"+WINDOW_DAYS+" GROUP BY bucket",[[...names.keys()]])).rows;
 const counts=new Map(rows.map(row=>[names.get(row.bucket),Number(row.n)]));
 return {place,days:WINDOW_DAYS,groups:Object.fromEntries(Object.entries(GROUPS).map(([group,ids])=>[group,ids.map(id=>({id,about:shownTotal(counts.get(id)??0)}))]))};
}
