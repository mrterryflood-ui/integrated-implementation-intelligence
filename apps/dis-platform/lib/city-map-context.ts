import {AUSTIN_MEASURES,type Tract} from './austin-community';
import type {TractBoundary} from './austin-tract-map';

export const CITY_MAP_SOURCES={
  aerial:'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer',
  streets:'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer',
  parcels:'https://gis.traviscountytx.gov/server1/rest/services/Boundaries_and_Jurisdictions/TCAD_public/MapServer/0',
  housing:'https://data.austintexas.gov/d/ifzc-3xz8',
  streets311:'https://data.austintexas.gov/d/xwdj-i9he',
} as const;
export type PublicLayer='streets311'|'housing';
export type ProjectSite={id:string;name:string;lat:number;lon:number};
export type ReportCell={x:number;y:number;count:number};
export const CELLS_PER_DEGREE=50;
export const CELL_MINIMUM=3;
export type StreetLayer={kind:'streets311';cells:ReportCell[];total:number;mapped:number;withCoordinates:number;since:string;until:string;readAt:string};
export type HousingLayer={kind:'housing';sites:ProjectSite[];total:number;readAt:string};
export type LayerResult=StreetLayer|HousingLayer;
export const MAP_METRICS=[{id:'composite',name:'LEMI composite',unit:'points / 100',definition:'City-published composite percentile index.'},
  {id:'population',name:'Population',unit:'people',definition:'City-published tract population estimate.'},
  ...AUSTIN_MEASURES.map(([,name,id,unit,,definition])=>({id,name,unit,definition}))];
export function metricValue(tract:Tract|undefined,id:string):number|null {
  if(!tract)return null;
  const value=id==='composite'?tract.composite:id==='population'?tract.population:tract.measures?.[id];
  return typeof value==='number'&&Number.isFinite(value)?value:null;
}
export function formatMetric(value:number|null,unit:string):string {
  if(value===null)return 'Not reported';
  if(unit==='binary')return value===1?'Yes':'No';
  const amount=value.toLocaleString('en-US',{maximumFractionDigits:unit==='USD'||unit==='people'?0:1});
  return unit==='USD'?'$'+amount:unit==='%'?amount+'%':amount+' '+unit;
}
export function metricDifference(a:number|null,b:number|null,unit:string):string {
  if(a===null||b===null)return 'Requires both published values';
  if(unit==='binary')return a===b?'Same published indicator':'Different published indicators';
  return (b>a?'+':'')+formatMetric(b-a,unit==='%'?'percentage points':unit==='points / 100'?'points':unit);
}
export function boundaryCenter(tract:TractBoundary|undefined):[number,number]|null {
  if(!tract)return null;
  let north=-Infinity,south=Infinity,east=-Infinity,west=Infinity;
  for(const ring of tract.paths)for(const [lon,lat] of ring){north=Math.max(north,lat);south=Math.min(south,lat);east=Math.max(east,lon);west=Math.min(west,lon);}
  return Number.isFinite(north)?[(north+south)/2,(east+west)/2]:null;
}
// The source can contain disjoint polygons and holes. An even/odd test preserves both.
export function siteInTract(site:Pick<ProjectSite,'lon'|'lat'>,tract:TractBoundary):boolean {
  let inside=false;
  for(const ring of tract.paths)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [x,y]=ring[i],[px,py]=ring[j];
    if((y>site.lat)!==(py>site.lat)&&site.lon<(px-x)*(site.lat-y)/(py-y)+x)inside=!inside;
  }
  return inside;
}
export function streetViewLink(center:[number,number]){
  const query=new URLSearchParams({api:'1',map_action:'pano',viewpoint:center.map(n=>n.toFixed(5)).join(',')});
  return 'https://www.google.com/maps/@?'+query.toString();
}

export const AUSTIN_BUILDINGS_SCENE='084b518148854f438612942f84442efa';
export function buildingsSceneLink(center:[number,number]){
  const [lat,lon]=center;
  const params=new URLSearchParams({webscene:AUSTIN_BUILDINGS_SCENE,viewpoint:`cam:${lon.toFixed(5)},${lat.toFixed(5)},2200;0,0`});
  return 'https://www.arcgis.com/home/webscene/viewer.html?'+params.toString();
}
/** Public area only; never pass a device location or a private journey address. */
export function buildingsSceneEmbedLink(center:[number,number]){
  const [lat,lon]=center;
  const params=new URLSearchParams({webscene:AUSTIN_BUILDINGS_SCENE,ui:'min',viewpoint:`cam:${lon.toFixed(5)},${(lat-.010).toFixed(5)},1000;0,55`});
  return 'https://www.arcgis.com/home/webscene/viewer.html?'+params.toString();
}
export const AUSTIN_LEMI_SOURCE_NOTES='https://data.austintexas.gov/api/views/q7j6-qjnj/files/c81e359f-5c3a-4259-b44d-c44c649ebfac?download=1';
export function incomePovertyAssociation(tracts:Tract[]){
  const points=tracts.flatMap(t=>{const x=metricValue(t,'med_hh_income'),y=metricValue(t,'poverty_pct');return x===null||y===null?[]:[{id:t.geoid,name:t.name,x,y}];});
  const n=points.length;
  if(n<3)return {points,r:null};
  const xMean=points.reduce((sum,p)=>sum+p.x,0)/n,yMean=points.reduce((sum,p)=>sum+p.y,0)/n;
  let cross=0,xSquares=0,ySquares=0;
  for(const p of points){const dx=p.x-xMean,dy=p.y-yMean;cross+=dx*dy;xSquares+=dx*dx;ySquares+=dy*dy;}
  const scale=Math.sqrt(xSquares*ySquares);
  return {points,r:scale>0?Math.max(-1,Math.min(1,cross/scale)):null};
}

/** Public parcel output accepts only finite GeoJSON polygon rings in the supported metro area. */
export function publicParcelRings(raw:unknown):[number,number][][] {
  const feature=raw as {type?:unknown;geometry?:{type?:unknown;coordinates?:unknown}}|null;
  if(feature?.type!=='Feature')return [];
  const geo=feature.geometry,coordinates=geo?.coordinates;if(!Array.isArray(coordinates))return [];
  const rings=geo?.type==='Polygon'?coordinates:geo?.type==='MultiPolygon'?coordinates.flat():[];
  if(!rings.length||rings.length>250)return [];let count=0;const result:[number,number][][]=[];
  for(const ring of rings){
    if(!Array.isArray(ring)||ring.length<4||(count+=ring.length)>16000)return [];
    const converted:[number,number][]=[];
    for(const xy of ring){if(!Array.isArray(xy)||xy.length<2||!Number.isFinite(xy[0])||!Number.isFinite(xy[1])||xy[0]<-99||xy[0]>-97||xy[1]<29.8||xy[1]>31)return [];converted.push([xy[1],xy[0]]);}
    result.push(converted);
  }
  return result;
}
