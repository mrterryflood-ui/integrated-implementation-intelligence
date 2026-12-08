/** Synthetic households and provider replies; this does not contact a helper. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {emptyCoveragePlan,validateCoveragePlan,COVERAGE_HELPER_PLAN_SCHEMA} from '../lib/coverage/contracts';
import {emptyHelperContact,validateHelperContact,helperContactStatus,helperConversationBrief,type HelperContact} from '../lib/coverage/helper-contact';
import {coverageRoute} from '../lib/coverage/navigation';
import {actOnCoverage,getCoveragePlan,coverageHistory,exportCoveragePlan} from '../lib/coverage/storage';
import type {Queryable} from '../lib/organizations/database';

const now=new Date('2026-12-08T12:00:00Z');
const prepared=():HelperContact=>({...emptyHelperContact(),sharingChoice:'contact-chosen',choiceDate:'2026-12-01',helperRole:'assister',channel:'phone',nextActor:'household',nextStep:'contact-helper',followUpDate:'2026-12-10'});
const contacted=():HelperContact=>({...prepared(),contactDate:'2026-12-02',nextStep:'wait-for-reply'});
const replied=():HelperContact=>({...contacted(),response:'can-help',responseDate:'2026-12-03',responseSource:'phone-conversation',nextStep:'confirm-next-step'});
const withHelper=(helperContact=prepared())=>({...emptyCoveragePlan(),schemaVersion:COVERAGE_HELPER_PLAN_SCHEMA,helperContact});

test('legacy checklists remain byte-equivalent while helper contact is an explicit versioned extension',()=>{
 const legacy=emptyCoveragePlan();assert.equal(legacy.schemaVersion,'panorama.coverage-plan.v1');assert.deepEqual(validateCoveragePlan(legacy,now),legacy);assert.equal(Object.hasOwn(legacy,'helperContact'),false);
 const extended=withHelper();assert.deepEqual(validateCoveragePlan(extended,now),extended);
 assert.throws(()=>validateCoveragePlan({...legacy,helperContact:prepared()},now),/Only/);
 const {helperContact,...incomplete}=extended;assert.throws(()=>validateCoveragePlan(incomplete,now),/Only/);
});
test('choice, actual contact and the household-recorded reply remain separate evidence states',()=>{
 assert.equal(helperContactStatus(emptyHelperContact(),now).label,'Helper contact not chosen');
 assert.equal(helperContactStatus(validateHelperContact(prepared(),now),now).label,'Prepared — no contact recorded');
 assert.match(helperContactStatus(validateHelperContact(contacted(),now),now).capacity,/unknown/);
 const view=helperContactStatus(validateHelperContact(replied(),now),now);assert.equal(view.label,'Helper reply recorded by you');assert.match(view.capacity,/as of 2026-12-03/);assert.match(view.capacity,/Confirm/);
 assert.doesNotMatch(JSON.stringify(view),/independently verified|referral sent|appointment confirmed/i);
});
test('consent choice, contact chronology, dated reply evidence and named next role fail closed when incomplete',()=>{
 for(const h of [
  {...prepared(),sharingChoice:'not-chosen'}, {...prepared(),choiceDate:''}, {...prepared(),helperRole:'unassigned'}, {...prepared(),channel:'none'},
  {...contacted(),contactDate:'2026-11-30'}, {...replied(),contactDate:''}, {...replied(),responseSource:'none'}, {...replied(),responseDate:'2026-12-01'},
  {...prepared(),nextActor:'helper'}, {...prepared(),nextActor:'unassigned'}, {...prepared(),followUpDate:''}, {...prepared(),nextStep:'none'},
 ])assert.throws(()=>validateHelperContact(h,now));
 for(const field of ['choiceDate','contactDate','responseDate','stoppedDate'])assert.throws(()=>validateHelperContact({...replied(),[field]:'2099-01-01'},now),/future/);
 assert.throws(()=>validateHelperContact({...replied(),responseDate:'2026-02-30'},now),/calendar/);
 assert.throws(()=>validateHelperContact({...replied(),followUpDate:'2026-12-02'},now),/follow-up/);
 assert.throws(()=>validateHelperContact({...replied(),stoppedDate:'2026-12-02'},now),/stop date/);
});
test('capacity gaps retain household follow-up and stale replies do not look current',()=>{
 const waiting={...replied(),response:'waitlisted',nextStep:'check-waitlist'};assert.match(helperContactStatus(validateHelperContact(waiting,now),now).capacity,/not yet available/);
 assert.throws(()=>validateHelperContact({...waiting,nextActor:'helper'},now));
 const unavailable={...replied(),response:'unavailable',nextStep:'find-another-helper'};assert.match(helperContactStatus(validateHelperContact(unavailable,now),now).capacity,/Another route/);
 assert.throws(()=>validateHelperContact({...unavailable,nextStep:'confirm-next-step'},now),/another helper/);
 const stale=helperContactStatus({...replied(),followUpDate:'2026-12-05'},now);assert.equal(stale.overdue,true);assert.match(stale.capacity,/Reconfirm availability/);
 const stopped=helperContactStatus(validateHelperContact({...replied(),stoppedDate:'2026-12-06'},now),now);assert.equal(stopped.label,'Contact plan stopped');assert.equal(stopped.overdue,false);
});
test('fixed choices reject identifiers, notes, invented authenticated receipts and wrong scalar types',()=>{
 for(const key of ['name','phone','email','referralId','acceptedBy','recipientVerified','notes','income','medication','notice'])assert.throws(()=>validateHelperContact({...prepared(),[key]:'SYNTHETIC PRIVATE'},now),/listed helper/);
 for(const [key,value] of Object.entries(prepared()))assert.throws(()=>validateHelperContact({...prepared(),[key]:value===''?null:{}},now));
 assert.throws(()=>validateHelperContact({...prepared(),response:'accepted-and-verified'},now));
});
test('conversation brief is chosen locally, minimizes fields and remains unsent',()=>{
 const plan=withHelper();plan.priorities=['current-care','language'];plan.paths=[{group:'children',pathway:'medicaid-chip'}];plan.steps.help={state:'reported',responsibleRole:'self',eventDate:'2026-12-01',dueDate:'',evidenceKind:'self-report'};
 const brief=helperConversationBrief(plan,coverageRoute(plan.state,plan.year),now);
 assert.match(brief,/has not sent it/);assert.match(brief,/What help can you provide/);assert.match(brief,/Who will act next/);assert.match(brief,/language or accessibility support/);
 assert.doesNotMatch(brief,/medicaid-chip|contactDate|responseSource|household report|owner_subject|organizationId/i);
 assert.throws(()=>helperConversationBrief(emptyCoveragePlan(),coverageRoute('TX',2027),now),/Choose/);
 assert.throws(()=>helperConversationBrief(withHelper({...prepared(),stoppedDate:'2026-12-02'}),coverageRoute('TX',2027),now),/current choice/);
});

test('additive real SQL preserves legacy history and enforces private helper records and negative custody cases',async t=>{
 const db=new PGlite();await db.waitReady;
 try{
  await db.exec('CREATE ROLE dis_app_safe NOLOGIN');await db.exec(readFileSync('db/003_organization_workflow.sql','utf8'));await db.exec(readFileSync('db/012_family_coverage.sql','utf8'));
  const org=randomUUID();await db.query("INSERT INTO dis_organizations(id,name,created_by) VALUES($1,'SYNTHETIC helper test','household')",[org]);await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,'household','Synthetic household','admin'),($1,'other-admin','Synthetic other admin','admin')",[org]);
  const as=<T>(actor:string,work:(q:Queryable)=>Promise<T>)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE dis_app_safe');await q.query("SELECT set_config('dis.subject_id',$1,true)",[actor]);return work(q as Queryable);});
  const legacy=(await as('household',q=>actOnCoverage(q,'household',{action:'create',organizationId:org,requestId:randomUUID(),body:emptyCoveragePlan()}))).plan;
  await db.exec(readFileSync('db/015_coverage_helper_contact.sql','utf8'));
  await t.test('migration reads old plan and immutable history without rewriting either',async()=>{const after=await as('household',q=>getCoveragePlan(q,'household',org,legacy.id));assert.deepEqual(after,legacy);assert.equal((await as('household',q=>coverageHistory(q,'household',org,legacy.id))).length,1);});
  const v2=(await as('household',q=>actOnCoverage(q,'household',{action:'save',organizationId:org,id:legacy.id,version:1,requestId:randomUUID(),body:withHelper(replied())}))).plan;
  await t.test('explicit save keeps the manual reply private and produces exact retained revision',async()=>{assert.equal(v2.version,2);assert.deepEqual(v2.body,withHelper(replied()));await assert.rejects(as('other-admin',q=>getCoveragePlan(q,'other-admin',org,legacy.id)),/unavailable/);assert.equal((await as('other-admin',q=>q.query('SELECT * FROM dis_family_coverage_versions WHERE plan_id=$1',[legacy.id]))).rows.length,0);const exported=await as('household',q=>exportCoveragePlan(q,'household',org,legacy.id));assert.equal(exported.plan.body.helperContact?.responseSource,'phone-conversation');assert.match(exported.notice,/not independently verified/);});
  await t.test('direct restricted SQL cannot store personal details, forged acceptance, invalid dates or inconsistent capacity',async()=>{
   const bad=[{...replied(),name:'SYNTHETIC PRIVATE'},{...replied(),response:'accepted-and-verified'},{...replied(),responseDate:'2026-02-30'},{...replied(),responseDate:'2099-01-01'},{...replied(),responseSource:'none'},{...replied(),response:'waitlisted',nextActor:'helper'},{...replied(),response:'unavailable',nextStep:'confirm-next-step'},{...replied(),stoppedDate:'2026-12-01'}];
   for(const helperContact of bad){const body={...withHelper(),helperContact};await assert.rejects(as('household',q=>q.query('UPDATE dis_family_coverage_plans SET body=$1::jsonb,version=version+1,last_mutation_id=$2 WHERE id=$3',[JSON.stringify(body),randomUUID(),legacy.id])),/check constraint/);}
   assert.equal((await as('household',q=>getCoveragePlan(q,'household',org,legacy.id))).version,2);
  });
  await t.test('recording a stop preserves the reply and all prior versions without a dispatch',async()=>{const stopped=(await as('household',q=>actOnCoverage(q,'household',{action:'save',organizationId:org,id:legacy.id,version:2,requestId:randomUUID(),body:withHelper({...replied(),stoppedDate:'2026-12-06'})}))).plan;assert.equal(stopped.body.helperContact?.response,'can-help');assert.equal(stopped.body.helperContact?.stoppedDate,'2026-12-06');assert.equal((await as('household',q=>coverageHistory(q,'household',org,legacy.id))).length,3);});
 }finally{await db.close();}
});
