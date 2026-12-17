// Nationwide affordable-housing finder. Reads HUD's public ArcGIS feature layers by ZIP code
// and then by the county those records sit in. Nothing here decides eligibility, availability
// or a waitlist position: a listed property is a place to call, not a confirmed unit.
import {NetworkBudget,asRecord} from './ecosystem/transport';
import {ContractError} from './ecosystem/contracts';
import {hudPreferenceFields,readHudPreferenceEvidence,type HousingPreferenceEvidence} from './housing-preferences';

export const HUD_ORIGIN='https://services.arcgis.com';
const BASE='/VTyQ9soqVukalItT/arcgis/rest/services/';

export type HousingKind='public-housing'|'hud-multifamily'|'tax-credit'|'housing-authority';
type Lane={kind:HousingKind;label:string;path:string;fields:string[];about:string};
const layerUrl=(lane:Lane)=>HUD_ORIGIN+lane.path.replace(/\/query$/,'');

export const HOUSING_LANES:readonly Lane[]=[
 {kind:'public-housing',label:'Public housing',path:BASE+'Public_Housing_Developments/FeatureServer/0/query',
  fields:['PROJECT_NAME','FORMAL_PARTICIPANT_NAME','STD_ADDR','STD_CITY','STD_ST','STD_ZIP5','CURCNTY','CURCNTY_NM','TOTAL_DWELLING_UNITS','HA_PHN_NUM','MONTHS_WAITING','LAT','LON'],
  about:'Rent is usually about 30% of household income. You apply through the housing authority named on the listing.'},
 {kind:'hud-multifamily',label:'HUD-assisted apartments',path:BASE+'MULTIFAMILY_PROPERTIES_ASSISTED/FeatureServer/0/query',
  fields:['PROPERTY_NAME_TEXT','STD_ADDR','STD_CITY','STD_ST','STD_ZIP5','CURCNTY','CURCNTY_NM','TOTAL_ASSISTED_UNIT_COUNT','TOTAL_UNIT_COUNT','PROPERTY_ON_SITE_PHONE_NUMBER','MGMT_CONTACT_MAIN_PHN_NBR','PROPERTY_CATEGORY_NAME','MONTHS_WAITING','LAT','LON'],
  about:'Privately owned buildings with HUD rental assistance. You apply directly with the property office.'},
 {kind:'tax-credit',label:'Income-restricted (tax credit) apartments',path:BASE+'LIHTC/FeatureServer/0/query',
  fields:['PROJECT','STD_ADDR','STD_CITY','STD_ST','STD_ZIP5','CURCNTY','CURCNTY_NM','N_UNITS','LI_UNITS','CO_TEL','YR_PIS','TRGT_ELD','TRGT_DIS','LAT','LON',...hudPreferenceFields],
  about:'Rents are capped for households under an income limit, but rent is not tied to your income. Ask the office about current openings.'},
 {kind:'housing-authority',label:'Housing authority offices (vouchers and waitlists)',path:BASE+'Public_Housing_Authorities/FeatureServer/0/query',
  fields:['FORMAL_PARTICIPANT_NAME','STD_ADDR','STD_CITY','STD_ST','STD_ZIP5','CURCNTY','CURCNTY_NM','HA_PHN_NUM','HA_EMAIL_ADDR_TEXT','HA_PROGRAM_TYPE','SECTION8_UNITS_CNT','TOTAL_UNITS','LAT','LON'],
  about:'Housing authorities run Housing Choice Vouchers (Section 8) and public housing waitlists. Call to ask whether a waitlist is open.'},
];

export type HousingPlace={kind:HousingKind;name:string;address:string;city:string;state:string;zip:string;countyFips:string|null;county:string|null;
 phone:string|null;email:string|null;units:number|null;affordableUnits:number|null;monthsWaiting:number|null;note:string|null;lat:number|null;lon:number|null;scope:'zip'|'county';sourceObjectId?:number;preferenceEvidence?:HousingPreferenceEvidence};
export type LaneStatus={kind:HousingKind;label:string;status:'RETURNED'|'NONE_FOUND'|'UNAVAILABLE';count:number;source:string;dataset:string;about:string};
export type HousingResult={schema:'panorama.housing.v1';zip:string;retrievedAt:string;counties:{key:string;name:string|null}[];places:HousingPlace[];lanes:LaneStatus[];limits:string[]};

export const HOUSING_LIMITS=[
 'These are HUD public records of where assisted and income-restricted housing exists. They do not show vacancies, waitlist status or whether you qualify.',
 'Each HUD layer returns up to 40 records per ZIP or county query. The search covers the directory records returned and may omit other properties.',
 'HUD updates these layers on its own schedule (some quarterly, some less often). Call before you travel.',
 'Voucher holders can also rent from many private landlords who are not listed here. Your housing authority can explain how.',
 'Nothing you type here is saved. Only the ZIP code is sent, to look up public records.',
];

