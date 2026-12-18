/**
 * Native connected-workstream browser verification.
 * Run: node --import tsx tests/e2e/connected-workstreams.mjs
 * Optional actual public candidate: DIS_E2E_PUBLIC_BASE_URL=http://127.0.0.1:3102
 * Public-only follow-up: DIS_E2E_PUBLIC_ONLY=1 (separate output directory recommended).
 *
 * FIXTURE_AUTH_NOT_CLERK_ACCEPTANCE: synthetic identities on a loopback server;
 * actual React components, organization services and restricted-role PGlite SQL.
 * No Drive/CMS exchange, live identity, participant research, deployment, external
 * message, approval by Terry, eligibility decision or service outcome is claimed.
 */
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {chromium,devices} from 'playwright';
import {PGlite} from '@electric-sql/pglite';
import {entityWorkspaceProfile,createEntityWorkspace} from '../../lib/organizations/entity-onboarding-service.ts';
import {pendingFollowUps} from '../../lib/organizations/follow-ups.ts';
import {actOnOrganization,getRecord,listOrganizations,membership,organizationSnapshot,OrganizationError} from '../../lib/organizations/service.ts';
import {actOnContribution,contributionWorkspace,getContribution} from '../../lib/organizations/contributions.ts';
import {actOnCoverage,listCoveragePlans,getCoveragePlan,coverageHistory,exportCoveragePlan} from '../../lib/coverage/storage.ts';
import {emptyCoveragePlan} from '../../lib/coverage/contracts.ts';
import {DRIVE_VARIABLES} from '../../lib/integrations/google-drive.ts';
import {marketplaceCapability} from '../../lib/integrations/marketplace.ts';
import {COVERAGE_HANDOFF_PREFIX,COVERAGE_HANDOFF_TTL_MS} from '../../lib/coverage/handoff.ts';
import {actOnIntegrationAcceptance,integrationAcceptanceWorkspace} from '../../lib/integrations/acceptance.ts';
import {INTEGRATION_CHECKS} from '../../lib/integrations/acceptance-contract.ts';
import {reserveOriginal,claimOriginalToken,completeOriginal} from '../../lib/organizations/storage.ts';
import {createContributionDocumentDownload} from '../../lib/organizations/contribution-document-download.ts';
import {scanDocumentBytes} from '../../lib/organizations/document-scan.ts';
import {processDocumentScan} from '../../lib/organizations/document-scan-worker.ts';

const appRoot=fileURLToPath(new URL('../../',import.meta.url));
const repoRoot=resolve(appRoot,'../..');
const out=resolve(appRoot,process.env.DIS_E2E_ARTIFACT_DIR||'test-results/connected-workstreams');
const authBoundary='FIXTURE_AUTH_NOT_CLERK_ACCEPTANCE';
const publicOnly=process.env.DIS_E2E_PUBLIC_ONLY==='1';
if(publicOnly)assert.ok(process.env.DIS_E2E_PUBLIC_BASE_URL,'Public-only verification requires DIS_E2E_PUBLIC_BASE_URL.');
const sha256=value=>createHash('sha256').update(value).digest('hex');
const fixtures=[
 {label:'desktop',context:{viewport:{width:1440,height:1000}}},
 {label:'mobile',context:{...devices['Pixel 7']}},
];
mkdirSync(out,{recursive:true});
if(existsSync(join(out,'connected-workstreams-receipt.json'))){
 const previous=JSON.parse(readFileSync(join(out,'connected-workstreams-receipt.json'),'utf8'));
 const archive=join(out,'previous-'+String(previous.observedAt||Date.now()).replace(/[^0-9]/g,''));mkdirSync(archive,{recursive:true});
 for(const file of readdirSync(out,{withFileTypes:true}))if(file.isFile())copyFileSync(join(out,file.name),join(archive,file.name));
}
const receipts=[],serverErrors=[],outsideRequests=[],unexpected=[],requests=[];

async function noOverflow(page,label){
 const dimensions=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
 assert.ok(dimensions.document<=dimensions.width+1&&dimensions.body<=dimensions.width+1,label+' horizontal page overflow: '+JSON.stringify(dimensions));
 return dimensions;
}

async function checkboxLabelLayout(page,name){
 const layout=await page.getByRole('checkbox',{name,exact:true}).evaluate(control=>{
  const label=control.closest('label'),text=label.querySelector('span'),c=control.getBoundingClientRect(),t=text.getBoundingClientRect(),l=label.getBoundingClientRect();
  return {name:control.labels?.[0]?.textContent?.trim(),control:{width:c.width,height:c.height,top:c.top,right:c.right},text:{top:t.top,left:t.left},label:{height:l.height}};
 });
 // The workspace's global label rule previously moved the checkbox above its
 // wording. Verify actual adjacency and the clickable label, not a CSS token.
 assert.ok(Math.abs(layout.control.top-layout.text.top)<=12,name+' checkbox must sit beside its first text line.');
 const gap=layout.text.left-layout.control.right;assert.ok(gap>=4&&gap<=32,name+' checkbox must remain adjacent to its wording.');
 assert.ok(layout.control.width>=20&&layout.control.height>=20&&layout.label.height>=44,name+' control and clickable label became too small.');
 return layout;
}

async function screenshot(page,name){
 await page.screenshot({path:join(out,name),fullPage:false});return name;
}

async function keyboardActivation(page,control){
 // Locate the actual visible control through Tab, rather than programmatic focus.
 await page.locator('body').click({position:{x:2,y:2}});
 for(let i=0;i<90;i++){
  await page.keyboard.press('Tab');
  if(await control.evaluate(el=>el===document.activeElement)){
   const visible=await control.evaluate(el=>{const box=el.getBoundingClientRect();const x=Math.max(0,Math.min(innerWidth-1,box.left+box.width/2));const y=Math.max(0,Math.min(innerHeight-1,box.top+box.height/2));const top=document.elementFromPoint(x,y);return box.width>0&&box.height>0&&box.bottom>0&&box.top<innerHeight&&!!top&&(el===top||el.contains(top));});
   assert.ok(visible,'Focused control is not entirely obscured in the tested position.');
   await page.keyboard.press('Enter');return;
  }
 }
 throw new Error('Control not reached through the tested keyboard sequence: '+await control.innerText());
}

async function checkBrowserStorage(page){
 const state=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
 assert.deepEqual(state,{local:[],session:[]},'Connected checklist and contribution details must not be silently written to browser storage.');
 return state;
}

async function openDisclosure(page,label){
 const summary=page.locator('summary').filter({hasText:label}).first();
 if(!await summary.locator('..').evaluate(element=>element.open))await summary.click();
}

async function verifyPublicCandidate(browser,base){
 if(!base){receipts.push({label:'public-candidate',state:'NOT_EXECUTED',reason:'DIS_E2E_PUBLIC_BASE_URL was not supplied; native fixture is separate from public Next candidate verification.'});return;}
 const publicOrigin=new URL(base).origin;
 assert.ok(/^https?:$/.test(new URL(base).protocol),'A public candidate HTTP(S) base URL is required.');
 for(const {label,context:options} of fixtures){
  const checks=[],images=[],dimensions=[],errors=[],blocked=[];
  const context=await browser.newContext(options),page=await context.newPage();
  page.setDefaultTimeout(20000);page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',route=>{
   const origin=new URL(route.request().url()).origin;
   if(origin===publicOrigin)return route.continue();
   blocked.push(origin);return route.abort();
  });
  try{
   const home=await page.goto(base,{waitUntil:'domcontentloaded'});assert.equal(home.status(),200);
   const coverage=page.locator('.home-connected-paths a[href="/coverage"]');
   const contribution=page.locator('.home-connected-paths a[href="/collaborate"]');
   const story=page.locator('.home-connected-paths a[href="/showcase/connected-wraparound"]');
   assert.equal(await coverage.count(),1);assert.equal(await contribution.count(),1);assert.equal(await story.count(),1);
   await coverage.scrollIntoViewIfNeeded();dimensions.push(await noOverflow(page,label+' home'));
   images.push(await screenshot(page,'connected-'+label+'-home.png'));
   await coverage.click();await page.waitForURL('**/coverage');
   await page.locator('#journey-main h1').waitFor();
   assert.equal(await page.getByRole('navigation',{name:'Panorama journeys'}).count(),1);
   assert.equal(await page.locator('a[aria-current="page"][href="/coverage"]').count(),1);
   await page.getByRole('combobox',{name:'State or District of Columbia',exact:true}).selectOption('CT');
   await page.getByRole('heading',{name:'Access Health CT',exact:true}).waitFor();
   assert.equal(await page.getByRole('link',{name:'Open official Marketplace',exact:true}).getAttribute('href'),'https://www.accesshealthct.com/');
   assert.equal(await page.getByRole('button',{name:'Request plan estimates',exact:true}).count(),0);
   await page.getByLabel('Coverage year',{exact:true}).fill('2030');
   await page.getByRole('heading',{name:'Find the official Marketplace for your state and coverage year',exact:true}).waitFor();
   assert.equal(await page.getByRole('link',{name:'Open official Marketplace',exact:true}).getAttribute('href'),'https://www.healthcare.gov/marketplace-in-your-state/');
   await page.getByLabel('Coverage year',{exact:true}).fill('2027');
   dimensions.push(await noOverflow(page,label+' public coverage'));
   images.push(await screenshot(page,'connected-'+label+'-public-coverage.png'));
   checks.push('homepage_has_three_connected_entry_paths','public_coverage_path_renders_in_shared_navigation','state_exchange_selection_does_not_offer_federal_plan_preview','unverified_future_year_uses_official_selector');
   const skip=page.getByRole('link',{name:'Skip to main content',exact:true});
   await page.keyboard.press('Control+Home');await keyboardActivation(page,skip);
   assert.equal(new URL(page.url()).hash,'#journey-main');checks.push('shared_skip_link_reachable_and_activated_by_keyboard');
   await page.getByRole('navigation',{name:'Panorama journeys'}).getByRole('link',{name:'Contribute to the work',exact:true}).click();
   await page.waitForURL('**/collaborate');await page.locator('#journey-main h1').waitFor();
   assert.equal(await page.locator('a[aria-current="page"][href="/collaborate"]').count(),1);
   dimensions.push(await noOverflow(page,label+' public collaboration'));
   images.push(await screenshot(page,'connected-'+label+'-public-contribution.png'));
   checks.push('public_contribution_path_preserves_shared_navigation');
   await page.getByRole('navigation',{name:'Panorama journeys'}).getByRole('link',{name:'See the whole journey',exact:true}).click();
   await page.waitForURL('**/showcase/connected-wraparound');
   await page.getByRole('heading',{name:'What changes when the work stays connected?',exact:true}).waitFor();
   assert.match(await page.locator('.journey-note').innerText(),/fictional.*competent existing practice.*No comparative benefit has been measured/s);
   for(const name of ['Marcus','Danielle','The Bennetts','A contributing team']){
    const button=page.getByRole('group',{name:'Choose a fictional journey'}).getByRole('button',{name,exact:true});
    if(name==='A contributing team')await keyboardActivation(page,button);else await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    await page.getByRole('heading',{name:name+': the decision in context',exact:true}).waitFor();
    assert.equal(await page.locator('.journey-comparison tbody tr').count(),4);
    assert.equal(await page.locator('.journey-comparison thead th').count(),4);
    dimensions.push(await noOverflow(page,label+' '+name+' comparison'));
   }
   images.push(await screenshot(page,'connected-'+label+'-comparison.png'));
   checks.push('four_illustrative_stories_preserve_same_capacity_comparator','comparison_controls_work_with_keyboard','unknown_comparative_benefit_visible');
   await page.getByRole('navigation',{name:'Panorama journeys'}).getByRole('link',{name:'My workspace',exact:true}).click();
   await page.waitForURL('**/planning');
   assert.equal(new URL(page.url()).pathname,'/planning');checks.push('private_workspace_handoff_is_a_route_not_claimed_sign_in');
   assert.deepEqual(errors,[]);
   receipts.push({label:'public-'+label,state:'PASSED',scope:'ACTUAL_PUBLIC_NEXT_CANDIDATE_NOT_AUTHENTICATED_ACCEPTANCE',base:publicOrigin,checks,dimensions,screenshots:images,clientErrors:errors,externalOriginsBlocked:blocked});
   console.log('PASS connected public '+label+': '+checks.length+' checks');
  }catch(error){
   images.push(await screenshot(page,'connected-public-'+label+'-failure.png').catch(()=>null));
   receipts.push({label:'public-'+label,state:'FAILED',checks,dimensions,screenshots:images,error:error.stack||String(error),clientErrors:errors,externalOriginsBlocked:blocked});throw error;
  }finally{await context.close();}
 }
}

