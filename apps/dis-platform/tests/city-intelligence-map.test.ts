import test from 'node:test';
import assert from 'node:assert/strict';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {readHousingSites,readStreetCells} from '../lib/city-map-provider';
import {AUSTIN_BUILDINGS_SCENE,boundaryCenter,buildingsSceneEmbedLink,buildingsSceneLink,incomePovertyAssociation,metricDifference,metricValue,publicParcelRings,siteInTract,streetViewLink} from '../lib/city-map-context';
import {normalizeAustinRows} from '../lib/austin-community';
import type {TractBoundary} from '../lib/austin-tract-map';
function budgetFor(answer:(url:URL)=>unknown){
  return new NetworkBudget(2,10000,550000,async(input)=>{const url=new URL(String(input));assert.equal(url.origin,'https://data.austintexas.gov');return Response.json(answer(url));});
}
const shape:TractBoundary={geoid:'48453000100',paths:[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[2,2],[4,2],[4,4],[2,4],[2,2]],[[20,20],[21,20],[21,21],[20,21],[20,20]]]};
test('geometry preserves holes and detached parts; external viewers receive only a selected public midpoint',()=>{
  assert.equal(siteInTract({lon:3,lat:3},shape),false);assert.equal(siteInTract({lon:5,lat:5},shape),true);assert.equal(siteInTract({lon:20.2,lat:20.5},shape),true);
  assert.deepEqual(boundaryCenter(shape),[10.5,10.5]);assert.equal(boundaryCenter(undefined),null);
  const street=new URL(streetViewLink([30,-98])),scene=new URL(buildingsSceneLink([30,-98]));assert.equal(street.searchParams.get('viewpoint'),'30.00000,-98.00000');assert.equal(street.searchParams.get('map_action'),'pano');assert.equal(scene.searchParams.get('webscene'),AUSTIN_BUILDINGS_SCENE);assert.equal(scene.searchParams.get('viewpoint'),'cam:-98.00000,30.00000,2200;0,0');const embed=new URL(buildingsSceneEmbedLink([30,-98]));assert.equal(embed.origin,'https://www.arcgis.com');assert.equal(embed.searchParams.get('webscene'),AUSTIN_BUILDINGS_SCENE);assert.equal(embed.searchParams.get('ui'),'min');assert.equal(embed.searchParams.get('viewpoint'),'cam:-98.00000,29.99000,1000;0,55');
});
test('311 source limits the creation window and infrastructure types, bins before retrieval, suppresses small cells and reports missing coverage',async()=>{
  const requests:URL[]=[];
  const data=await readStreetCells(7,new Date('2026-12-17T18:00:00Z'),budgetFor(u=>{requests.push(u);return u.searchParams.has('$group')?[{x:'-4887',y:'1512',n:'3'},{x:'-4888',y:'1511',n:'2'}]:[{n:'6'}];}));
  assert.deepEqual([data.total,data.withCoordinates,data.mapped,data.cells.length],[6,5,3,1]);assert.deepEqual(data.cells,[{x:-4887,y:1512,count:3}]);assert.equal(data.since,'2026-12-10T00:00:00');assert.equal(data.until,'2026-12-17T00:00:00');
  for(const q of requests){assert.match(q.searchParams.get('$where')!,/Pothole Repair/);assert.match(q.searchParams.get('$where')!,/sr_created_date </);assert.doesNotMatch(q.searchParams.get('$select')!,/address|phone|location_street|sr_number/i);}
  assert.match(requests.find(q=>q.searchParams.has('$group'))!.searchParams.get('$select')!,/floor\(sr_location_long \* 50\)/);
  await assert.rejects(readStreetCells(7,new Date(),budgetFor(q=>q.searchParams.has('$group')?[{x:'-4887',y:null,n:'6'}]:[{n:'6'}])));
});
test('inventory maps only City-listed completed multifamily rental projects with an unambiguous coordinate and a bounded public projection',async()=>{
  const data=await readHousingSites(budgetFor(url=>{assert.match(url.searchParams.get('$where')!,/unit_type = 'Multifamily'.*housing_tenure = 'Rental'.*'Project Completed'/);const select=url.searchParams.get('$select')!;assert.doesNotMatch(select,/address|ownership|population|developer/);if(!url.searchParams.has('$group'))return [{n:'4'}];return [
    {project_id:'1',project_name:'Civic Gardens',latitude:'30.2',longitude:'-97.6',sensitive:'discard'},{project_id:'1',project_name:'Civic Gardens',latitude:'30.2',longitude:'-97.6'},
    {project_id:'2',latitude:null,longitude:'-97.6'},{project_id:'3',latitude:'30.3',longitude:'-97.7'},{project_id:'3',latitude:'30.31',longitude:'-97.7'},{project_id:'4',latitude:0,longitude:0}];}));assert.equal(data.total,4);assert.deepEqual(data.sites,[{id:'1',name:'Civic Gardens',lat:30.2,lon:-97.6}]);
});
test('paired-tract correlation excludes missing denominators, handles zero variance and keeps units of differences explicit',()=>{
  const rows=normalizeAustinRows([1,2,3,4].map((i)=>({geoid:'4845300000'+i,name:'Tract '+i,med_hh_income:i===4?null:20000*i,poverty_pct:40-10*i})));
  const {points,r}=incomePovertyAssociation(rows);assert.equal(points.length,3);assert.equal(r,-1);assert.equal(incomePovertyAssociation(rows.slice(0,2)).r,null);
  assert.equal(incomePovertyAssociation(rows.map(t=>({...t,measures:{...t.measures,med_hh_income:1000}}))).r,null);
  assert.equal(metricValue(rows[3],'med_hh_income'),null);assert.equal(metricValue(rows[3],'poverty_pct'),0);assert.equal(metricDifference(25,0,'%'),'-25 percentage points');assert.equal(metricDifference(null,0,'USD'),'Requires both published values');
});