export function validZip(value:unknown):string|null{return typeof value==='string'&&/^\d{5}$/.test(value.trim())?value.trim():null;}
// HUD's CURCNTY is the three-digit county code within the state, so a county is keyed as "ST:CCC".
export function countyKey(state:unknown,county:unknown):string|null{return typeof state==='string'&&/^[A-Z]{2}$/.test(state)&&typeof county==='string'&&/^\d{3}$/.test(county)?state+':'+county:null;}

export function laneQuery(lane:Lane,scope:{zip:string}|{counties:string[]},limit=40):string{
 const url=new URL(lane.path,HUD_ORIGIN);
 const where='zip' in scope?`STD_ZIP5='${scope.zip}'`:scope.counties.map(c=>{const [st,cc]=c.split(':');return `(STD_ST='${st}' AND CURCNTY='${cc}')`;}).join(' OR ');
 if('zip' in scope&&!validZip(scope.zip))throw new ContractError('INVALID_ZIP','A five-digit ZIP code is required.');
 if('counties' in scope&&(!scope.counties.length||scope.counties.length>4||scope.counties.some(c=>{const [st,cc]=c.split(':');return countyKey(st,cc)!==c;})))throw new ContractError('INVALID_COUNTY','Counties must be a state code plus a three-digit county code.');
 url.searchParams.set('where',where);url.searchParams.set('outFields',['OBJECTID',...lane.fields].join(','));
 url.searchParams.set('returnGeometry','false');url.searchParams.set('resultRecordCount',String(limit));url.searchParams.set('f','json');
 return url.href;
}

const text=(v:unknown,max=160)=>typeof v==='string'&&v.trim()?v.trim().slice(0,max):null;
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const coord=(v:unknown,limit:number)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=limit?v:null;
// HUD encodes "no data" as negative or zero sentinels in several count fields (and 8888 for an unknown year);
// those read as unknown, never as a real zero.
const positive=(v:unknown)=>{const n=num(v);return n&&n>0?n:null;};
function placedYear(v:unknown):string|null{const y=Number(text(v,4));return Number.isInteger(y)&&y>=1987&&y<=new Date().getFullYear()?String(y):null;}
function phone(v:unknown):string|null{const digits=typeof v==='string'?v.replace(/\D/g,''):'';if(digits.length===10)return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;if(digits.length===11&&digits[0]==='1')return phone(digits.slice(1));return null;}
function email(v:unknown):string|null{const s=text(v,120);return s&&/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s)?s.toLowerCase():null;}

export function normalizePlaces(kind:HousingKind,raw:unknown,scope:'zip'|'county'):HousingPlace[]{
 const root=asRecord(raw);
 if(root.error)throw new ContractError('UPSTREAM_QUERY_ERROR','HUD rejected the query.');
 if(!Array.isArray(root.features))throw new ContractError('INVALID_SCHEMA','HUD did not return a feature list.');
 return root.features.slice(0,60).flatMap(feature=>{
  const a=asRecord(asRecord(feature).attributes);
  const name=kind==='public-housing'?text(a.PROJECT_NAME)||text(a.FORMAL_PARTICIPANT_NAME):kind==='hud-multifamily'?text(a.PROPERTY_NAME_TEXT):kind==='tax-credit'?text(a.PROJECT):text(a.FORMAL_PARTICIPANT_NAME);
  const address=text(a.STD_ADDR),zip=validZip(a.STD_ZIP5);
  if(!name||!address||!zip)return [];
  const elderly=kind==='tax-credit'&&a.TRGT_ELD==='1',disability=kind==='tax-credit'&&a.TRGT_DIS==='1';
  const note=kind==='public-housing'&&text(a.FORMAL_PARTICIPANT_NAME)?'Managed by '+text(a.FORMAL_PARTICIPANT_NAME):
   kind==='hud-multifamily'?text(a.PROPERTY_CATEGORY_NAME):kind==='tax-credit'?[elderly&&'Serves older adults',disability&&'Serves people with disabilities',placedYear(a.YR_PIS)&&'In service since '+placedYear(a.YR_PIS)].filter(Boolean).join(' · ')||null:
   kind==='housing-authority'?({'Combined':'Runs public housing and Housing Choice Vouchers','Section 8':'Runs Housing Choice Vouchers (Section 8)','Low-Rent':'Runs public housing'} as Record<string,string>)[text(a.HA_PROGRAM_TYPE)||'']??null:null;
  return [{kind,name,address,city:text(a.STD_CITY)||'',state:text(a.STD_ST,2)||'',zip,countyFips:countyKey(a.STD_ST,a.CURCNTY),county:text(a.CURCNTY_NM),
   phone:phone(kind==='public-housing'||kind==='housing-authority'?a.HA_PHN_NUM:kind==='hud-multifamily'?(a.PROPERTY_ON_SITE_PHONE_NUMBER||a.MGMT_CONTACT_MAIN_PHN_NBR):a.CO_TEL),
   email:kind==='housing-authority'?email(a.HA_EMAIL_ADDR_TEXT):null,
   units:kind==='housing-authority'?null:positive(kind==='public-housing'?a.TOTAL_DWELLING_UNITS:kind==='hud-multifamily'?a.TOTAL_UNIT_COUNT:a.N_UNITS),
   affordableUnits:positive(kind==='hud-multifamily'?a.TOTAL_ASSISTED_UNIT_COUNT:kind==='tax-credit'?a.LI_UNITS:kind==='housing-authority'?a.SECTION8_UNITS_CNT:null),
   monthsWaiting:kind==='public-housing'||kind==='hud-multifamily'?positive(a.MONTHS_WAITING):null,
   note,lat:coord(a.LAT,90),lon:coord(a.LON,180),scope,
   ...(typeof a.OBJECTID==='number'&&Number.isSafeInteger(a.OBJECTID)&&a.OBJECTID>0?{sourceObjectId:a.OBJECTID}:{}),
   ...(kind==='tax-credit'?{preferenceEvidence:readHudPreferenceEvidence(a)}:{})}];
 });
}