const sourceFiles=[
 'app/planning/terminal.tsx','app/panorama-session.tsx','lib/panorama-first-contact.ts','app/planning/contributions-workspace.tsx','app/planning/coverage-workspace.tsx','app/planning/integration-acceptance-workspace.tsx',
 'app/planning/planning.css','app/home.css','app/journey.css','app/coverage/coverage-fields.tsx','app/coverage/coverage.module.css','app/coverage/navigator.tsx','app/coverage/marketplace-preview.tsx',
 'lib/organizations/service.ts','lib/organizations/entity-onboarding.ts','lib/organizations/entity-onboarding-service.ts','app/api/organizations/entity-onboarding/route.ts','lib/organizations/follow-ups.ts','app/api/organizations/follow-ups/route.ts','lib/organizations/contributions.ts','lib/contributions-owner-setup.ts','lib/integrations/google-drive.ts',
 'lib/organizations/contribution-documents.ts','lib/organizations/contribution-document-download.ts','lib/organizations/contribution-drive-intake.ts','lib/organizations/document-scan.ts','lib/organizations/document-scan-worker.ts','lib/organizations/storage.ts',
 'lib/coverage/contracts.ts','lib/coverage/calendar.ts','lib/coverage/navigation.ts','lib/coverage/storage.ts','lib/coverage/handoff.ts','lib/coverage/helper-contact.ts','app/coverage/helper-contact-fields.tsx','lib/coverage/marketplace-contract.ts','lib/integrations/marketplace.ts','lib/integrations/acceptance.ts','lib/integrations/acceptance-contract.ts','lib/planning-navigation.ts',
 'db/003_organization_workflow.sql','db/008_federation_accountability.sql','db/009_federation_retention.sql',
 'db/011_governed_contributions.sql','db/012_family_coverage.sql','db/013_integration_acceptance.sql','db/014_contribution_documents.sql','db/015_coverage_helper_contact.sql','tests/e2e/connected-workstreams.mjs','package.json',
];
// Refuse to call the fixture with actual provider credentials in its process.
for(const key of DRIVE_VARIABLES)assert.ok(!process.env[key],key+' must be absent for provider-free native verification.');
const inputs=Object.fromEntries(sourceFiles.map(path=>[path,sha256(readFileSync(join(appRoot,path)))]));
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{cwd:repoRoot,encoding:'utf8'}).trim();
const policyHashes=Object.fromEntries(['IRON-ENG-001.md','ISS-EBEAS-1.1.md','ISS-UCD-IS-SUPPLEMENT-2026-12-03.md'].map(path=>[path,sha256(readFileSync(join(repoRoot,'docs/engineering',path)))]));
const bundled=await build({
 stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import Terminal from './app/planning/terminal';import{PanoramaSession}from'./app/panorama-session';import CoverageNavigator from './app/coverage/navigator';import IntegrationAcceptance from './app/planning/integration-acceptance-workspace';const session=JSON.parse(document.getElementById('fixture-session').textContent);createRoot(document.getElementById('root')).render(location.pathname==='/coverage'?<CoverageNavigator/>:location.pathname==='/fixture/integrations'?<main className="org-shell"><IntegrationAcceptance organizationId={new URL(location.href).searchParams.get('organizationId')}/></main>:<PanoramaSession><Terminal subject={session.subject} displayName={session.displayName}/></PanoramaSession>);`,resolveDir:appRoot,loader:'tsx'},
 bundle:true,write:false,outdir:join(out,'bundle'),platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},
});
const bundle=bundled.outputFiles.find(file=>file.path.endsWith('.js')).text;
const css=['app/home.css','app/journey.css','app/planning/planning.css'].map(path=>readFileSync(join(appRoot,path),'utf8')).join('\n')+'\n'+bundled.outputFiles.filter(file=>file.path.endsWith('.css')).map(file=>file.text).join('\n');
const dbPath=mkdtempSync(join(out,'pglite-'));
let db=new PGlite(dbPath),queue=Promise.resolve();
const serialized=work=>{const next=queue.then(work);queue=next.catch(()=>{});return next;};
const as=async(subject,work)=>serialized(async()=>{
 await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
 try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[subject]);const result=await work(db);await db.exec('COMMIT');return result;}
 catch(error){await db.exec('ROLLBACK');throw error;}
});
await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');
for(const migration of ['003_organization_workflow.sql','008_federation_accountability.sql','009_federation_retention.sql','011_governed_contributions.sql','012_family_coverage.sql','013_integration_acceptance.sql','014_contribution_documents.sql','015_coverage_helper_contact.sql'])await db.exec(readFileSync(join(appRoot,'db',migration),'utf8'));
const sessions=new Map();
const documentBytes=new Map();
function session(subject,displayName){const token=randomBytes(24).toString('hex');sessions.set(token,{subject,displayName});return token;}
async function seed(label){
 const fixture={label};
 for(const role of ['admin','root','reviewer','viewer','outsider','family']){
  fixture[role]='fixture-connected-'+label+'-'+role;
  fixture[role+'Name']='Synthetic '+role+' '+label;
  fixture[role+'Cookie']=session(fixture[role],fixture[role+'Name']);
 }
 fixture.org=await as(fixture.admin,d=>actOnOrganization(d,fixture.admin,{action:'create',name:'Synthetic connected journey '+label,displayName:fixture.adminName}));
 for(const role of ['root','reviewer','viewer']){
  await as(fixture[role],d=>actOnOrganization(d,fixture[role],{action:'request-membership',organizationId:fixture.org.id,displayName:fixture[role+'Name'],note:'Synthetic browser verification; no real participant or invitation.'}));
  await as(fixture.admin,d=>actOnOrganization(d,fixture.admin,{action:'admit-member',organizationId:fixture.org.id,subject:fixture[role],role:role==='viewer'?'viewer':'contributor'}));
 }
 // Operator-only fixture setup. Neither the service nor technical admin can do this.
 await db.query('INSERT INTO dis_contribution_roots(organization_id,subject_id,authority_reference,verified_by,verified_at) VALUES($1,$2,$3,$4,now())',[fixture.org.id,fixture.root,'SYNTHETIC FIXTURE authority only. Not Terry, delegation, or real organizational approval.','synthetic-fixture-operator']);
 const bytes=Buffer.from('%PDF-1.7 SYNTHETIC browser original '+label+'. No medical document or live scanner acceptance.');
 fixture.original=await as(fixture.admin,d=>reserveOriginal(d,fixture.admin,fixture.org.id,'synthetic-'+label+'.pdf',bytes.length,'railway'));
 await as(fixture.admin,d=>claimOriginalToken(d,fixture.admin,fixture.org.id,fixture.original.id,fixture.original.pathname));
 await as(fixture.admin,d=>completeOriginal(d,fixture.admin,fixture.org.id,fixture.original.id,{pathname:fixture.original.pathname,size:bytes.length,contentType:'application/pdf',sha256:sha256(bytes)}));
 documentBytes.set(fixture.original.pathname,bytes);
 return fixture;
}
for(const fixture of fixtures)fixture.data=await seed(fixture.label);
const syntheticDocumentStore={get:async pathname=>{const bytes=documentBytes.get(pathname);if(!bytes)throw new OrganizationError('Synthetic original missing',404);return {pathname,size:bytes.length,contentType:'application/pdf',sha256:sha256(bytes),stream:new ReadableStream({start(c){c.enqueue(bytes);c.close();}})};}};
const downloadDocument=createContributionDocumentDownload({transaction:as,store:syntheticDocumentStore});
async function runSyntheticDocumentScanner(verdict='CLEAN'){
 return serialized(async()=>{await db.exec('SET ROLE dis_document_scanner');try{return await processDocumentScan(db,{store:syntheticDocumentStore,scan:bytes=>scanDocumentBytes(bytes,{env:{DIS_CLAMAV_HOST:'127.0.0.1',DIS_CLAMAV_TIMEZONE:'UTC',DIS_CLAMAV_CONFIG_ACCEPTED:'bounded-documents-v1'},exchange:async kind=>kind==='VERSION'?'ClamAV 1.4.3/27111/'+new Date(Date.now()-3600000).toUTCString().replace('GMT','').trim():verdict==='CLEAN'?'stream: OK':'stream: Synthetic.Browser.Fixture FOUND'})});}finally{await db.exec('RESET ROLE');}});
}
// These are non-secret fixture strings. Injected adapters below perform zero provider requests.
const integrationEnv=org=>({CMS_MARKETPLACE_API_KEY:'SYNTHETIC-NOT-A-CREDENTIAL',DIS_GOOGLE_DRIVE_ORGANIZATION_ID:org,DIS_GOOGLE_DRIVE_FOLDER_ID:'synthetic-shared-intake',DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL:'synthetic@example.invalid',DIS_GOOGLE_DRIVE_PRIVATE_KEY:'SYNTHETIC-NOT-A-PRIVATE-KEY',DIS_ENVIRONMENT_ID:'synthetic-browser',DIS_DEPLOYMENT_ID:'synthetic-browser-candidate',DIS_SOURCE_REVISION:sourceRevision});
const integrationDependencies=org=>({env:integrationEnv(org),marketplace:async input=>input.action==='counties'?{kind:'counties',counties:[{fips:'48453',name:'Synthetic county'}]}:{kind:'plans',plans:[{id:'synthetic-plan'}]},capture:async()=>({fileId:'synthetic-file',name:'Synthetic sanitized file',mimeType:'text/plain',version:'1',modifiedTime:new Date().toISOString(),capturedAt:new Date().toISOString(),sha256:sha256('Synthetic sanitized fixture'),bytes:27,representation:'Synthetic text',representationMime:'text/plain',coverage:'Synthetic fixture only',text:'Synthetic sanitized fixture'})});
const server=createServer(async(req,res)=>{
 const send=(body,status=200,type='application/json',extra={})=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...extra});res.end(type==='application/json'?JSON.stringify(body):body);};
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('fixture_session='))?.slice('fixture_session='.length);
  const current=sessions.get(token);if(!current)return send({error:authBoundary+': missing synthetic session'},401);
  const actor=current.subject;
  if(['/planning','/coverage','/fixture/integrations'].includes(url.pathname))return send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connected workstreams — synthetic verification fixture</title><link rel="stylesheet" href="/fixture.css"></head><body style="font-family:system-ui;margin:0;background:#f6f8fc;color:#1b3048"><div role="note" style="padding:10px 16px;background:#fff4d8;font-size:12px;overflow-wrap:anywhere">${authBoundary} · Synthetic organization and family · No connected providers or real acceptance</div><div id="root"></div><script id="fixture-session" type="application/json">${JSON.stringify(current)}</script><script src="/fixture.js"></script></body></html>`,200,'text/html');
  if(url.pathname==='/fixture.js')return send(bundle,200,'text/javascript');
  if(url.pathname==='/fixture.css')return send(css,200,'text/css');
  if(url.pathname==='/favicon.ico'){res.writeHead(204);return res.end();}
  if(req.method==='GET'&&!url.search&&(url.pathname==='/iss-brand.svg'||url.pathname==='/panorama-wraparound.png')){
    const svg=url.pathname==='/iss-brand.svg';
    res.writeHead(200,{'Content-Type':svg?'image/svg+xml':'image/png'});
    return res.end(readFileSync(join(appRoot,'public',svg?'iss-brand.svg':'panorama-wraparound.png')));
  }
  if(url.pathname==='/api/coverage/marketplace'&&req.method==='GET')return send(marketplaceCapability({}));
  let input;
  if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1200000)throw new OrganizationError('Fixture request exceeds its bounded capacity',413);}input=JSON.parse(body);}
  const org=url.searchParams.get('organizationId');
  if(url.pathname==='/api/organizations/integrations'){
   if(req.method==='GET')return send({result:await as(actor,d=>integrationAcceptanceWorkspace(d,actor,org,integrationDependencies(org)))});
   if(req.method==='POST'){const event={actor,path:url.pathname,action:input.action,organizationId:input.organizationId};requests.push(event);try{const result=await as(actor,d=>actOnIntegrationAcceptance(d,actor,input,integrationDependencies(input.organizationId)));event.status=200;return send({result});}catch(error){event.status=error.status||500;throw error;}}
  }
  if(url.pathname==='/api/organizations/contributions/document'&&req.method==='GET'){
   const file=await downloadDocument(actor,org,url.searchParams.get('id'),url.searchParams.get('kind'));
   return send(file.bytes,200,'application/octet-stream',{'Content-Disposition':'attachment; filename="'+file.filename+'"','Content-Length':String(file.bytes.length),'Content-Security-Policy':"sandbox; default-src 'none'"});
  }
  if(url.pathname==='/api/organizations/entity-onboarding'){
    if(req.method==='GET')return send({profile:await as(actor,d=>entityWorkspaceProfile(d,actor,org))});
    if(req.method==='POST')return send({result:await as(actor,d=>createEntityWorkspace(d,actor,input))});
  }
  if(url.pathname==='/api/organizations/follow-ups'&&req.method==='GET'){
    return send(await as(actor,async d=>{
      await membership(d,org,actor);
      return {followUps:await pendingFollowUps(d,org)};
    }));
  }
  if(url.pathname==='/api/organizations'){
   if(req.method==='GET')return send(await as(actor,async d=>{
    if(!org)return{organizations:await listOrganizations(d)};
    await membership(d,org,actor);
    if(url.searchParams.has('recordId'))return{record:await getRecord(d,org,url.searchParams.get('recordId'))};
    return organizationSnapshot(d,org,actor,{kind:url.searchParams.get('kind')||undefined,q:url.searchParams.get('q')||undefined});
   }));
   if(req.method==='POST'){
    const event={actor,path:url.pathname,action:input.action,organizationId:input.organizationId};requests.push(event);
    try{const result=await as(actor,d=>actOnOrganization(d,actor,input));event.status=200;return send({result});}catch(error){event.status=error.status||500;throw error;}
   }
  }
  if(url.pathname==='/api/organizations/contributions'){
   if(req.method==='GET')return send({result:await as(actor,async d=>url.searchParams.has('id')?await getContribution(d,actor,org,url.searchParams.get('id'),url.searchParams.get('kind')==='draft'?'draft':'snapshot'):await contributionWorkspace(d,actor,org))});
   if(req.method==='POST'){
    const event={actor,path:url.pathname,action:input.action,organizationId:input.organizationId};requests.push(event);
    try{const result=await as(actor,d=>actOnContribution(d,actor,input));event.status=200;return send({result});}catch(error){event.status=error.status||500;throw error;}
   }
  }
  if(url.pathname==='/api/organizations/coverage'){
   if(req.method==='GET'){
    const id=url.searchParams.get('id'),mode=url.searchParams.get('mode');
    const result=await as(actor,async d=>!id?{plans:await listCoveragePlans(d,actor,org)}:mode==='history'?{history:await coverageHistory(d,actor,org,id)}:mode==='export'?await exportCoveragePlan(d,actor,org,id):{plan:await getCoveragePlan(d,actor,org,id)});
    return send(result,200,'application/json',mode==='export'?{'Content-Disposition':'attachment; filename="synthetic-coverage-checklist.json"','Referrer-Policy':'no-referrer'}:{});
   }
   if(req.method==='POST'){
    const event={actor,path:url.pathname,action:input.action,organizationId:input.organizationId};requests.push(event);
    try{const result=await as(actor,d=>actOnCoverage(d,actor,input));event.status=200;return send(result);}catch(error){event.status=error.status||500;throw error;}
   }
  }
  unexpected.push(req.method+' '+url.pathname);return send({error:'Unimplemented fixture transport; no production behavior is inferred.'},404);
 }catch(error){if(!(error instanceof OrganizationError))serverErrors.push(error.stack||String(error));send({error:error.message},error.status||500);}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const base='http://127.0.0.1:'+server.address().port;
