import test from 'node:test';
import assert from 'node:assert/strict';
import {NetworkBudget} from '../lib/ecosystem/transport';
import {HOUSING_LANES,findHousing,laneQuery,normalizePlaces,validZip} from '../lib/housing-finder';
import {NEEDS_DOMAINS,providerSummary,scoreDomain,scoreSelected} from '../lib/needs-check';
import {facetQuery,normalizeBuckets,normalizeTotal,readCityPulse,windowStart} from '../lib/city-pulse';

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
const domain=(id:string)=>NEEDS_DOMAINS.find(d=>d.id===id)!;

// ---------- housing ----------
test('ZIP input is exactly five digits and query strings cannot be injected',()=>{
 assert.equal(validZip('78702'),'78702');
 for(const bad of ['7870','787021',"78702' OR '1'='1",'', 'abcde'])assert.equal(validZip(bad),null);
 assert.throws(()=>laneQuery(HOUSING_LANES[0],{zip:"1' OR 1=1--"}),/five-digit/);
 assert.throws(()=>laneQuery(HOUSING_LANES[0],{counties:["TX:453') OR ('1"]}),/three-digit/);
 const url=new URL(laneQuery(HOUSING_LANES[2],{counties:['TX:453','TX:491']}));
 assert.equal(url.origin,'https://services.arcgis.com');
 assert.equal(url.searchParams.get('where'),"(STD_ST='TX' AND CURCNTY='453') OR (STD_ST='TX' AND CURCNTY='491')");
});

test('HUD rows normalize honestly: negative sentinels and blanks stay unknown, records without an address are dropped',()=>{
 const rows=normalizePlaces('public-housing',{features:[
  {attributes:{PROJECT_NAME:'Booker T. Washington',FORMAL_PARTICIPANT_NAME:'Housing Authority of the City of Austin',STD_ADDR:'905 Bedford St',STD_CITY:'Austin',STD_ST:'TX',STD_ZIP5:'78702',CURCNTY:'453',CURCNTY_NM:'Travis County',TOTAL_DWELLING_UNITS:216,HA_PHN_NUM:'512-477-4488',MONTHS_WAITING:-4,LAT:30.27,LON:-97.71}},
  {attributes:{PROJECT_NAME:'No address',STD_ZIP5:'78702'}},
 ]},'zip');
 assert.equal(rows.length,1);
 assert.equal(rows[0].phone,'(512) 477-4488');
 assert.equal(rows[0].monthsWaiting,null,'a negative HUD sentinel is not a wait time');
 const tc=normalizePlaces('tax-credit',{features:[{attributes:{PROJECT:'PATHWAYS AT NORTH LOOP',STD_ADDR:'2300 W North Loop Blvd',STD_CITY:'Austin ',STD_ST:'TX',STD_ZIP5:'78756',CURCNTY:'453',CURCNTY_NM:'Travis ',N_UNITS:130,LI_UNITS:130,CO_TEL:null,YR_PIS:'8888',TRGT_ELD:'1',TRGT_DIS:'1'}}]},'county');
 assert.equal(tc[0].note,'Serves older adults · Serves people with disabilities','the 8888 unknown-year sentinel is not shown as a year');
 assert.equal(tc[0].countyFips,'TX:453');assert.equal(tc[0].county,'Travis');assert.equal(tc[0].city,'Austin');
 const pha=normalizePlaces('housing-authority',{features:[{attributes:{FORMAL_PARTICIPANT_NAME:'Austin Housing Authority',STD_ADDR:'1124 S Ih 35 ',STD_ZIP5:'78704',STD_ST:'TX',CURCNTY:'453',TOTAL_UNITS:0,SECTION8_UNITS_CNT:7047}}]},'county');
 assert.equal(pha[0].units,null,'a zero unit count on an authority office is not shown');assert.equal(pha[0].affordableUnits,7047);
 assert.equal(rows[0].note,'Managed by Housing Authority of the City of Austin');
 assert.throws(()=>normalizePlaces('tax-credit',{error:{code:400}},'zip'),/rejected/);
});

test('findHousing searches the ZIP, widens to the county, dedupes, and reports a failed lane instead of filling it',async()=>{
 const seen:string[]=[];
 const fetcher=(async(input:string|URL|Request)=>{const u=new URL(String(input));seen.push(u.pathname+' '+u.searchParams.get('where'));
  if(u.pathname.includes('LIHTC'))return json({},500);
  if(u.pathname.includes('Public_Housing_Authorities'))return json({features:[{attributes:{FORMAL_PARTICIPANT_NAME:'Housing Authority of the City of Austin',STD_ADDR:'1124 S IH 35',STD_CITY:'Austin',STD_ST:'TX',STD_ZIP5:'78704',CURCNTY:'453',HA_PHN_NUM:'5124774488',HA_EMAIL_ADDR_TEXT:'info@example.org',SECTION8_UNITS_CNT:6000}}]});
  if(u.pathname.includes('Public_Housing_Developments'))return json({features:[{attributes:{PROJECT_NAME:'Booker T. Washington',STD_ADDR:'905 Bedford St',STD_CITY:'Austin',STD_ST:'TX',STD_ZIP5:'78702',CURCNTY:'453',CURCNTY_NM:'Travis County'}}]});
  return json({features:[]});}) as typeof fetch;
 const result=await findHousing('78702',new NetworkBudget(8,20000,1_500_000,fetcher));
 assert.ok(seen.some(s=>s.includes("STD_ZIP5='78702'")));
 assert.ok(seen.some(s=>s.includes("(STD_ST='TX' AND CURCNTY='453')")),'the county of a found record widens the search');
 assert.equal(result.places.filter(p=>p.name==='Booker T. Washington').length,1,'zip and county hits are not double-listed');
 assert.equal(result.places.find(p=>p.name==='Booker T. Washington')!.scope,'zip');
 assert.equal(result.lanes.find(l=>l.kind==='tax-credit')!.status,'UNAVAILABLE');
 assert.equal(result.lanes.find(l=>l.kind==='housing-authority')!.status,'RETURNED');
 assert.equal(result.counties[0].name,'Travis County');
});

