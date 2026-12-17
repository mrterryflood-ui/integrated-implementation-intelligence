import {NetworkBudget} from './ecosystem/transport';
import {AUSTIN_311_ORIGIN,normalizeTotal,windowStart,type WindowDays} from './city-pulse';
import {CELL_MINIMUM,CELLS_PER_DEGREE,type HousingLayer,type ProjectSite,type StreetLayer} from './city-map-context';

const CITY_ORIGIN=AUSTIN_311_ORIGIN;
const LIMIT=2500;
const BOUNDS={south:29.8,north:30.9,west:-98.5,east:-97.0};
const STREET_TYPES="sr_type_desc IN ('TPW - Pothole Repair','AE Street Light Issue - Address','AE Street Light Issue - No Address')";
const HOUSING_FILTER="unit_type = 'Multifamily' AND housing_tenure = 'Rental' AND development_status = 'Project Completed'";
function query(dataset:string,params:Record<string,string>){
  const url=new URL('/resource/'+dataset+'.json',CITY_ORIGIN);
  url.search=new URLSearchParams(params).toString();return url.href;
}
async function read(url:string,budget:NetworkBudget){
  const response=await budget.request(url,{headers:{accept:'application/json'}},CITY_ORIGIN);
  if(response.status!==200||!Array.isArray(response.data)||response.data.length>LIMIT)throw Error('Source coverage unavailable');
  return response.data as Record<string,unknown>[];
}
function numeric(value:unknown){return typeof value==='number'||(typeof value==='string'&&value.trim())?Number(value):NaN;}
export async function readStreetCells(days:WindowDays,now=new Date(),budget=new NetworkBudget(2,9500,400000)):Promise<StreetLayer>{
  const since=windowStart(days,now);
  const until=new Date(new Date(since+'Z').getTime()+days*86400000).toISOString().slice(0,10)+'T00:00:00';
  const where=`${STREET_TYPES} AND sr_created_date >= '${since}' AND sr_created_date < '${until}'`;
  const x=`floor(sr_location_long * ${CELLS_PER_DEGREE})`,y=`floor(sr_location_lat * ${CELLS_PER_DEGREE})`;
  const [all,rows]=await Promise.all([
    read(query('xwdj-i9he',{'$select':'count(*) AS n','$where':where}),budget),
    read(query('xwdj-i9he',{'$select':`${x} AS x, ${y} AS y, count(*) AS n`,'$where':where+` AND sr_location_lat BETWEEN ${BOUNDS.south} AND ${BOUNDS.north} AND sr_location_long BETWEEN ${BOUNDS.west} AND ${BOUNDS.east}`,'$group':`${x}, ${y}`,'$limit':String(LIMIT+1)}),budget),
  ]);
  const total=normalizeTotal(all);
  let mapped=0,withCoordinates=0;const keys=new Set<string>();
  const cells=rows.map(row=>{
    const cx=numeric(row.x),cy=numeric(row.y),count=numeric(row.n),key=`${cx},${cy}`;
    if(![cx,cy,count].every(Number.isSafeInteger)||count<1||cx<Math.floor(BOUNDS.west*CELLS_PER_DEGREE)||cx>Math.floor(BOUNDS.east*CELLS_PER_DEGREE)||cy<Math.floor(BOUNDS.south*CELLS_PER_DEGREE)||cy>Math.floor(BOUNDS.north*CELLS_PER_DEGREE)||keys.has(key))throw Error('Unrecognized 311 grid');
    keys.add(key);withCoordinates+=count;if(count>=CELL_MINIMUM)mapped+=count;
    return {x:cx,y:cy,count};
  }).filter(cell=>cell.count>=CELL_MINIMUM);
  if(withCoordinates>total)throw Error('Source counts changed');
  return {kind:'streets311',cells,total,mapped,withCoordinates,since,until,readAt:new Date().toISOString()};
}
export async function readHousingSites(budget=new NetworkBudget(2,9500,500000)):Promise<HousingLayer>{
  const fields='project_id,project_name,longitude,latitude';
  const [count,rows]=await Promise.all([
    read(query('ifzc-3xz8',{'$select':'count(distinct project_id) AS n','$where':HOUSING_FILTER}),budget),
    read(query('ifzc-3xz8',{'$select':fields,'$where':HOUSING_FILTER,'$group':fields,'$limit':String(LIMIT+1)}),budget),
  ]);
  const total=normalizeTotal(count),locations=new Map<string,ProjectSite>(),conflicts=new Set<string>();
  for(const row of rows){
    const id=String(row.project_id??''),lat=numeric(row.latitude),lon=numeric(row.longitude);
    if(!/^\d{1,15}$/.test(id)||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<BOUNDS.south||lat>BOUNDS.north||lon<BOUNDS.west||lon>BOUNDS.east)continue;
    const old=locations.get(id);
    if(old&&(old.lat!==lat||old.lon!==lon)){conflicts.add(id);continue;}
    locations.set(id,{id,lat,lon,name:typeof row.project_name==='string'&&row.project_name.trim()?row.project_name.trim().slice(0,140):'Publicly listed project '+id});
  }
  for(const id of conflicts)locations.delete(id);
  if(locations.size>total)throw Error('Source counts changed');
  return {kind:'housing',sites:[...locations.values()],total,readAt:new Date().toISOString()};
}
