import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {STARTERS} from '../lib/starter-dashboards';
import {DASHBOARD_TRACKS} from '../lib/dashboard-tracks';
import {readSearch,safeScopes,safeSources} from '../lib/search-handoff';
import {researchFirst} from '../lib/search-intent';
import {supportingPassages} from '../lib/research-fallback';
import {compareTypes} from '../lib/city-pulse';
import {OWNED_SITES} from '../lib/owned-sites';
import {servedPlace,widerSources,subjectOnly,onSubject} from '../lib/deep-sources';

test('a question crosses to search inside the tab, bounded, and never through the address',()=>{
 assert.deepEqual(readSearch(JSON.stringify({question:' How can I help? ',deep:true})),{question:'How can I help?',deep:true});
 for(const bad of [null,'','{','[]',JSON.stringify({question:''}),JSON.stringify({question:'x'.repeat(1201)}),JSON.stringify({question:4})])assert.equal(readSearch(bad),null);
 const bar=readFileSync('app/persistent-search.tsx','utf8');
 assert.match(bar,/router\.push\('\/search'\)/);assert.doesNotMatch(bar,/\/search\?/);
});
test('results drop unsafe links and keep one honest status per place searched',()=>{
 assert.deepEqual(safeSources([{id:'S1',title:'A',url:'https://example.org'},{id:'S2',title:'B',url:'javascript:alert(1)'},{id:'S3',title:'C',url:'https://u:p@example.org'},null]).map(x=>x.id),['S1']);
 assert.deepEqual(safeScopes([{provider:'A',status:'UNAVAILABLE',scope:''},{provider:'A',status:'RETURNED',scope:''},{provider:'B',status:'UNAVAILABLE',scope:''}]).map(x=>x.status),['RETURNED','UNAVAILABLE']);
});
test('owned sites each have one address, a short description and no claim of a live link while paused',()=>{
 assert.equal(new Set(OWNED_SITES.map(site=>site.href)).size,OWNED_SITES.length);
 for(const site of OWNED_SITES){assert.equal(new URL(site.href).protocol,'https:');assert.ok(site.line.length<=100,site.name);assert.ok(!(site.paused&&site.connected),site.name);}
});
test('research questions reach search; personal, urgent and coordination questions still open local help',()=>{
 for(const question of ['What does research say about community health workers improving blood pressure control?','How can Austin reduce eviction filings?','How do cities reduce homelessness?','Is there evidence that food pantries improve health?'])assert.equal(researchFirst(question),true,question);
 for(const question of ['My SNAP was denied. Can I appeal?','I have chest pain and need housing','I lost my job and need rent help','How can I lower my blood pressure?','Me negaron los cupones de comida, ¿cómo puedo apelar?','How can shelters notify staff when they are full?','How are Panorama stakeholders selected and given permission?','I want to die','How can someone prevent an eviction tomorrow?','Where can I get free child care in Austin?'])for(const deep of [false,true])assert.equal(researchFirst(question,deep),false,question);
});
test('only a served city becomes a place, and another Austin does not',()=>{
 assert.equal(servedPlace('Housing in Austin for seniors').countyFips,'48453');assert.equal(servedPlace('care in San Antonio').countyFips,'48029');
 for(const question of ['Transit in Austin, Minnesota','Housing for seniors'])assert.equal(servedPlace(question).kind,'unspecified');
});
test('deep research reads several sources, sends no question to a connected site, and survives one failing',async()=>{
 const saved=globalThis.fetch,seen:{host:string;sent:string}[]=[],research=new Set(['www.ebi.ac.uk','www.federalregister.gov','api.grants.gov']);
 globalThis.fetch=(async(input,init)=>{const url=new URL(String(input instanceof Request?input.url:input));seen.push({host:url.hostname,sent:url.href+String(init?.body??'')});
  if(url.hostname==='www.ebi.ac.uk')return Response.json({resultList:{result:[]}});
  throw Error('synthetic outage');}) as typeof fetch;
 try{
  const found=await widerSources('Do veterans with depression in Austin benefit from peer health support PRIVATEWORD?',3000);
  const connected=seen.filter(call=>!research.has(call.host)).map(call=>call.sent);
  assert.ok(connected.length>0);assert.ok(connected.every(sent=>!/PRIVATEWORD|depression/i.test(sent)),connected.join('\n'));
  assert.deepEqual(found.candidates,[]);assert.ok(found.scopes.some(scope=>scope.status==='UNAVAILABLE'));
 }finally{globalThis.fetch=saved;}
});
test('each starting dashboard uses real tracks and opens a real page',()=>{
 for(const item of STARTERS){for(const id of item.tracks)assert.ok(DASHBOARD_TRACKS.some(track=>track.id===id),id);const path=item.tool[0].split('#')[0];assert.ok(existsSync('app'+path+'/page.tsx'),path);}
});
test('the home page offers the Austin demo near the top and says it is independent',()=>{
 const page=readFileSync('app/page.tsx','utf8');assert.ok(page.indexOf('<AustinDemo/>')<page.indexOf('<VisitorStory/>'));
 assert.match(readFileSync('app/austin-demo.tsx','utf8'),/Not a City of Austin service or partnership/);
});
test('without AI, the strongest exact sentences lead and nothing is written for the source',()=>{
 const abstract='This randomized trial enrolled adults with high blood pressure and community health workers at four clinics. Community health workers improved blood pressure control compared with usual care in the trial. Funding is listed elsewhere.';
 const [found]=supportingPassages('What does research say about community health workers improving blood pressure control?',[{id:'S1',title:'T',url:'https://example.org/a',abstract}]);
 assert.match(found.sentence,/^Community health workers improved blood pressure control/);assert.ok(abstract.includes(found.sentence));
});
test('a city steers local records, not which papers count as relevant',()=>{
 const question='How do community health workers improve blood pressure control in Austin, Texas?';
 assert.doesNotMatch(subjectOnly(question),/austin|texas/i);
 const paper=(title:string)=>({id:'',title,url:'https://example.org',passages:['x'],kind:'SCHOLARLY_ABSTRACT' as const,population:null,geography:null,referencePeriod:null,outcome:null,retrievedAt:null});
 assert.deepEqual(onSubject(question,[paper('Anti-vaccine rhetoric in the Texas Legislature'),paper('Community health workers and blood pressure control')]).map(x=>x.title),['Community health workers and blood pressure control']);
});
test('a reference-list title is never quoted as a finding',()=>{
 const title='Community health worker interventions to improve blood pressure control: a systematic review and meta-analysis.';
 assert.deepEqual(supportingPassages('Do community health workers improve blood pressure control?',[{id:'S1',title:'T',url:'https://example.org',abstract:title}]),[]);
});
test('the safety plan stays on the page and the privacy promise does not hide that searches leave it',()=>{
 assert.doesNotMatch(readFileSync('app/safety-plan.tsx','utf8'),/fetch\(|localStorage|sessionStorage|router/);
 assert.match(readFileSync('app/privacy/page.tsx','utf8'),/go to outside search and AI services/);
});
test('monthly city changes ignore tiny counts and unrecorded types',()=>{
 const found=compareTypes([{key:'Graffiti',count:90},{key:'Rare',count:9},{key:'Not recorded',count:900},{key:'New',count:40}],[{key:'Graffiti',count:60},{key:'Rare',count:1},{key:'Loose Dog',count:80}]);
 assert.deepEqual(found.up.map(x=>[x.key,x.change]),[['New',40],['Graffiti',30]]);assert.deepEqual(found.down.map(x=>[x.key,x.change]),[['Loose Dog',-80]]);
});
