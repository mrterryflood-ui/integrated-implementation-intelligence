import counties from './census-counties.json';
export const directory:Record<string,string>=counties;
export const isCounty=(id:string)=>/^\d{5}$/.test(id)&&Object.prototype.hasOwnProperty.call(directory,id);
export type Shape={id:string;rings:number[][][];people:number|null;housing:number|null};
export const censusRoot='https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Tracts_Blocks/MapServer/0';
export const councilUrl='https://power2thepeople.net/api/district/boundaries/city-council?city=austin';
export function countyUrl(id:string){
 if(!isCounty(id))throw Error('Unknown county');
 return censusRoot+'/query?'+new URLSearchParams({where:"STATE='"+id.slice(0,2)+"' AND COUNTY='"+id.slice(2)+"'",outFields:'GEOID,NAME,POP100,HU100',outSR:'4326',maxAllowableOffset:'0.00035',geometryPrecision:'5',f:'geojson',resultRecordCount:'5000'});
}
function record(x:unknown):Record<string,unknown>{
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid feature');
 return x as Record<string,unknown>;
}
const count=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0?x:null;
export function shapes(value:unknown,county:string,civic=false):Shape[]{
 const data=record(value),features=data.features;
 if(!isCounty(county)||data.type!=='FeatureCollection'||!Array.isArray(features)||!features.length||features.length>=5000||data.exceededTransferLimit||record(data.properties??{}).exceededTransferLimit)throw Error('Incomplete');
 if(civic){
  const meta=record(data.meta);
  if(county!=='48453'||meta.city!=='austin'||meta.droppedNonGeographic!==0||features.length!==10)throw Error('Council coverage changed');
 }else if(county==='48453'&&features.length!==290)throw Error('Travis coverage changed');
 const ids=new Set<string>();
 return features.map(feature=>{
  const {geometry,properties}=record(feature),g=record(geometry),p=record(properties);
  const id=civic?p.district:p.GEOID;
  if(typeof id!=='string'||ids.has(id)||(civic?!/^(10|[1-9])$/.test(id):!/^\d{11}$/.test(id)||!id.startsWith(county)))throw Error('Wrong geography');
  ids.add(id);
  if(!Array.isArray(g.coordinates)||!['Polygon','MultiPolygon'].includes(String(g.type)))throw Error('Expected polygon');
  const rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
  if(!rings.length||!rings.every(r=>Array.isArray(r)&&r.length>=4&&r.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite)&&Math.abs(pt[0])<=180&&Math.abs(pt[1])<=90&&(!civic||(pt[0]>-99&&pt[0]<-97&&pt[1]>29&&pt[1]<31)))&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]))throw Error('Invalid coordinates');
  return {id,rings,people:count(p.POP100),housing:count(p.HU100)};
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
