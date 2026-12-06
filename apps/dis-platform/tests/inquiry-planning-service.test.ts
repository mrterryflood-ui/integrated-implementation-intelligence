import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {PGlite} from '@electric-sql/pglite';
import JSZip from 'jszip';
import {actOnOrganization,getRecord,recordHistory} from '../lib/organizations/service';
import type {Queryable} from '../lib/organizations/database';
import {buildConsultationPlanningSnapshot,validateConsultationPlanningSnapshot} from '../lib/consultation-planning-handoff';

const status=(code:number)=>(error:unknown)=>Boolean(error)&&typeof error==='object'&&(error as {status?:number}).status===code;
const fixture=JSON.parse(readFileSync(new URL('./fixtures/bsl-panorama-inquiry-v1.json',import.meta.url),'utf8'));

test('saved consultation handoff uses server-owned exact source versions; both inquiry kinds survive real exports',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'inquiry-planning-service-'));
  let db=new PGlite(directory);await db.waitReady;
  await db.exec(readFileSync('tests/fixtures/casework-recovery-schema.sql','utf8'));
  await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));
  // Minimal synthetic source table using fields consumed by the existing saved
  // consultation routes. This is not production DDL or proof of deployed policy.
  await db.exec(`CREATE TABLE dis_consult_sessions(id uuid PRIMARY KEY,workspace_id uuid NOT NULL REFERENCES dis_workspaces(id),owner_subject text NOT NULL,title text NOT NULL,intake jsonb NOT NULL,research jsonb NOT NULL,artifacts jsonb NOT NULL,slides jsonb NOT NULL,version integer NOT NULL DEFAULT 1,review_status text NOT NULL DEFAULT 'DRAFT');
    ALTER TABLE dis_consult_sessions ENABLE ROW LEVEL SECURITY; ALTER TABLE dis_consult_sessions FORCE ROW LEVEL SECURITY;
    CREATE POLICY consultation_owner ON dis_consult_sessions USING(owner_subject=current_setting('dis.subject_id',true)) WITH CHECK(owner_subject=current_setting('dis.subject_id',true));
    GRANT SELECT,UPDATE ON dis_consult_sessions TO dis_app_safe;`);
  async function as<T>(actor:string,work:(q:Queryable)=>Promise<T>):Promise<T>{await db.exec('BEGIN; SET LOCAL ROLE dis_app_safe;');try{await db.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);const result=await work(db as Queryable);await db.exec('COMMIT');return result;}catch(error){await db.exec('ROLLBACK');throw error;}}
  const act=(actor:string,input:unknown)=>as(actor,q=>actOnOrganization(q,actor,input));
  async function source(actor:string){
    const row={id:randomUUID(),workspace_id:randomUUID(),version:1,title:'SYNTHETIC education access inquiry',intake:{mode:'general',mission:'SYNTHETIC: What conditions explain unequal access across two fictional education settings?',audience:'Proposed educators and learners; no actual reviewer participation.',geography:'Two synthetic settings',desiredOutcome:'A defensible next study; no observed improvement.',exclusions:'No individual records or named people.'},research:{records:[{id:'synthetic-source',url:'https://example.org/synthetic-education',title:'Synthetic source',status:'UNAPPRAISED'}],limitations:'Invented source fixture; not evidence of benefit.'},artifacts:[{id:'synthetic-document',title:'SYNTHETIC retained document',content:'SYNTHETIC-ORIGINAL-ARTIFACT: preserve contrary explanations, unknowns and original scope.'}],slides:[{id:'synthetic-slide',title:'SYNTHETIC retained presentation',notes:'SYNTHETIC-ORIGINAL-NOTES: no funding or partner acceptance.',sourceIds:['synthetic-source']}],review_status:'APPROVED'};
    await db.query('INSERT INTO dis_subjects(subject_id) VALUES($1) ON CONFLICT DO NOTHING',[actor]);
    await db.query('INSERT INTO dis_workspaces(id,owner_subject,title) VALUES($1,$2,$3)',[row.workspace_id,actor,'Synthetic source workspace']);
    await db.query('INSERT INTO dis_consult_sessions(id,workspace_id,owner_subject,title,intake,research,artifacts,slides,version,review_status) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10)',[row.id,row.workspace_id,actor,row.title,JSON.stringify(row.intake),JSON.stringify(row.research),JSON.stringify(row.artifacts),JSON.stringify(row.slides),row.version,row.review_status]);
    return row;
  }
  const parent=resolve('test-results');mkdirSync(parent,{recursive:true});const bundleDirectory=mkdtempSync(join(parent,'inquiry-exports-'));
  const globalKey='__inquiryExport_'+randomUUID().replaceAll('-','');
  try{
    const row=await source('researcher'),otherSource=await source('other-owner'),viewerSource=await source('viewer');
    const org:any=await act('admin',{action:'create',name:'Synthetic cross-domain planning',displayName:'Synthetic administrator'});
    for(const actor of ['researcher','viewer']){await act(actor,{action:'request-membership',organizationId:org.id,displayName:actor});await act('admin',{action:'admit-member',organizationId:org.id,subject:actor,role:actor==='viewer'?'viewer':'contributor'});}
    const request={action:'import-consultation-session',organizationId:org.id,sessionId:row.id,sessionVersion:1,confirmedPublicAggregate:true};
    await t.test('source owner, workspace owner, destination membership, revision and confirmation are checked',async()=>{
      await assert.rejects(act('researcher',{...request,confirmedPublicAggregate:false}),status(400));
      await assert.rejects(act('researcher',{...request,sessionVersion:'1'}),status(400));
      await assert.rejects(act('researcher',{...request,sessionVersion:2}),status(409));
      await assert.rejects(act('researcher',{...request,research:{forged:true}}),status(400));
      await assert.rejects(act('admin',request),status(404));await assert.rejects(act('other-owner',request),status(404));
      await assert.rejects(act('viewer',{...request,sessionId:viewerSource.id}),status(403));
      await assert.rejects(act('researcher',{...request,sessionId:otherSource.id}),status(404));
      // Even an owner-labelled source cannot cross another owner's workspace.
      const mismatched=await source('researcher');await db.query('UPDATE dis_consult_sessions SET workspace_id=$1 WHERE id=$2',[otherSource.workspace_id,mismatched.id]);
      await assert.rejects(act('researcher',{...request,sessionId:mismatched.id}),status(404));
      assert.equal((await db.query<{n:number}>("SELECT count(*)::int AS n FROM dis_organization_records WHERE kind='draft'")).rows[0].n,0);
    });
    const draft:any=await act('researcher',request);
    const original=buildConsultationPlanningSnapshot(row);
    await t.test('complete server snapshot is private and a reported APPROVED label creates no local authority',async()=>{
      assert.deepEqual(draft.body.consultationSnapshot,original);assert.equal(draft.visibility,'private');assert.equal(draft.owner_subject,'researcher');
      assert.equal(draft.body.consultationSnapshot.reviewStatus,'APPROVED');assert.equal(draft.body.consultationSnapshot.interventionAuthorized,false);assert.equal(draft.body.consultationSnapshot.claimState,'RECORDED_NOT_INDEPENDENTLY_VERIFIED');
      await assert.rejects(as('admin',q=>getRecord(q,org.id,draft.id)),status(404));
      assert.equal((await as('admin',q=>q.query('SELECT * FROM dis_organization_versions WHERE record_id=$1',[draft.id]))).rows.length,0);
      const saved=(await db.query('SELECT intake,research,artifacts,slides FROM dis_consult_sessions WHERE id=$1',[row.id])).rows[0];assert.deepEqual(saved,{intake:row.intake,research:row.research,artifacts:row.artifacts,slides:row.slides});
    });
    const report=structuredClone(draft.body.report);report.sections.recommendation='SYNTHETIC: compare the evidence and ask affected people before selecting a protocol.';
    const edited:any=await act('researcher',{action:'save-draft',organizationId:org.id,id:draft.id,version:1,report,consultationSnapshot:{forged:true}});
    await t.test('retry retains original custody and later planning edits; changed sources need a new exact-version handoff',async()=>{
      const retry:any=await act('researcher',request);assert.equal(retry.id,draft.id);assert.equal(retry.version,2);assert.deepEqual(retry.body.report,report);assert.deepEqual(retry.body.consultationSnapshot,original);
      const sameIdentity:any=await act('researcher',{...request,organizationId:org.id.toUpperCase(),sessionId:row.id.toUpperCase()});assert.equal(sameIdentity.id,draft.id);assert.equal(sameIdentity.version,2);assert.deepEqual(sameIdentity.body.report,report);
      assert.equal((await as('researcher',q=>recordHistory(q,org.id,draft.id))).length,2);
      await as('researcher',q=>q.query("UPDATE dis_consult_sessions SET research=research||'{\"revisionMarker\":\"SYNTHETIC changed source\"}'::jsonb,version=version+1 WHERE id=$1",[row.id]));
      await assert.rejects(act('researcher',request),status(409));
      const next:any=await act('researcher',{...request,sessionVersion:2});assert.notEqual(next.id,draft.id);assert.equal(next.body.consultationSnapshot.source.sessionVersion,2);
      assert.deepEqual((await as('researcher',q=>getRecord(q,org.id,draft.id))).body.consultationSnapshot,original);
    });
    let submission:any,proposal:any;
    await t.test('exact consultation sharing requires a separate confirmation and retains the complete fixed copy',async()=>{
      const submit={action:'submit',organizationId:org.id,id:draft.id,version:2};
      await assert.rejects(act('researcher',submit),/explicitly confirm/);
      await assert.rejects(act('researcher',{...submit,confirmedConsultationSharing:true,confirmedConsultationSha256:'f'.repeat(64)}),/explicitly confirm/);
      submission=await act('researcher',{...submit,confirmedConsultationSharing:true,confirmedConsultationSha256:original.sourceDigest});
      assert.deepEqual(submission.body.consultationSnapshot,original);assert.equal(submission.visibility,'organization');
      proposal=await act('admin',{action:'reconcile',organizationId:org.id,selected:[{id:submission.id,version:submission.version}],title:'Synthetic cross-domain comparison'});
      assert.deepEqual(proposal.body.sourceIds,[submission.id]);assert.equal(proposal.body.manifest.chatIncluded,false);
      assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM dis_organization_consents')).rows[0].n,0);
    });
    const portable:any=await act('researcher',{action:'import-panorama-inquiry',organizationId:org.id,requestId:randomUUID(),confirmedPublicAggregate:true,bundle:fixture});
    const state={actor:'researcher',transaction:(callback:(q:Queryable)=>Promise<unknown>)=>as(state.actor,callback)};(globalThis as any)[globalKey]=state;
    const outfile=join(bundleDirectory,'export.mjs');
    await build({entryPoints:[resolve('app/api/organizations/export/route.ts')],outfile,bundle:true,platform:'node',format:'esm',packages:'external',logLevel:'silent',plugins:[{name:'inquiry-export-fixture',setup(builder){
      builder.onResolve({filter:/lib\/organizations\/(http|database)$/},args=>({path:args.path.endsWith('/http')?'http':'database',namespace:'inquiry-export-fixture'}));
      builder.onLoad({filter:/.*/,namespace:'inquiry-export-fixture'},args=>({contents:args.path==='http'?`const state=globalThis[${JSON.stringify(globalKey)}];export async function organizationActor(){return state.actor;}export function organizationFailure(error){return Response.json({error:error.message},{status:error.status||503});}`:`const state=globalThis[${JSON.stringify(globalKey)}];export function inOrganizationTransaction(actor,work){if(actor!==state.actor)throw Error('Unexpected fixture actor');return state.transaction(work);}`,loader:'js'}));
    }}]});
    const route=await import(pathToFileURL(outfile).href);
    const exported=(record:any,format:string)=>route.GET(new Request('https://synthetic.example/api/organizations/export?'+new URLSearchParams({organizationId:org.id,id:record.id,version:String(record.version),format}))) as Promise<Response>;
    await t.test('actual JSON, Markdown, Word and PowerPoint exports preserve both inquiry types and their limits',async()=>{
      for(const [record,key,marker] of [[edited,'consultationSnapshot','SYNTHETIC-ORIGINAL-ARTIFACT'],[portable,'panoramaInquiry','Reviewer A']] as const){
        const response=await exported(record,'json');assert.equal(response.status,200);assert.match(response.headers.get('cache-control')||'',/private, no-store/);assert.deepEqual((await response.json()).record.body[key],record.body[key]);
        const md=await exported(record,'md');assert.equal(md.status,200);const markdown=await md.text();assert.ok(markdown.includes(marker));assert.match(markdown,/not independent|not scientific|do not authenticate/);
        const docx=await exported(record,'docx');assert.equal(docx.status,200);const word=await JSZip.loadAsync(await docx.arrayBuffer());const xml=await word.file('word/document.xml')!.async('string');assert.ok(xml.includes(marker));
        const pptx=await exported(record,'pptx');assert.equal(pptx.status,200);const deck=await JSZip.loadAsync(await pptx.arrayBuffer());const notes=(await Promise.all(Object.keys(deck.files).filter(path=>/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(path)).map(path=>deck.file(path)!.async('string')))).join('\n');assert.ok(notes.includes(marker),'The complete source is retained in speaker notes');
        if(key==='panoramaInquiry'){assert.ok(markdown.includes(portable.body.panoramaInquiry.custody.bundleSha256));assert.ok(notes.includes('No comparative field evidence'));assert.ok(!markdown.includes('SYNTHETIC-UNSELECTED-DO-NOT-IMPORT'));}
        else{assert.ok(markdown.includes(original.sourceDigest));assert.ok(notes.includes('SYNTHETIC-ORIGINAL-NOTES'));}
      }
    });
    await t.test('source-linked proposal export retains originals, while private, stale and withdrawn exports fail',async()=>{
      state.actor='admin';const response=await exported(proposal,'json');assert.equal(response.status,200);assert.deepEqual((await response.json()).sources[0].body.consultationSnapshot,original);
      assert.equal((await exported(edited,'json')).status,404);assert.equal((await exported(portable,'json')).status,404);assert.equal((await exported({...proposal,version:99},'json')).status,409);
      await act('researcher',{action:'withdraw',organizationId:org.id,id:submission.id,version:submission.version});assert.ok([404,409].includes((await exported(proposal,'md')).status));
    });
    await t.test('durable source survives restart and revoked members cannot import or read it',async()=>{
      await db.close();db=new PGlite(directory);await db.waitReady;
      const restored=await as('researcher',q=>getRecord(q,org.id,draft.id));assert.deepEqual(validateConsultationPlanningSnapshot(restored.body.consultationSnapshot),original);
      await act('admin',{action:'revoke-member',organizationId:org.id,subject:'researcher'});
      await assert.rejects(act('researcher',{...request,sessionVersion:2}),status(404));await assert.rejects(as('researcher',q=>getRecord(q,org.id,draft.id)),status(404));
    });
  }finally{delete (globalThis as any)[globalKey];await db.close();rmSync(directory,{recursive:true,force:true});rmSync(bundleDirectory,{recursive:true,force:true});}
});