/** One ZIP, at most eight bounded HUD reads. Each lane fails on its own and is reported, never filled in. */
export async function findHousing(zipInput:string,budget=new NetworkBudget(8,20000,1_500_000)):Promise<HousingResult>{
 const zip=validZip(zipInput);if(!zip)throw new ContractError('INVALID_ZIP','A five-digit ZIP code is required.');
 const places:HousingPlace[]=[],status=new Map<HousingKind,LaneStatus>();
 const mark=(lane:Lane,result:'RETURNED'|'UNAVAILABLE',count:number,source:string)=>{const prior=status.get(lane.kind);
  const merged=prior?.status==='UNAVAILABLE'||result==='UNAVAILABLE'?'UNAVAILABLE':'RETURNED';
  status.set(lane.kind,{kind:lane.kind,label:lane.label,status:merged,count:(prior?.count||0)+count,source:prior?.source||source,dataset:layerUrl(lane),about:lane.about});};
 const read=async(lane:Lane,scope:{zip:string}|{counties:string[]},tag:'zip'|'county')=>{
  const url=laneQuery(lane,scope);
  try{const wire=await budget.request(url,{headers:{accept:'application/json'}},HUD_ORIGIN);
   if(wire.status!==200)throw new ContractError('UPSTREAM_HTTP_'+wire.status,'HUD returned HTTP '+wire.status);
   const rows=normalizePlaces(lane.kind,wire.data,tag);places.push(...rows);mark(lane,'RETURNED',rows.length,url);}
  catch{mark(lane,'UNAVAILABLE',0,url);}
 };
 const local=HOUSING_LANES.filter(l=>l.kind!=='housing-authority');
 await Promise.all(local.map(lane=>read(lane,{zip},'zip')));
 const countyNames=new Map<string,string|null>();
 for(const p of places)if(p.countyFips&&!countyNames.has(p.countyFips))countyNames.set(p.countyFips,p.county);
 const counties=[...countyNames.keys()].slice(0,4);
 if(counties.length)await Promise.all(HOUSING_LANES.map(lane=>read(lane,{counties},'county')));
 else await read(HOUSING_LANES[3],{zip},'zip');
 const seen=new Set<string>();
 const unique=places.filter(p=>{const key=p.kind+'|'+p.name.toLowerCase()+'|'+p.address.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;})
  .sort((a,b)=>(a.scope===b.scope?0:a.scope==='zip'?-1:1)||(a.kind==='housing-authority'?-1:0)-(b.kind==='housing-authority'?-1:0)||a.name.localeCompare(b.name));
 const lanes=HOUSING_LANES.map(lane=>{const s=status.get(lane.kind);if(!s)return {kind:lane.kind,label:lane.label,status:'NONE_FOUND' as const,count:0,source:laneQuery(lane,{zip}),dataset:layerUrl(lane),about:lane.about};
  const count=unique.filter(p=>p.kind===lane.kind).length;return {...s,count,status:s.status==='UNAVAILABLE'?'UNAVAILABLE' as const:count?'RETURNED' as const:'NONE_FOUND' as const};});
 return {schema:'panorama.housing.v1',zip,retrievedAt:new Date().toISOString(),counties:counties.map(key=>({key,name:countyNames.get(key)??null})),places:unique,lanes,limits:HOUSING_LIMITS};
}