const executablePath=process.env.DIS_E2E_CHROMIUM_PATH||(existsSync(chromium.executablePath())?undefined:'/usr/bin/chromium');
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--no-sandbox']});
async function contextFor(fixture,role,options){
 const context=await browser.newContext({...options,acceptDownloads:true});
 await context.addCookies([{name:'fixture_session',value:fixture[role+'Cookie'],url:base,httpOnly:true,sameSite:'Strict'}]);
 await context.route('**/*',route=>{
  if(new URL(route.request().url()).origin===base)return route.continue();
  outsideRequests.push(new URL(route.request().url()).origin);return route.abort();
 });return context;
}
async function actionResponse(page,path,action,click,expected=200){
 const [response]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname===path&&r.request().method()==='POST'&&r.request().postDataJSON()?.action===action),click()]);
 const data=await response.json();assert.equal(response.status(),expected,JSON.stringify(data));return data.result||data;
}
async function post(context,path,body,expected=200){
 const response=await context.request.post(base+path,{data:body});const data=await response.json();assert.equal(response.status(),expected,JSON.stringify(data));return data.result||data;
}

const contributionPath='/api/organizations/contributions';
const coveragePath='/api/organizations/coverage';
const contributionHeading='Build the shared work, with clear responsibility';
const futureDay=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
async function openContribution(page,fixture,title,view='Shared review'){
 await page.goto(base+'/planning?'+new URLSearchParams({view:'contributions',organizationId:fixture.org.id}),{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:contributionHeading,exact:true}).waitFor();
 await page.getByRole('navigation',{name:'Contribution views'}).getByRole('button',{name:view,exact:true}).click();
 const row=page.locator('.org-records button').filter({hasText:title});assert.equal(await row.count(),1);await row.click();
 await page.getByRole('heading',{name:title,exact:true}).waitFor();
}

