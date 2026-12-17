import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {parseNavigationCommand,parseNavigationCursor,type NavigationCommand} from "../lib/navigation-episodes";
import {runNavigationRehearsal,rehearsalLength} from "../lib/navigation-rehearsal";
import {navigationDashboard,navigationMeasures,measurementOrganizations,recordNavigation} from "../lib/organizations/navigation-episodes";
import {navigationSchemaSnapshot} from "../scripts/navigation-schema";
import type {Queryable} from "../lib/organizations/database";
const directory=()=>readFileSync("db/017_navigation_episodes.sql","utf8");

test("public rehearsal is resettable and preserves independent provider, navigator and resident perspectives",()=>{
 const before=runNavigationRehearsal(0),reported=runNavigationRehearsal(9),reopened=runNavigationRehearsal(10),after=runNavigationRehearsal(11),end=runNavigationRehearsal();
 assert.equal(before.resident.navigator.status,"waiting");assert.equal(before.providerA,null);
 assert.equal(reported.providerB?.grants[0].status,"service_reported");assert.equal(reported.resident.residentReport,null);
 assert.equal(reopened.resident.residentReport,"still_need_help");assert.equal(reopened.navigator?.navigator.name,"Jordan Example");
 assert.equal(after.providerB,null);assert.deepEqual(after.providerA?.grants.map(g=>g.domain),["transportation"]);
 assert.equal(after.providerA?.residentReport,null);assert.equal(end.completed,rehearsalLength);assert.equal(end.resident.residentReport,"received_help");
 assert.equal(runNavigationRehearsal(0).completed,0);
});

test("bounded commands admit no narrative or accidental personal-safety or navigator disclosure",()=>{
 const base={action:"open",episodeId:randomUUID(),operationId:randomUUID(),confirmed:true,expectedVersion:0,domains:["housing"]};
 assert.equal(parseNavigationCommand(base).action,"open");
 for(const changed of [{notes:"fixture"},{actor:"fixture"},{domains:["safety"]},{domains:["housing","housing"]},{confirmed:false},{episodeId:base.operationId}])
   assert.throws(()=>parseNavigationCommand({...base,...changed}));
 assert.throws(()=>parseNavigationCommand({...base,action:"choose_navigator",organizationId:randomUUID(),domains:["safety"]}));
});