// ---------- needs self-check ----------
test('unanswered is never scored as doing OK, and any safety concern is treated as needing help',()=>{
 assert.equal(scoreDomain(domain('food'),{}).standing,'unanswered');
 assert.equal(scoreDomain(domain('food'),{'food-worry':'never','food-ran-out':'never'}).standing,'doing-ok');
 assert.equal(scoreDomain(domain('food'),{'food-worry':'sometimes'}).standing,'at-risk');
 assert.equal(scoreDomain(domain('food'),{'food-worry':'sometimes','food-ran-out':'sometimes'}).standing,'needs-help');
 assert.equal(scoreDomain(domain('housing'),{'housing-worry':'often'}).standing,'needs-help');
 assert.equal(scoreDomain(domain('safety'),{'safety-control':'sometimes'}).standing,'needs-help');
});

test('only areas the resident chose are scored, most urgent first',()=>{
 const r=scoreSelected(['legal','housing','food'],{'housing-worry':'often','food-worry':'never','food-ran-out':'never'});
 assert.deepEqual(r.map(x=>x.id),['housing','legal','food']);
 assert.ok(!r.some(x=>x.id==='safety'));
});

test('the provider note contains only shared areas, and personal safety needs a separate confirmation',()=>{
 const r=scoreSelected(['housing','safety','food'],{'housing-worry':'often','safety-hurt':'often'});
 const d=new Date('2026-12-17T12:00:00Z');
 assert.equal(providerSummary(r,[],false,d),'');
 const without=providerSummary(r,['housing','safety'],false,d);
 assert.match(without,/Housing: You asked for help here/);
 assert.doesNotMatch(without,/safety/i);
 assert.match(providerSummary(r,['housing','safety'],true,d),/Personal safety/);
 assert.doesNotMatch(providerSummary(r,['housing','food'],false,d),/Food/,'a skipped area is not reported');
 assert.match(without,/not a validated screening score/);
});

test('every self-check resource is a phone link, an internal route or https',()=>{
 for(const d of NEEDS_DOMAINS)for(const r of d.resources)assert.match(r.href,/^(tel:\d+|\/[a-z]|https:\/\/)/,d.id+' '+r.label);
});

// ---------- city view ----------
test('3-1-1 queries are bounded aggregate SoQL against the reviewed dataset',()=>{
 const since=windowStart(30,new Date('2026-12-17T12:00:00Z'));
 assert.equal(since,'2026-11-17T00:00:00');
 const u=new URL(facetQuery('zip',since));
 assert.equal(u.origin+u.pathname,'https://data.austintexas.gov/resource/xwdj-i9he.json');
 assert.equal(u.searchParams.get('$group'),'sr_location_zip_code');
 assert.equal(u.searchParams.get('$where'),"sr_created_date >= '2026-11-17T00:00:00'");
 assert.throws(()=>facetQuery('zip',"2026-11-17' OR 1=1"),/calendar date/);
});

test('missing keys read as "Not recorded" and counts must be whole numbers',()=>{
 assert.deepEqual(normalizeBuckets([{k:'78702',n:'41'},{n:'9'}]),[{key:'78702',count:41},{key:'Not recorded',count:9}]);
 assert.throws(()=>normalizeBuckets([{k:'x',n:'4.5'}]),/whole/);
 assert.equal(normalizeTotal([{n:'1203'}]),1203);
});

test('a failed facet is listed as unavailable while the others still load',async()=>{
 const fetcher=(async(input:string|URL|Request)=>{const u=new URL(String(input));const g=u.searchParams.get('$group');
  if(g==='sr_location_council_district')return json({},503);
  if(!g)return json([{n:'500'}]);
  return json([{k:'Austin Resource Recovery',n:'200'}]);}) as typeof fetch;
 const pulse=await readCityPulse(30,new NetworkBudget(8,20000,400_000,fetcher),new Date('2026-12-17T12:00:00Z'));
 assert.equal(pulse.total,500);
 assert.deepEqual(pulse.unavailable,['district']);
 assert.equal(pulse.facets.department?.[0].count,200);
 assert.equal(pulse.facets.district,undefined);
});