async function verifyContributionJourney(pages,contexts,fixture,label,checks,dimensions,images){
 const page=pages.admin,root=pages.root,title='Synthetic '+label+' contribution — coordinated follow-up';
 const payload={title,lane:'evidence',summary:'Synthetic planning evidence for a bounded follow-up workflow.',content:'This is synthetic review material. No real study, participant, service delivery or measured health benefit is asserted.',purpose:'Use a bounded synthetic example for internal workflow rehearsal.',namedUse:'organization_library',classification:'organization',rightsConfirmed:true,rightsNotes:'Original synthetic fixture content; permitted for this local verification only.',limitations:'No real participant data, clinical findings or comparative benefit is provided.',laneNotes:'Synthetic design example, not a study. Population and effect estimates are unknown. Test the workflow before field evaluation.',sourceUrl:'https://docs.google.com/document/d/fixtureDocument12345678/edit'};
 await page.goto(base+'/planning?'+new URLSearchParams({view:'contributions',organizationId:fixture.org.id}),{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:contributionHeading,exact:true}).waitFor();
 const fields=[['Contribution title','title'],['Short summary','summary'],['Source or Google Drive file link','sourceUrl'],['Material and explanation for review','content'],['Study design, population, findings, uncertainty, and source identifiers','laneNotes'],['Specific intended purpose and audience','purpose'],['Rights, permission or license','rightsNotes'],['Limitations, conflicts and what still needs verification','limitations']];
 for(const [name,key] of fields)await page.getByLabel(name,{exact:true}).fill(payload[key]);
 await page.getByRole('checkbox',{name:'I have permission to share this exact material for the stated purpose.',exact:true}).check();
 const draft=await actionResponse(page,contributionPath,'save-draft',()=>page.getByRole('button',{name:'Save private contribution',exact:true}).click());
 assert.equal(draft.version,1);assert.equal(draft.author_subject,fixture.admin);
 await page.getByRole('status').filter({hasText:'Private contribution saved.'}).waitFor();
 const hidden=await contexts.root.request.get(base+contributionPath+'?'+new URLSearchParams({organizationId:fixture.org.id,id:draft.id,kind:'draft'}));assert.equal(hidden.status(),404);
 const rootWorkspace=await contexts.root.request.get(base+contributionPath+'?organizationId='+fixture.org.id);assert.equal(rootWorkspace.status(),200);assert.deepEqual((await rootWorkspace.json()).result.drafts,[]);
 const outside=await contexts.outsider.request.get(base+contributionPath+'?organizationId='+fixture.org.id);assert.equal(outside.status(),404);
 await assert.rejects(as(fixture.admin,d=>d.query('UPDATE dis_contribution_roots SET subject_id=$1 WHERE organization_id=$2',[fixture.admin,fixture.org.id])),error=>error.code==='42501');
 checks.push('real_ui_saves_private_contribution','root_cannot_read_another_members_private_draft','outsider_cannot_read_workspace','technical_admin_cannot_change_owner_root');
 await page.locator('summary').filter({hasText:'Drive capture and retained source'}).click();
 const blocked=await actionResponse(page,contributionPath,'import-drive',()=>page.getByRole('button',{name:'Capture Drive file into draft',exact:true}).click(),503);
 assert.match(blocked.error,/not configured/i);await page.getByRole('alert').filter({hasText:'Drive capture is not configured.'}).waitFor();
 assert.equal(await page.getByLabel('Material and explanation for review',{exact:true}).inputValue(),payload.content);
 assert.equal((await as(fixture.admin,d=>getContribution(d,fixture.admin,fixture.org.id,draft.id,'draft'))).version,1);
 checks.push('missing_drive_credentials_show_recoverable_error_without_fake_capture','drive_error_preserves_saved_and_local_material');
 payload.content+=' The second saved revision clarifies that responsibility must be explicitly accepted.';
 await page.getByLabel('Material and explanation for review',{exact:true}).fill(payload.content);
 assert.equal(await page.getByRole('button',{name:'Submit exact version',exact:true}).isDisabled(),true);
 const edited=await actionResponse(page,contributionPath,'save-draft',()=>page.getByRole('button',{name:'Save private contribution',exact:true}).click());
 assert.equal(edited.version,2);assert.notEqual(edited.digest,draft.digest);
 await post(contexts.admin,contributionPath,{action:'save-draft',organizationId:fixture.org.id,id:draft.id,version:1,payload},409);
 await page.getByRole('checkbox',{name:'Share this exact saved version with organization members for review. Private draft history stays private.',exact:true}).check();
 const submitted=await actionResponse(page,contributionPath,'submit',()=>page.getByRole('button',{name:'Submit exact version',exact:true}).click());
 assert.equal(submitted.state,'submitted');assert.equal(submitted.draft_version,2);assert.equal(submitted.digest,edited.digest);
 checks.push('unsaved_edits_block_submission','stale_save_cannot_overwrite_current_revision','submission_binds_exact_saved_snapshot');
 dimensions.push(await noOverflow(page,label+' contribution draft'));
 images.push(await screenshot(page,'connected-'+label+'-private-contribution.png'));
 await checkBrowserStorage(page);

 await openContribution(root,fixture,title);
 await root.locator('summary').filter({hasText:'Review and recommend changes'}).click();
 await root.getByLabel('Review findings',{exact:true}).fill('Synthetic review: the limitations and expected coordination mechanism are clear; no scientific or service benefit is inferred.');
 const reviewed=await actionResponse(root,contributionPath,'review',()=>root.getByRole('button',{name:'Record review',exact:true}).click());
 assert.equal(reviewed.state,'in_review');
 const approvalInput={action:'approve',organizationId:fixture.org.id,id:reviewed.id,stateVersion:reviewed.state_version,digest:reviewed.digest,reviewedExactSnapshot:true,conditions:'For local synthetic workflow rehearsal only; no publication or service delivery claim.',maintainerSubject:fixture.root,reviewDue:futureDay(30)+'T12:00:00Z',expiresAt:futureDay(90)+'T12:00:00Z'};
 await post(contexts.admin,contributionPath,approvalInput,403);
 await openContribution(page,fixture,title);assert.equal(await page.getByRole('button',{name:'Approve exact version',exact:true}).count(),0);
 await root.locator('summary').filter({hasText:'Make the exact-version approval decision'}).click();
 await root.getByLabel('Decision conditions and rationale',{exact:true}).fill(approvalInput.conditions);
 await root.getByLabel('Accountable maintainer',{exact:true}).selectOption(fixture.root);
 await root.getByRole('checkbox',{name:'I inspected the complete stored representation and its limitations and authorize the recorded use.',exact:true}).check();
 const approved=await actionResponse(root,contributionPath,'approve',()=>root.getByRole('button',{name:'Approve exact version',exact:true}).click());
 assert.equal(approved.snapshot.state,'approved');assert.equal(approved.approval.digest,submitted.digest);assert.equal(approved.externalPublication,false);
 await root.locator('summary').filter({hasText:'Record internal distribution'}).click();
 await root.getByRole('checkbox',{name:'Place this exact approved representation in this organization’s approved library.',exact:true}).check();
 const released=await actionResponse(root,contributionPath,'release',()=>root.getByRole('button',{name:'Record internal distribution',exact:true}).click());
 assert.equal(released.snapshot.state,'released');assert.equal(released.release.digest,submitted.digest);assert.equal(released.release.destination,'organization_approved_library');assert.equal(released.externalPublication,false);
 await root.getByRole('heading',{name:'Available in the internal approved library',exact:true}).waitFor();
 dimensions.push(await noOverflow(root,label+' contribution approval'));
 images.push(await screenshot(root,'connected-'+label+'-authorized-release.png'));
 checks.push('technical_admin_has_no_approval_control_or_service_authority','verified_fixture_root_records_named_exact_version_approval','internal_distribution_is_separate_and_not_external_publication');

 // A later author edit must not alter the already reviewed or distributed bytes.
 payload.content+=' A later unsent draft changes the proposal and must receive a fresh review.';
 const later=await post(contexts.admin,contributionPath,{action:'save-draft',organizationId:fixture.org.id,id:draft.id,version:edited.version,payload});
 assert.equal(later.version,3);
 const frozen=await as(fixture.root,d=>getContribution(d,fixture.root,fixture.org.id,submitted.id,'snapshot'));
 assert.equal(frozen.digest,submitted.digest);assert.equal(frozen.payload.content,submitted.payload.content);assert.equal(frozen.release.digest,submitted.digest);
 checks.push('later_author_edits_do_not_rewrite_approved_snapshot_or_release');
 await page.goto('about:blank');

 await root.getByRole('navigation',{name:'Contribution views'}).getByRole('button',{name:'Authority and maintenance',exact:true}).click();
 await root.locator('summary').filter({hasText:'Name a scoped delegate'}).click();
 await root.getByLabel('Delegate',{exact:true}).selectOption(fixture.reviewer);
 await root.getByRole('checkbox',{name:'Record internal distribution',exact:true}).check();
 await root.getByLabel('Authority reference and boundaries',{exact:true}).fill('SYNTHETIC bounded evidence-lane organization-library verification; no real delegation.');
 const delegation=await actionResponse(root,contributionPath,'delegate',()=>root.getByRole('button',{name:'Record scoped delegation',exact:true}).click());
 assert.equal(delegation.subject_id,fixture.reviewer);assert.equal(delegation.lane,'evidence');assert.equal(delegation.named_use,'organization_library');
 await post(contexts.reviewer,contributionPath,{action:'delegate',organizationId:fixture.org.id,subject:fixture.admin,lane:'evidence',namedUse:'organization_library',permissions:['approve'],authorityReference:'Attempted synthetic onward delegation',expiresAt:futureDay(30)+'T12:00:00Z'},403);
 await root.getByLabel('Reason for revoking a delegation',{exact:true}).fill('Synthetic delegation trial completed; remove authority now.');
 const revoked=await actionResponse(root,contributionPath,'revoke-delegation',()=>root.getByRole('button',{name:'Revoke '+fixture.reviewerName+' delegation',exact:true}).click());assert.ok(revoked.revoked_at);
 await post(contexts.reviewer,contributionPath,{action:'release',organizationId:fixture.org.id,id:released.snapshot.id,stateVersion:released.snapshot.state_version,digest:released.snapshot.digest,confirmInternalDistribution:true},403);
 checks.push('root_ui_can_issue_bounded_named_delegation','delegate_cannot_delegate_onward','revocation_blocks_a_later_distribution_request');

 const viewer=pages.viewer;await openContribution(viewer,fixture,title,'Approved library');
 await viewer.locator('summary').filter({hasText:'Feedback, appeals and maintenance'}).click();
 await viewer.getByLabel('Message, evidence and requested next action',{exact:true}).fill('Synthetic concern: verify the assumptions before any real-world use; request maintainer follow-up.');
 const feedback=await actionResponse(viewer,contributionPath,'feedback',()=>viewer.getByRole('button',{name:'Record feedback',exact:true}).click());assert.equal(feedback.kind,'concern');assert.equal(feedback.author_subject,fixture.viewer);
 await viewer.goto('about:blank');
 await openContribution(root,fixture,title,'Approved library');
 await root.locator('summary').filter({hasText:'Withdraw, decline or suspend this version'}).click();
 await root.getByLabel('Reason and next action',{exact:true}).fill('Suspend this synthetic version while the recorded concern is investigated.');
 const suspended=await actionResponse(root,contributionPath,'suspend',()=>root.getByRole('button',{name:'Suspend distribution now',exact:true}).click());assert.equal(suspended.state,'suspended');
 await root.getByRole('heading',{name:'Historical distribution record — currently on hold',exact:true}).waitFor();
 images.push(await screenshot(root,'connected-'+label+'-maintainer-hold.png'));
 const final=await as(fixture.root,d=>getContribution(d,fixture.root,fixture.org.id,submitted.id,'snapshot'));
 assert.equal(final.release.availability.available,false);assert.ok(final.feedback.some(item=>item.id===feedback.id));assert.ok(final.events.some(item=>item.to_state==='released'));assert.ok(final.events.some(item=>item.to_state==='suspended'));
 checks.push('reader_can_record_concern_without_becoming_approver','maintainer_hold_preserves_review_distribution_and_feedback_history');
 await root.goto('about:blank');
 return{draft:{id:draft.id,version:later.version},snapshot:{id:final.id,digest:final.digest,state:final.state},release:{id:final.release.id,available:final.release.availability.available},title};
}

