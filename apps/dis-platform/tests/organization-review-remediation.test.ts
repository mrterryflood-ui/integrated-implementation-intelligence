import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import JSZip from 'jszip';
import {inspectOfficeZip} from '../lib/organizations/imports';
import {organizationCouncilResearchQuery} from '../lib/organizations/council';
import {createOrganization} from '../lib/organizations/service';
import {reserveOriginal} from '../lib/organizations/storage';
import {bootstrapConfig,emailInviteFingerprint,normalizeVerifiedEmail,provisionVerifiedOrganizationLogin,verifiedPrimaryEmail} from '../lib/organizations/onboarding';

const setup=async()=>{
 const db=new PGlite();await db.waitReady;
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN;');
 await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
 await db.exec(readFileSync('db/004_verified_email_invites.sql','utf8'));
 const as=async<T>(subject:string,callback:(db:PGlite)=>Promise<T>)=>{
  await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');
  try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[subject]);const val=await callback(db);await db.exec('COMMIT');return val;}
  catch(e){await db.exec('ROLLBACK');throw e;}
 };
 return {db,as};
};
test('provider searches actual planning question, not transfer preamble',()=>{
 const q=organizationCouncilResearchQuery({target:{title:'Youth workforce proposal'},stakeholderProposal:{sections:{question:'How can a youth mentoring program build an adult career bridge?',scope:'Austin Texas',funding:'workforce grants'}}});
 assert.match(q,/^How can a youth/);assert.match(q,/Austin Texas/);assert.match(q,/workforce grants/);
 assert.doesNotMatch(q,/Review needs, gaps/);
 assert.throws(()=>organizationCouncilResearchQuery({target:{},stakeholderProposal:{sections:{}}}));
});
test('malformed Office archive with hidden additional central entries is rejected before parsing',async()=>{
 const zip=new JSZip();zip.file('word/document.xml','<root>okay</root>');zip.file('word/_rels/document.xml.rels','<Relationships/>');zip.file('[Content_Types].xml','<Types/>');
 const good=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
 assert.ok(inspectOfficeZip(good).names.length>=3);
 const altered=Buffer.from(good);let eocd=-1;for(let i=altered.length-22;i>altered.length-65557&&i>=0;i--){if(altered.readUInt32LE(i)===0x06054b50){eocd=i;break;}}
 assert.ok(eocd>0);const count=altered.readUInt16LE(eocd+10);
 altered.writeUInt16LE(count-1,eocd+10);altered.writeUInt16LE(count-1,eocd+8);
 assert.throws(()=>inspectOfficeZip(altered),/directory count or size/);
 // An attacker can also understate both the entry count and total central-directory
 // byte size. The remaining uninspected entry must not reach a downstream parser.
 const understated=Buffer.from(good);const directoryOffset=understated.readUInt32LE(eocd+16);
 let cursor=directoryOffset;const centralLengths:number[]=[];
 for(let j=0;j<count;j++){assert.equal(understated.readUInt32LE(cursor),0x02014b50);const length=46+understated.readUInt16LE(cursor+28)+understated.readUInt16LE(cursor+30)+understated.readUInt16LE(cursor+32);centralLengths.push(length);cursor+=length;}
 understated.writeUInt16LE(count-1,eocd+10);understated.writeUInt16LE(count-1,eocd+8);
 understated.writeUInt32LE(understated.readUInt32LE(eocd+12)-centralLengths.at(-1)!,eocd+12);
 assert.throws(()=>inspectOfficeZip(understated),/Archive exceeds safe extraction bounds/);
});
test('verified primary Clerk email is required; secondary/unverified identities cannot claim an invitation',()=>{
 const user={primaryEmailAddressId:'a',emailAddresses:[{id:'a',emailAddress:'Andre.Patterson@100blackmenaustin.org',verification:{status:'verified'}},{id:'b',emailAddress:'other@example.com',verification:{status:'verified'}}]};
 assert.equal(verifiedPrimaryEmail(user),'andre.patterson@100blackmenaustin.org');
 assert.equal(verifiedPrimaryEmail({...user,primaryEmailAddressId:'c'}),null);
 assert.equal(verifiedPrimaryEmail({...user,emailAddresses:[{id:'a',emailAddress:'andre.patterson@100blackmenaustin.org',verification:{status:'unverified'}}]}),null);
 assert.equal(normalizeVerifiedEmail('bad'),null);
 assert.equal(emailInviteFingerprint('PERSON@EXAMPLE.ORG'),emailInviteFingerprint('person@example.org'));
 assert.equal(bootstrapConfig({DIS_BOOTSTRAP_ENABLED:'approved',DIS_BOOTSTRAP_PLANNER_EMAIL:'planner@example.org',DIS_BOOTSTRAP_ORGANIZATION_NAME:'Community Partnership',DIS_BOOTSTRAP_MEMBER_EMAILS:'a@example.org,b@example.org'})?.roster.length,2);
 assert.equal(bootstrapConfig({DIS_BOOTSTRAP_ENABLED:'approved',DIS_BOOTSTRAP_PLANNER_EMAIL:'planner@example.org',DIS_BOOTSTRAP_ORGANIZATION_NAME:'Community Partnership',DIS_BOOTSTRAP_MEMBER_EMAILS:'a@example.org,A@example.org'}),null);
});
test('approved verified emails join as contributors, with no admin or decision authority; wrong email and revocation fail closed',async()=>{
 const {db,as}=await setup();
 const env={DIS_BOOTSTRAP_ENABLED:'approved',DIS_BOOTSTRAP_ORGANIZATION_NAME:'100 Black Men of Austin',DIS_BOOTSTRAP_PLANNER_EMAIL:'planner@example.org',DIS_BOOTSTRAP_MEMBER_EMAILS:'andre@example.org,nic@example.org,elijah@example.org,justin@example.org'};
 try{
  const result=await as('planner',q=>provisionVerifiedOrganizationLogin(q,'planner','Lead planner','planner@example.org',env));
  assert.equal(result.bootstrapCreated,true);
  assert.equal((await as('planner',q=>provisionVerifiedOrganizationLogin(q,'planner','Lead planner','planner@example.org',env))).bootstrapCreated,false);
  const orgs=await as('planner',q=>q.query<{id:string}>("SELECT id FROM dis_organizations WHERE created_by='planner'"));assert.equal(orgs.rows.length,1);const org=orgs.rows[0].id;
  const unauthorized=await as('attacker',q=>provisionVerifiedOrganizationLogin(q,'attacker','Attacker','wrong@example.org',env));assert.equal(unauthorized.joined,0);
  const outsider=await as('attacker',q=>q.query("SELECT * FROM dis_organization_members WHERE organization_id=$1",[org]));assert.equal(outsider.rows.length,0);
  const admit=await as('nic-subject',q=>provisionVerifiedOrganizationLogin(q,'nic-subject','Nic','NIC@EXAMPLE.ORG',env));assert.equal(admit.joined,1);
  const membership=await as('nic-subject',q=>q.query<{role:string;active:boolean}>("SELECT role,active FROM dis_organization_members WHERE organization_id=$1 AND subject_id='nic-subject'",[org]));
  assert.deepEqual(membership.rows.map(x=>x.role),['contributor']);
  const authorities=await as('nic-subject',q=>q.query('SELECT * FROM dis_organization_authority WHERE organization_id=$1',[org]));assert.equal(authorities.rows.length,0);
  await assert.rejects(as('attacker',q=>q.query("SELECT dis_redeem_verified_email_invites($1,$2,$3)",[emailInviteFingerprint('nic@example.org'),'nic-subject','Nic'])),/Invalid verified invitation context/);
  await as('planner',q=>q.query("UPDATE dis_organization_members SET active=false WHERE organization_id=$1 AND subject_id='nic-subject'",[org]));
  const after=await as('nic-subject',q=>provisionVerifiedOrganizationLogin(q,'nic-subject','Nic','nic@example.org',env));assert.equal(after.joined,0);
  const a=await as('andre-subject',q=>provisionVerifiedOrganizationLogin(q,'andre-subject','Andre','andre@example.org',env));assert.equal(a.joined,1);
  const b=await as('elijah-subject',q=>provisionVerifiedOrganizationLogin(q,'elijah-subject','Elijah','elijah@example.org',env));assert.equal(b.joined,1);
  const c=await as('justin-subject',q=>provisionVerifiedOrganizationLogin(q,'justin-subject','Justin','justin@example.org',env));assert.equal(c.joined,1);
 }finally{await db.close();}
});
test('registered organization GET preserves authenticated identity and RLS across absent, empty, forged and selected organization parameters',async()=>{
 const {db,as}=await setup(),globals=globalThis as any;
 const env:Record<string,string|undefined>={NODE_ENV:'test',DIS_HOST_PRODUCTION:undefined,VERCEL_ENV:undefined,DIS_DATABASE_URL:'postgresql://fixture:fixture@synthetic.internal/fixture',DIS_DATABASE_APPROVED_HOST:'synthetic.internal',DIS_BOOTSTRAP_ENABLED:undefined,DIS_BOOTSTRAP_PLANNER_EMAIL:undefined,DIS_BOOTSTRAP_ORGANIZATION_NAME:undefined,DIS_BOOTSTRAP_MEMBER_EMAILS:undefined};
 const previous=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
 mkdirSync('test-results',{recursive:true});const directory=mkdtempSync(join(process.cwd(),'test-results/organization-get-review-'));
 let actor:string|null='alice',verifiedEmail='alice@example.org',emailVerified=true,connections=0,currentUsers=0,externalCalls=0,unsafeRole=false,fixtureInstalled=false;
 try{
  for(const[key,value]of Object.entries(env))if(value===undefined)delete process.env[key];else process.env[key]=value;
  const own=await as('alice',q=>createOrganization(q,'alice','Synthetic organization A','Alice'));
  const other=await as('outsider',q=>createOrganization(q,'outsider','Synthetic organization B','Outside'));
  await as('alice',q=>q.query('INSERT INTO dis_organization_email_invites(organization_id,email_fingerprint,approved_by) VALUES($1,$2,$3)',[own.id,emailInviteFingerprint('bob@example.org'),'alice']));
  // Keep the production transaction wrapper: replace only Clerk and pg transport.
  // Every real SQL query runs under the restricted role and actual RLS schema.
  assert.equal(Object.hasOwn(globals,'__organizationGetReviewFixture'),false,'The fixed transport hook must not overwrite an existing fixture');
  globals.__organizationGetReviewFixture={
   auth:()=>({userId:actor}),
   currentUser:()=>{currentUsers++;return {firstName:'Synthetic',lastName:'Member',primaryEmailAddressId:'primary',emailAddresses:[{id:'primary',emailAddress:verifiedEmail,verification:{status:emailVerified?'verified':'unverified'}}]};},
   connect:async()=>{connections++;await db.exec('SET ROLE dis_app_safe');return {
    query:async(sql:string,values?:any[])=>sql==='SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user'&&unsafeRole?{rows:[{rolsuper:false,rolbypassrls:true}]}:db.query(sql,values),
    release:()=>{},
   };},end:async()=>{await db.exec('RESET ROLE');},
  };fixtureInstalled=true;
  globalThis.fetch=async()=>{externalCalls++;throw Error('Unexpected external request in synthetic organization test');};
  const outfile=join(directory,'route.cjs');
  await build({entryPoints:['app/api/organizations/route.ts'],outfile,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'organization-get-identity-and-pg-transport',setup(builder){
    builder.onResolve({filter:/^@clerk\/nextjs\/server$|^pg$/},args=>({path:args.path,namespace:'organization-get-fixture'}));
    builder.onLoad({filter:/.*/,namespace:'organization-get-fixture'},args=>({loader:'js',contents:args.path==='pg'
     ? 'export class Pool {async connect(){return globalThis.__organizationGetReviewFixture.connect()} async end(){await globalThis.__organizationGetReviewFixture.end()}}'
     : 'export async function auth(){return globalThis.__organizationGetReviewFixture.auth()} export async function currentUser(){return globalThis.__organizationGetReviewFixture.currentUser()}'}));
   },
  }]});
  const api=createRequire(import.meta.url)(outfile) as {GET:(request:Request)=>Promise<Response>};
  const get=(query='')=>api.GET(new Request('https://synthetic.example/api/organizations'+query));
  actor=null;
  for(const query of ['', '?organizationId=', '?organizationId='+own.id])assert.equal((await get(query)).status,401);
  assert.equal(connections,0,'Neither URL branch may reach the database before authentication');assert.equal(currentUsers,0);
  actor='alice';
  for(const query of ['', '?organizationId=']){const response=await get(query);assert.equal(response.status,200);assert.deepEqual((await response.json()).organizations.map((row:any)=>row.id),[own.id]);}
  assert.equal((await get('?organizationId='+own.id)).status,200);
  actor='outsider';verifiedEmail='wrong@example.org';
  const forged=await (await get('?subjectId=alice&email=bob%40example.org&organizationId=')).json();
  assert.deepEqual(forged.organizations.map((row:any)=>row.id),[other.id],'Browser identity/email parameters cannot redeem someone else\'s invitation or change the transaction subject');
  for(const suffix of ['', '&recordId='+own.id, '&historyId='+own.id, '&channelId='+own.id])assert.equal((await get('?organizationId='+own.id+'&subjectId=alice'+suffix)).status,404);
  actor='bob';verifiedEmail='bob@example.org';emailVerified=false;
  assert.deepEqual((await (await get()).json()).organizations,[],'An unverified server-side primary email cannot redeem an invitation');
  emailVerified=true;
  const admitted=await (await get()).json();assert.deepEqual(admitted.organizations.map((row:any)=>({id:row.id,role:row.role})),[{id:own.id,role:'contributor'}]);
  assert.equal((await get('?organizationId='+own.id)).status,200);
  await as('alice',q=>q.query('UPDATE dis_organization_members SET active=false WHERE organization_id=$1 AND subject_id=$2',[own.id,'bob']));
  for(const query of ['', '?organizationId='])assert.deepEqual((await (await get(query)).json()).organizations,[],'List/onboarding cannot reactivate revoked membership');
  assert.equal((await get('?organizationId='+own.id)).status,404);
  actor='alice';unsafeRole=true;const beforeCurrentUsers=currentUsers;
  for(const query of ['', '?organizationId='+own.id])assert.equal((await get(query)).status,503);
  assert.equal(currentUsers,beforeCurrentUsers,'A BYPASSRLS database role is rejected before either operation executes');
  assert.equal(externalCalls,0);
 }finally{
  globalThis.fetch=originalFetch;if(fixtureInstalled)delete globals.__organizationGetReviewFixture;
  for(const[key,value]of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
test('expired token-free reservations release quota under organization lock',async()=>{
 const {db,as}=await setup();
 try{
  const org:any=await as('planner',q=>createOrganization(q,'planner','Test organization','Planner'));
  await as('planner',q=>q.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,'member','Member','contributor')",[org.id]));
  const first:any=await as('member',q=>reserveOriginal(q,'member',org.id,'first.pdf',20*1024*1024));
  const before=await as('member',q=>q.query<{n:string}>('SELECT dis_org_storage_usage($1) AS n',[org.id]));assert.equal(Number(before.rows[0].n),20*1024*1024);
  await as('member',q=>q.query("UPDATE dis_organization_uploads SET expires_at=now()-interval '1 minute' WHERE id=$1",[first.id]));
  const second:any=await as('member',q=>reserveOriginal(q,'member',org.id,'second.pdf',15*1024*1024));
  const after=await as('member',q=>q.query<{n:string}>('SELECT dis_org_storage_usage($1) AS n',[org.id]));
  assert.equal(Number(after.rows[0].n),15*1024*1024);
  const state=await as('member',q=>q.query<{status:string}>('SELECT status FROM dis_organization_uploads WHERE id=$1',[first.id]));assert.equal(state.rows[0].status,'REJECTED');
  assert.ok(second.id);
 }finally{await db.close();}
});
