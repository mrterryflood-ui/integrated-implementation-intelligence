// "The city sees itself" — a live read of Austin 3-1-1 public data, grouped the way a city
// operations lead would scan it. Counts come straight from the city's open-data API; nothing is
// modeled, smoothed or filled in. A missing ZIP or district is shown as "not recorded", not zero.
import {NetworkBudget,asRecord} from './ecosystem/transport';
import {ContractError} from './ecosystem/contracts';

export const AUSTIN_311_ORIGIN='https://data.austintexas.gov';
export const AUSTIN_311_PATH='/resource/xwdj-i9he.json';
export const AUSTIN_311_DATASET='https://data.austintexas.gov/d/xwdj-i9he';

export type Facet='department'|'type'|'zip'|'district'|'status'|'channel';
const FIELD:Record<Facet,string>={department:'sr_department_desc',type:'sr_type_desc',zip:'sr_location_zip_code',district:'sr_location_council_district',status:'sr_status_desc',channel:'sr_method_received_desc'};
const LIMIT:Record<Facet,number>={department:20,type:15,zip:60,district:12,status:12,channel:10};
export const WINDOWS=[7,30,90] as const;
export type WindowDays=typeof WINDOWS[number];

export type Bucket={key:string;count:number};
export type CityPulse={schema:'panorama.city-pulse.v1';city:'Austin, TX';windowDays:WindowDays;since:string;until:string;retrievedAt:string;sourceLatestRecordAt:string|null;total:number|null;
 facets:Partial<Record<Facet,Bucket[]>>;unavailable:Facet[];source:string;limits:string[]};

export const CITY_PULSE_LIMITS=[
 'Counts are 3-1-1 service requests created in the window, as published by the City of Austin. They measure what residents reported, not every condition that exists.',
 'Areas with fewer reports are not necessarily better off: reporting depends on awareness, language access and trust.',
 'Requests without a recorded ZIP code or council district are shown as "Not recorded". They are never counted as zero.',
 'The open dataset refreshes on the City\'s schedule, so the newest requests may not appear yet.',
];