test("restricted PostgreSQL roles enforce scoped navigation throughout the two-organization rehearsal",async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,p)=>p?db.query(sql,p):(await db.exec(sql)).at(-1)||{rows:[]}};
 const A=randomUUID(),B=randomUUID(),E=randomUUID(),r="test-resident",n="test-navigator",t="test-transit",h="test-housing",other="test-other",n2="test-second-navigator";
 const principal=async(a:string)=>{await db.query("SELECT set_config('dis.subject_id',$1,false)",[a]);};
 const command=(a:NavigationCommand["action"],version:number,extra:Partial<NavigationCommand>={})=>parseNavigationCommand({episodeId:E,operationId:randomUUID(),action:a,expectedVersion:version,...extra});
 const act=async(who:string,c:NavigationCommand)=>{await principal(who);return recordNavigation(q,c);};
 const read=async(who:string)=>{await principal(who);return navigationDashboard(q);};
 try{
  await db.exec("CREATE ROLE dis_app_safe NOLOGIN");await db.exec(readFileSync("db/003_organization_workflow.sql","utf8"));await db.exec(directory());
  await navigationSchemaSnapshot(q);
  await db.query("INSERT INTO dis_organizations(id,name,created_by) VALUES($1,'Example Cooperative','fixture'),($2,'Example Housing','fixture')",[A,B]);
  for(const [org,id,name,role] of [[A,n,"Jordan Example","facilitator"],[A,n2,"Second Example","facilitator"],[A,t,"Transit Example","contributor"],[B,h,"Housing Example","contributor"]]){
    await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,$2,$3,$4)",[org,id,name,role]);
  }
  await db.query("INSERT INTO dis_navigation_partners(organization_id,domains,navigation) VALUES($1,ARRAY['housing','transportation','safety'],true),($2,ARRAY['housing','safety'],false)",[A,B]);
  await db.query("INSERT INTO dis_navigation_staff(organization_id,subject_id,domains,navigation,can_measure,can_provide) VALUES($1,$2,ARRAY['housing','transportation'],true,true,false),($1,$3,ARRAY['transportation'],false,false,true),($4,$5,ARRAY['housing'],false,false,true),($1,$6,ARRAY['housing','transportation'],true,false,false)",[A,n,t,B,h,n2]);
  await db.exec("SET ROLE dis_app_safe");
  await assert.rejects(q.query("SELECT * FROM dis_navigation_episodes"),/permission denied/);
  await assert.rejects(q.query("SELECT * FROM dis_navigation_staff"),/permission denied/);
  await principal(n);assert.deepEqual(await measurementOrganizations(q),[{id:A,name:"Example Cooperative"}]);
  await principal(h);assert.deepEqual(await measurementOrganizations(q),[]);
  await principal(other);assert.deepEqual(await measurementOrganizations(q),[]);
  const first=command("open",0,{domains:["housing","transportation"],confirmed:true,allowMeasurement:true});
  assert.equal((await act(r,first)).replayed,false);assert.equal((await act(r,first)).replayed,true);
  await assert.rejects(act(r,{...first,domains:["housing"]}),/already used/);
  assert.equal((await read(r)).episodes[0].navigator.status,"waiting");assert.equal((await read(n)).episodes.length,0);
  await act(r,command("choose_navigator",1,{organizationId:A,domains:["housing","transportation"],confirmed:true}));
  const offered=(await read(n)).episodes[0];assert.ok(offered.roles.includes("candidate_navigator"));assert.deepEqual(offered.domains,[]);
  await act(n,command("claim_navigator",offered.navigator.version!,{organizationId:A}));
  await assert.rejects(act(n2,command("claim_navigator",offered.navigator.version!,{organizationId:A})),/changed/);
  const assigned=(await read(r)).episodes[0];assert.equal(assigned.navigator.name,"Jordan Example");
  await act(r,command("choose_navigator",assigned.version!,{organizationId:A,domains:["housing","transportation"],confirmed:true}));
  assert.equal((await read(r)).episodes[0].navigator.name,"Jordan Example");
  await act(r,command("grant",4,{organizationId:B,domain:"housing",confirmed:true}));
  await act(r,command("grant",5,{organizationId:A,domain:"transportation",confirmed:true}));
  assert.deepEqual((await read(t)).episodes[0].grants.map(x=>x.domain),["transportation"]);
  assert.deepEqual((await read(h)).episodes[0].grants.map(x=>x.domain),["housing"]);assert.equal((await read(other)).episodes.length,0);
  assert.equal((await read(h)).episodes[0].navigator.status,"private");assert.equal((await read(h)).episodes[0].version,null);
  await assert.rejects(act(h,command("provider_update",1,{organizationId:A,domain:"transportation",status:"acknowledged"})),/unavailable/);
  await assert.rejects(act(h,command("provider_update",1,{organizationId:B,domain:"housing",status:"service_reported"})),/applicable/);
  const ack=command("provider_update",1,{organizationId:B,domain:"housing",status:"acknowledged"});
  await act(h,ack);assert.equal((await act(h,ack)).replayed,true);
  await act(h,command("provider_update",2,{organizationId:B,domain:"housing",status:"accepted"}));
  await act(h,command("provider_update",3,{organizationId:B,domain:"housing",status:"service_reported"}));
  assert.equal((await read(r)).episodes[0].residentReport,null);
  await act(r,command("report",6,{report:"still_need_help"}));assert.equal((await read(n)).episodes[0].residentReport,"still_need_help");
  assert.equal((await read(h)).episodes[0].residentReport,null);
  await act(r,command("withdraw",7,{organizationId:B,domain:"housing"}));
  assert.equal((await read(h)).episodes.length,0);assert.equal((await read(t)).episodes.length,1);
  assert.equal((await read(r)).episodes[0].navigator.name,"Jordan Example");
  await act(r,command("grant",8,{organizationId:B,domain:"safety",confirmed:true,safetyConfirmed:true}));
  assert.equal((await read(h)).episodes.length,0);assert.equal((await read(n)).episodes[0].grants.some(g=>g.domain==="safety"),false);
  await act(r,command("withdraw_navigator",9));assert.equal((await read(n)).episodes.length,0);
  assert.equal((await read(r)).episodes[0].navigator.status,"waiting");
  await act(r,command("report",10,{report:"received_help"}));await act(r,command("report",11,{report:"still_need_help"}));
  assert.equal((await read(r)).episodes[0].residentReport,"still_need_help");
  await read(n);assert.equal((await read(n)).partners.find(p=>p.id===A)?.canMeasure,true);
  const metrics=await navigationMeasures(q,A);assert.equal(metrics.eligibleEpisodes,null);assert.equal(metrics.observed.residentReportedHelp,null);
  await read(t);await assert.rejects(navigationMeasures(q,A),/role unavailable/);
  // Controlled historical cohort: separate opt-in, full 30-day follow-up, and safe disjoint cell sizes.
  await db.exec("RESET ROLE");
  await db.query(`WITH series AS (SELECT x,'20000000-0000-4000-8000-'||lpad(x::text,12,'0') id FROM generate_series(1,25) x)
   INSERT INTO dis_navigation_episodes(id,resident,domains,measured,sensitive,measurement_since)
   SELECT id::uuid,'cohort-fixture-'||x,ARRAY['housing'],x<>24,x=25,'2000-01-01'::timestamptz FROM series`);
  await db.query(`INSERT INTO dis_navigation_operations(actor,operation_id,episode_id,command_digest,action,organization_id,domain,occurred_at)
   SELECT resident,gen_random_uuid(),id,decode('00','hex'),'grant',$1,'housing',(date_trunc('month',now() AT TIME ZONE 'UTC')-interval '3 months'+interval '1 day') AT TIME ZONE 'UTC'
   FROM dis_navigation_episodes WHERE resident LIKE 'cohort-fixture-%'`,[A]);
  await db.query(`INSERT INTO dis_navigation_operations(actor,operation_id,episode_id,command_digest,action,organization_id,domain,report,occurred_at)
   SELECT 'fixture-provider',gen_random_uuid(),id,decode('00','hex'),'provider_update',$1,'housing','acknowledged',(date_trunc('month',now() AT TIME ZONE 'UTC')-interval '3 months'+interval '2 days') AT TIME ZONE 'UTC'
   FROM dis_navigation_episodes WHERE resident LIKE 'cohort-fixture-%' AND (substring(resident from '[0-9]+$'))::int<=10`,[A]);
  await db.exec("SET ROLE dis_app_safe");await principal(n);const cohort=await navigationMeasures(q,A);
  assert.equal(cohort.eligibleEpisodes,23);assert.equal(cohort.observed.providerAcknowledged,10);
  assert.equal(cohort.observed.residentReportedHelp,null);assert.equal(cohort.observed.providerReportedService,null);
 }finally{await db.close();}
});

