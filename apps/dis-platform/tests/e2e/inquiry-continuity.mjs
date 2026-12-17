/**
 * Actual inquiry/consultation/planning components, synthetic HTTP boundaries.
 * Run from apps/dis-platform:
 * node --import tsx tests/e2e/inquiry-continuity.mjs
 * Use DIS_E2E_CHROMIUM_PATH only for a verified installed alternate executable.
 * No live identity, database, external source, or model/provider calls.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const {INQUIRY_EXAMPLES}=require('../../lib/inquiry-examples.ts');
const {inquiryExampleConsultation}=require('../../lib/inquiry-example-consultation.ts');
const {preserveDraftExportArtifacts}=require('../../lib/consultation-export-artifacts.ts');
const {buildConsultationPlanningSnapshot,consultationPlanningReport}=require('../../lib/consultation-planning-handoff.ts');
const {buildPanoramaInquirySnapshot,panoramaInquiryPlanningReport}=require('../../lib/panorama-inquiry-transfer.ts');
const origin='https://inquiry-fixture.test';
const out=process.env.DIS_E2E_ARTIFACT_DIR||'test-results/inquiry-continuity';mkdirSync(out,{recursive:true});
const ids={orgA:'20000000-0000-4000-8000-000000000001',orgB:'20000000-0000-4000-8000-000000000002',session:'10000000-0000-4000-8000-000000000001',otherSession:'10000000-0000-4000-8000-000000000002',workspace:'40000000-0000-4000-8000-000000000001',draftA:'30000000-0000-4000-8000-000000000001',draftB:'30000000-0000-4000-8000-000000000002',importDraft:'30000000-0000-4000-8000-000000000003'};
const inquiry=JSON.parse(readFileSync('tests/fixtures/bsl-panorama-inquiry-v1.json','utf8'));
let css=readFileSync('app/home.css','utf8')+'\n'+readFileSync('app/planning/planning.css','utf8');
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';
 import Terminal from './app/planning/terminal';import{PanoramaSession}from'./app/panorama-session';import Studio from './app/consultation-studio';import Rosetta from './app/rosetta/page';
 import Handoff from './app/planning/saved-source-handoff';import Importer from './app/planning/inquiry-import';
 const root=createRoot(document.getElementById('root'));
 window.__renderHandoff=(id,version,disabled=false)=>root.render(<Handoff kind="consultation" sourceId={id} sourceVersion={version} sourceTitle="Synthetic saved investigation" disabled={disabled}/>);
 window.__renderImporter=(id,disabled=false)=>root.render(<Importer organizationId={id} organizationName={'Synthetic '+id} disabled={disabled} onImported={row=>window.__imported=row}/>);
 if(location.pathname==='/rosetta')root.render(<Rosetta/>);
 // Standalone editor deliberately has no PanoramaSession provider: do not wrap this fixture to mask a regression.
 else if(location.pathname==='/studio')root.render(<Studio privateReady={true}/>);
 else if(location.pathname==='/handoff')window.__renderHandoff('${ids.session}',1);
 else if(location.pathname==='/import')window.__renderImporter('${ids.orgA}');
 else root.render(<PanoramaSession><Terminal subject="synthetic-investigator" displayName="Synthetic investigator"/></PanoramaSession>);`;
// Next normally replaces these browser environment reads at build time. The
// component fixture supplies no server environment or provider credentials.
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,outfile:join(out,'fixture.js'),platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
const bundle=built.outputFiles.find(file=>file.path.endsWith('.js')).text;
css+='\n'+(built.outputFiles.find(file=>file.path.endsWith('.css'))?.text||'');
const files=['lib/consultation-planning-handoff.ts','lib/inquiry-example-consultation.ts','lib/rosetta-public-inquiry.ts','lib/panorama-inquiry-transfer.ts','app/rosetta/page.tsx','app/planning/saved-source-handoff.tsx','app/planning/inquiry-import.tsx','app/planning/retained-inquiry.tsx','app/consultation-studio.tsx','app/planning/terminal.tsx','app/panorama-session.tsx','lib/panorama-first-contact.ts','app/api/organizations/export/route.ts','app/api/organizations/entity-onboarding/route.ts','lib/organizations/entity-onboarding-service.ts'];
const sourceHashes=Object.fromEntries(files.map(file=>[file,createHash('sha256').update(readFileSync(file)).digest('hex')]));
let browser;
try{browser=await chromium.launch({headless:true,...(process.env.DIS_E2E_CHROMIUM_PATH?{executablePath:process.env.DIS_E2E_CHROMIUM_PATH}:{})});}
catch(error){writeFileSync(join(out,'inquiry-continuity-browser.json'),JSON.stringify({kind:'SYNTHETIC_BROWSER_EXECUTION_BLOCKED',sourceHashes,checks:[],error:String(error),humanAcceptance:false,modelCalls:0},null,2));throw error;}
const checks=[],failures=[],unexpected=[],clientErrors=[];

function savedRow(example=INQUIRY_EXAMPLES[1]){
 const {intake,intelligence,pkg}=inquiryExampleConsultation(example);
 return {id:ids.session,workspace_id:ids.workspace,version:1,title:'Synthetic saved investigation',intake:{...intake,mode:'general'},research:{...intelligence,designTheme:'midnight',mode:'general',stakeholderNotes:'',parallax:null,ecosystemContext:null},artifacts:pkg.documents,slides:pkg.slides,review_status:'DRAFT'};
}
function draftRecord(id=ids.draftA,title='Synthetic investigation A',organizationId=ids.orgA){
 const consultationSnapshot=buildConsultationPlanningSnapshot(savedRow());
 const report=consultationPlanningReport(consultationSnapshot);report.title=title;report.sections.recommendation='Synthetic proposal: discuss the source limits before any local investigation.';
 return {id,organization_id:organizationId,title,version:1,owner_subject:'synthetic-investigator',kind:'draft',visibility:'private',digest:'a'.repeat(64),body:{report,consultationSnapshot,sourceIds:[]}};
}
async function fixture(path='/planning?view=plans',viewport={width:1280,height:900},options={}){
 const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600,reducedMotion:'reduce'}),page=await context.newPage();page.setDefaultTimeout(8000);
 const state={posts:[],gets:[],researchJobs:[],mode:'success',saved:savedRow(),sessionCreated:false,records:[draftRecord(),draftRecord(ids.draftB,'Synthetic investigation B')],imported:null,release:null,started:null};
 // Simulate a response that crossed the cancellation boundary already. Actual
 // fetch/HTTP/React handlers still run, so the revision guard must reject it.
 if(options.ignoreResearchAbort)await page.addInitScript(()=>{const native=window.fetch;window.fetch=(input,init)=>String(input).includes('/api/consultation/research')?native(input,{...init,signal:undefined}):native(input,init);});
 page.on('pageerror',error=>clientErrors.push(error.message));page.on('dialog',dialog=>dialog.accept());
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin){unexpected.push(req.method()+' '+url.origin+url.pathname);return route.abort();}
  const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 if(['/planning','/studio','/handoff','/import','/rosetta'].includes(url.pathname))return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Synthetic inquiry continuity fixture</title><style>'+css+'</style></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>'});
  if(url.pathname==='/fixture.js')return route.fulfill({contentType:'text/javascript',body:bundle});
  if(url.pathname==='/api/workspaces')return json({workspaces:[{id:ids.workspace,title:'Synthetic personal workspace'}]});
  if(url.pathname==='/api/consultation/graph')return json({nodes:[],edges:[]});
  if(url.pathname==='/api/ecosystem-runs'&&req.method()==='GET')return json({runs:[]});
  if(url.pathname==='/api/consultation/research'&&req.method()==='POST'){
   const input=req.postDataJSON();state.posts.push({path:url.pathname,method:req.method(),input});
   const job={input,release:null};state.researchJobs.push(job);
   const result=await new Promise(resolve=>{job.release=resolve;});return json(result.body,result.status||200);
  }
  if(url.pathname==='/api/consultation/sessions'){
   if(req.method()==='GET')return url.searchParams.has('id')?json({session:state.saved}):json({sessions:state.sessionCreated?[{id:state.saved.id,title:state.saved.title,version:state.saved.version,review_status:state.saved.review_status}]:[]});
   const input=req.postDataJSON();state.posts.push({path:url.pathname,method:req.method(),input});
   if(req.method()==='POST'){const title=input.title.trim().slice(0,140);state.sessionCreated=true;state.saved={...state.saved,title,intake:input.intake,version:1};return json({session:{id:ids.session,title,version:1}},201);}
   const artifacts=preserveDraftExportArtifacts(inquiryExampleConsultation(INQUIRY_EXAMPLES[0]).pkg,input.artifacts).documents;
   state.saved={...state.saved,...input,artifacts,review_status:input.reviewStatus,version:input.version+1};return json({session:{id:ids.session,version:state.saved.version,review_status:state.saved.review_status}});
  }
  // These fixture memberships predate guided onboarding; no self-declared profile exists.
  if(url.pathname==='/api/organizations/entity-onboarding'&&req.method()==='GET'&&[ids.orgA,ids.orgB,'20000000-0000-4000-8000-000000000003'].includes(url.searchParams.get('organizationId')))return json({profile:null});
  if(url.pathname==='/api/organizations/follow-ups'&&req.method()==='GET'&&[ids.orgA,ids.orgB,'20000000-0000-4000-8000-000000000003'].includes(url.searchParams.get('organizationId')))return json({followUps:[]});
  if(url.pathname==='/api/organizations'&&req.method()==='GET'){
   state.gets.push(url.search);
   const org=url.searchParams.get('organizationId');
   if(!org)return json({organizations:[{id:ids.orgA,name:'Synthetic organization A',role:'contributor'},{id:ids.orgB,name:'Synthetic organization B',role:'contributor'},{id:'20000000-0000-4000-8000-000000000003',name:'Synthetic read-only organization',role:'viewer'}]});
   if(url.searchParams.has('recordId'))return json({record:state.records.find(r=>r.id===url.searchParams.get('recordId')&&r.organization_id===org)});
   return json({organization:{id:org,name:org===ids.orgA?'Synthetic organization A':'Synthetic organization B',occupied_bytes:0,storage_quota_bytes:1048576},me:{role:'contributor'},records:state.records.filter(r=>r.organization_id===org),members:[{subject_id:'synthetic-investigator',display_name:'Synthetic investigator',active:true}],authority:[],channels:[],baselineId:null});
  }
  if(url.pathname==='/api/organizations'&&req.method()==='POST'){
   const input=req.postDataJSON();state.posts.push({path:url.pathname,method:req.method(),input});
   if(state.mode==='conflict')return json({error:'Synthetic saved source changed. Review its current saved version.'},409);
   if(state.mode==='offline'){state.mode='success';return route.abort('failed');}
   if(state.mode==='delayed'){state.started?.();await new Promise(resolve=>{state.release=resolve;});}
   if(input.action==='save-draft'){
    const old=state.records.find(r=>r.id===input.id);const row={...old,version:old.version+1,title:input.report.title,body:{...old.body,report:input.report}};state.records=state.records.map(r=>r.id===row.id?row:r);return json({result:row});
   }
   if(input.action==='import-consultation-session'){
    const source={...state.saved,id:input.sessionId,version:input.sessionVersion};const consultationSnapshot=buildConsultationPlanningSnapshot(source);const row={...draftRecord(),organization_id:input.organizationId,body:{report:consultationPlanningReport(consultationSnapshot),consultationSnapshot}};
    if(state.mode==='wrong-destination')row.organization_id=ids.orgB;
    state.records=state.records.filter(record=>record.id!==row.id);state.records.push(row);
    return json({result:row});
   }
   if(input.action==='import-panorama-inquiry'){
    const selected=state.mode==='wrong-selection'?{...input.bundle,purpose:input.bundle.purpose+' Synthetic mismatched content.'}:input.bundle;
    const panoramaInquiry=await buildPanoramaInquirySnapshot(selected,{requestId:input.requestId,organizationId:input.organizationId,receivedBy:'synthetic-investigator'});
    const row={...draftRecord(ids.importDraft,'Synthetic imported inquiry',input.organizationId),body:{panoramaInquiry,report:panoramaInquiryPlanningReport(panoramaInquiry)}};
    if(state.mode==='wrong-fingerprint')row.body.panoramaInquiry.custody.bundleSha256='f'.repeat(64);
    state.imported=row;state.records.push(row);return json({result:row});
   }
   if(input.action==='submit')return json({result:{...state.records.find(r=>r.id===input.id),kind:'submission',visibility:'organization'}});
  }
  unexpected.push(req.method()+' '+url.pathname);return json({error:'Unexpected synthetic boundary'},500);
 });
 await page.goto(origin+path);return {context,page,state};
}
async function run(name,fn){try{await fn();checks.push(name);console.log('PASS '+name);}catch(error){failures.push({name,error:error.stack||String(error)});console.error('FAIL '+name+': '+error.message);}}
const idle=page=>page.waitForFunction(()=>!document.querySelector('fieldset.org-main')?.disabled);
const shareConsent=page=>page.getByRole('checkbox',{name:/I reviewed this saved version and approve including/});
async function editSaved(page,title){await idle(page);await page.locator('.org-table-wrap').getByRole('button',{name:title,exact:true}).click();await idle(page);await page.getByRole('button',{name:'Edit this saved report',exact:true}).click();await shareConsent(page).waitFor();}
async function settle(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
const handoff=page=>page.getByRole('region',{name:'Consultation to organization planning'});
const copyButton=page=>handoff(page).getByRole('button',{name:'Create private planning draft',exact:true});
const copyConsent=page=>handoff(page).getByRole('checkbox');
async function chooseDestination(page){await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).click();await page.getByLabel('Consultation planning destination').selectOption(ids.orgA);}
const importer=page=>page.getByRole('region',{name:'Continue a scientific inquiry'});
const importButton=page=>importer(page).getByRole('button',{name:'Create private inquiry draft',exact:true});
const importConsent=page=>importer(page).getByRole('checkbox');
async function chooseInquiry(page,data=inquiry,name='synthetic-inquiry.json'){
 await page.getByLabel('Inquiry JSON file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});
}
async function readyInquiry(page,data=inquiry,name='synthetic-inquiry.json'){await chooseInquiry(page,data,name);await importer(page).getByRole('status').filter({hasText:'File checked locally.'}).waitFor();}
async function noPageOverflow(page){const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));assert.ok(width.scroll<=width.viewport+1,JSON.stringify(width));}
const researchConsent=page=>page.getByRole('checkbox',{name:/I consent to sending this consultation question to external public research/});
function syntheticResearch(question,title){return{query:question,retrievedAt:'2026-12-07T16:00:00Z',records:[{id:'S1',kind:'SCHOLARLY',title,summary:'Synthetic source for the submitted question; no observed benefit.',source:'Synthetic fixture',url:'https://example.invalid/'+encodeURIComponent(title),retrievedAt:'2026-12-07T16:00:00Z',sourceStatus:'DISCOVERY_ONLY'}],errors:[],coverage:{},researchStandard:'Synthetic response, not actual source retrieval.'};}
async function finishResearch(page,job,body,status=200){const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/consultation/research');job.release({body,status});await(await response).finished();await settle(page);}

try{
 await run('late research cannot replace a changed question, a newer source result or its exported package',async()=>{
  const {context,page,state}=await fixture('/studio',{width:1280,height:900},{ignoreResearchAbort:true});try{
   const first='Synthetic first question about referral counts?',current='Synthetic current question about service receipt?';
   await page.getByLabel('What problem or opportunity brought you here?',{exact:true}).fill(first);
   await page.getByRole('tab',{name:'2. Investigate',exact:true}).click();await researchConsent(page).check();
   const firstRequest=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/consultation/research');await page.getByRole('button',{name:'Search live public records',exact:true}).click();await firstRequest;await settle(page);
   await page.getByRole('tab',{name:'1. Consult',exact:true}).click();await page.getByLabel('What problem or opportunity brought you here?',{exact:true}).fill(current);
   await page.getByRole('tab',{name:'2. Investigate',exact:true}).click();assert.equal(await researchConsent(page).isChecked(),false,'A changed question must obtain fresh transfer consent.');
   await researchConsent(page).check();const nextRequest=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/consultation/research');await page.getByRole('button',{name:'Search live public records',exact:true}).click();await nextRequest;await settle(page);
   assert.equal(state.researchJobs.length,2);assert.equal(state.researchJobs[0].input.intake.mission,first);assert.equal(state.researchJobs[1].input.intake.mission,current);
   await finishResearch(page,state.researchJobs[1],syntheticResearch(current,'CURRENT_SOURCE_B'));await page.getByRole('heading',{name:'CURRENT_SOURCE_B',exact:true}).waitFor();
   await finishResearch(page,state.researchJobs[0],syntheticResearch(first,'STALE_SOURCE_A'));
   assert.equal(await page.getByRole('heading',{name:'CURRENT_SOURCE_B',exact:true}).count(),1);assert.equal(await page.getByRole('heading',{name:'STALE_SOURCE_A',exact:true}).count(),0);
   await page.getByRole('tab',{name:'4. Design & deliver',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export Markdown',exact:true}).click();
   const content=readFileSync(await(await download).path(),'utf8');assert.ok(content.includes(current));assert.ok(content.includes('CURRENT_SOURCE_B'));assert.ok(!content.includes('STALE_SOURCE_A'));
  }finally{for(const job of state.researchJobs)job.release?.({body:{error:'Fixture teardown'},status:503});await context.close();}
 });
 await run('research consent withdrawal and same-question reset reject delayed responses without resurrecting old work',async()=>{
  const {context,page,state}=await fixture('/studio',{width:390,height:844},{ignoreResearchAbort:true});try{
   const question='Synthetic unchanged wording after a new consultation?';
   await page.getByLabel('What problem or opportunity brought you here?',{exact:true}).fill(question);
   await page.getByRole('tab',{name:'2. Investigate',exact:true}).click();await researchConsent(page).check();
   const sent=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/consultation/research');await page.getByRole('button',{name:'Search live public records',exact:true}).click();await sent;await settle(page);
   await researchConsent(page).uncheck();await finishResearch(page,state.researchJobs[0],{error:'REVOKED_REQUEST_ERROR'},503);
   assert.equal(await page.getByRole('alert').filter({hasText:'REVOKED_REQUEST_ERROR'}).count(),0);assert.equal(await researchConsent(page).isChecked(),false);
   await researchConsent(page).check();const second=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/consultation/research');await page.getByRole('button',{name:'Search live public records',exact:true}).click();await second;await settle(page);
   await page.getByRole('button',{name:'New consultation',exact:true}).click();await page.getByLabel('What problem or opportunity brought you here?',{exact:true}).fill(question);
   await page.getByRole('tab',{name:'2. Investigate',exact:true}).click();await researchConsent(page).check();
   await finishResearch(page,state.researchJobs[1],syntheticResearch(question,'OLD_SAME_QUESTION_SOURCE'));
   assert.equal(await page.getByRole('heading',{name:'OLD_SAME_QUESTION_SOURCE',exact:true}).count(),0);
   await page.getByRole('tab',{name:'4. Design & deliver',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Export Markdown',exact:true}).count(),0);
   assert.ok((await page.getByRole('tabpanel').innerText()).includes('Start a consultation or run research'));
  }finally{for(const job of state.researchJobs)job.release?.({body:{error:'Fixture teardown'},status:503});await context.close();}
 });
 for(const viewport of [{width:1280,height:900},{width:390,height:844}])await run('Rosetta full inquiry → local review → consented private import at width '+viewport.width,async()=>{
  const {context,page,state}=await fixture('/rosetta',viewport);try{
   await page.waitForFunction(()=>document.querySelector('[data-rosetta-hydrated]')?.getAttribute('data-rosetta-hydrated')==='true');
   await page.getByRole('textbox',{name:'Your question',exact:true}).fill('Why do reported handoffs and experienced service access differ?');
   await page.getByRole('textbox',{name:'Your role or experience',exact:true}).fill('Synthetic community investigator');
   await page.getByRole('textbox',{name:'Intended audience',exact:true}).fill('Families and service planners');
   await page.getByRole('textbox',{name:'Desired outcome',exact:true}).fill('Preserve the full evidence and missing voices before planning.');
   await page.getByRole('textbox',{name:'Instrument 1 name',exact:true}).fill('Synthetic operations ledger');
   await page.getByRole('textbox',{name:'Instrument 1 reading',exact:true}).fill('Three referrals recorded; no service outcome measured.');
   await page.getByRole('textbox',{name:'Instrument 1 source',exact:true}).fill('Synthetic source one');
   await page.getByRole('textbox',{name:'Instrument 2 name',exact:true}).fill('Excluded synthetic account');
   await page.getByRole('textbox',{name:'Instrument 2 reading',exact:true}).fill('A different catchment must not disappear from review.');
   await page.getByRole('checkbox',{name:'Include',exact:true}).nth(1).uncheck();
   await page.getByRole('button',{name:'Explore deeper methods and decisions',exact:true}).click();
   await page.getByRole('button',{name:'Peel a layer',exact:true}).click();
   await page.getByRole('textbox',{name:'Layer 1 name',exact:true}).fill('Synthetic unserved group');
   await page.getByRole('textbox',{name:'Layer 1 observed',exact:true}).fill('0');
   await page.getByRole('textbox',{name:'Layer 1 eligible',exact:true}).fill('12');
   await page.getByRole('textbox',{name:'Condition absent',exact:true}).fill('No coordination support — hypothetical');
   await page.getByRole('button',{name:'Without / altered factor',exact:true}).click();
   await page.getByText('Keep the full inquiry together in a private plan',{exact:true}).click();
   const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download full inquiry for planning',exact:true}).click();
   const file=await download,exported=JSON.parse(readFileSync(await file.path(),'utf8')),payload=JSON.parse(exported.records[0].payloadJson);
   assert.equal(payload.inquiry.audience,'Families and service planners');assert.equal(payload.inquiry.observations[1].enabled,false);
   assert.equal(payload.inquiry.observations[1].reading,'A different catchment must not disappear from review.');
   assert.equal(payload.inquiry.strata[0].observed,'0');assert.equal(payload.inquiry.strata[0].eligible,'12');
   assert.equal(payload.view.selectedFactor,'without');assert.equal(payload.providerConsent,false);assert.equal(payload.actionAuthorized,false);
   assert.equal(state.posts.length,0,'Export must remain entirely local.');
   await noPageOverflow(page);await page.screenshot({path:join(out,'rosetta-full-inquiry-'+viewport.width+'.png'),fullPage:false});
   await page.evaluate(id=>window.__renderImporter(id),ids.orgA);await readyInquiry(page,exported,'panorama-rosetta-inquiry.json');
   assert.equal(await importConsent(page).isChecked(),false);assert.equal(await importButton(page).isDisabled(),true);assert.equal(state.posts.length,0);
   await importer(page).getByText('Review included records and limitations',{exact:true}).click();
   await importer(page).getByText('Full original record',{exact:true}).first().click();
   assert.deepEqual(JSON.parse(await importer(page).locator('pre').first().textContent()),payload);
   await importConsent(page).check();await importButton(page).click();await page.waitForFunction(()=>Boolean(window.__imported));
   const retained=(await page.evaluate(()=>window.__imported)).body.panoramaInquiry;
   assert.deepEqual(retained.bundle,exported);assert.equal(retained.externalCommunicationAuthorized,false);assert.equal(retained.interventionAuthorized,false);
   assert.equal(state.posts.length,1);assert.equal(state.posts[0].input.action,'import-panorama-inquiry');
   assert.equal(state.posts.some(row=>row.input.action==='submit'||/council|research|parallax/.test(row.path)),false);
   await noPageOverflow(page);
  }finally{await context.close();}
 });
 await run('planning consent resets after changing source A → B → A',async()=>{
  const {context,page}=await fixture();try{
   await editSaved(page,'Synthetic investigation A');await shareConsent(page).check();assert.equal(await page.getByRole('button',{name:'Submit this version',exact:true}).isEnabled(),true);
   await editSaved(page,'Synthetic investigation B');assert.equal(await shareConsent(page).isChecked(),false);
   await editSaved(page,'Synthetic investigation A');await settle(page);
   await page.screenshot({path:join(out,'planning-source-return.png'),fullPage:true});
   assert.equal(await shareConsent(page).isChecked(),false,'Returning to a previously confirmed source requires fresh confirmation');
   assert.equal(await page.getByRole('button',{name:'Submit this version',exact:true}).isDisabled(),true);
  }finally{await context.close();}
 });
 await run('planning consent resets after changing organization A → B → A',async()=>{
  const {context,page}=await fixture();try{
   await editSaved(page,'Synthetic investigation A');await shareConsent(page).check();await page.getByLabel('Active workspace').selectOption(ids.orgB);await idle(page);
   await page.getByLabel('Active workspace').selectOption(ids.orgA);await editSaved(page,'Synthetic investigation A');await settle(page);
   await page.screenshot({path:join(out,'planning-organization-return.png'),fullPage:true});
   assert.equal(await shareConsent(page).isChecked(),false,'Organization changes invalidate the earlier sharing confirmation');
  }finally{await context.close();}
 });
 await run('planning edits block sharing and a saved new version requires renewed consent',async()=>{
  const {context,page,state}=await fixture();try{
   await editSaved(page,'Synthetic investigation A');await shareConsent(page).check();await page.getByLabel('Report title',{exact:true}).fill('Synthetic revised investigation');
   assert.equal(await shareConsent(page).isDisabled(),true);assert.equal(await page.getByRole('button',{name:'Submit this version',exact:true}).isDisabled(),true);
   await page.getByRole('button',{name:'Save private draft',exact:true}).click();await page.getByRole('status').filter({hasText:'Saved version 2.'}).waitFor();
   assert.equal(await shareConsent(page).isChecked(),false);assert.equal(await page.getByRole('button',{name:'Submit this version',exact:true}).isDisabled(),true);
   assert.equal(state.posts.filter(p=>p.input.action==='submit').length,0);
  }finally{await context.close();}
 });
 await run('consultation copy requires user choice, resets destination/version consent and retains exact source version',async()=>{
  const {context,page,state}=await fixture('/handoff');try{
   await handoff(page).waitFor();assert.equal(state.gets.length,0);assert.equal(state.posts.length,0);
   await chooseDestination(page);assert.equal(await page.getByRole('option',{name:'Synthetic read-only organization'}).count(),0);assert.equal(await copyButton(page).isDisabled(),true);
   await copyConsent(page).focus();await page.keyboard.press('Space');assert.equal(await copyConsent(page).isChecked(),true);
   await page.getByLabel('Consultation planning destination').selectOption(ids.orgB);assert.equal(await copyConsent(page).isChecked(),false);assert.equal(await copyButton(page).isDisabled(),true);
   await copyConsent(page).check();await page.evaluate(id=>window.__renderHandoff(id,2),ids.session);await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).waitFor();assert.equal(await copyConsent(page).count(),0);
   await chooseDestination(page);await copyConsent(page).check();await copyButton(page).click();await handoff(page).getByRole('status').waitFor();
   const request=state.posts[0].input;assert.deepEqual(Object.keys(request).sort(),['action','organizationId','sessionId','sessionVersion','confirmedPublicAggregate'].sort());
   assert.equal(request.sessionVersion,2);assert.equal(request.action,'import-consultation-session');assert.equal(request.organizationId,ids.orgA);
   for(const format of ['JSON','MD','Word'])assert.ok((await handoff(page).getByRole('link',{name:'Download '+format}).getAttribute('href')).includes('id='+ids.draftA));
   await page.screenshot({path:join(out,'consultation-planning-desktop.png'),fullPage:true});
  }finally{await context.close();}
 });
 for(const mode of ['conflict','wrong-destination'])await run('consultation copy rejects '+mode+' receipt without claiming success',async()=>{
  const {context,page,state}=await fixture('/handoff');try{
   state.mode=mode;await chooseDestination(page);await copyConsent(page).check();await copyButton(page).click();
   await handoff(page).getByRole('alert').filter({hasText:mode==='conflict'?'source changed':'receipt was not recognized'}).waitFor();
   assert.equal(await handoff(page).getByRole('status').count(),0);
  }finally{await context.close();}
 });
 await run('late consultation copy cannot attach to source A → B → A and unsaved-edit gate disables transfer',async()=>{
  const {context,page,state}=await fixture('/handoff');try{
   state.mode='delayed';await chooseDestination(page);await copyConsent(page).check();const pending=new Promise(resolve=>{state.started=resolve;});await copyButton(page).click();await pending;
   await page.evaluate(id=>window.__renderHandoff(id,1),ids.otherSession);await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).waitFor();
   await page.evaluate(id=>window.__renderHandoff(id,1),ids.session);await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).waitFor();
   const response=page.waitForResponse(r=>r.url().endsWith('/api/organizations')&&r.request().method()==='POST');state.release();await (await response).finished();await settle(page);
   assert.equal(await handoff(page).getByRole('status').count(),0);assert.equal(await copyConsent(page).count(),0);
   await page.evaluate(id=>window.__renderHandoff(id,1,true),ids.session);await settle(page);assert.equal(await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).isDisabled(),true);
  }finally{state.release?.();await context.close();}
 });
 await run('invalid, oversized and tampered local files replace review state and never submit',async()=>{
  const {context,page,state}=await fixture('/import');try{
   await readyInquiry(page);await importConsent(page).check();
   await chooseInquiry(page,'{not JSON','synthetic-invalid.json');await page.getByRole('alert').filter({hasText:'not valid JSON'}).waitFor();assert.equal(await importConsent(page).count(),0);
   await chooseInquiry(page,' '.repeat(1048577),'synthetic-oversized.json');await page.getByRole('alert').filter({hasText:'up to 1 MiB'}).waitFor();
   const tampered=structuredClone(inquiry);tampered.records[0].payloadJson+=' ';
   await chooseInquiry(page,tampered,'synthetic-tampered.json');await page.getByRole('alert').filter({hasText:'fingerprint does not match'}).waitFor();
   const missing=structuredClone(inquiry);missing.records=missing.records.filter(record=>record.kind!=='source');
   await chooseInquiry(page,missing,'synthetic-missing-source.json');await page.getByRole('alert').filter({hasText:'Every cited source must be included'}).waitFor();
   assert.equal(state.posts.length,0);assert.equal(await importButton(page).count(),0);
  }finally{await context.close();}
 });
 await run('failed import retries the same request and original bundle without pre-authorizing sharing',async()=>{
  const {context,page,state}=await fixture('/import');try{
   await readyInquiry(page);assert.equal(await importButton(page).isDisabled(),true);
   await importer(page).getByText('Review included records and limitations',{exact:true}).click();
   for(const record of inquiry.records)assert.equal(await importer(page).getByRole('heading',{name:record.title,exact:true}).count(),1);
   await importConsent(page).focus();await page.keyboard.press('Space');assert.equal(await importConsent(page).isChecked(),true);
   state.mode='offline';await importButton(page).click();await importer(page).getByRole('alert').waitFor();assert.equal(await page.evaluate(()=>window.__imported===undefined),true);
   await importButton(page).click();await page.waitForFunction(()=>Boolean(window.__imported));
   const requests=state.posts.map(p=>p.input);assert.equal(requests.length,2);assert.equal(requests[0].requestId,requests[1].requestId);assert.deepEqual(requests[0].bundle,inquiry);assert.deepEqual(requests[1].bundle,inquiry);
   assert.deepEqual((await page.evaluate(()=>window.__imported)).body.panoramaInquiry.bundle,inquiry);assert.equal(await importConsent(page).count(),0);
   assert.equal(requests.some(input=>input.action==='submit'),false);
  }finally{await context.close();}
 });
 for(const mode of ['wrong-fingerprint','wrong-selection'])await run('import rejects '+mode+' response before handing it to planning',async()=>{
  const {context,page,state}=await fixture('/import');try{
   state.mode=mode;await readyInquiry(page);await importConsent(page).check();await importButton(page).click();
   await importer(page).getByRole('alert').filter({hasText:mode==='wrong-fingerprint'?'fingerprint does not match':'did not match this inquiry'}).waitFor();
   assert.equal(await page.evaluate(()=>window.__imported===undefined),true);assert.equal(await importConsent(page).isChecked(),true);
   assert.equal(await importer(page).getByRole('status').count(),0);
  }finally{await context.close();}
 });
 await run('import selection and consent reset after destination changes and ignore late old-destination receipts',async()=>{
  const {context,page,state}=await fixture('/import');try{
   await readyInquiry(page);await importConsent(page).check();
   await page.evaluate(id=>window.__renderImporter(id),ids.orgB);await settle(page);assert.equal(await importConsent(page).count(),0);
   await page.evaluate(id=>window.__renderImporter(id),ids.orgA);await readyInquiry(page);assert.equal(await importConsent(page).isChecked(),false);await importConsent(page).check();
   state.mode='delayed';const pending=new Promise(resolve=>{state.started=resolve;});await importButton(page).click();await pending;
   await page.evaluate(id=>window.__renderImporter(id),ids.orgB);await settle(page);
   const response=page.waitForResponse(r=>r.url().endsWith('/api/organizations')&&r.request().method()==='POST');state.release();await (await response).finished();await settle(page);
   assert.equal(await page.evaluate(()=>window.__imported===undefined),true);assert.equal(await importConsent(page).count(),0);
  }finally{state.release?.();await context.close();}
 });
 for(const viewport of [{width:1280,height:900},{width:390,height:844}])await run('published example → adapted draft → saved source → retained planning at width '+viewport.width,async()=>{
  const {context,page,state}=await fixture('/studio',viewport);try{
   const openExamples=page.getByText('Start with published evidence and an example investigation',{exact:true});await openExamples.focus();await page.keyboard.press('Enter');
   await page.getByLabel('Choose an example',{exact:true}).selectOption('whole_life_navigation');
   const useBrief=page.getByRole('button',{name:'Use this investigation brief',exact:true});if(viewport.width<600)await useBrief.tap();else await useBrief.click();
   await page.getByRole('heading',{name:'Design studio and finished draft package',exact:true}).waitFor();
   const brief=page.locator('.consult-docs details').filter({has:page.locator('summary').filter({hasText:'complete investigation brief'})});await brief.locator('summary').click();
   const original=await brief.getByRole('textbox').inputValue();assert.ok(original.includes('1,224'));assert.ok(original.includes('resolved OR resolution in progress'));assert.ok(original.includes('86.8%'));
   await page.getByRole('tab',{name:'1. Consult',exact:true}).click();await page.getByLabel('What problem or opportunity brought you here?',{exact:true}).fill(INQUIRY_EXAMPLES[1].question+' Synthetic local adaptation.');
   await page.getByRole('button',{name:/^Build my first draft/}).click();await brief.locator('summary').click();assert.equal(await brief.getByRole('textbox').inputValue(),original);assert.ok((await brief.textContent()).includes('current question or context may differ'));
   const projectTitle=page.getByLabel('Project title',{exact:true});assert.equal(await projectTitle.isEditable(),true);
   await projectTitle.fill('  Synthetic chosen investigation title  ');
   await page.getByRole('button',{name:'Save revision to my workspace',exact:true}).click();await page.getByRole('status').filter({hasText:'Saved to your private workspace, revision 2.'}).waitFor();
   assert.equal(await projectTitle.isEditable(),false);assert.equal(await projectTitle.inputValue(),state.saved.title);assert.equal(state.saved.title,'Synthetic chosen investigation title');
   await projectTitle.focus();await page.keyboard.press('End');await page.keyboard.type(' unsaved replacement');assert.equal(await projectTitle.inputValue(),state.saved.title);
   assert.ok((await handoff(page).textContent()).includes('('+state.saved.title+')'));
   await page.getByLabel('Slide headline',{exact:true}).fill('Synthetic revised slide');assert.equal(await handoff(page).getByRole('button',{name:'Choose a planning workspace',exact:true}).isDisabled(),true);
   await page.getByRole('button',{name:'Save revision to my workspace',exact:true}).click();await page.getByRole('status').filter({hasText:'Saved to your private workspace, revision 3.'}).waitFor();
   await page.reload();await page.locator('.consult-session-bar select').selectOption(ids.session);await page.getByRole('status').filter({hasText:'Loaded saved consultation.'}).waitFor();
   assert.equal(await projectTitle.isEditable(),false);assert.equal(await projectTitle.inputValue(),state.saved.title);assert.ok((await handoff(page).textContent()).includes('('+state.saved.title+')'));
   await chooseDestination(page);await copyConsent(page).check();await copyButton(page).click();await handoff(page).getByRole('status').waitFor();
   assert.equal(state.posts.filter(p=>p.input.action==='import-consultation-session')[0].input.sessionVersion,3);
   const copy=state.records.find(record=>record.id===ids.draftA).body.consultationSnapshot;
   assert.equal(copy.artifacts.find(document=>document.id==='published-investigation-example').body,original);assert.deepEqual(copy.research.records,state.saved.research.records);assert.equal(copy.intake.mission,state.saved.intake.mission);
   await handoff(page).getByRole('link',{name:'Open this private planning draft',exact:true}).click();await page.getByRole('region',{name:'Retained investigation source'}).waitFor();
   const retained=page.getByRole('region',{name:'Retained investigation source'});await retained.getByText('Inspect the complete saved consultation',{exact:true}).click();
   assert.deepEqual(JSON.parse(await retained.locator('pre').textContent()),copy);
   await noPageOverflow(page);await page.screenshot({path:join(out,'retained-investigation-'+viewport.width+'.png'),fullPage:false});
   assert.equal(state.posts.some(p=>/research|council|parallax|capability/.test(p.path)),false);
  }catch(error){
   // Capture the actual failed state before teardown. All fixture content is synthetic.
   const stem=join(out,'inquiry-complete-'+viewport.width+'-failure');
   const captures=await Promise.allSettled([
    page.screenshot({path:stem+'.png',fullPage:false}),
    page.content().then(html=>writeFileSync(stem+'.html',html)),
    page.evaluate(()=>({url:location.href,activeTab:document.querySelector('[role="tab"][aria-selected="true"]')?.textContent,fields:[...document.querySelectorAll('.consult-fields textarea')].map(field=>({id:field.id,value:field.value,labelledBy:field.getAttribute('aria-labelledby'),visibleLabel:document.getElementById(field.getAttribute('aria-labelledby')||'')?.textContent,wrappingLabels:[...(field.labels||[])].map(label=>label.textContent)}))})).then(details=>writeFileSync(stem+'.json',JSON.stringify(details,null,2)))
   ]);
   for(const capture of captures)if(capture.status==='rejected')console.error('Failure-state capture unavailable: '+String(capture.reason));
   throw error;
  }finally{await context.close();}
 });
}finally{
 const result={kind:'SYNTHETIC_ACTUAL_COMPONENT_BROWSER_FIXTURE',browser:browser.version(),bundleSha256:createHash('sha256').update(bundle).digest('hex'),sourceHashes,checks,failures,clientErrors,unexpectedRequests:unexpected,clerkSignInVerified:false,liveDatabaseUsed:false,modelCalls:0,humanAcceptance:false};
 writeFileSync(join(out,'inquiry-continuity-browser.json'),JSON.stringify(result,null,2));await browser.close();
 if(failures.length||clientErrors.length||unexpected.length)process.exitCode=1;
 console.log(JSON.stringify({passed:checks.length,failed:failures.length,clientErrors:clientErrors.length,unexpectedRequests:unexpected.length,receipt:join(out,'inquiry-continuity-browser.json')}));
}