test('imagery fallback accepts only official bounded metro tiles and verified image bytes',async()=>{
  const {officialTileUrl,publicTileResponse}=await import('../lib/city-basemap-tile');
  const p=new URLSearchParams({mode:'aerial',z:'12',y:'1686',x:'935'});
  assert.equal(officialTileUrl(p),'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/12/1686/935');
  assert.equal(officialTileUrl(new URLSearchParams({mode:'aerial',z:'12',x:'1',y:'1'})),null);
  assert.equal(officialTileUrl(new URLSearchParams({mode:'https://example.org',z:'12',x:'935',y:'1686'})),null);
  const image=await publicTileResponse(p,async()=>new Response(new Uint8Array([255,216,255,42]),{headers:{'content-type':'image/jpeg'}}));assert.equal(image.status,200);assert.equal(image.headers.get('x-content-type-options'),'nosniff');
  const html=await publicTileResponse(p,async()=>new Response('provider error',{headers:{'content-type':'image/jpeg'}}));assert.equal(html.status,503);assert.equal(html.headers.get('cache-control'),'no-store');
});

test('county parcel drawing accepts only actual supported polygon coordinates, preserving holes and reversing GeoJSON axis order once',()=>{
 const ring=[[-97.71,30.22],[-97.70,30.22],[-97.70,30.23],[-97.71,30.22]];
 assert.deepEqual(publicParcelRings({type:'Feature',geometry:{type:'Polygon',coordinates:[ring]}})[0][0],[30.22,-97.71]);
 assert.equal(publicParcelRings({type:'Feature',geometry:{type:'MultiPolygon',coordinates:[[ring],[ring]]}}).length,2);
 assert.deepEqual(publicParcelRings({type:'Feature',geometry:{type:'Point',coordinates:[-97.7,30.2]}}),[]);
 assert.deepEqual(publicParcelRings({type:'Feature',geometry:{type:'Polygon',coordinates:[[[-97,20],...ring]]}}),[]);
});