async function verifyCoverageJourney(pages,contexts,fixture,label,checks,dimensions,images){
 const page=pages.family;
 await page.goto(base+'/coverage',{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Find a coverage path that fits your household.',exact:true}).waitFor();
 await page.getByRole('combobox',{name:'State or District of Columbia',exact:true}).selectOption('CT');
 await page.getByLabel('Coverage year',{exact:true}).fill('2027');
 await page.getByRole('checkbox',{name:'A manageable monthly premium',exact:true}).check();
 await page.getByRole('checkbox',{name:'Keep access to current clinicians',exact:true}).check();
 await openDisclosure(page,'Consider different household coverage pathways');
 await page.getByText('Adults',{exact:true}).locator('..').getByRole('checkbox',{name:'Marketplace coverage',exact:true}).check();
 await page.getByText('Children',{exact:true}).locator('..').getByRole('checkbox',{name:'Medicaid or CHIP',exact:true}).check();
 // Bounded browser fault: the same UI must offer a usable export when tab storage is unavailable.
 await page.evaluate(()=>{window.__fixtureOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Synthetic fixture storage denial','SecurityError');};});
 await page.getByRole('button',{name:'Carry these choices to my private checklist',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Your preparation could not be kept in this tab.'}).waitFor();
 assert.equal(new URL(page.url()).pathname,'/coverage');
 const [preparationDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download my preparation',exact:true}).click()]);
 const preparationPath=join(out,'connected-'+label+'-public-preparation.json');await preparationDownload.saveAs(preparationPath);
 const exportedPreparation=JSON.parse(readFileSync(preparationPath,'utf8'));
 assert.equal(exportedPreparation.saved,false);assert.equal(exportedPreparation.body.state,'CT');assert.equal(exportedPreparation.body.paths.length,2);assert.deepEqual(Object.keys(exportedPreparation.body).sort(),Object.keys(emptyCoveragePlan()).sort());
 await page.evaluate(()=>{Storage.prototype.setItem=window.__fixtureOriginalSetItem;delete window.__fixtureOriginalSetItem;});
 checks.push('storage_denial_retains_public_choices_and_offers_bounded_preparation_export');
 await page.getByRole('button',{name:'Carry these choices to my private checklist',exact:true}).click();
 await page.waitForURL('**/planning?**');
 const nonce=new URL(page.url()).searchParams.get('coverageDraft');assert.match(nonce,/^[a-f0-9-]{36}$/i);
 const preparation=await page.evaluate(prefix=>Object.fromEntries(Object.entries(sessionStorage).filter(([key])=>key.startsWith(prefix)).map(([key,value])=>[key,JSON.parse(value)])),COVERAGE_HANDOFF_PREFIX);
 assert.deepEqual(Object.keys(preparation),[COVERAGE_HANDOFF_PREFIX+nonce]);
 const pendingPreparation=preparation[COVERAGE_HANDOFF_PREFIX+nonce];
 assert.deepEqual(Object.keys(pendingPreparation.choices).sort(),['paths','priorities','state','year']);
 assert.equal(pendingPreparation.expiresAt-pendingPreparation.createdAt,COVERAGE_HANDOFF_TTL_MS);
 assert.equal(requests.filter(item=>item.actor===fixture.family&&item.path===coveragePath).length,0);
 checks.push('public_component_carries_only_explicit_validated_nonidentifying_choices','handoff_uses_opaque_nonce_and_twenty_minute_expiry','handoff_does_not_autosave_a_checklist');
 await page.getByRole('heading',{name:'A private place to keep your next steps',exact:true}).waitFor();
 const created=await actionResponse(page,'/api/organizations','create',()=>keyboardActivation(page,page.getByRole('button',{name:'Create my private planning space',exact:true})));
 fixture.familyOrg=created.id;
 await page.getByRole('heading',{name:'Your coverage checklist',exact:true}).waitFor();
 const members=await as(fixture.family,d=>d.query('SELECT subject_id FROM dis_organization_members WHERE organization_id=$1 AND active',[created.id]));assert.deepEqual(members.rows.map(row=>row.subject_id),[fixture.family]);
 checks.push('first_time_family_creates_private_space_without_joining_team','fresh_space_creation_reachable_with_keyboard','private_space_creation_invites_no_other_person');
 await page.getByRole('heading',{name:'Review preparation from the public guide',exact:true}).waitFor();
 assert.equal(await page.getByRole('checkbox',{name:'A manageable monthly premium',exact:true}).isChecked(),false);
 await page.getByRole('button',{name:'Save private checklist',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Accept or discard the preparation before saving a checklist.'}).waitFor();
 assert.equal(requests.filter(item=>item.actor===fixture.family&&item.path===coveragePath).length,0);
 await page.getByRole('button',{name:'Accept preparation',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Preparation accepted as a new unsaved draft.'}).waitFor();
 assert.equal(await page.getByRole('alert').filter({hasText:'Accept or discard the preparation before saving a checklist.'}).count(),0);
 assert.equal(await page.getByRole('checkbox',{name:'A manageable monthly premium',exact:true}).isChecked(),true);
 assert.equal(await page.getByRole('checkbox',{name:'Keep access to current clinicians',exact:true}).isChecked(),true);
 assert.equal(new URL(page.url()).searchParams.has('coverageDraft'),false);
 await checkBrowserStorage(page);
 assert.equal(requests.filter(item=>item.actor===fixture.family&&item.path===coveragePath).length,0);
 checks.push('private_handoff_requires_review_and_explicit_acceptance','saving_before_handoff_review_is_blocked_and_error_recovers','acceptance_consumes_temporary_copy_without_saving');
 const first=await actionResponse(page,coveragePath,'create',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(first.plan.version,1);assert.equal(first.plan.body.state,'CT');assert.equal(first.plan.body.year,2027);
 assert.deepEqual(first.plan.body.priorities,['current-care','monthly-cost']);assert.equal(first.plan.body.paths.length,2);
 await page.getByRole('status').filter({hasText:'Private checklist saved at revision 1'}).waitFor();
 assert.equal(await page.getByRole('link',{name:'Access Health CT',exact:true}).getAttribute('href'),'https://www.accesshealthct.com/');
 dimensions.push(await noOverflow(page,label+' first private coverage'));
 images.push(await screenshot(page,'connected-'+label+'-private-coverage.png'));
 const hidden=await contexts.outsider.request.get(base+coveragePath+'?'+new URLSearchParams({organizationId:created.id,id:first.plan.id}));assert.equal(hidden.status(),404);
 // Stronger privacy case: the technical admin is a member of the same space and still cannot read another member's checklist.
 const sibling=await post(contexts.root,coveragePath,{action:'create',organizationId:fixture.org.id,requestId:crypto.randomUUID(),body:emptyCoveragePlan('TX',2027)});
 const adminDenied=await contexts.admin.request.get(base+coveragePath+'?'+new URLSearchParams({organizationId:fixture.org.id,id:sibling.plan.id}));assert.equal(adminDenied.status(),404);
 const adminList=await contexts.admin.request.get(base+coveragePath+'?organizationId='+fixture.org.id);assert.deepEqual((await adminList.json()).plans,[]);
 await post(contexts.viewer,coveragePath,{action:'create',organizationId:fixture.org.id,requestId:crypto.randomUUID(),body:emptyCoveragePlan('TX',2027)},403);
 checks.push('coverage_priorities_and_member_group_routes_save_without_identifiers','connecticut_uses_official_state_marketplace','same_space_administrator_cannot_read_another_private_checklist','viewer_cannot_create_checklist','outsider_cannot_read_family_space');

 // Independent same-account write makes the visible draft stale, as with another device.
 await openDisclosure(page,'Connect with an assister if wanted');
 await page.getByRole('combobox',{name:'Planned responsible role for: Connect with an assister if wanted',exact:true}).selectOption('assister');
 const remoteBody=structuredClone(first.plan.body);remoteBody.reviewDate=futureDay(14);
 const remote=await post(contexts.family,coveragePath,{action:'save',organizationId:created.id,id:first.plan.id,version:1,requestId:crypto.randomUUID(),body:remoteBody});assert.equal(remote.plan.version,2);
 const stale=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click(),409);assert.match(stale.error,/changed elsewhere/);
 await page.getByRole('alert').filter({hasText:'This checklist changed elsewhere.'}).waitFor();
 assert.equal(await page.getByRole('combobox',{name:'Planned responsible role for: Connect with an assister if wanted',exact:true}).inputValue(),'assister');
 const [draftDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export current draft',exact:true}).click()]);
 const draftPath=join(out,'connected-'+label+'-coverage-conflict-draft.json');await draftDownload.saveAs(draftPath);
 const draftExport=JSON.parse(readFileSync(draftPath,'utf8'));assert.equal(draftExport.saved,false);assert.equal(draftExport.body.steps.help.responsibleRole,'assister');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Reload saved revision',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Resumed saved revision 2.'}).waitFor();
 assert.equal(await page.getByLabel('Next overall review date',{exact:true}).inputValue(),remoteBody.reviewDate);
 assert.equal(await page.getByRole('combobox',{name:'Planned responsible role for: Connect with an assister if wanted',exact:true}).inputValue(),'unassigned');
 checks.push('stale_write_rejected_without_overwriting_local_draft','conflict_draft_export_keeps_unaccepted_planned_responsibility','explicit_reload_adopts_current_saved_revision');

 const today=new Date().toISOString().slice(0,10),routeLabel='Find the right application route';
 await openDisclosure(page,routeLabel);
 await page.getByRole('combobox',{name:'Progress for: '+routeLabel,exact:true}).selectOption('reported');
 await page.getByRole('combobox',{name:'Planned responsible role for: '+routeLabel,exact:true}).selectOption('self');
 await page.getByLabel('Event date for: '+routeLabel,{exact:true}).fill(today);
 await page.getByRole('combobox',{name:'Evidence source for: '+routeLabel,exact:true}).selectOption('self-report');
 await page.getByRole('checkbox',{name:'Transportation',exact:true}).check();
 const updated=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(updated.plan.version,3);assert.equal(updated.plan.body.steps.route.state,'reported');
 for(const id of ['decision','selection','activation','access'])assert.equal(updated.plan.body.steps[id].state,'pending');
 await openDisclosure(page,'Check whether needed care was accessible');
 assert.equal(await page.getByRole('combobox',{name:'Progress for: Check whether needed care was accessible',exact:true}).count(),1);
 assert.equal(await page.getByRole('combobox',{name:'Progress for: Check whether needed care was accessible',exact:true}).getByRole('option',{name:'Confirmation I reviewed and recorded',exact:true}).count(),0);
 const invalid=structuredClone(updated.plan.body);invalid.steps.access={...invalid.steps.access,state:'confirmation-recorded',eventDate:today,evidenceKind:'insurer-contact'};
 await post(contexts.family,coveragePath,{action:'save',organizationId:created.id,id:first.plan.id,version:3,requestId:crypto.randomUUID(),body:invalid},400);
 await post(contexts.family,coveragePath,{action:'save',organizationId:created.id,id:first.plan.id,version:3,requestId:crypto.randomUUID(),body:{...updated.plan.body,householdIncome:40000}},400);
 await assert.rejects(as(fixture.family,d=>d.query('UPDATE dis_family_coverage_versions SET digest=$1 WHERE plan_id=$2',['0'.repeat(64),first.plan.id])),error=>error.code==='42501');
 checks.push('reported_navigation_does_not_imply_eligibility_activation_or_access','care_access_cannot_be_labeled_independently_confirmed','unlisted_household_financial_data_rejected','saved_coverage_history_is_append_only_for_application_role');

 // A consequential validation error is shown in text and can be repaired in place.
 const decisionLabel='Receive the official eligibility decision';
 await openDisclosure(page,decisionLabel);
 await page.getByRole('combobox',{name:'Progress for: '+decisionLabel,exact:true}).selectOption('confirmation-recorded');
 await page.getByLabel('Event date for: '+decisionLabel,{exact:true}).fill(today);
 await page.getByRole('combobox',{name:'Evidence source for: '+decisionLabel,exact:true}).selectOption('insurer-contact');
 const before=requests.filter(item=>item.path===coveragePath).length;
 await page.getByRole('button',{name:'Save private checklist',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'An eligibility decision confirmation must refer to an official notice you reviewed.'}).waitFor();
 assert.equal(requests.filter(item=>item.path===coveragePath).length,before);
 assert.equal(await page.getByRole('combobox',{name:'State or District of Columbia',exact:true}).inputValue(),'CT');
 await page.getByRole('combobox',{name:'Progress for: '+decisionLabel,exact:true}).selectOption('pending');
 checks.push('invalid_official_confirmation_identified_in_text_without_network_write','validation_error_preserves_valid_family_choices');
 await page.getByRole('button',{name:'View saved revisions',exact:true}).click();
 await page.getByRole('heading',{name:'Saved revision history',exact:true}).waitFor();
 const historySection=page.getByRole('heading',{name:'Saved revision history',exact:true}).locator('..');assert.equal(await historySection.locator('tbody tr').count(),3);
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export saved checklist',exact:true}).click()]);
 const exportPath=join(out,'connected-'+label+'-coverage-saved.json');await download.saveAs(exportPath);
 const exported=JSON.parse(readFileSync(exportPath,'utf8'));assert.equal(exported.plan.id,first.plan.id);assert.equal(exported.plan.version,3);assert.equal(exported.plan.digest,updated.plan.digest);
 assert.match(exported.notice,/not independently verified/);assert.match(exported.notice,/not an eligibility decision/);
 assert.equal(Object.hasOwn(exported.plan.body,'householdIncome'),false);
 await page.goto(base+'/planning?'+new URLSearchParams({view:'coverage',organizationId:created.id,coverageDraft:nonce}),{waitUntil:'domcontentloaded'});
 await page.getByRole('status').filter({hasText:'That temporary preparation is unavailable or invalid.'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Accept preparation',exact:true}).count(),0);
 checks.push('consumed_preparation_cannot_be_replayed_into_another_draft');
 await page.getByRole('combobox',{name:'Resume checklist',exact:true}).selectOption(first.plan.id);
 await page.getByRole('status').filter({hasText:'Resumed saved revision 3.'}).waitFor();
 await page.goto(base+'/coverage',{waitUntil:'domcontentloaded'});
 await page.getByRole('combobox',{name:'State or District of Columbia',exact:true}).selectOption('MS');
 await page.getByRole('checkbox',{name:'A manageable monthly premium',exact:true}).check();
 await page.getByRole('button',{name:'Carry these choices to my private checklist',exact:true}).click();
 await page.waitForURL('**/planning?**');
 await page.getByRole('heading',{name:'Review preparation from the public guide',exact:true}).waitFor();
 await page.getByRole('button',{name:'Discard preparation',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Temporary preparation discarded.'}).waitFor();
 assert.equal(await page.getByRole('checkbox',{name:'A manageable monthly premium',exact:true}).isChecked(),false);
 await checkBrowserStorage(page);
 const retainedList=await contexts.family.request.get(base+coveragePath+'?organizationId='+created.id);assert.equal((await retainedList.json()).plans.length,1);
 checks.push('discarding_a_second_preparation_changes_no_saved_checklist');
 await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Your coverage checklist',exact:true}).waitFor();
 await page.getByRole('combobox',{name:'Resume checklist',exact:true}).selectOption(first.plan.id);
 await page.getByRole('status').filter({hasText:'Resumed saved revision 3.'}).waitFor();
 await openDisclosure(page,routeLabel);
 assert.equal(await page.getByRole('combobox',{name:'Progress for: '+routeLabel,exact:true}).inputValue(),'reported');
 assert.equal(await page.getByRole('checkbox',{name:'Transportation',exact:true}).isChecked(),true);
 await checkBrowserStorage(page);
 await page.getByRole('heading',{name:'Coverage progress',exact:true}).scrollIntoViewIfNeeded();
 dimensions.push(await noOverflow(page,label+' resumed coverage'));
 images.push(await screenshot(page,'connected-'+label+'-coverage-follow-up.png'));
 checks.push('saved_export_binds_current_revision_with_qualification','reload_and_resume_preserve_real_saved_progress','household_checklist_avoids_hidden_browser_storage');
 return{organizationId:created.id,id:first.plan.id,version:3,digest:updated.plan.digest,export:exportPath,draftExport:draftPath};
}

async function verifyDocumentJourney(pages,contexts,fixture,label,checks,dimensions,images){
 const page=pages.admin,title='Synthetic complete original '+label;
 const payload={title,lane:'evidence',summary:'Synthetic complete-document browser rehearsal.',content:'Synthetic exact source review. This fixture contains no medical or private client content.',purpose:'Test full original custody in shared review',namedUse:'organization_library',classification:'organization',rightsConfirmed:true,rightsNotes:'Synthetic fixture for controlled browser testing.',limitations:'Protocol simulation only; no actual ClamAV or content acceptance.',laneNotes:'Synthetic document. No disease detection or clinical claim.',sourceUrl:'https://example.org/synthetic-document'};
 const draft=await post(contexts.admin,contributionPath,{action:'save-draft',organizationId:fixture.org.id,requestId:crypto.randomUUID(),payload});
 const reopen=async()=>{await page.goto(base+'/planning?'+new URLSearchParams({view:'contributions',organizationId:fixture.org.id}),{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:contributionHeading,exact:true}).waitFor();await page.getByRole('navigation',{name:'Contribution views'}).getByRole('button',{name:'My private drafts',exact:true}).click();await page.locator('.org-records button').filter({hasText:title}).click();await page.getByLabel('Contribution title',{exact:true}).waitFor();};
 await reopen();await openDisclosure(page,'Attach a complete private original');
 await page.getByRole('combobox',{name:'Your archived original',exact:true}).selectOption(fixture.original.id);
 const attached=await actionResponse(page,contributionPath,'attach-original',()=>page.getByRole('button',{name:'Attach original and request scan',exact:true}).click());
 assert.equal(attached.documentStatus.available,false);assert.equal(attached.documentStatus.request.state,'pending');
 await page.getByRole('heading',{name:'Complete retained document',exact:true}).waitFor();
 assert.equal(await page.getByRole('link',{name:'Download exact scanned document',exact:true}).count(),0);
 await page.getByRole('checkbox',{name:'Share this exact saved version with organization members for review. Private draft history stays private.',exact:true}).check();
 await actionResponse(page,contributionPath,'submit',()=>page.getByRole('button',{name:'Submit exact version',exact:true}).click(),409);
 await page.getByRole('alert').filter({hasText:'current clean scanner receipt'}).waitFor();
 checks.push('actual_document_selector_attaches_exact_private_original','queued_scan_does_not_allow_shared_submission_or_download');
 const clean=await runSyntheticDocumentScanner();assert.equal(clean.verdict,'CLEAN');
 await reopen();const link=page.getByRole('link',{name:'Download exact scanned document',exact:true});await link.waitFor();
 const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);const path=join(out,'connected-'+label+'-synthetic-original.pdf');await download.saveAs(path);
 assert.deepEqual(readFileSync(path),documentBytes.get(fixture.original.pathname));
 const privateDenied=await contexts.root.request.get(base+'/api/organizations/contributions/document?'+new URLSearchParams({organizationId:fixture.org.id,id:draft.id,kind:'draft'}));assert.equal(privateDenied.status(),404);
 await page.getByRole('checkbox',{name:'Share this exact saved version with organization members for review. Private draft history stays private.',exact:true}).check();
 const snapshot=await actionResponse(page,contributionPath,'submit',()=>page.getByRole('button',{name:'Submit exact version',exact:true}).click());
 await openContribution(pages.root,fixture,title);const shared=pages.root.getByRole('link',{name:'Download exact scanned document',exact:true});await shared.waitFor();
 const sharedHref=await shared.getAttribute('href');const [sharedDownload]=await Promise.all([pages.root.waitForEvent('download'),shared.click()]);const sharedPath=join(out,'connected-'+label+'-synthetic-shared-original.pdf');await sharedDownload.saveAs(sharedPath);assert.deepEqual(readFileSync(sharedPath),documentBytes.get(fixture.original.pathname));
 const outsider=await contexts.outsider.request.get(base+sharedHref);assert.equal(outsider.status(),404);
 await pages.root.getByRole('heading',{name:'Complete retained document',exact:true}).scrollIntoViewIfNeeded();dimensions.push(await noOverflow(pages.root,label+' complete document'));images.push(await screenshot(pages.root,'connected-'+label+'-complete-document.png'));
 checks.push('protocol_fixture_clean_receipt_allows_exact_byte_private_download','root_cannot_download_another_members_private_draft','explicit_submission_allows_current_member_download_of_exact_scanned_bytes','outside_member_cannot_download_shared_document');
 await post(contexts.admin,contributionPath,{action:'request-document-scan',organizationId:fixture.org.id,id:draft.id,version:attached.version});
 const rejected=await runSyntheticDocumentScanner('REJECTED');assert.equal(rejected.verdict,'REJECTED');
 await openContribution(pages.root,fixture,title);assert.equal(await pages.root.getByRole('link',{name:'Download exact scanned document',exact:true}).count(),0);
 const held=await contexts.root.request.get(base+sharedHref);assert.equal(held.status(),409);
 checks.push('later_rejected_protocol_scan_withholds_existing_shared_document_in_ui_and_service');
 return {scanner:'INJECTED_SCANNER_PROTOCOL_FIXTURE_NOT_REAL_CLAMAV',objectStore:'IN_MEMORY_SYNTHETIC_BYTES_NOT_RAILWAY_ACCEPTANCE',uploadId:fixture.original.id,draftId:draft.id,snapshotId:snapshot.id,sha256:sha256(documentBytes.get(fixture.original.pathname)),state:'blocked_after_rejected_scan'};
}

async function verifyManualHelperJourney(page,context,coverage,label,checks,dimensions,images){
 const today=await page.evaluate(()=>new Date().toISOString().slice(0,10));
 await openDisclosure(page,'Plan and follow up with a helper');
 const section=page.locator('details').filter({has:page.locator('summary').filter({hasText:'Plan and follow up with a helper'})}).first();
 assert.match(await section.innerText(),/Checklist dates use Coordinated Universal Time \(UTC\)/);
 dimensions.push(await checkboxLabelLayout(page,'A manageable monthly premium'),await checkboxLabelLayout(page,'I choose to contact a helper and decide what information to share with them.'));
 checks.push('private_coverage_and_helper_checkboxes_remain_adjacent_to_words_with_usable_label_targets');
 assert.equal(await page.getByRole('button',{name:'Download my conversation brief',exact:true}).isDisabled(),true);
 await page.getByRole('checkbox',{name:'I choose to contact a helper and decide what information to share with them.',exact:true}).check();
 await page.getByRole('combobox',{name:'Helper role to contact',exact:true}).selectOption('assister');
 await page.getByRole('combobox',{name:'Planned contact method',exact:true}).selectOption('phone');
 await page.getByLabel('Helper contact follow-up date',{exact:true}).fill(futureDay(3));
 let saved=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(saved.plan.version,4);assert.equal(saved.plan.body.helperContact.contactDate,'');assert.equal(saved.plan.body.helperContact.response,'not-recorded');
 assert.equal(saved.plan.body.helperContact.choiceDate,today);
 assert.equal(saved.plan.body.steps.help.state,'pending');
 assert.match(await section.innerText(),/Prepared — no contact recorded/);
 await section.locator('summary').first().scrollIntoViewIfNeeded();images.push(await screenshot(page,'connected-'+label+'-helper-prepared.png'));
 const before=requests.length;
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download my conversation brief',exact:true}).click()]);
 const path=join(out,'connected-'+label+'-helper-brief.txt');await download.saveAs(path);
 const brief=readFileSync(path,'utf8');assert.match(brief,/has not sent it/);assert.match(brief,/Who will act next/);assert.doesNotMatch(brief,/responseSource|contactDate|owner_subject|organizationId/);assert.equal(requests.length,before);
 checks.push('helper_contact_requires_explicit_household_choice','preparing_or_exporting_a_brief_does_not_send_or_complete_help','conversation_brief_excludes_private_progress_and_reply_details');
 await page.getByLabel('Date I actually contacted the helper',{exact:true}).fill(today);
 assert.match(await section.innerText(),/Contact reported — reply not recorded/);
 await page.getByRole('combobox',{name:'Helper’s reply about availability',exact:true}).selectOption('waitlisted');
 await page.getByRole('combobox',{name:'Reply source I reviewed',exact:true}).selectOption('phone-conversation');
 await page.getByLabel('Date of the helper’s reply',{exact:true}).fill(today);
 saved=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(saved.plan.version,5);assert.equal(saved.plan.body.helperContact.nextActor,'household');assert.match(await section.innerText(),/Help is not yet available/);
 await section.locator('summary').first().scrollIntoViewIfNeeded();images.push(await screenshot(page,'connected-'+label+'-helper-waitlisted.png'));
 const unavailableHelperOption=page.getByRole('combobox',{name:'Who will act next on helper contact?',exact:true}).locator('option[value="helper"]');
 const unavailableHelperState=await unavailableHelperOption.evaluate(el=>({html:el.outerHTML,disabled:el.disabled,parentDisabled:el.parentElement.disabled}));
 // Playwright's isDisabled() misreports a disabled option inside an enabled
 // fieldset in this runtime (reproduced with a standalone native control).
 // Verify the native property AND real keyboard selection, rather than weaken
 // the requirement or change a correctly disabled production option.
 assert.equal(unavailableHelperState.disabled,true,JSON.stringify(unavailableHelperState));
 const nextActorControl=page.getByRole('combobox',{name:'Who will act next on helper contact?',exact:true});
 await nextActorControl.focus();await page.keyboard.press('End');await page.keyboard.press('Enter');
 assert.equal(await nextActorControl.inputValue(),'household');
 const invalid={...saved.plan.body,helperContact:{...saved.plan.body.helperContact,nextActor:'helper'}};
 await post(context,coveragePath,{action:'save',organizationId:coverage.organizationId,id:coverage.id,version:5,requestId:crypto.randomUUID(),body:invalid},400);
 checks.push('waitlist_remains_unresolved_capacity_and_household_followup','unaccepted_helper_cannot_be_assigned_next_action');
 await page.getByRole('combobox',{name:'Helper’s reply about availability',exact:true}).selectOption('can-help');
 await page.getByRole('combobox',{name:'Who will act next on helper contact?',exact:true}).selectOption('helper');
 saved=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(saved.plan.version,6);assert.equal(saved.plan.body.helperContact.nextActor,'helper');
 assert.match(await section.innerText(),/Helper reply recorded by you/);assert.match(await section.innerText(),/has not authenticated the helper/);
 await section.locator('summary').first().scrollIntoViewIfNeeded();dimensions.push(await noOverflow(page,label+' helper contact'));images.push(await screenshot(page,'connected-'+label+'-helper-contact.png'));
 await page.getByLabel('Date I stopped this contact plan, if applicable',{exact:true}).fill(today);
 saved=await actionResponse(page,coveragePath,'save',()=>page.getByRole('button',{name:'Save private checklist',exact:true}).click());
 assert.equal(saved.plan.version,7);assert.equal(saved.plan.body.helperContact.response,'can-help');assert.equal(await page.getByRole('button',{name:'Download my conversation brief',exact:true}).isDisabled(),true);
 assert.match(await section.innerText(),/Contact plan stopped/);await checkBrowserStorage(page);
 await section.locator('summary').first().scrollIntoViewIfNeeded();images.push(await screenshot(page,'connected-'+label+'-helper-stopped.png'));
 checks.push('recorded_reply_does_not_claim_authenticated_partner_acceptance','stopped_contact_retains_reply_history_and_disables_new_brief');
 return {...coverage,version:saved.plan.version,digest:saved.plan.digest,helperBrief:path,dateContext:{recordDay:today,datePolicy:'UTC',localDay:await page.evaluate(()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}),utcDay:new Date().toISOString().slice(0,10),browserTimeZone:await page.evaluate(()=>Intl.DateTimeFormat().resolvedOptions().timeZone)}};
}

async function verifyIntegrationAcceptanceJourney(pages,contexts,fixture,label,checks,dimensions,images){
 const path='/api/organizations/integrations',url=base+'/fixture/integrations?organizationId='+fixture.org.id;
 await pages.admin.goto(url,{waitUntil:'domcontentloaded'});
 await pages.admin.getByText('Connection acceptance evidence is restricted to the separately verified owner.',{exact:false}).waitFor();
 assert.equal(await pages.admin.getByRole('button',{name:'Run and retain controlled exchange',exact:true}).count(),0);
 const denied={action:'probe',provider:'cms_marketplace',organizationId:fixture.org.id,requestId:crypto.randomUUID(),sanitizedFixture:true,fixture:{state:'TX',year:2027,zipcode:'78701'}};
 await post(contexts.admin,path,denied,403);
 const page=pages.root;await page.goto(url,{waitUntil:'domcontentloaded'});
 const card=page.locator('article').filter({has:page.getByRole('heading',{name:'CMS Marketplace preview',exact:true})});
 await card.getByRole('status').filter({hasText:'No exchange recorded'}).waitFor();
 await card.locator('summary').filter({hasText:'Run a controlled connection check'}).click();
 assert.equal(await card.getByRole('button',{name:'Run and retain controlled exchange',exact:true}).isDisabled(),true);
 await card.getByRole('checkbox',{name:/I have authorized this synthetic test/}).check();
 const probed=await actionResponse(page,path,'probe',()=>card.getByRole('button',{name:'Run and retain controlled exchange',exact:true}).click());
 assert.equal(probed.observation.state,'observed_success');assert.equal(probed.observation.result.data,'synthetic_fixture');
 await card.getByRole('status').filter({hasText:'Exchange observed · owner review pending'}).waitFor();
 await card.locator('summary').filter({hasText:'Record the completed owner review'}).click();
 assert.equal(await card.getByRole('button',{name:'Record scoped acceptance',exact:true}).isDisabled(),true);
 checks.push('connection_acceptance_is_owner_only_in_actual_component_and_service','controlled_probe_requires_explicit_synthetic_consent','successful_fixture_exchange_remains_review_pending');
 // Deliberately fabricated case metadata is confined to this synthetic fixture and never a live acceptance record.
 for(const [,name] of INTEGRATION_CHECKS.cms_marketplace)await card.getByRole('checkbox',{name:'Executed and passed: '+name,exact:true}).check();
 const localDate=new Date(Date.now()-60000);const localValue=new Date(localDate.getTime()-localDate.getTimezoneOffset()*60000).toISOString().slice(0,16);
 await card.getByLabel('Connection case completion time',{exact:true}).fill(localValue);
 await card.getByLabel('Connection evidence path',{exact:true}).fill('docs/assurance/SYNTHETIC-browser-fixture.json');
 await card.getByLabel('Connection evidence SHA-256',{exact:true}).fill(sha256('SYNTHETIC browser case metadata — not real owner review'));
 await card.getByRole('checkbox',{name:/I inspected the referenced evidence/}).check();
 const accepted=await actionResponse(page,path,'accept',()=>card.getByRole('button',{name:'Record scoped acceptance',exact:true}).click());
 assert.equal(accepted.review.evidence_kind,'owner_attestation');await card.getByRole('status').filter({hasText:'Scoped acceptance recorded'}).waitFor();
 assert.match(await card.innerText(),/owner attestation/);
 await card.getByRole('heading',{name:'CMS Marketplace preview',exact:true}).scrollIntoViewIfNeeded();dimensions.push(await noOverflow(page,label+' connection evidence'));images.push(await screenshot(page,'connected-'+label+'-connection-evidence.png'));
 await card.locator('summary').filter({hasText:'Withdraw this acceptance'}).click();
 await actionResponse(page,path,'revoke',()=>card.getByRole('button',{name:'Withdraw acceptance and retain history',exact:true}).click());
 await card.getByRole('status').filter({hasText:'Acceptance withdrawn'}).waitFor();
 await page.reload({waitUntil:'domcontentloaded'});await card.getByRole('status').filter({hasText:'Acceptance withdrawn'}).waitFor();
 checks.push('fixture_owner_attestation_is_separate_from_exchange_observation','withdrawal_persists_and_invalidates_scoped_acceptance');
 return{authBoundary,providerExchange:'INJECTED_SYNTHETIC_ADAPTER_NOT_LIVE',humanReview:'FABRICATED_TEST_METADATA_NOT_OWNER_ACCEPTANCE',observationId:probed.observation.id,reviewId:accepted.review.id,state:'revoked'};
}

let topLevelError=null,sourceChangedDuringRun=[];
try{
 if(publicOnly)receipts.push({label:'native-workstreams',state:'NOT_EXECUTED',reason:'Explicit public-only follow-up; refer to the separate exact-source native acceptance receipt.'});
 for(const {label,context:options,data:fixture} of (publicOnly?[]:fixtures)){
  const checks=[],dimensions=[],images=[],clientErrors=[],contexts={},pages={};
  try{
   for(const role of ['admin','root','reviewer','viewer','outsider','family'])contexts[role]=await contextFor(fixture,role,options);
   for(const role of ['admin','root','viewer','family']){
    pages[role]=await contexts[role].newPage();pages[role].setDefaultTimeout(20000);
    pages[role].on('pageerror',error=>clientErrors.push(error.message));
   }
   const contribution=await verifyContributionJourney(pages,contexts,fixture,label,checks,dimensions,images);
   const document=await verifyDocumentJourney(pages,contexts,fixture,label,checks,dimensions,images);
   let coverage=await verifyCoverageJourney(pages,contexts,fixture,label,checks,dimensions,images);
   coverage=await verifyManualHelperJourney(pages.family,contexts.family,coverage,label,checks,dimensions,images);
   const integrationAcceptance=await verifyIntegrationAcceptanceJourney(pages,contexts,fixture,label,checks,dimensions,images);
   for(const page of Object.values(pages))await page.goto('about:blank');
   await serialized(async()=>{await db.close();db=new PGlite(dbPath);});
   const retained=await as(fixture.family,d=>getCoveragePlan(d,fixture.family,coverage.organizationId,coverage.id));
   assert.equal(retained.version,coverage.version);assert.equal(retained.digest,coverage.digest);
   await pages.family.goto(base+'/planning?'+new URLSearchParams({view:'coverage',organizationId:coverage.organizationId}),{waitUntil:'domcontentloaded'});
   await pages.family.getByRole('heading',{name:'Your coverage checklist',exact:true}).waitFor();
   await pages.family.getByRole('combobox',{name:'Resume checklist',exact:true}).selectOption(coverage.id);
   await pages.family.getByRole('status').filter({hasText:'Resumed saved revision '+coverage.version+'.'}).waitFor();
   await openContribution(pages.root,fixture,contribution.title,'Approved library');
   await pages.root.getByRole('heading',{name:'Historical distribution record — currently on hold',exact:true}).waitFor();
   const record=await as(fixture.root,d=>getContribution(d,fixture.root,fixture.org.id,contribution.snapshot.id,'snapshot'));
   assert.equal(record.digest,contribution.snapshot.digest);assert.equal(record.state,'suspended');assert.equal(record.release.availability.available,false);
   checks.push('persistent_database_restart_retains_private_checklist_and_exact_digest','persistent_restart_retains_immutable_approval_release_and_maintenance_hold');
   assert.deepEqual(clientErrors,[]);assert.deepEqual(serverErrors,[]);assert.deepEqual(outsideRequests,[]);assert.deepEqual(unexpected,[]);
   receipts.push({label:'native-'+label,state:'PASSED',authBoundary,engine:'chromium',device:label==='mobile'?'Pixel 7 emulation':'desktop',checks,dimensions,screenshots:images,contribution,document,coverage,integrationAcceptance,clientErrors});
   console.log('PASS connected native '+label+': '+checks.length+' workflow and boundary checks');
  }catch(error){
   for(const [role,page] of Object.entries(pages))images.push(await screenshot(page,'connected-native-'+label+'-'+role+'-failure.png').catch(()=>null));
   receipts.push({label:'native-'+label,state:'FAILED',authBoundary,checks,dimensions,screenshots:images,error:error.stack||String(error),clientErrors,serverErrors});throw error;
  }finally{for(const context of Object.values(contexts))await context.close();}
 }
 await verifyPublicCandidate(browser,process.env.DIS_E2E_PUBLIC_BASE_URL);
 sourceChangedDuringRun=sourceFiles.filter(path=>sha256(readFileSync(join(appRoot,path)))!==inputs[path]);
 assert.deepEqual(sourceChangedDuringRun,[],'Feature source changed during verification; preserve this run and repeat on a stable candidate.');
}catch(error){topLevelError=error.stack||String(error);throw error;}
finally{
 writeFileSync(join(out,'connected-workstreams-receipt.json'),JSON.stringify({
  state:topLevelError?'FAILED':'PASSED',authBoundary,sourceRevision,workingTreeInputs:inputs,sourceChangedDuringRun,
  policyHashes,bundleSha256:sha256(bundle),cssSha256:sha256(css),observedAt:new Date().toISOString(),
  clerkAcceptance:false,productionDeploymentAcceptance:false,liveDatabase:false,realUserParticipation:false,
  accessibilityConformanceClaim:false,providerCalls:0,externalPublication:false,paidServicesUsed:false,
  database:'Persistent synthetic PGlite with actual migrations003+008+009+011+012+013+014+015 and SET LOCAL ROLE dis_app_safe',
  scope:'Actual native React terminal, contribution and coverage components, production service functions and SQL/RLS; fixture HTTP transport and synthetic identity. Public candidate only if explicitly supplied.',
  outsideRequests,unexpected,serverErrors,requests,receipts,error:topLevelError,
 },null,2));
 await browser.close();await new Promise(resolve=>server.close(resolve));await queue;await db.close();rmSync(dbPath,{recursive:true,force:true});
}
