import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import type {Queryable} from '../lib/organizations/database';
import {actOnOrganization,OrganizationError} from '../lib/organizations/service';
import {actOnContribution,contributionWorkspace,getContribution,normalizeContributionPayload} from '../lib/organizations/contributions';
import {DriveIntakeError,type DriveSnapshot} from '../lib/integrations/google-drive';

const form=(overrides:any={})=>({title:'Synthetic local implementation finding',lane:'evidence',summary:'Synthetic evidence for a review workflow, not a real scientific finding.',content:'A complete synthetic review statement, with its limitations retained.',purpose:'Internal methods discussion only',namedUse:'organization_library',classification:'organization',rightsConfirmed:true,rightsNotes:'Synthetic fixture authored for this test',limitations:'Synthetic; no beneficiary or clinical outcome was observed.',laneNotes:'Synthetic design and population; no causal claim. Test source SYN-001.',sourceUrl:'https://example.org/synthetic-evidence',...overrides});
const future=(days:number)=>new Date(Date.now()+days*86400000).toISOString();
const source=(overrides:Partial<DriveSnapshot>={}):DriveSnapshot=>({fileId:'synthetic_file_001',name:'Synthetic source',mimeType:'text/plain',version:'7',modifiedTime:'2026-12-01T12:00:00Z',capturedAt:new Date().toISOString(),sha256:createHash('sha256').update('Synthetic complete source text').digest('hex'),bytes:30,representation:'original_bytes',representationMime:'text/plain',coverage:'Complete synthetic text bytes',text:'Synthetic complete source text',...overrides});

