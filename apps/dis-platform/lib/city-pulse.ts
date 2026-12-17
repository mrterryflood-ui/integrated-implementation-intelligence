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
export type CityPulse={schema:'panorama.city-pulse.v1';city:'Austin, TX';windowDays:WindowDays;since:string;retrievedAt:string;total:number|null;
 facets:Partial<Record<Facet,Bucket[]>>;unavailable:Facet[];source:string;limits:string[]};

export const CITY_PULSE_LIMITS=[
 'Counts are 3-1-1 service requests created in the window, as published by the City of Austin. They measure what residents reported, not every condition that exists.',
 'Areas with fewer reports are not necessarily better off: reporting depends on awareness, language access and trust.',
 'Requests without a recorded ZIP code or council district are shown as "Not recorded". They are never counted as zero.',
 'The open dataset refreshes on the City\'s schedule, so the newest requests may not appear yet.',
];

export function windowStart(days:WindowDays,now=new Date()):string{
 const d=new Date(now.getTime()-days*86_400_000);
 return d.toISOString().slice(0,10)+'T00:00:00';
}

export function facetQuery(facet:Facet|'total',since:string):string{
 if(!/^\d{4}-\d{2}-\d{2}T00:00:00$/.test(since))throw new ContractError('INVALID_WINDOW','Window start must be a calendar date.');
 const url=new URL(AUSTIN_311_PATH,AUSTIN_311_ORIGIN),where=`sr_created_date >= '${since}'`;
 if(facet==='total'){url.searchParams.set('$select','count(*) AS n');url.searchParams.set('$where',where);return url.href;}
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
 const since=windowStart(days,now),facets:Partial<Record<Facet,Bucket[]>>={},unavailable:Facet[]=[];let total:number|null=null;
 const get=async(q:Facet|'total')=>{const wire=await budget.request(facetQuery(q,since),{headers:{accept:'application/json'}},AUSTIN_311_ORIGIN);
  if(wire.status!==200)throw new ContractError('UPSTREAM_HTTP_'+wire.status,'3-1-1 API returned HTTP '+wire.status);return wire.data;};
 await Promise.all([
  get('total').then(d=>{total=normalizeTotal(d)}).catch(()=>{total=null}),
  ...(Object.keys(FIELD) as Facet[]).map(f=>get(f).then(d=>{facets[f]=normalizeBuckets(d)}).catch(()=>{unavailable.push(f)})),
 ]);
 if(total===null&&unavailable.length===Object.keys(FIELD).length)throw new ContractError('SOURCE_UNAVAILABLE','Austin 3-1-1 open data could not be read.');
 return {schema:'panorama.city-pulse.v1',city:'Austin, TX',windowDays:days,since,retrievedAt:new Date().toISOString(),total,facets,unavailable:unavailable.sort(),source:AUSTIN_311_DATASET,limits:CITY_PULSE_LIMITS};
}

/** Share of the window total, only when both numbers are real. */
export function share(count:number,total:number|null):string|null{return total&&total>0?(100*count/total).toFixed(1)+'%':null;}