test("the authorized queue keyset preserves timestamp ties, handles withdrawals, and reaches plans beyond 100", async()=>{
 const db=new PGlite();await db.waitReady;
 const q:Queryable={query:async(sql,p)=>p?db.query(sql,p):(await db.exec(sql)).at(-1)||{rows:[]}};
 const org=randomUUID(),otherOrg=randomUUID(),staff='pagination-staff';
 try{
  await db.exec("CREATE ROLE dis_app_safe NOLOGIN");await db.exec(readFileSync("db/003_organization_workflow.sql","utf8"));await db.exec(directory());
  await db.query("INSERT INTO dis_organizations(id,name,created_by) VALUES($1,'Sample partner','fixture'),($2,'Other partner','fixture')",[org,otherOrg]);
  await db.query("INSERT INTO dis_organization_members(organization_id,subject_id,display_name,role) VALUES($1,$2,'Case worker','contributor')",[org,staff]);
  await db.query("INSERT INTO dis_navigation_partners(organization_id,domains) VALUES($1,ARRAY['housing']),($2,ARRAY['housing'])",[org,otherOrg]);
  await db.query("INSERT INTO dis_navigation_staff(organization_id,subject_id,domains,can_provide) VALUES($1,$2,ARRAY['housing'],true)",[org,staff]);
  const {rows}=await db.query<{id:string}>(`INSERT INTO dis_navigation_episodes(id,resident,domains,opened_at)
    SELECT gen_random_uuid(),'resident-' || i,ARRAY['housing'],'2026-12-17T10:00:00.123456Z'::timestamptz FROM generate_series(1,106) i RETURNING id`);
  const ids=rows.map(r=>r.id).sort();
  const actor=async()=>{await db.exec("SET ROLE dis_app_safe");await db.query("SELECT set_config('dis.subject_id',$1,false)",[staff]);};
  await db.query("INSERT INTO dis_navigation_grants(episode_id,organization_id,domain,status,expires_at) SELECT unnest($1::uuid[]),$2,'housing','requested',now()+interval '1 day'",[ids.slice(0,105),org]);
  await db.query("INSERT INTO dis_navigation_grants(episode_id,organization_id,domain,status,expires_at) VALUES($1,$2,'housing','requested',now()+interval '1 day')",[ids[105],otherOrg]);
  await actor();
  const first=await navigationDashboard(q);
  assert.deepEqual(first.episodes.map(e=>e.id),ids.slice(0,100));assert.ok(first.nextCursor);
  const cursor=parseNavigationCursor(first.nextCursor);
  await db.exec("RESET ROLE");await db.query("UPDATE dis_navigation_grants SET active=false WHERE episode_id=$1",[ids[101]]);await actor();
  const last=await navigationDashboard(q,cursor);
  assert.deepEqual(last.episodes.map(e=>e.id),ids.slice(100,105).filter(id=>id!==ids[101]));assert.equal(last.nextCursor,null);
  await db.query("SELECT set_config('dis.subject_id','unassigned',false)");
  assert.deepEqual((await navigationDashboard(q,cursor)).episodes,[]);
 } finally {await db.close();}
});
