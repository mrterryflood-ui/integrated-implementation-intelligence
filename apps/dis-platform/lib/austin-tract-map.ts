export const LEMI_WEB_MAP='https://austin.maps.arcgis.com/apps/mapviewer/index.html?webmap=36626a34a5104e649d362b4fa98971a6';
export const LEMI_LAYER='https://services8.arcgis.com/Kd4FT27vDhoaJjLA/arcgis/rest/services/FINAL_lemi_join_shapefile_072226/FeatureServer/0';
export const LEMI_GEOGRAPHY='2020 Census tract';
export type TractBoundary={geoid:string;paths:number[][][]};
export function lemiGeometryQuery(){
  const url=new URL(LEMI_LAYER+'/query');
  url.search=new URLSearchParams({where:'1=1',outFields:'GEOID',outSR:'4326',maxAllowableOffset:'0.0006',geometryPrecision:'4',f:'geojson',resultRecordCount:'500'}).toString();
  return url.href;
}
export function normalizeTractBoundaries(raw:unknown):TractBoundary[] {
  if(!raw || typeof raw!=='object' || !('features' in raw) || !Array.isArray(raw.features) || raw.features.length>500 || ('exceededTransferLimit' in raw && raw.exceededTransferLimit)) throw Error('Invalid feature collection');
  const result:TractBoundary[]=[];const seen=new Set<string>();let points=0;
  for(const feature of raw.features) {
    const id=feature?.properties?.GEOID, geo=feature?.geometry;
    if(typeof id!=='string'||!/^48\d{9}$/.test(id)||seen.has(id)||!geo||!Array.isArray(geo.coordinates)) throw Error('Invalid tract');
    const paths=geo.type==='Polygon'?geo.coordinates:geo.type==='MultiPolygon'?geo.coordinates.flat():null;
    if(!paths?.length || paths.some((ring:unknown) => !Array.isArray(ring) || ring.length<4 || ring.some(point => !Array.isArray(point) || point.length<2 || !point.slice(0,2).every(Number.isFinite) || point[0]<-104 || point[0]>-92 || point[1]<25 || point[1]>37))) throw Error('Invalid tract geometry');
    points+=paths.reduce((n:number,ring:number[][])=>n+ring.length,0);if(points>110000)throw Error('Geometry too large');
    seen.add(id);result.push({geoid:id,paths});
  }
  return result;
}
