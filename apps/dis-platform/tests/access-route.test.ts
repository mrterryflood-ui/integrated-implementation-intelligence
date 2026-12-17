import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import {createOrganization} from '../lib/organizations/service';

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
test('membership POST enforces verified review and denies self-admission with real RLS',async()=>{
 const {db,as}=await setup(),globals=globalThis as any;
 const env:Record<string,string|undefined>={NODE_ENV:'test',DIS_HOST_PRODUCTION:undefined,VERCEL_ENV:undefined,DIS_DATABASE_URL:'postgresql://fixture:fixture@synthetic.internal/fixture',DIS_DATABASE_APPROVED_HOST:'synthetic.internal',DIS_BOOTSTRAP_ENABLED:undefined,DIS_BOOTSTRAP_PLANNER_EMAIL:undefined,DIS_BOOTSTRAP_ORGANIZATION_NAME:undefined,DIS_BOOTSTRAP_MEMBER_EMAILS:undefined};
 const previous=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]])),originalFetch=globalThis.fetch;
 mkdirSync('test-results',{recursive:true});const directory=mkdtempSync(join(process.cwd(),'test-results/organization-post-review-'));
 let actor:string|null='alice',verifiedEmail='alice@example.org',emailVerified=true,connections=0,currentUsers=0,externalCalls=0,unsafeRole=false,fixtureInstalled=false;
 try{
  for(const[key,value]of Object.entries(env))if(value===undefined)delete process.env[key];else process.env[key]=value;
  const own=await as('alice',q=>createOrganization(q,'alice','Synthetic organization A','Alice'));
  // Keep the production transaction wrapper: replace only Clerk and pg transport.
  // Every real SQL query runs under the restricted role and actual RLS schema.
  assert.equal(Object.hasOwn(globals,'__organizationGetReviewFixture'),false,'The fixed transport hook must not overwrite an existing fixture');
  globals.__organizationGetReviewFixture={
   auth:()=>({userId:actor}),
   currentUser:()=>{currentUsers++;return {id:actor,firstName:'Synthetic',lastName:'Member',primaryEmailAddressId:'primary',emailAddresses:[{id:'primary',emailAddress:verifiedEmail,verification:{status:emailVerified?'verified':'unverified'}}]};},
   connect:async()=>{connections++;await db.exec('SET ROLE dis_app_safe');return {
    query:async(sql:string,values?:any[])=>sql==='SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user'&&unsafeRole?{rows:[{rolsuper:false,rolbypassrls:true}]}:db.query(sql,values),
    release:()=>{},
   };},end:async()=>{await db.exec('RESET ROLE');},
  };fixtureInstalled=true;
  globalThis.fetch=async()=>{externalCalls++;throw Error('Unexpected external request in synthetic organization test');};
  const outfile=join(directory,'route.cjs');
  await build({entryPoints:['app/api/organizations/reviewed/route.ts'],outfile,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{
   name:'organization-get-identity-and-pg-transport',setup(builder){
    builder.onResolve({filter:/^@clerk\/nextjs\/server$|^pg$/},args=>({path:args.path,namespace:'organization-get-fixture'}));
    builder.onLoad({filter:/.*/,namespace:'organization-get-fixture'},args=>({loader:'js',contents:args.path==='pg'
     ? 'export class Pool {async connect(){return globalThis.__organizationGetReviewFixture.connect()} async end(){await globalThis.__organizationGetReviewFixture.end()}}'
     : 'export async function clerkClient(){return {users:{getUser:async id=>({id,primaryEmailAddressId:1,emailAddresses:[{id:1,emailAddress:"user@example.org",verification:{status:"verified"}}]})}}} export async function auth(){return globalThis.__organizationGetReviewFixture.auth()} export async function currentUser(){return globalThis.__organizationGetReviewFixture.currentUser()}'}));
   },
  }]});
  const api=createRequire(import.meta.url)(outfile) as {POST:(request:Request)=>Promise<Response>};
  const post=async(data:any)=>{const r=await api.POST(new Request('https://synthetic.example/api/organizations',{method:'POST',headers:{origin:'https://synthetic.example','content-type':'application/json'},body:JSON.stringify({...data,organizationId:own.id})}));return r.status};
  actor='user';verifiedEmail='user@example.org';
  assert.equal(await post({action:'request-membership',displayName:'Claimant',note:'research'}),200);
  const approval={action:'admit-member',subject:'user',role:'contributor'};
  assert.equal(await post(approval),404);
  actor='alice';verifiedEmail='alice@example.org';
  assert.equal(await post(approval),400);
  assert.equal(await post({...approval,method:'callback',reference:'TICKET-3398',expectedEmail:'user@example.org',confirmed:true}),200);
  assert.equal(await post({action:'revoke-member',subject:'user'}),200);
  assert.equal(externalCalls,0);
 }finally{
  globalThis.fetch=originalFetch;if(fixtureInstalled)delete globals.__organizationGetReviewFixture;
  for(const[key,value]of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;
  await db.close();rmSync(directory,{recursive:true,force:true});
 }
});
