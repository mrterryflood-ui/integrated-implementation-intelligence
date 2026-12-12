import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {createServer} from 'node:net';
import {PGlite} from '@electric-sql/pglite';
import {actOnOrganization} from '../lib/organizations/service';
import {reserveOriginal,claimOriginalToken,completeOriginal,originalForOwner} from '../lib/organizations/storage';
import {actOnContribution,getContribution} from '../lib/organizations/contributions';
import {contributionDocumentStatus} from '../lib/organizations/contribution-documents';
import {createContributionDocumentDownload} from '../lib/organizations/contribution-document-download';
import {scanDocumentBytes,DocumentScanError,DOCUMENT_SCAN_MAX_BYTES,documentScannerConfiguration} from '../lib/organizations/document-scan';
import {processDocumentScan} from '../lib/organizations/document-scan-worker';
import {createContributionDriveIntake} from '../lib/organizations/contribution-drive-intake';
import {createOrganizationObjectUpload} from '../lib/organizations/object-upload';
import {DriveIntakeError,type DriveSnapshot} from '../lib/integrations/google-drive';
import type {Queryable} from '../lib/organizations/database';

const hash=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
const scannerEnv={DIS_CLAMAV_HOST:'127.0.0.1',DIS_CLAMAV_TIMEZONE:'UTC',DIS_CLAMAV_CONFIG_ACCEPTED:'bounded-documents-v1'};
const scannerVersion=(age=3600000)=>'ClamAV 1.4.3/27111/'+new Date(Date.now()-age).toUTCString().replace('GMT','').trim();
const safeScan=(bytes:Buffer)=>scanDocumentBytes(bytes,{env:scannerEnv,exchange:async kind=>kind==='VERSION'?scannerVersion():'stream: OK'});
const form={title:'Synthetic document review',lane:'evidence',summary:'Synthetic full document for privacy and review tests.',content:'Synthetic full review explanation; no scientific finding is claimed.',purpose:'Test exact complete document review',namedUse:'organization_library',classification:'organization',rightsConfirmed:true,rightsNotes:'Synthetic fixture rights only',limitations:'No real provider or participant acceptance.',laneNotes:'Synthetic document, no biological study or clinical claim.',sourceUrl:'https://example.org/synthetic'};

test('migration rejects a preexisting scanner role that can assume another role without rewriting grants',async()=>{
 const db=new PGlite();await db.waitReady;
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN; CREATE ROLE unrelated_document_role NOLOGIN; CREATE ROLE dis_document_scanner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; GRANT unrelated_document_role TO dis_document_scanner');
  await assert.rejects(db.exec(readFileSync('db/014_contribution_documents.sql','utf8')),/existing scanner role is unsafe/);
  assert.equal(((await db.query("SELECT pg_has_role('dis_document_scanner','unrelated_document_role','MEMBER') AS retained")).rows[0] as any).retained,true);
  assert.equal(((await db.query("SELECT to_regclass('public.dis_document_scan_requests') AS table_name")).rows[0] as any).table_name,null);
 }finally{await db.close();}
});