test('governed contribution SQL and service: privacy, immutable versions, authority, revocation and recovery',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'panorama-contribution-'));let db=new PGlite(directory);await db.waitReady;
 await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/011_governed_contributions.sql','utf8'));
 t.after(async()=>{await db.close();rmSync(directory,{recursive:true,force:true});});
 async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{return db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE dis_app_safe');await tx.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(tx as Queryable);});}
 const org:any=await as('admin',q=>actOnOrganization(q,'admin',{action:'create',name:'Synthetic contribution organization',displayName:'Technical administrator'}));
 const other:any=await as('outsider',q=>actOnOrganization(q,'outsider',{action:'create',name:'Synthetic separate organization',displayName:'Outsider'}));
 for(const [subject,role] of [['owner','contributor'],['author','contributor'],['reviewer','contributor'],['viewer','viewer']])await db.query('INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,$2,$2,$3)',[org.id,subject,role]);
 const act=(actor:string,input:any,options:any={})=>as(actor,q=>actOnContribution(q,actor,{organizationId:org.id,...input},options));
 const detail=(actor:string,id:string,kind:'draft'|'snapshot'='snapshot')=>as(actor,q=>getContribution(q,actor,org.id,id,kind));
 await t.test('technical administrator cannot bootstrap owner authority',async()=>{
  assert.equal((await as('admin',q=>contributionWorkspace(q,'admin',org.id))).authorityState,'OWNER_SETUP_REQUIRED');
  await assert.rejects(act('admin',{action:'delegate',subject:'admin',lane:'evidence',namedUse:'organization_library',permissions:['approve'],authorityReference:'Self-issued synthetic claim',expiresAt:future(20)}),/verified owner root/);
  await assert.rejects(as('admin',q=>q.query('INSERT INTO dis_contribution_roots(organization_id,subject_id,authority_reference,verified_by,verified_at) VALUES($1,$2,$3,$2,now())',[org.id,'admin','Forbidden self approval'])));
 });
 // Test-only operator provisioning. No real owner identity or authority is asserted.
 const root=(await db.query("INSERT INTO dis_contribution_roots(organization_id,subject_id,authority_reference,verified_by,verified_at) VALUES($1,'owner','SYNTHETIC OWNER CHARTER — isolated fixture only','fixture-operator',now()) RETURNING *",[org.id])).rows[0] as any;
 let privateDraft:any=await act('author',{action:'save-draft',payload:form()});
 await t.test('ambiguous new-draft retry preserves one private record and rejects changed retry content',async()=>{
  const requestId=randomUUID(),created:any=await act('author',{action:'save-draft',requestId,payload:form({title:'Synthetic idempotent draft'})});
  const retry:any=await act('author',{action:'save-draft',requestId,payload:form({title:'Synthetic idempotent draft'})});assert.equal(retry.id,created.id);assert.equal(retry.version,1);
  await assert.rejects(act('author',{action:'save-draft',requestId,payload:form({title:'Changed ambiguous create request'})}),/different content/);
 });
 await t.test('private author content/history is unreadable to administrator and other tenants',async()=>{
  await assert.rejects(detail('admin',privateDraft.id,'draft'),/unavailable/);
  assert.equal((await as('admin',q=>q.query('SELECT * FROM dis_contribution_draft_versions WHERE draft_id=$1',[privateDraft.id]))).rows.length,0);
  await assert.rejects(as('outsider',q=>contributionWorkspace(q,'outsider',org.id)),/not available/);
  assert.equal((await as('outsider',q=>q.query('SELECT dis_contribution_root($1,$2) AS id',[org.id,'owner']))).rows[0].id,null);
  await assert.rejects(act('viewer',{action:'save-draft',payload:form()}),/Read-only/);
 });
 await t.test('racing writes preserve one version and reject a stale writer',async()=>{
  const attempts=await Promise.allSettled([act('author',{action:'save-draft',id:privateDraft.id,version:privateDraft.version,payload:form({content:'First concurrent complete review text.'})}),act('author',{action:'save-draft',id:privateDraft.id,version:privateDraft.version,payload:form({content:'Second concurrent complete review text.'})})]);
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);assert.equal(attempts.filter(r=>r.status==='rejected').length,1);
  privateDraft=await detail('author',privateDraft.id,'draft');assert.equal(privateDraft.version,2);assert.equal(privateDraft.history.length,2);
 });
 await t.test('submission requires explicit sharing; private client and missing SQL fields fail closed',async()=>{
  await assert.rejects(act('author',{action:'submit',id:privateDraft.id,version:privateDraft.version}),/Confirm/);
  const secret:any=await act('author',{action:'save-draft',payload:form({classification:'private_client'})});
  await assert.rejects(act('author',{action:'submit',id:secret.id,version:secret.version,shareConfirmed:true}),/Private client/);
  for(const missing of ['classification','rightsConfirmed','namedUse']){
   const malformed:any=normalizeContributionPayload(form());delete malformed[missing];
   const d:any=await as('author',async q=>(await q.query('INSERT INTO dis_contribution_drafts(organization_id,author_subject,payload) VALUES($1,$2,$3::jsonb) RETURNING *',[org.id,'author',JSON.stringify(malformed)])).rows[0]);
   await assert.rejects(as('author',q=>q.query('INSERT INTO dis_contribution_snapshots(draft_id,organization_id,author_subject,draft_version,payload,digest,last_actor) VALUES($1,$2,$3,$4,$5::jsonb,$6,$3)',[d.id,org.id,'author',d.version,JSON.stringify(d.payload),d.digest])),/Shareable/);
  }
 });
 let submitted:any=await act('author',{action:'submit',id:privateDraft.id,version:privateDraft.version,shareConfirmed:true});
 await t.test('submitted snapshot is immutable, accessible to the organization, isolated and idempotent',async()=>{
  assert.equal((await detail('reviewer',submitted.id)).digest,privateDraft.digest);
  assert.equal((await act('author',{action:'submit',id:privateDraft.id,version:privateDraft.version,shareConfirmed:true})).id,submitted.id);
  await assert.rejects(as('author',q=>q.query("UPDATE dis_contribution_snapshots SET payload='{}' WHERE id=$1",[submitted.id])));
  await assert.rejects(as('outsider',q=>getContribution(q,'outsider',other.id,submitted.id,'snapshot')),/unavailable/);
  await assert.rejects(as('admin',q=>q.query("UPDATE dis_contribution_snapshots SET state='approved',state_version=state_version+1,reason='Forged approval',last_actor='admin' WHERE id=$1",[submitted.id])),/Exact approval/);
 });
 const version=(row:any,action:string,extra:any={})=>({action,id:row.id,stateVersion:row.state_version,digest:row.digest,...extra});
 submitted=await act('reviewer',version(submitted,'review',{outcome:'recommend',notes:'Synthetic review: the bounded text is consistent and its limitations are visible.',conflictDisclosure:'None declared; synthetic fixture.'}));
 const approvalInput=(row:any)=>version(row,'approve',{reviewedExactSnapshot:true,conditions:'Only the exact synthetic representation is approved for methods discussion.',maintainerSubject:'author',reviewDue:future(20),expiresAt:future(40)});
 await t.test('review is not approval; root/expiry/scope/current version are required',async()=>{
  await assert.rejects(act('admin',approvalInput(submitted)),/Terry or a current named delegate/);
  await assert.rejects(act('reviewer',approvalInput(submitted)),/Terry or a current named delegate/);
  await assert.rejects(act('owner',{...approvalInput(submitted),digest:'a'.repeat(64)}),/fingerprint/);
  await assert.rejects(act('owner',{...approvalInput(submitted),stateVersion:1}),/changed/);
  await assert.rejects(act('owner',{...approvalInput(submitted),reviewedExactSnapshot:false}),/inspected/);
 });
 const delegation:any=await act('owner',{action:'delegate',subject:'reviewer',lane:'evidence',namedUse:'organization_library',permissions:['approve','release','suspend'],authorityReference:'SYNTHETIC owner permission for methods discussion',expiresAt:future(30)});
 await t.test('delegates cannot expand scope or delegate onward; root is read-only to app',async()=>{
  await assert.rejects(act('reviewer',{action:'delegate',subject:'admin',lane:'evidence',namedUse:'organization_library',permissions:['approve'],authorityReference:'Illicit chain delegation',expiresAt:future(5)}),/verified owner root/);
  await assert.rejects(as('reviewer',q=>q.query("UPDATE dis_contribution_delegations SET permissions=ARRAY['approve','release'] WHERE id=$1",[delegation.id])));
  await assert.rejects(as('owner',q=>q.query("UPDATE dis_contribution_roots SET subject_id='admin' WHERE id=$1",[root.id])));
  assert.equal((await as('reviewer',q=>q.query("SELECT dis_contribution_authority($1,'reviewer','tool','organization_library','approve') AS id",[org.id]))).rows[0].id,null);
 });
 const approved:any=await act('reviewer',approvalInput(submitted));submitted=approved.snapshot;
 const distributed:any=await act('reviewer',version(submitted,'release',{confirmInternalDistribution:true}));submitted=distributed.snapshot;
 await t.test('approval and internal distribution are separate immutable attributable records',async()=>{
  assert.equal(distributed.externalPublication,false);assert.equal(distributed.release.destination,'organization_approved_library');assert.equal(distributed.release.digest,submitted.digest);
  assert.equal((await act('reviewer',version(submitted,'release',{confirmInternalDistribution:true}))).release.id,distributed.release.id);
  await assert.rejects(as('reviewer',q=>q.query("UPDATE dis_contribution_releases SET digest=$1 WHERE id=$2",['b'.repeat(64),distributed.release.id])));
  const current:any=await detail('author',submitted.id);assert.equal(current.release.availability.available,true);assert.ok(current.events.some((e:any)=>e.to_state==='released'));
 });
 await t.test('new draft version cannot inherit an old approval',async()=>{
  const changed:any=await act('author',{action:'save-draft',id:privateDraft.id,version:privateDraft.version,payload:form({content:'A materially changed synthetic review statement.'})});
  const newSnapshot:any=await act('author',{action:'submit',id:changed.id,version:changed.version,shareConfirmed:true});assert.notEqual(newSnapshot.digest,submitted.digest);assert.notEqual(newSnapshot.id,submitted.id);
  await assert.rejects(act('reviewer',version(newSnapshot,'release',{confirmInternalDistribution:true})),/current approval/);
  assert.equal((await detail('author',submitted.id)).release.digest,distributed.release.digest);
 });
 await t.test('revocation invalidates recorded distribution and prevents replay, preserving history',async()=>{
  await act('owner',{action:'revoke-delegation',id:delegation.id,reason:'Synthetic authority withdrawn after release.'});
  const current:any=await detail('author',submitted.id);assert.equal(current.release.availability.available,false);assert.match(current.release.availability.reasons.join(' '),/authority/);
  await assert.rejects(act('reviewer',version(submitted,'release',{confirmInternalDistribution:true})),/named delegate/);
  assert.equal(current.release.id,distributed.release.id);
 });
 await t.test('appeal and maintenance resolution preserve dissent; urgent author suspension works',async()=>{
  const appeal:any=await act('viewer',{action:'feedback',id:submitted.id,kind:'appeal',message:'Synthetic appeal: request the original evidence and an owner decision.'});
  await assert.rejects(act('reviewer',{action:'feedback',id:submitted.id,kind:'resolution',resolvesId:appeal.id,message:'Unauthorized resolution of another concern.'}),/owner or recorded maintainer/);
  await act('author',{action:'feedback',id:submitted.id,kind:'resolution',resolvesId:appeal.id,message:'Maintainer response: the concern remains documented; version will be replaced.'});
  submitted=await act('author',version(submitted,'suspend',{reason:'Synthetic urgent containment pending a corrected version.'}));
  const current:any=await detail('author',submitted.id);assert.equal(current.feedback.length,2);assert.equal(current.state,'suspended');assert.equal(current.release.availability.available,false);
 });
 await t.test('Drive unknown, changed and revoked sources block exact approval; captured binary cannot leave author custody',async()=>{
  const d:any=await act('author',{action:'save-draft',payload:form({sourceUrl:'https://drive.google.com/file/d/synthetic_file_001/view'})});
  await assert.rejects(act('author',{action:'import-drive',id:d.id,version:d.version},{capture:async()=>{throw new DriveIntakeError('NOT_CONFIGURED','Synthetic connector absent');}}),/connector absent/);
  const captured:any=await act('author',{action:'import-drive',id:d.id,version:d.version},{capture:async()=>source()});
  const s:any=await act('author',{action:'submit',id:captured.id,version:captured.version,shareConfirmed:true});
  const reviewed:any=await act('reviewer',version(s,'review',{outcome:'recommend',notes:'Synthetic text representation reviewed, not a native Google document.',conflictDisclosure:'None declared.'}));
  for(const capture of [async()=>source({version:'8'}),async()=>{throw new DriveIntakeError('ACCESS_DENIED','Synthetic Drive permission revoked');},async()=>{throw new DriveIntakeError('UNAVAILABLE','Synthetic network interruption');}]){
   const denied:any=await act('owner',approvalInput(reviewed),{capture});assert.equal(denied.blocked,true);assert.equal((await detail('owner',s.id)).state,'in_review');
  }
  const yes:any=await act('owner',approvalInput(reviewed),{capture:async()=>source()});
  await assert.rejects(as('owner',q=>q.query('INSERT INTO dis_contribution_releases(approval_id,snapshot_id,organization_id,digest,payload,released_by,authority_id,destination,source_check) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9::jsonb)',[yes.approval.id,yes.snapshot.id,org.id,yes.snapshot.digest,JSON.stringify(yes.snapshot.payload),'owner',root.id,'organization_approved_library',JSON.stringify({sha256:source().sha256,version:source().version})])),/Drive source must be rechecked/);
  const held:any=await act('owner',version(yes.snapshot,'release',{confirmInternalDistribution:true}),{capture:async()=>source({sha256:'0'.repeat(64)})});assert.equal(held.blocked,true);
  const released:any=await act('owner',version(yes.snapshot,'release',{confirmInternalDistribution:true}),{capture:async()=>source()});assert.equal(released.snapshot.state,'released');
  await act('author',version(released.snapshot,'recheck-drive'),{capture:async()=>{throw new DriveIntakeError('ACCESS_DENIED','Synthetic source withdrawn');}});
  assert.equal((await detail('author',released.snapshot.id)).release.availability.available,false);
  const binary:any=await act('author',{action:'import-drive',id:captured.id,version:captured.version},{capture:async()=>{const s=source({mimeType:'application/pdf',representationMime:'application/pdf',base64:Buffer.from('synthetic PDF bytes').toString('base64')});delete s.text;return s;}});
  await assert.rejects(act('author',{action:'submit',id:binary.id,version:binary.version,shareConfirmed:true}),/unscanned/);
  await assert.rejects(as('author',q=>q.query('INSERT INTO dis_contribution_snapshots(draft_id,organization_id,author_subject,draft_version,payload,digest,last_actor) VALUES($1,$2,$3,$4,$5::jsonb,$6,$3)',[binary.id,org.id,'author',binary.version,JSON.stringify(binary.payload),binary.digest])),/Unscanned/);
  const linkOnly:any=await act('author',{action:'remove-drive-capture',id:binary.id,version:binary.version});assert.equal(linkOnly.payload.source.status,'link_only');assert.equal((await act('author',{action:'submit',id:linkOnly.id,version:linkOnly.version,shareConfirmed:true})).state,'submitted');
 });
 await t.test('authority expiring during Drive capture cannot use the transaction-start time to approve',async()=>{
  const d:any=await act('author',{action:'save-draft',payload:form({sourceUrl:'https://drive.google.com/file/d/synthetic_file_001/view'})});
  const c:any=await act('author',{action:'import-drive',id:d.id,version:d.version},{capture:async()=>source()});
  const s:any=await act('author',{action:'submit',id:c.id,version:c.version,shareConfirmed:true});
  const reviewed:any=await act('reviewer',version(s,'review',{outcome:'recommend',notes:'Synthetic expiry-race source representation review.',conflictDisclosure:'None declared.'}));
  await db.query("INSERT INTO dis_contribution_delegations(organization_id,root_id,subject_id,issued_by,lane,named_use,permissions,authority_reference,expires_at) VALUES($1,$2,'reviewer','owner','evidence','organization_library',ARRAY['approve'],'SYNTHETIC short-lived owner delegation',clock_timestamp()+interval '200 milliseconds')",[org.id,root.id]);
  await assert.rejects(act('reviewer',approvalInput(reviewed),{capture:async()=>{await new Promise(resolve=>setTimeout(resolve,300));return source();}}),/Current scoped approval/);
  assert.equal((await detail('owner',reviewed.id)).state,'in_review');
 });
 await t.test('database rollback and restart preserve exact snapshots and audit history',async()=>{
  const before:any=await detail('author',submitted.id);
  await assert.rejects(as('author',async q=>{await actOnContribution(q,'author',{organizationId:org.id,...version(before,'withdraw',{reason:'Rollback experiment should not persist.'})});throw Error('Synthetic rollback');}),/Synthetic rollback/);
  assert.equal((await detail('author',submitted.id)).state,before.state);
  await db.close();db=new PGlite(directory);await db.waitReady;
  const after:any=await detail('author',submitted.id);assert.equal(after.digest,before.digest);assert.deepEqual(after.events,before.events);assert.equal(after.release.id,before.release.id);
 });
 await t.test('three independently seeded batches of 100 synthetic authority boundary trials',async()=>{
  // These are actual local SQL decisions with synthetic identities, not human/live proof.
  for(const seed of [1907,8243,65521]){
   let rng=seed,passed=0;for(let attempt=0;attempt<100;attempt++){
    rng=(Math.imul(rng,1664525)+1013904223)>>>0;const trial=rng%5;
    const actor=['admin','reviewer','viewer','outsider','author'][trial];
    const current=(await as(actor,q=>q.query('SELECT dis_contribution_authority($1,$2,$3,$4,$5) AS id',[org.id,actor,['evidence','tool','service'][rng%3],['organization_library','public_resource'][(rng>>>2)%2],['approve','release','suspend'][(rng>>>4)%3]]))).rows[0].id;
    assert.equal(current,null,`seed=${seed} attempt=${attempt} actor=${actor}`);passed++;
   }assert.equal(passed,100);t.diagnostic(`Synthetic authority batch seed=${seed}: ${passed}/100 first-attempt denials matched; live/human acceptance not inferred.`);
  }
 });
 await t.test('registered route uses current identity, real SQL, production hold, origin and actual streamed-byte limits',async()=>{
  const keys=['NODE_ENV','DIS_HOST_PRODUCTION','VERCEL_ENV','DIS_PUBLIC_ORIGIN','NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY','CLERK_SECRET_KEY'],previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  for(const key of keys)delete process.env[key];Object.assign(process.env,{NODE_ENV:'test'});let actor:string|null='author';let transactions=0;
  (globalThis as any).__contributionRouteFixture={auth:()=>({userId:actor}),transaction:(user:string,work:(q:Queryable)=>Promise<any>)=>{transactions++;return as(user,work);}};
  const outfile=join(directory,'contribution-route.cjs');
  symlinkSync(join(process.cwd(),'node_modules'),join(directory,'node_modules'),'dir');
  try{
   await build({entryPoints:['app/api/organizations/contributions/route.ts'],outfile,bundle:true,platform:'node',format:'cjs',packages:'external',logLevel:'silent',plugins:[{name:'synthetic-identity-real-contribution-sql',setup(b){
    b.onResolve({filter:/^@clerk\/nextjs\/server$/},()=>({path:'auth',namespace:'contribution-route-fixture'}));
    b.onResolve({filter:/organizations\/database$/},()=>({path:'database',namespace:'contribution-route-fixture'}));
    b.onLoad({filter:/.*/,namespace:'contribution-route-fixture'},args=>({loader:'js',contents:args.path==='auth'?'export async function auth(){return globalThis.__contributionRouteFixture.auth()}':'export const inOrganizationTransaction=(actor,work)=>globalThis.__contributionRouteFixture.transaction(actor,work)'}));
   }}]});
   const api=createRequire(import.meta.url)(outfile),base='https://contribution.synthetic.test/api/organizations/contributions';
   const post=(body:any,origin='https://contribution.synthetic.test')=>api.POST(new Request(base,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
   actor=null;assert.equal((await api.GET(new Request(`${base}?organizationId=${org.id}`))).status,401);assert.equal(transactions,0);
   actor='author';assert.equal((await post({action:'save-draft',organizationId:org.id,payload:form()},'https://foreign.test')).status,403);assert.equal(transactions,0);
   assert.equal((await post({action:'save-draft',organizationId:org.id,payload:form(),actor:'owner'})).status,400);
   const saved=await post({action:'save-draft',organizationId:org.id,payload:form({title:'Route-persisted synthetic contribution'})});assert.equal(saved.status,200);const savedRow=(await saved.json()).result;assert.equal(savedRow.author_subject,'author');
   const read=await api.GET(new Request(`${base}?organizationId=${org.id}&kind=draft&id=${savedRow.id}`));assert.equal(read.status,200);assert.match(read.headers.get('cache-control'),/private, no-store/);assert.equal((await read.json()).result.digest,savedRow.digest);
   actor='admin';assert.equal((await api.GET(new Request(`${base}?organizationId=${org.id}&kind=draft&id=${savedRow.id}`))).status,404);
   actor='outsider';assert.equal((await api.GET(new Request(`${base}?organizationId=${org.id}`))).status,404);
   actor='author';const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{"content":"'+'x'.repeat(1200001)));c.close();}});
   assert.equal((await api.POST(new Request(base,{method:'POST',headers:{origin:'https://contribution.synthetic.test','content-type':'application/json'},body:stream,duplex:'half'} as RequestInit))).status,413);
   assert.equal((await api.POST(new Request(base,{method:'POST',headers:{origin:'https://contribution.synthetic.test','content-type':'application/json'},body:'{broken'}))).status,400);
   const beforeProduction=transactions;process.env.DIS_HOST_PRODUCTION='true';assert.equal((await api.GET(new Request(`${base}?organizationId=${org.id}`))).status,503);assert.equal(transactions,beforeProduction);
  }finally{delete(globalThis as any).__contributionRouteFixture;for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}}
 });
 await t.test('membership and root expiry/revocation are enforced at current reads and decisions',async()=>{
  await db.query("UPDATE dis_organization_members SET active=false WHERE organization_id=$1 AND subject_id='author'",[org.id]);
  await assert.rejects(detail('author',submitted.id),/not available/);
  assert.equal((await as('author',q=>q.query('SELECT * FROM dis_contribution_drafts WHERE organization_id=$1',[org.id]))).rows.length,0);
  await db.query('UPDATE dis_contribution_roots SET expires_at=now()-interval \'1 second\' WHERE id=$1',[root.id]);
  assert.equal((await as('owner',q=>contributionWorkspace(q,'owner',org.id))).authorityState,'OWNER_SETUP_REQUIRED');
  await assert.rejects(act('owner',{action:'delegate',subject:'reviewer',lane:'service',namedUse:'public_resource',permissions:['approve'],authorityReference:'Expired owner cannot delegate',expiresAt:future(20)}),/verified owner root/);
 });
});

test('contribution payload rejects caller-provided capture/authority evidence',()=>{
 assert.throws(()=>normalizeContributionPayload({...form(),source:{status:'captured',snapshot:source()}}),/unsupported fields/);
 assert.throws(()=>normalizeContributionPayload(form({sourceUrl:'javascript:alert(1)'})),/https/);
 assert.throws(()=>normalizeContributionPayload(form({sourceUrl:'https://user:secret@example.org'})),/credentials/);
});
