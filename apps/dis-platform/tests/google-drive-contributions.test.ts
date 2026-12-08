import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,verify} from 'node:crypto';
import {captureDriveSnapshot,driveReadiness,parseDriveLink,DriveIntakeError,DRIVE_MAX_BYTES,DRIVE_BINARY_MAX_BYTES} from '../lib/integrations/google-drive';

const org='11111111-1111-4111-8111-111111111111',file='synthetic_file_001',folder='synthetic_intake_001';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={DIS_GOOGLE_DRIVE_ORGANIZATION_ID:org,DIS_GOOGLE_DRIVE_FOLDER_ID:folder,DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL:'fixture@synthetic-project.iam.gserviceaccount.com',DIS_GOOGLE_DRIVE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}).toString()};
const meta=(overrides:any={})=>({id:file,name:'Synthetic complete document',mimeType:'application/vnd.google-apps.document',modifiedTime:'2026-12-01T10:00:00Z',version:'22',parents:[folder],trashed:false,capabilities:{canDownload:true},...overrides});
const link=`https://docs.google.com/document/d/${file}/edit`;
function transport(options:{before?:any;after?:any;bytes?:string|Uint8Array;failureAt?:number;responseAt?:Record<number,Response>;inspect?:(url:string,init:RequestInit,n:number)=>void}={}){
 let calls=0;const urls:string[]=[];
 const fetcher=async(url:any,init:RequestInit={})=>{const n=++calls,u=String(url);urls.push(u);options.inspect?.(u,init,n);if(options.failureAt===n)throw Error('Synthetic connection interruption');if(options.responseAt?.[n])return options.responseAt[n];
  if(n===1)return Response.json({access_token:'synthetic-temporary-access-token',token_type:'Bearer',expires_in:3600});
  if(n===2)return Response.json(options.before||meta());if(n===3)return new Response((options.bytes||'Complete synthetic text <script>never executed</script>') as BodyInit);return Response.json(options.after||options.before||meta());};
 return{fetcher:fetcher as typeof fetch,urls,count:()=>calls};
}
test('Drive readiness discloses names and booleans, never credentials or live success',()=>{
 const missing=driveReadiness({},org);assert.equal(missing.configured,false);assert.equal(missing.missingVariables.length,4);
 const ready=driveReadiness(env,org);assert.equal(ready.configured,true);assert.equal(ready.organizationBound,true);assert.equal(ready.liveVerified,false);assert.ok(!JSON.stringify(ready).includes('PRIVATE KEY'));assert.ok(!JSON.stringify(ready).includes(env.DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL));
});
test('only canonical HTTPS Drive file links are accepted; no folder or arbitrary URL fetch',()=>{
 for(const value of [link,`https://drive.google.com/file/d/${file}/view`,`https://docs.google.com/spreadsheets/d/${file}/edit`,`https://drive.google.com/open?id=${file}`])assert.equal(parseDriveLink(value).fileId,file);
 for(const value of ['http://drive.google.com/file/d/synthetic_file_001/view','https://drive.google.com.evil.test/file/d/synthetic_file_001/view','https://127.0.0.1/private','https://user:password@drive.google.com/file/d/synthetic_file_001/view','https://drive.google.com/drive/folders/synthetic_file_001','https://docs.google.com/document/d/x/edit','file:///etc/passwd','https://drive.google.com:444/file/d/synthetic_file_001/view'])assert.throws(()=>parseDriveLink(value),DriveIntakeError);
});
test('real RSA assertion signs the least-privilege read request; full text and stable version are hash-bound',async()=>{
 const body='Complete synthetic text with every line.\nNo extraction truncation.';
 const mock=transport({bytes:body,inspect:(url,init,n)=>{
  assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.ok(init.signal);
  if(n===1){assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(init.method,'POST');const token=new URLSearchParams(String(init.body)).get('assertion')!;const [head,payload,signature]=token.split('.');assert.equal(JSON.parse(Buffer.from(head,'base64url').toString()).alg,'RS256');const claim=JSON.parse(Buffer.from(payload,'base64url').toString());assert.equal(claim.iss,env.DIS_GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL);assert.equal(claim.scope,'https://www.googleapis.com/auth/drive.readonly');assert.equal(claim.exp-claim.iat,3600);assert.equal(claim.sub,undefined);assert.ok(verify('RSA-SHA256',Buffer.from(`${head}.${payload}`),publicKey,Buffer.from(signature,'base64url')));}
  else{assert.ok(url.startsWith(`https://www.googleapis.com/drive/v3/files/${file}`));assert.equal((init.headers as any).Authorization,'Bearer synthetic-temporary-access-token');assert.equal(init.method,undefined);}
 }});
 const snapshot=await captureDriveSnapshot(org,link,{env,fetcher:mock.fetcher});assert.equal(snapshot.text,body);assert.equal(snapshot.sha256,createHash('sha256').update(body).digest('hex'));assert.equal(snapshot.version,'22');assert.equal(snapshot.representation,'google_document_text_export');assert.match(snapshot.coverage,/figures/);assert.equal(mock.count(),4);assert.ok(mock.urls[2].includes('/export?mimeType=text%2Fplain'));
});
test('missing configuration and wrong organization make zero outbound calls',async()=>{
 let calls=0;const fetcher=(async()=>{calls++;throw Error();}) as typeof fetch;
 await assert.rejects(captureDriveSnapshot(org,link,{env:{},fetcher}),e=>e instanceof DriveIntakeError&&e.code==='NOT_CONFIGURED');
 await assert.rejects(captureDriveSnapshot('22222222-2222-4222-8222-222222222222',link,{env,fetcher}),e=>e instanceof DriveIntakeError&&e.code==='WRONG_ORGANIZATION');assert.equal(calls,0);
});
test('source outside the exact intake, inaccessible, malformed or changed never yields a snapshot',async()=>{
 const cases=[{before:meta({parents:['other_folder_001']}),code:'OUTSIDE_INTAKE',calls:2},{before:meta({trashed:true}),code:'ACCESS_DENIED',calls:2},{before:meta({capabilities:{canDownload:false}}),code:'ACCESS_DENIED',calls:2},{before:meta({id:'wrong_file_001'}),code:'UNAVAILABLE',calls:2},{before:meta({version:null}),code:'UNAVAILABLE',calls:2},{before:meta({mimeType:'application/vnd.google-apps.shortcut'}),code:'UNSUPPORTED',calls:2},{after:meta({version:'23'}),code:'SOURCE_CHANGED',calls:4},{after:meta({parents:[]}),code:'OUTSIDE_INTAKE',calls:4},{before:meta({size:String(DRIVE_MAX_BYTES+1)}),code:'TOO_LARGE',calls:2}];
 for(const item of cases){const mock=transport(item);await assert.rejects(captureDriveSnapshot(org,link,{env,fetcher:mock.fetcher}),e=>e instanceof DriveIntakeError&&e.code===item.code);assert.equal(mock.count(),item.calls);}
});
test('bounded capture rejects permission failures, redirects, timeout, invalid JSON, invalid UTF-8 and oversized streams',async()=>{
 const cases=[transport({responseAt:{2:new Response('Denied',{status:403})}}),transport({responseAt:{3:new Response(null,{status:302,headers:{Location:'https://unexpected.invalid/'}})}}),transport({failureAt:3}),transport({responseAt:{1:new Response('not json')}}),transport({bytes:new Uint8Array([0xff,0xfe,0xff])}),transport({bytes:'x'.repeat(DRIVE_MAX_BYTES+1)}),transport({responseAt:{3:new Response('',{headers:{'Content-Length':String(DRIVE_MAX_BYTES+1)}})}})];
 for(const mock of cases)await assert.rejects(captureDriveSnapshot(org,link,{env,fetcher:mock.fetcher}),DriveIntakeError);
});
test('binary export is complete private custody, not a text-extraction or safety claim',async()=>{
 const bytes=new Uint8Array([0,1,2,3,254,255]);const mock=transport({before:meta({mimeType:'application/vnd.google-apps.spreadsheet'}),bytes});
 const result=await captureDriveSnapshot(org,link,{env,fetcher:mock.fetcher});assert.equal(result.base64,Buffer.from(bytes).toString('base64'));assert.equal(result.text,undefined);assert.equal(result.bytes,bytes.length);assert.equal(result.representation,'google_spreadsheet_xlsx_export');assert.ok(mock.urls[2].includes('spreadsheetml.sheet'));assert.match(result.coverage,/not the native document/);
});
test('ordinary binary files above text limit retain all bytes and enforce their separate 20MiB bound',async()=>{
 const bytes=Buffer.alloc(DRIVE_MAX_BYTES+3000,42),mock=transport({before:meta({mimeType:'application/pdf',size:String(bytes.length)}),bytes});
 const result=await captureDriveSnapshot(org,link,{env,fetcher:mock.fetcher});assert.deepEqual(Buffer.from(result.base64!,'base64'),bytes);assert.equal(result.bytes,bytes.length);
 const oversized=transport({before:meta({mimeType:'application/pdf',size:String(DRIVE_BINARY_MAX_BYTES+1)})});await assert.rejects(captureDriveSnapshot(org,link,{env,fetcher:oversized.fetcher}),e=>e instanceof DriveIntakeError&&e.code==='TOO_LARGE');assert.equal(oversized.count(),2);
});