test('bounded scanner protocol classifications never infer clean from missing, stale or malformed evidence',async t=>{
 const bytes=Buffer.from('%PDF synthetic source only');
 await t.test('complete current exact bytes yield scoped clean receipt',async()=>{const r=await safeScan(bytes);assert.equal(r.verdict,'CLEAN');assert.equal(r.sha256,hash(bytes));assert.equal(r.bytes,bytes.length);assert.ok(Date.parse(r.expiresAt)>Date.now());});
 await t.test('a malware or limits finding is rejected',async()=>{const r=await scanDocumentBytes(bytes,{env:scannerEnv,exchange:async k=>k==='VERSION'?scannerVersion():'stream: Heuristics.Limits.Exceeded FOUND'});assert.equal(r.verdict,'REJECTED');});
 await t.test('unconfigured, public or private network hosts are denied',async()=>{for(const host of [undefined,'clamd.example.org','clamd.railway.internal','10.0.0.2'])assert.throws(()=>documentScannerConfiguration({DIS_CLAMAV_HOST:host}),/reviewed local/);await assert.rejects(scanDocumentBytes(bytes,{env:{}}),/operator must verify/);});
 await t.test('old signatures, malformed version and engine change are denied',async()=>{
  await assert.rejects(scanDocumentBytes(bytes,{env:scannerEnv,exchange:async()=>scannerVersion(72*3600000)}),/signatures/);
  await assert.rejects(scanDocumentBytes(bytes,{env:scannerEnv,exchange:async()=> 'ClamAV unknown'}),/identify/);
  let versions=0;await assert.rejects(scanDocumentBytes(bytes,{env:scannerEnv,exchange:async k=>k==='INSTREAM'?'stream: OK':scannerVersion().replace('27111',String(27111+versions++))}),/changed/);
 });
 await t.test('errors and incomplete noncanonical OK are not clean',async()=>{for(const response of ['OK','stream: OK\n','stream: size limit exceeded ERROR','stream: OK extra'])await assert.rejects(scanDocumentBytes(bytes,{env:scannerEnv,exchange:async k=>k==='VERSION'?scannerVersion():response}),/complete accepted/);});
 await t.test('empty and oversized complete files are rejected before network',async()=>{for(const bytes of [Buffer.alloc(0),Buffer.alloc(DOCUMENT_SCAN_MAX_BYTES+1)])await assert.rejects(scanDocumentBytes(bytes,{env:scannerEnv,exchange:async()=>{throw Error('must not call');}}),/20 MiB/);});
});

test('actual loopback TCP uses INSTREAM framing, consumes every byte and rejects a second result record',async t=>{
 const bytes=Buffer.alloc(150001,35);let body=Buffer.alloc(0),commands:string[]=[];let secondRecord=false;
 const server=createServer(socket=>{let buffered=Buffer.alloc(0),kind='';socket.on('data',chunk=>{
  buffered=Buffer.concat([buffered,chunk]);
  if(!kind){const end=buffered.indexOf(0);if(end<0)return;kind=buffered.subarray(0,end).toString();commands.push(kind);buffered=buffered.subarray(end+1);if(kind==='zVERSION'){socket.end(scannerVersion()+'\0');return;}assert.equal(kind,'zINSTREAM');}
  if(kind==='zINSTREAM'){while(buffered.length>=4){const size=buffered.readUInt32BE(0);if(buffered.length<4+size)return;const next=buffered.subarray(4,4+size);buffered=buffered.subarray(4+size);if(!size){if(secondRecord){socket.write('stream: OK\0');setTimeout(()=>socket.end('stream: Synthetic.Test FOUND\0'),5);}else socket.end('stream: OK\0');return;}body=Buffer.concat([body,next]);}}
 });});
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});t.after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));
 const port=(server.address() as any).port,env={...scannerEnv,DIS_CLAMAV_PORT:String(port)};
 const result=await scanDocumentBytes(bytes,{env});assert.equal(result.verdict,'CLEAN');assert.deepEqual(body,bytes);assert.deepEqual(commands,['zVERSION','zINSTREAM','zVERSION']);
 secondRecord=true;await assert.rejects(scanDocumentBytes(bytes,{env}),/single complete result/);
});