function austinDate(now:Date):string{
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(type:string)=>parts.find(p=>p.type===type)!.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
export function windowStart(days:WindowDays,now=new Date()):string{
 const end=new Date(austinDate(now)+'T00:00:00Z');
 return new Date(end.getTime()-days*86400000).toISOString().slice(0,10)+'T00:00:00';
}
export function facetQuery(facet:Facet|'total',since:string,until?:string):string{
 const midnight=/^\d{4}-\d{2}-\d{2}T00:00:00$/;
 if(!midnight.test(since)||(until!==undefined&&(!midnight.test(until)||until<=since)))throw new ContractError('INVALID_WINDOW','Window bounds must use a calendar date.');
 const url=new URL(AUSTIN_311_PATH,AUSTIN_311_ORIGIN);
 const where=`sr_created_date >= '${since}'`+(until?` AND sr_created_date < '${until}'`:'');
 if(facet==='total'){url.searchParams.set('$select',"count(*) AS n, sum(case(sr_status_desc = 'Closed', 1, true, 0)) AS closed, max(sr_updated_date) AS latest_update");url.searchParams.set('$where',where);return url.href;}
 const field=FIELD[facet];
 url.searchParams.set('$select',`${field} AS k, count(*) AS n`);url.searchParams.set('$where',where);
 url.searchParams.set('$group',field);url.searchParams.set('$order','n DESC');url.searchParams.set('$limit',String(LIMIT[facet]));
 return url.href;
}

export function normalizeBuckets(raw:unknown):Bucket[]{
 if(!Array.isArray(raw))throw new ContractError('INVALID_SCHEMA','The 3-1-1 API did not return rows.');
 return raw.slice(0,100).map(row=>{const r=asRecord(row);const n=Number(r.n);
  if(!Number.isInteger(n)||n<0)throw new ContractError('INVALID_SCHEMA','A count was not a whole number.');
  const key=typeof r.k==='string'&&r.k.trim()?r.k.trim().slice(0,120):'Not recorded';
  return {key,count:n};});
}

export function normalizeTotal(raw:unknown):number{
 if(!Array.isArray(raw)||raw.length!==1)throw new ContractError('INVALID_SCHEMA','Total was not a single row.');
 const n=Number(asRecord(raw[0]).n);if(!Number.isInteger(n)||n<0)throw new ContractError('INVALID_SCHEMA','Total was not a whole number.');return n;
}

export async function readCityPulse(days:WindowDays,budget=new NetworkBudget(8,20000,400_000),now=new Date()):Promise<CityPulse>{
 const since=windowStart(days,now),until=austinDate(now)+'T00:00:00',facets:Partial<Record<Facet,Bucket[]>>={},unavailable:Facet[]=[];let total:number|null=null,sourceLatestRecordAt:string|null=null;
 const get=async(q:Facet|'total')=>{const wire=await budget.request(facetQuery(q,since,until),{headers:{accept:'application/json'}},AUSTIN_311_ORIGIN);
  if(wire.status!==200)throw new ContractError('UPSTREAM_HTTP_'+wire.status,'3-1-1 API returned HTTP '+wire.status);return wire.data;};
 await Promise.all([
  get('total').then(d=>{total=normalizeTotal(d);const stamp=asRecord((d as unknown[])[0]).latest_update;if(typeof stamp==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(stamp))sourceLatestRecordAt=stamp;}).catch(()=>{total=null}),
  ...(Object.keys(FIELD) as Facet[]).map(f=>get(f).then(d=>{facets[f]=normalizeBuckets(d)}).catch(()=>{unavailable.push(f)})),
 ]);
 if(total===null&&unavailable.length===Object.keys(FIELD).length)throw new ContractError('SOURCE_UNAVAILABLE','Austin 3-1-1 open data could not be read.');
 return {schema:'panorama.city-pulse.v1',city:'Austin, TX',windowDays:days,since,until,sourceLatestRecordAt,retrievedAt:new Date().toISOString(),total,facets,unavailable:unavailable.sort(),source:AUSTIN_311_DATASET,limits:CITY_PULSE_LIMITS};
}

/** Share of the window total, only when both numbers are real. */
export function share(count:number,total:number|null):string|null{return total&&total>0?(100*count/total).toFixed(1)+'%':null;}

export async function readCitySummary(days:WindowDays,budget=new NetworkBudget(1,8000,20000),now=new Date()){
 const since=windowStart(days,now),until=austinDate(now)+'T00:00:00';
 const wire=await budget.request(facetQuery('total',since,until),{headers:{accept:'application/json'}},AUSTIN_311_ORIGIN);
 if(wire.status!==200)throw Error('City data unavailable');
 const total=normalizeTotal(wire.data),row=asRecord((wire.data as unknown[])[0]);
 const closed=total===0&&row.closed==null?0:Number(row.closed);
 if((total>0&&row.closed==null)||!Number.isSafeInteger(closed)||closed<0||closed>total)throw Error('Closed count unavailable');
 const stamp=typeof row.latest_update==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(row.latest_update)?row.latest_update:null;
 return {total,closed,since,until,sourceLatestRecordAt:stamp,retrievedAt:new Date().toISOString(),source:AUSTIN_311_DATASET};
}

export type TrendRow={key:string;now:number;before:number;change:number};
export type CityTrend={since:string;middle:string;until:string;now:number;before:number;up:TrendRow[];down:TrendRow[];source:string};
/** Request types reported at least 25 times in either period, so a few reports cannot look like a pattern. */
export function compareTypes(now:Bucket[],before:Bucket[]):{up:TrendRow[];down:TrendRow[]}{
 const earlier=new Map(before.map(row=>[row.key,row.count])),later=new Map(now.map(row=>[row.key,row.count]));
 const rows=[...new Set([...later.keys(),...earlier.keys()])].filter(key=>key!=='Not recorded').map(key=>{const a=later.get(key)??0,b=earlier.get(key)??0;return {key,now:a,before:b,change:a-b};}).filter(row=>Math.max(row.now,row.before)>=25&&row.change!==0);
 return {up:rows.filter(row=>row.change>0).sort((a,b)=>b.change-a.change).slice(0,5),down:rows.filter(row=>row.change<0).sort((a,b)=>a.change-b.change).slice(0,5)};
}
/** The last 30 complete days beside the 30 before them. Counts only: it does not say why anything moved. */
export async function readCityTrend(budget=new NetworkBudget(4,15000,400000),now=new Date()):Promise<CityTrend>{
 const until=austinDate(now)+'T00:00:00',middle=windowStart(30,now),since=new Date(Date.parse(middle.slice(0,10)+'T00:00:00Z')-30*86400000).toISOString().slice(0,10)+'T00:00:00';
 const read=async(query:string)=>{const wire=await budget.request(query,{headers:{accept:'application/json'}},AUSTIN_311_ORIGIN);if(wire.status!==200)throw new ContractError('UPSTREAM_HTTP_'+wire.status,'3-1-1 API returned HTTP '+wire.status);return wire.data;};
 // Every type in both periods: a type cut off in one list would look like a fall to zero.
 const types=(from:string,to:string)=>{const url=new URL(facetQuery('type',from,to));url.searchParams.set('$limit','1000');return read(url.href);};
 const [nowTypes,beforeTypes,nowTotal,beforeTotal]=await Promise.all([types(middle,until),types(since,middle),read(facetQuery('total',middle,until)),read(facetQuery('total',since,middle))]);
 const all=(raw:unknown)=>{if(!Array.isArray(raw)||raw.length>=1000)throw new ContractError('INVALID_SCHEMA','The full list of request types was not returned.');const out:Bucket[]=[];for(let i=0;i<raw.length;i+=100)out.push(...normalizeBuckets(raw.slice(i,i+100)));return out;};
 return {since,middle,until,now:normalizeTotal(nowTotal),before:normalizeTotal(beforeTotal),...compareTypes(all(nowTypes),all(beforeTypes)),source:AUSTIN_311_DATASET};
}