test('registered document GET preserves Unicode filenames with safe attachment headers',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'contribution-document-header-'));symlinkSync(join(process.cwd(),'node_modules'),join(directory,'node_modules'),'dir');t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const runtimeEnv:Record<string,string|undefined>=process.env,savedEnv=runtimeEnv.NODE_ENV;runtimeEnv.NODE_ENV='test';t.after(()=>{if(savedEnv===undefined)delete runtimeEnv.NODE_ENV;else runtimeEnv.NODE_ENV=savedEnv;delete (globalThis as any).__documentHeaderFixture;});
 const fixture={filename:'source.pdf',bytes:Buffer.from('Synthetic authorized complete document bytes')};(globalThis as any).__documentHeaderFixture=fixture;
 const routePath=join(directory,'document-download.cjs');
 await build({entryPoints:['app/api/organizations/contributions/document/route.ts'],outfile:routePath,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{name:'document-header-fixture',setup(b){
  b.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'auth',namespace:'document-header-fixture'}));b.onResolve({filter:/organizations\/contribution-document-download$/},()=>({path:'download',namespace:'document-header-fixture'}));
  b.onLoad({filter:/.*/,namespace:'document-header-fixture'},args=>({loader:'js',contents:args.path==='auth'?'export async function auth(){return {userId:"synthetic-document-owner"}}':'export async function downloadContributionDocument(){return globalThis.__documentHeaderFixture}'}));
 }}]});
 const api=createRequire(import.meta.url)(routePath);
 for(const sample of [
  {filename:'患者研究.pdf',fallback:'____.pdf',expanded:'患者研究.pdf'},
  {filename:'source.pdf',fallback:'source.pdf',expanded:'source.pdf'},
  {filename:'O\'Brien (study)*.pdf',fallback:'O\'Brien (study)*.pdf',expanded:'O\'Brien (study)*.pdf'},
  {filename:'report "quoted"\\name\r\nInjected: yes.pdf',fallback:'report _quoted__name__Injected: yes.pdf',expanded:'report "quoted"\\name__Injected: yes.pdf'},
 ]){
  fixture.filename=sample.filename;
  const response=await api.GET(new Request('https://synthetic.test/api/organizations/contributions/document?'+new URLSearchParams({organizationId:randomUUID(),id:randomUUID(),kind:'draft'})));
  assert.equal(response.status,200,sample.filename);assert.deepEqual(Buffer.from(await response.arrayBuffer()),fixture.bytes);
  const disposition=response.headers.get('Content-Disposition')!;assert.match(disposition,/^[\x20-\x7e]+$/);assert.ok(disposition.startsWith('attachment; filename="'+sample.fallback+'"; filename*=UTF-8\'\''));
  const encoded=disposition.split("filename*=UTF-8''")[1];assert.equal(decodeURIComponent(encoded),sample.expanded);assert.doesNotMatch(encoded,/["'()*\\\r\n]/);
  assert.equal(response.headers.get('Content-Type'),'application/octet-stream');assert.equal(response.headers.get('Content-Length'),String(fixture.bytes.length));assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');assert.equal(response.headers.get('Content-Security-Policy'),"sandbox; default-src 'none'");assert.equal(response.headers.get('Injected'),null);
 }
});

test('real SQL document custody, worker scope, scan expiry and shared-download boundary',async t=>{
 const db=new PGlite();await db.waitReady;t.after(()=>db.close());
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');for(const f of ['003_organization_workflow.sql','011_governed_contributions.sql','014_contribution_documents.sql'])await db.exec(readFileSync('db/'+f,'utf8'));
 async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{return db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE dis_app_safe');await tx.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(tx as Queryable);});}
 const routeDirectory=mkdtempSync(join(tmpdir(),'contribution-document-route-'));symlinkSync(join(process.cwd(),'node_modules'),join(routeDirectory,'node_modules'),'dir');t.after(()=>rmSync(routeDirectory,{recursive:true,force:true}));
 const runtimeEnv:Record<string,string|undefined>=process.env,savedEnv=runtimeEnv.NODE_ENV;runtimeEnv.NODE_ENV='test';t.after(()=>{if(savedEnv===undefined)delete runtimeEnv.NODE_ENV;else runtimeEnv.NODE_ENV=savedEnv;delete (globalThis as any).__documentLegacyFixture;});
 (globalThis as any).__documentLegacyFixture={actor:'reviewer',transaction:as};
 const legacyPath=join(routeDirectory,'original-download.cjs');
 await build({entryPoints:['app/api/organizations/uploads/download/route.ts'],outfile:legacyPath,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{name:'document-legacy-auth-and-real-sql',setup(b){
  b.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'auth',namespace:'document-fixture'}));b.onResolve({filter:/organizations\/database$/},()=>({path:'database',namespace:'document-fixture'}));
  b.onLoad({filter:/.*/,namespace:'document-fixture'},args=>({loader:'js',contents:args.path==='auth'?'export async function auth(){return {userId:globalThis.__documentLegacyFixture.actor}}':'export const inOrganizationTransaction=(actor,work)=>globalThis.__documentLegacyFixture.transaction(actor,work)'}));
 }}]});
 const legacyApi=createRequire(import.meta.url)(legacyPath);
 const org:any=await as('author',q=>actOnOrganization(q,'author',{action:'create',name:'Document fixture organization',displayName:'Synthetic author'}));
 await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,'reviewer','Synthetic reviewer','contributor')",[org.id]);
 const act=(actor:string,p:any)=>as(actor,q=>actOnContribution(q,actor,{organizationId:org.id,...p}));
 const content=Buffer.from('%PDF-1.7 Synthetic complete PDF bytes; not an actual medical document.');
 const reservation:any=await as('author',q=>reserveOriginal(q,'author',org.id,'source.pdf',content.length,'railway'));
 await as('author',q=>claimOriginalToken(q,'author',org.id,reservation.id,reservation.pathname));
 await as('author',q=>completeOriginal(q,'author',org.id,reservation.id,{pathname:reservation.pathname,size:content.length,contentType:'application/pdf',sha256:hash(content)}));
 let d:any=await act('author',{action:'save-draft',payload:form});
 const store={get:async()=>({stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(content);c.close();}}),pathname:reservation.pathname,size:content.length,contentType:'application/pdf',sha256:hash(content)})};
 const download=createContributionDocumentDownload({transaction:as,store});
 let initialScan:any,snapshot:any;
 const legacyDownload=()=>legacyApi.GET(new Request('https://synthetic.test/api/organizations/uploads/download?'+new URLSearchParams({organizationId:org.id,id:reservation.id})));
 const worker=async(scan= safeScan)=>{await db.exec('SET ROLE dis_document_scanner');try{return await processDocumentScan(db as Queryable,{store,scan});}finally{await db.exec('RESET ROLE');}};
 await t.test('another account cannot attach or read the private original',async()=>{await assert.rejects(act('reviewer',{action:'attach-original',id:d.id,version:d.version,uploadId:reservation.id}),/unavailable/);await assert.rejects(as('reviewer',q=>originalForOwner(q,org.id,reservation.id,'reviewer')),/unavailable/);});
 await t.test('attachment queues a scan but cannot submit, download or forge clean',async()=>{
  d=await act('author',{action:'attach-original',id:d.id,version:d.version,uploadId:reservation.id});assert.equal(d.documentStatus.available,false);assert.equal(d.documentStatus.request.state,'pending');
  await assert.rejects(act('author',{action:'submit',id:d.id,version:d.version,shareConfirmed:true}),/current clean/);
  await assert.rejects(download('author',org.id,d.id,'draft'),/current clean/);
  await assert.rejects(as('author',q=>q.query("UPDATE dis_organization_uploads SET scan_state='CLEAN' WHERE id=$1",[reservation.id])));
  await assert.rejects(as('author',q=>q.query('INSERT INTO dis_document_scan_receipts DEFAULT VALUES')));
  assert.equal((await legacyDownload()).status,404);
  // PGlite connects as the test superuser before SET LOCAL ROLE; that session
  // can SET ROLE regardless of current role, so inspect actual app membership.
  assert.equal(((await db.query("SELECT pg_has_role('dis_app_safe','dis_document_scanner','MEMBER') AS allowed")).rows[0] as any).allowed,false);
 });
 await t.test('scoped worker records exact bytes; repeated same queue does not rescan',async()=>{initialScan=await worker();assert.equal(initialScan.verdict,'CLEAN');assert.equal((await worker()).state,'idle');const status=await as('author',q=>contributionDocumentStatus(q,org.id,'author',d.payload.document));assert.equal(status?.available,true);});
 await t.test('scanner receipt is immutable and worker cannot approve a contribution',async()=>{
  await db.exec('SET ROLE dis_document_scanner');try{await assert.rejects(db.query("UPDATE dis_document_scan_receipts SET verdict='CLEAN' WHERE id=$1",[initialScan.receiptId]));await assert.rejects(db.query('INSERT INTO dis_contribution_approvals DEFAULT VALUES'));}finally{await db.exec('RESET ROLE');}
  await assert.rejects(db.query("UPDATE dis_document_scan_receipts SET expires_at=expires_at+interval '1 hour' WHERE id=$1",[initialScan.receiptId]),/immutable/);
 });
 await t.test('exact clean attachment submits and becomes downloadable to current members only',async()=>{
  snapshot=await act('author',{action:'submit',id:d.id,version:d.version,shareConfirmed:true});assert.equal(snapshot.payload.document.sha256,hash(content));assert.deepEqual((await download('reviewer',org.id,snapshot.id,'snapshot')).bytes,content);
  await assert.rejects(download('outsider',org.id,snapshot.id,'snapshot'));
  // The generic originals route calls this same function: metadata visibility
  // from sharing does not turn a reviewer into the original's owner.
  await assert.rejects(as('reviewer',q=>originalForOwner(q,org.id,reservation.id,'reviewer')),/unavailable/);
  assert.equal((await legacyDownload()).status,404);
 });
 await t.test('complete-byte corruption is withheld before any download response',async()=>{
  const corrupt=createContributionDocumentDownload({transaction:as,store:{get:async()=>({...await store.get(),stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(Buffer.alloc(content.length,1));c.close();}})})}});
  await assert.rejects(corrupt('reviewer',org.id,snapshot.id,'snapshot'),/fingerprint/);
 });
 await t.test('a subsequent rejected scan immediately blocks old approved bytes and shared download',async()=>{
  await act('author',{action:'request-document-scan',id:d.id,version:d.version});
  const rejected=await worker(bytes=>scanDocumentBytes(bytes,{env:scannerEnv,exchange:async k=>k==='VERSION'?scannerVersion():'stream: Synthetic.Test FOUND'}));assert.equal(rejected.verdict,'REJECTED');
  await assert.rejects(download('reviewer',org.id,snapshot.id,'snapshot'),/current clean/);
  await assert.rejects(as('reviewer',q=>originalForOwner(q,org.id,reservation.id,'reviewer')),/unavailable/);
  assert.equal((await legacyDownload()).status,404);
  await assert.rejects(act('author',{action:'submit',id:d.id,version:d.version,shareConfirmed:true}),/current clean/);
 });
 await t.test('unavailable scanner retains a distinct failed receipt and no success',async()=>{
  await act('author',{action:'request-document-scan',id:d.id,version:d.version});const result=await worker(async()=>{throw new DocumentScanError('SCANNER_UNAVAILABLE','Synthetic outage');});assert.equal(result.state,'failed');assert.equal(result.verdict,'UNAVAILABLE');
  const detail:any=await as('author',q=>getContribution(q,'author',org.id,d.id,'draft'));assert.equal(detail.documentStatus.available,false);assert.equal(detail.documentStatus.receipt.failure_code,'SCANNER_UNAVAILABLE');
 });
 await t.test('expiry cannot leave a previously clean document available',async()=>{
  await act('author',{action:'request-document-scan',id:d.id,version:d.version});
  await worker(async bytes=>{const result=await safeScan(bytes);return {...result,expiresAt:result.scannedAt};});
  await assert.rejects(download('reviewer',org.id,snapshot.id,'snapshot'),/current clean/);
  await assert.rejects(as('reviewer',q=>originalForOwner(q,org.id,reservation.id,'reviewer')),/unavailable/);
  assert.equal((await legacyDownload()).status,404);
 });
 await t.test('membership revocation and withdrawal also hold a fresh clean original',async()=>{
  await act('author',{action:'request-document-scan',id:d.id,version:d.version});await worker();
  await db.query("UPDATE dis_organization_members SET active=false WHERE organization_id=$1 AND subject_id='reviewer'",[org.id]);await assert.rejects(download('reviewer',org.id,snapshot.id,'snapshot'));assert.equal((await legacyDownload()).status,404);
  await db.query("UPDATE dis_organization_members SET active=true WHERE organization_id=$1 AND subject_id='reviewer'",[org.id]);
  await act('author',{action:'withdraw',id:snapshot.id,stateVersion:snapshot.state_version,digest:snapshot.digest,reason:'Synthetic consent withdrawal.'});await assert.rejects(download('reviewer',org.id,snapshot.id,'snapshot'),/withdrawn/);
 });
 await t.test('Drive binary custody uses original archive, survives source relinking, and rechecks permission before download',async()=>{
  const bytes=Buffer.alloc(300000,42),frozen:DriveSnapshot={fileId:'synthetic_drive_pdf_001',name:'Synthetic full PDF',mimeType:'application/pdf',version:'42',modifiedTime:new Date().toISOString(),capturedAt:new Date().toISOString(),sha256:hash(bytes),bytes:bytes.length,representation:'original_bytes',representationMime:'application/pdf',coverage:'Complete synthetic binary fixture, not an actual document.',base64:bytes.toString('base64')};
  const objects=new Map<string,{bytes:Buffer;receipt:any}>();
  const objectStore={putFile:async(path:string,spool:any,type:string)=>{const stored=readFileSync(spool.path);assert.deepEqual(stored,bytes);const receipt={pathname:path,size:stored.length,contentType:type,sha256:hash(stored)};objects.set(path,{bytes:stored,receipt});return receipt;},head:async(path:string)=>objects.get(path)!.receipt,get:async(path:string)=>{const item=objects.get(path)!;return {...item.receipt,stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(item.bytes);c.close();}})};}};
  const uploader=createOrganizationObjectUpload({transaction:as,store:objectStore,configured:()=>true,trusted:()=>true});
  const capture=createContributionDriveIntake({transaction:as,capture:async()=>frozen,upload:uploader.upload});
  const start:any=await act('author',{action:'save-draft',payload:{...form,sourceUrl:'https://drive.google.com/file/d/synthetic_drive_pdf_001/view'}});
  let captured:any=await capture('author',{action:'import-drive',organizationId:org.id,id:start.id,version:start.version});
  assert.equal(captured.payload.source.snapshot.base64,undefined);assert.equal(captured.payload.source.snapshot.originalUploadId,captured.payload.document.uploadId);assert.ok(JSON.stringify(captured.payload).length<20000);assert.equal(captured.documentStatus.available,false);
  await assert.rejects(act('author',{action:'save-draft',id:captured.id,version:captured.version,payload:{...form,sourceUrl:'https://example.org/relinked'}}),/Remove the attached Drive original/);
  const originalId=captured.payload.document.uploadId;
  captured=await act('author',{action:'remove-original',id:captured.id,version:captured.version});
  captured=await act('author',{action:'attach-original',id:captured.id,version:captured.version,uploadId:originalId});assert.equal(captured.payload.source.snapshot.version,'42');
  await db.exec('SET ROLE dis_document_scanner');try{assert.equal((await processDocumentScan(db as Queryable,{store:objectStore,scan:safeScan})).verdict,'CLEAN');}finally{await db.exec('RESET ROLE');}
  const valid=captured.payload,forged={...valid,source:{url:'https://example.org/relinked',status:'link_only'}};
  captured=(await as('author',q=>q.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 RETURNING *',[JSON.stringify(forged),captured.id]))).rows[0];
  await assert.rejects(act('author',{action:'submit',id:captured.id,version:captured.version,shareConfirmed:true}),/immutable captured provenance/);
  captured=await act('author',{action:'attach-original',id:captured.id,version:captured.version,uploadId:originalId});
  const submitted:any=await act('author',{action:'submit',id:captured.id,version:captured.version,shareConfirmed:true});
  const download=createContributionDocumentDownload({transaction:as,store:objectStore,capture:async()=>frozen});assert.deepEqual((await download('reviewer',org.id,submitted.id,'snapshot')).bytes,bytes);
  const changed=createContributionDocumentDownload({transaction:as,store:objectStore,capture:async()=>({...frozen,version:'43'})});await assert.rejects(changed('reviewer',org.id,submitted.id,'snapshot'),/Drive source changed/);
  const revoked=createContributionDocumentDownload({transaction:as,store:objectStore,capture:async()=>{throw new DriveIntakeError('ACCESS_DENIED','Synthetic service-account permission revoked.');}});await assert.rejects(revoked('reviewer',org.id,submitted.id,'snapshot'),/permission revoked/);
 });
});
